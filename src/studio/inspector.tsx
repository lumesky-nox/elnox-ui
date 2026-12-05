import type { CanvasLayer, TextLayer } from './protocol.ts'
import { Eye, EyeOff, Lock, Unlock, RotateCcw, ChevronDown, Image } from 'lucide-react'
import { useState } from 'react'
import type { Design, LayerEdit, LayerStyle } from '../design.ts'
import { maxLayerText, layerFor, styleSchema } from '../design.ts'
import { canvasLayers, editorControl } from '../registry.ts'
import { SvgIcon } from './icons.tsx'

type Fields = { key: keyof LayerStyle; label: string; kind: 'number' | 'color' | 'select'; options?: string[]; step?: number }
const n = (key: keyof LayerStyle, label: string, step = 1): Fields => ({ key, label, kind: 'number', step })
const c = (key: keyof LayerStyle, label: string): Fields => ({ key, label, kind: 'color' })
const s = (key: keyof LayerStyle, label: string, ...options: string[]): Fields => ({ key, label, kind: 'select', options })
const fields = {
  Layout: [
    n('width', 'Width'), n('height', 'Height'), n('padding', 'Padding'), n('gap', 'Gap'),
    n('margin', 'Margin'), n('minWidth', 'Min width'), n('maxWidth', 'Max width'),
    n('minHeight', 'Min height'), n('maxHeight', 'Max height'),
    s('justifyContent', 'Justify', 'flex-start', 'center', 'flex-end', 'space-between'),
    s('alignItems', 'Align', 'flex-start', 'center', 'flex-end'),
    s('flexDirection', 'Direction', 'row', 'row-reverse', 'column', 'column-reverse'),
    s('overflow', 'Overflow', 'visible', 'hidden', 'auto')
  ],
  Typography: [
    s('fontFamily', 'Typeface', 'system', 'serif', 'monospace'), n('fontSize', 'Font size'), n('fontWeight', 'Weight', 100),
    n('lineHeight', 'Line height', .1), n('letterSpacing', 'Letter spacing', .1), c('color', 'Text'),
    s('textAlign', 'Text align', 'left', 'center', 'right'),
    s('textTransform', 'Case', 'none', 'uppercase', 'lowercase', 'capitalize'),
    s('textDecoration', 'Decoration', 'none', 'underline', 'line-through')
  ],
  Appearance: [
    c('backgroundColor', 'Fill'), c('borderColor', 'Border'), n('borderWidth', 'Border width'), n('borderRadius', 'Radius'),
    s('borderStyle', 'Border style', 'solid', 'dashed', 'dotted', 'none'), n('opacity', 'Opacity', .1),
    s('shadow', 'Shadow', 'none', 'small', 'medium', 'large'), n('blur', 'Backdrop blur'), c('gradientEnd', 'Gradient end')
  ],
  States: [
    c('hoverColor', 'Hover text'), c('hoverBackground', 'Hover fill'), c('focusColor', 'Focus ring'),
    c('activeBackground', 'Active fill'), n('disabledOpacity', 'Disabled opacity', .1)
  ]
}

function ColorField({ label, value, onChange, fallback = '#7c90ec' }: { label: string; value?: string; onChange: (value?: string) => void; fallback?: string }) {
  return <div className="color-field">
    <input aria-label={label} type="color" value={value ?? fallback} onChange={event => onChange(event.target.value)} />
    <span>{value ?? 'Default'}</span>
    {value && <button type="button" title={`Reset ${label}`} aria-label={`Reset ${label}`} onClick={() => onChange()}><RotateCcw size={11}/></button>}
  </div>
}

function Section({ title, children, open = false }: { title: string; children: React.ReactNode; open?: boolean }) {
  return <details className="inspector-section" open={open || undefined}>
    <summary>{title}<ChevronDown size={14}/></summary><div className="inspector-body">{children}</div>
  </details>
}

export function layerName(design: Design, id: string) {
  return editorControl(id)?.label ?? (id.endsWith('.label') ? 'Label' : id.endsWith('.icon') ? 'Icon' : undefined)
    ?? canvasLayers.find(layer => layer.id === id)?.label ?? design.visuals.find(layer => layer.id === id)?.label ?? id
}

