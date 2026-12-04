import assert from 'node:assert/strict'
import { test } from 'node:test'
import { initialDesign, writeLayer, reorderNavigation } from '../src/design.ts'
import { requestAllowed } from '../server/api.ts'
import { planDesign } from '../scripts/export-patch.mjs'

test('maps shared sidebar edits and reports Settings/page edits as preview-only', () => {
  const original = initialDesign()
  let design = reorderNavigation(original, 'nav.capabilities', 'nav.new-session')
  design = writeLayer(design, 'nav.capabilities', {
    display: 'icon', iconWidth: 25, style: { padding: 9, hoverColor: '#ff0000' },
    icon: { name: 'dot', collection: 'Synthetic', license: 'test', asset: {
      viewBox: [0, 0, 24, 24], nodes: [{ tag: 'circle', attributes: { cx: '12', cy: '12', r: '8' } }]
    } }
  })
  design = writeLayer(design, 'setting.memory', { display: 'icon' })
  design = writeLayer(design, 'nav.inbox', { label: 'Page only' }, '/settings')
  const plan = planDesign(design)
  assert.equal(plan.order[0], 'capabilities')
  assert.deepEqual(plan.edits.capabilities.style, { padding: 9 })
  assert.equal(plan.edits.capabilities.display, 'icon')
  assert.equal(plan.edits.capabilities.iconStyle.width, 25)
  assert.match(plan.edits.capabilities.image, /^data:image\/svg\+xml,/)
  assert.equal(plan.licenses['Synthetic/dot'], 'test')
  assert.ok(plan.previewOnly.includes('nav.capabilities.style.hoverColor'))
  assert.ok(plan.previewOnly.includes('setting.memory'))
  assert.ok(plan.previewOnly.includes('page override /settings'))
})

test('limits the disk service to approved loopback origins', () => {
  function allows(method, headers) {
    return requestAllowed({ method, headers })
  }
  assert.equal(allows('GET', { host: 'localhost:5173' }), true)
  assert.equal(allows('POST', { host: '127.0.0.1:5173', origin: 'http://127.0.0.1:5173' }), true)
  assert.equal(allows('POST', { host: '127.0.0.1:5173' }), false)
  assert.equal(allows('POST', { host: '127.0.0.1:5173', origin: 'https://another.example' }), false)
  assert.equal(allows('GET', { host: 'studio.example' }), false)
})
