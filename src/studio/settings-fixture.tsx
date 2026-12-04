import { useState } from 'react'
import { OverlayMain, OverlayNavItem, OverlaySidebar, OverlaySplitLayout } from '@/app/overlays/settings-layout'
import { Input } from '@/components/ui/input'
import { layerFor } from '../design.ts'
import { settingsNavigation } from '../registry.ts'
import { ControlContents } from './control-contents.tsx'
import { presentation } from './presentation.ts'
import type { FrameState } from './protocol.ts'

const fields: Record<string, { label: string; value: string }[]> = {
  'setting.model': [{ label: 'Main model', value: 'mock-model' }, { label: 'Provider', value: 'Local fixture' }, { label: 'Reasoning effort', value: 'Default' }],
  'setting.chat': [{ label: 'Personality', value: 'Default' }, { label: 'Show reasoning', value: 'Enabled' }, { label: 'Image input', value: 'Automatic' }],
  'setting.appearance': [{ label: 'Interface mode', value: 'Advanced' }, { label: 'Theme', value: 'System' }, { label: 'Tool Call Display', value: 'Product' }],
  'setting.workspace': [{ label: 'Working directory', value: 'Sample project' }, { label: 'Exclude paths', value: 'None' }],
  'setting.safety': [{ label: 'Approval mode', value: 'Default' }, { label: 'Redact secrets', value: 'Enabled' }],
  'setting.browser': [{ label: 'Browser profile', value: 'Disposable' }, { label: 'Private URL access', value: 'Off' }],
  'setting.memory': [{ label: 'Persistent memory', value: 'Enabled' }, { label: 'User profile', value: 'Enabled' }, { label: 'Context compression', value: 'Automatic' }],
  'setting.voice': [{ label: 'Transcription', value: 'Unavailable in the fixture' }, { label: 'Speech provider', value: 'None' }],
  'setting.advanced': [{ label: 'Desktop updates', value: 'Read-only fixture' }, { label: 'Runtime', value: 'Unavailable in browser' }]
}

export function SettingsFixture({ design, mode, selected, resizeHandle }: Pick<FrameState,'design'|'mode'|'selected'> & {
  resizeHandle: (id: string) => React.ReactNode
}) {
  const [selectedTab, setSelectedTab] = useState('setting.model')
  const current = settingsNavigation.find(item => item.id === selectedTab)!
  const visible = settingsNavigation.filter(item => mode === 'edit' || !layerFor(design, item.id, '/settings').hidden)
  return <OverlaySplitLayout className="settings-preview">
    <OverlaySidebar className="settings-preview-sidebar">
      <strong>Settings</strong>
      {visible.map(item => {
        const edit = layerFor(design, item.id, '/settings')
        return <div key={item.id} className="settings-layer" data-layer={item.id} data-measure={item.id}
          data-selected={mode === 'edit' && selected.includes(item.id) || undefined} data-ghost={edit.hidden || undefined}>
          <OverlayNavItem id={item.id.slice(8)} active={item.id === selectedTab} label={item.label}
            style={presentation(edit.style)} onClick={() => setSelectedTab(item.id)}
            content={<ControlContents item={item} design={design} route="/settings" selected={mode === 'edit' ? selected : []}/>}/>
          {resizeHandle(item.id)}
        </div>
      })}
    </OverlaySidebar>
    <OverlayMain>
      <section className="fixture-page settings-fields"><header><h1>{current.label}</h1>
        <p>Sample settings for the selected profile.</p></header>
        {fields[current.id].map(field => <label className="settings-field" key={field.label}>
          <span>{field.label}</span><Input readOnly value={field.value}/>
        </label>)}
      </section>
    </OverlayMain>
  </OverlaySplitLayout>
}
