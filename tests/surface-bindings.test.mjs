import { test } from 'node:test'
import assert from 'node:assert/strict'
import { instrumentSurface } from '../scripts/surface-bindings.mjs'
import { surfaceRules, surfaceSelector } from '../src/desktop/surface-style.ts'

test('source anchors are identical in the Studio bundle and targeted export without capturing runtime copy', () => {
  const source = "import { useI18n } from '@/i18n'\nfunction Example() { const { t } = useI18n(); return <main><h2>{t.zones.editTitle}</h2><p>{profile.name}</p><Button onClick={go}>Open</Button></main> }"
  const file = 'apps/desktop/src/example.tsx'
  const studio = instrumentSurface(source, file, './studio')
  assert.ok(studio.source.includes('original={t.zones.editTitle}'))
  assert.ok(studio.source.includes('>{profile.name}</p>'))
  assert.ok(studio.source.includes('onClick={go}><StudioSurface'))
  const heading = /data-studio-source="([^"]+)"><StudioSurface id="[^"]+" label=\{t.zones.editTitle/.exec(studio.source)[1]
  const exported = instrumentSurface(source, file, './generated', new Set([heading + '.label']))
  assert.deepEqual(exported.found, [heading, heading + '.label'])
  assert.equal(exported.source.match(/data-studio-source=/g).length, 1)
  assert.ok(exported.source.includes('<Button onClick={go}>Open</Button>'))
  assert.ok(exported.source.startsWith('import { StudioSurface } from "./generated"'))
})

test('inherited style rules share renderer and source-export semantics', () => {
  const selector = surfaceSelector('surface.settings.icon')
  const edit = { x: -8, y: 12, style: { width: 22, height: 22, color: '#333333' }, visibility: 'hide' }
  const active = surfaceRules(selector, edit).join('\n')
  assert.match(active, /translate:-8px 12px/)
  assert.match(active, /visibility:hidden/)
  assert.match(active, /font-size:22px/)
  assert.match(surfaceRules(selector, edit, true).join('\n'), /opacity:\.25/)
  assert.doesNotMatch(surfaceRules(selector, edit, true).join('\n'), /visibility:hidden/)
})