export function Inspector({ design, ids, route, renderedLabel, text, layer, canEditIcon, local, setLocal, onEdit, onReset, onTokens, onChooseIcon, onPosition }:
{
  design: Design; ids: string[]; route: string; renderedLabel?: string; text?: TextLayer; layer?: CanvasLayer; canEditIcon: boolean; local: boolean; setLocal: (value: boolean) => void;
  onEdit: (update: LayerEdit) => void; onReset: () => void; onTokens: (update: Partial<Design['tokens']>) => void;
  onChooseIcon: () => void; onPosition: (id: string, point: { x: number; y: number }) => void
}) {
  const [section, setSection] = useState('design')
  const [linked, setLinked] = useState(true)
  const id = ids[0]
  const nav = editorControl(id)
  const edit = layerFor(design, id, route)
  const parentCopy = id?.endsWith('.label') ? layerFor(design, id.slice(0, -6), route).label : undefined
  const visual = design.visuals.find(layer => layer.id === id)
  const updateStyle = (key: keyof LayerStyle, value: string | number | undefined) => {
    const result = styleSchema.safeParse({ [key]: value })
    if (result.success) onEdit({ style: result.data })
  }

  return <aside className="inspector" aria-label="Properties">
    <div className="panel-tabs" role="tablist" aria-label="Inspector">
      <button role="tab" aria-selected={section === 'design'} onClick={() => setSection('design')}>Design</button>
      <button role="tab" aria-selected={section === 'tokens'} onClick={() => setSection('tokens')}>Tokens</button>
    </div>
    <div className="inspector-scroll">
      {section === 'tokens' ? <Section title="Global tokens" open>
        {(['accent', 'surface', 'text'] as const).map(key => <div className="field-row" key={key}><span>{key}</span>
          <ColorField label={`Token ${key}`} value={design.tokens[key]} onChange={value => onTokens({ [key]: value })} /></div>)}
        {(['radius', 'spacing', 'iconSize', 'duration'] as const).map(key => <label className="field-row" key={key}>
          <span>{key === 'iconSize' ? 'Icon size' : key}</span>
          <input aria-label={`Token ${key}`} type="number" min={0} max={key === 'duration' ? 2000 : 1600} value={design.tokens[key] ?? ''}
            placeholder="Default" onChange={event => {
              const value = event.target.value ? event.target.valueAsNumber : undefined
              if (value === undefined || value >= 0 && value <= (key === 'duration' ? 2000 : 1600)) onTokens({ [key]: value })
            }}/></label>)}
        <label className="field-row"><span>Typeface</span><select aria-label="Token typeface" value={design.tokens.font ?? ''}
          onChange={event => onTokens({ font: (event.target.value || undefined) as Design['tokens']['font'] })}>
          <option value="">Default</option><option>system</option><option>serif</option><option>monospace</option></select></label>
        <label className="field-row"><span>Surface shadow</span><select aria-label="Token shadow" value={design.tokens.shadow ?? ''}
          onChange={event => onTokens({ shadow: (event.target.value || undefined) as Design['tokens']['shadow'] })}>
          <option value="">Default</option>{['none','small','medium','large'].map(x => <option key={x}>{x}</option>)}</select></label>
      </Section> : !id ? <p className="panel-empty">Select a layer to edit its properties.</p> : <>
        <div className="selection-card">
          <div className="selection-symbol">{nav ? '↗' : '◇'}</div>
          <div><strong>{ids.length === 1 ? renderedLabel ?? layerName(design, id) : `${ids.length} layers`}</strong><small>{nav ? 'Inherited navigation control' : visual ? 'Visual layer' : 'Canvas layer'}</small></div>
          <div className="selection-actions">
            <button type="button" aria-label={edit.hidden ? 'Show layer' : 'Hide layer'} title={edit.hidden ? 'Show layer' : 'Hide layer'}
              onClick={() => onEdit({ hidden: !edit.hidden })}>{edit.hidden ? <EyeOff size={14}/> : <Eye size={14}/>}</button>
            <button type="button" aria-label={edit.locked ? 'Unlock layer' : 'Lock layer'} title={edit.locked ? 'Unlock layer' : 'Lock layer'}
              onClick={() => onEdit({ locked: !edit.locked })}>{edit.locked ? <Lock size={14}/> : <Unlock size={14}/>}</button>
          </div>
        </div>
        <div className="scope-select"><label htmlFor="scope">Apply to</label><select id="scope" value={local ? 'page' : 'shared'} onChange={event => setLocal(event.target.value === 'page')}>
          <option value="shared">All pages</option><option value="page">This page</option>
        </select></div>
        {(nav || canEditIcon) && <Section title="Content" open>
          {(nav || layer?.source && !id.endsWith('.icon') && !id.endsWith('.label')) && <>
          <label className="field-row"><span>Display</span><select aria-label="Display" value={edit.display ?? 'both'}
            disabled={edit.locked} onChange={event => onEdit({ display: event.target.value as LayerEdit['display'] })}>
            <option value="both">Icon and text</option><option value="icon">Icon only</option><option value="text">Text only</option></select></label>
          <label className="field-row"><span>Label</span><input aria-label="Label text" maxLength={120} value={edit.label ?? nav?.label ?? renderedLabel ?? ''}
            disabled={edit.locked} onChange={event => onEdit({ label: event.target.value })} /></label>
          {!nav && <label className="field-row"><span>Icon position</span><select aria-label="Icon position" value={edit.iconPlacement ?? 'before'}
            disabled={edit.locked} onChange={event => onEdit({ iconPlacement: event.target.value as 'before' | 'after' })}>
            <option value="before">Before label</option><option value="after">After label</option>
          </select></label>}
          </>}
          <button className="choose-icon" type="button" onClick={onChooseIcon} disabled={edit.locked}>
            {edit.icon ? <SvgIcon icon={edit.icon.asset}/> : <Image size={16}/>}
            <span>{edit.icon?.name ?? 'Original icon'}</span><span className="muted">Browse</span>
          </button>
          <div className="field-grid">
            {(['Width', 'Height'] as const).map(axis => <label key={axis}><span>Icon {axis.toLowerCase()}</span>
              <input aria-label={`Icon ${axis.toLowerCase()}`} type="number" min={0} max={1600}
                value={edit[`icon${axis}`] ?? design.tokens.iconSize ?? 16} disabled={edit.locked}
                onChange={event => {
                  const value = event.target.valueAsNumber
                  if (!Number.isFinite(value) || value < 0 || value > 1600) return
                  onEdit(linked ? { iconWidth: value, iconHeight: value } : { [`icon${axis}`]: value })
                }}/></label>)}
          </div>
          <label className="checkbox"><input type="checkbox" checked={linked} onChange={event => setLinked(event.target.checked)}/> Link icon dimensions</label>
          <div className="field-row"><span>Icon color</span><ColorField label="Icon color" value={edit.iconColor} onChange={value => { if (!edit.locked) onEdit({ iconColor: value }) }}/></div>
          <div className="field-grid">
            {([
              ['iconRotation','Rotation',-360,360,1], ['iconOpacity','Opacity',0,1,.1],
              ['iconPadding','Icon padding',0,1600,1], ['iconMargin','Icon margin',-1600,1600,1],
              ...(edit.icon?.asset.nodes.some(node => node.attributes.stroke && node.attributes.stroke !== 'none')
                ? [['iconStroke','Stroke width',.25,12,.25] as const] : [])
            ] as const).map(([key, label, min, max, step]) => <label key={key}><span>{label}</span>
              <input aria-label={label} type="number" min={min} max={max} step={step} placeholder="Default" value={edit[key] ?? ''}
                disabled={edit.locked} onChange={event => {
                  const value = event.target.value === '' ? undefined : event.target.valueAsNumber
                  if (value === undefined || value >= min && value <= max) onEdit({ [key]: value })
                }}/></label>)}
          </div>
        </Section>}
        {text && <Section title="Text" open>
          <label className="form-label">Visible text<textarea aria-label="Visible text" rows={3} maxLength={maxLayerText}
            value={edit.label ?? parentCopy ?? text.original} disabled={edit.locked}
            onChange={event => onEdit({ label: event.target.value, textVisibility: 'show' })}/></label>
          <div className="selection-tools">
            <button type="button" disabled={edit.locked} onClick={() => onEdit({ textVisibility: edit.textVisibility === 'hide' ? 'show' : 'hide' })}>
              {edit.textVisibility === 'hide' ? 'Show text' : 'Hide text'}
            </button>
            {text.removable && <button type="button" disabled={edit.locked || edit.textVisibility === 'remove'}
              onClick={() => onEdit({ textVisibility: 'remove' })}>Remove text element</button>}
          </div>
          <p className="muted">{text.exportable && !local ? 'Shared text changes support source patch export.' : 'This text change stays in the preview and design JSON.'}</p>
          {!text.removable && <p className="muted">This text belongs to the application structure. Hide text preserves its control or heading.</p>}
        </Section>}
        {(!text && (visual || id.endsWith('.label') || id === 'overlay.heading' || id === 'overlay.toast')) && <Section title="Text" open>
          <label className="field-row"><span>Text</span><input aria-label="Layer text" maxLength={120} value={edit.label ?? visual?.label ?? ''}
            disabled={edit.locked} onChange={event => onEdit({ label: event.target.value })}/></label>
        </Section>}
        {<Section title="Position" open><div className="field-grid">
          {(['x','y'] as const).map(axis => <label key={axis}><span>{axis.toUpperCase()}</span>
            <input aria-label={axis.toUpperCase()} type="number" min={-1600} max={1600} value={visual?.[axis] ?? edit[axis] ?? 0} disabled={edit.locked}
              onChange={event => {
                const value = event.target.valueAsNumber
                if (value >= -1600 && value <= 1600) onPosition(id, { x: visual?.x ?? edit.x ?? 0, y: visual?.y ?? edit.y ?? 0, [axis]: value })
              }}/></label>)}
        </div>
          <button type="button" className="reset-layer" disabled={edit.locked} onClick={() => onPosition(id, { x: 0, y: 0 })}>Reset position</button>
          {!visual && ([['depth', 'Stack level'], ['order', 'Layout order']] as const).map(([key, title]) =>
            <label className="field-row" key={key}><span>{title}</span><input type="number" min={-1600} max={1600}
              aria-label={title} title={key === 'order' ? 'Order within a flex or grid parent' : undefined}
              disabled={edit.locked} value={edit[key] ?? ''} onChange={event => {
                const value = event.target.valueAsNumber
                if (event.target.value === '' || Number.isInteger(value) && Math.abs(value) <= 1600) onEdit({ [key]: event.target.value === '' ? undefined : value })
              }} /></label>)}
        </Section>}
        {Object.entries(fields).map(([group, entries]) => <Section key={group} title={group} open={group === 'Layout'}>
          <div className="field-grid">{entries.map(field => <label key={field.key}><span>{field.label}</span>
            {field.kind === 'select' ? <select aria-label={field.label} disabled={edit.locked} value={edit.style?.[field.key] ?? ''}
              onChange={event => updateStyle(field.key, event.target.value || undefined)}>
              <option value="">Default</option>{field.options?.map(option => <option key={option}>{option}</option>)}
            </select> : field.kind === 'color'
              ? <ColorField label={field.label} value={edit.style?.[field.key] as string | undefined}
                onChange={value => { if (!edit.locked) updateStyle(field.key, value) }} />
              : <input aria-label={field.label} type="number" step={field.step} placeholder="Auto" disabled={edit.locked}
                value={edit.style?.[field.key] ?? ''} onChange={event => updateStyle(field.key, event.target.value === '' ? undefined : event.target.valueAsNumber)} />}
          </label>)}</div>
        </Section>)}
        <Section title="Interaction" open>
          {nav ? <><div className="read-only"><span>Command</span><code>{nav.action}</code></div>
            <div className="read-only"><span>Destination</span><code>{nav.route}</code></div>
            <div className="read-only"><span>Accessible name</span><code>{nav.label}</code></div>
            <div className="read-only"><span>Source</span><code>{id.startsWith('setting.') ? 'Settings overlay' : 'Desktop sidebar'}</code></div>
            <div className="read-only"><span>Source export</span><code>{id.startsWith('setting.') || local ? 'Portable design' : 'Shared sidebar patch'}</code></div></>
            : <p className="muted">{layer?.source && !local ? 'Source-backed visual edits. Original application actions are retained.' : 'Preview-only visual edits for this layer or scope.'}</p>}
          {(layer?.instances ?? 1) > 1 && <p className="muted">This source renders {layer!.instances} visible instances. An edit applies to every instance.</p>}
          {!visual && <label className="field-row"><span>Visibility</span><select aria-label="Layer visibility" value={edit.visibility ?? 'show'}
            disabled={edit.locked} onChange={event => onEdit({ visibility: event.target.value as LayerEdit['visibility'], hidden: false })}>
            <option value="show">Visible</option><option value="hide">Hide, keep space</option><option value="remove">Remove from layout</option>
          </select></label>}
        </Section>
        <button type="button" className="reset-layer" onClick={onReset}><RotateCcw size={13}/> Reset selected</button>
      </>}
    </div>
  </aside>
}
