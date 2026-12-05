import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { designFingerprint, edit, initialDesign, parseDesign, reorderNavigation, step, writeLayer } from '../src/design.ts'
import { Conflict, createStore } from '../server/store.ts'
import { findIcons } from '../server/icons.ts'

test('validates migrations, layer overrides and structured moves', () => {
  const original = initialDesign()
  assert.deepEqual(parseDesign({ ...original, schema: 0 }), original)
  const legacy = writeLayer(original, 'nav.capabilities.label', { label: 'Saved name', style: { color: '#123456' } })
  assert.deepEqual(parseDesign({ ...legacy, schema: 1 }), legacy)
  assert.throws(() => parseDesign({ ...original, schema: 3 }))
  assert.throws(() => parseDesign({ ...original, order: original.order.map(() => 'nav.inbox') }))
  const moved = reorderNavigation(original, 'nav.capabilities', 'nav.new-session')
  assert.equal(moved.order[0], 'nav.capabilities')
  assert.equal(reorderNavigation(moved, 'nav.capabilities', 'overlay.surface'), moved)
  const locked = writeLayer(moved, 'nav.capabilities', { locked: true })
  assert.equal(reorderNavigation(locked, 'nav.capabilities', 'nav.inbox'), locked)
  assert.throws(() => parseDesign({ ...original, layers: { 'nav.capabilities': { style: { backgroundColor: 'url(https://example.org)' } } } }))
  const changed = edit({ past: [], value: original, future: [] }, moved)
  assert.deepEqual(step(changed, 'undo').value, original)
  assert.deepEqual(step(step(changed, 'undo'), 'redo').value, moved)
  const properties = writeLayer(original, 'setting.memory', { iconWidth: 23, label: 'Memory' })
  assert.equal(designFingerprint(properties), designFingerprint(parseDesign(properties)))
})

test('saves named revisions durably and rejects stale saves', async () => {
  const root = await mkdtemp(join(tmpdir(), 'elnox-ui-store-'))
  try {
    const store = createStore(root)
    const { revisions } = await store.load('baseline')
    assert.equal(revisions[0].number, 0)
    const design = writeLayer(revisions[0].design, 'nav.capabilities', { display: 'icon', iconWidth: 36 })
    await store.save('baseline', 0, 'Icons', design)
    const reopened = await createStore(root).load('baseline')
    assert.equal(reopened.revisions[0].design.layers['nav.capabilities'].iconWidth, 36)
    const [first, second] = await Promise.allSettled([
      store.save('baseline', 1, 'Keep', design),
      store.save('baseline', 1, 'Conflicting edit', design)
    ])
    assert.equal(first.status, 'fulfilled')
    assert.ok(second.status === 'rejected' && second.reason instanceof Conflict)
    const fork = await store.saveAs({ ...design, name: 'Alternative' }, 'First checkpoint')
    assert.notEqual(fork.id, 'baseline')
    assert.equal((await store.list()).length, 2)
    await assert.rejects(store.load('../outside'))
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('searches semantic alternatives across Iconify collections', () => {
  const brain = findIcons('brain', '', '')
  assert.ok(brain.length >= 12)
  assert.ok(new Set(brain.map(icon => icon.collection)).size >= 3)
  assert.ok(findIcons('book', 'ph', 'duotone').length >= 4)
  assert.deepEqual(findIcons('brain', '../outside', ''), [])
})
