import { useCallback, useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import {
  ArrowDown, ArrowDownToLine, ArrowUp, ChevronRight, Circle, Copy, Eye, EyeOff, FolderOpen, History as HistoryIcon,
  Layers, Lock, Monitor, Moon, MousePointer2, PanelTop, Play, Plus, Redo2, Save, Search, Sun, Undo2, X
} from 'lucide-react'
import { designFingerprint, edit, initialDesign, layerFor, maxLayerText, parseDesign, reorderNavigation, resetLayer, step, writeLayer } from './design.ts'
import type { Design, History, IconChoice, LayerEdit, VisualLayer } from './design.ts'
import { baseline, canvasLayers, editorControl, fixtureOptions, navById, navSource, settingsNavigation } from './registry.ts'
import type { Scene } from './registry.ts'
import type { CanvasLayer, FrameEvent, FrameState, Mode } from './studio/protocol.ts'
import { availableStates } from './desktop/showcase'
import { desktopRoute, routePath, showcaseDestination } from './desktop/routes'
import { Inspector, layerName } from './studio/inspector.tsx'
import { Library } from './studio/library.tsx'
import routes from './routes.json'
import audit from './audit-catalog.json'
import type { Stored } from '../server/store.ts'
import './studio.css'

const sizes = { Narrow: [660, 590], Normal: [1000, 670], Wide: [1380, 760] } as const
const blank = (value = initialDesign()): History => ({ past: [], value, future: [] })
const prototype = new URLSearchParams(location.search).get('prototype') === '1'
const baselineName = 'Original template'
type Dialog = 'save-as' | 'history' | 'projects' | 'export' | null
type ProjectSummary = { id: string; name: string; number: number; time: string }
const initialId = () => {
  const id = localStorage.getItem('elnox-ui:current')
  return id && /^(baseline|[a-f\d-]{36})$/.test(id) ? id : 'baseline'
}
async function request<T>(path: string, body?: unknown): Promise<T> {
  const response = await fetch(`/api/${path}`, body === undefined ? {} : {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body)
  })
  const data = await response.json()
  if (!response.ok) throw new Error(data.error ?? 'Studio request failed.')
  return data as T
}

function saveFile(name: string, value: unknown) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(value, null, 2)], { type: 'application/json' }))
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = name
  anchor.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
const boundedPosition = (value: number) => Math.max(-1600, Math.min(1600, Math.round(value)))
const fixtures = new Set(['V02', 'V05', 'V11', 'V18', 'V21', 'V27', 'V31', 'V34', 'V37', 'V45'])
function fixtureStatus(feature: (typeof audit.features)[number], destination: string | undefined) {
  if (/owned app/i.test(feature.route)) return 'Electron only'
  if (/ G$/.test(feature.id)) return 'External account'
  if (/ F$/.test(feature.id)) return 'Unsupported'
  if (feature.source.includes('elnox-')) return 'Electron only'
  if (destination) return prototype ? 'Partial fixture' : 'Inherited route · fixture data'
  if (['SH09 A', 'ST01 A'].includes(feature.id)) return 'Previewable'
  return 'Awaiting fixture'
}

function IconButton({ label, children, disabled, onClick }: { label: string; children: ReactNode; disabled?: boolean; onClick: () => void }) {
  return <button className="icon-button" type="button" title={label} aria-label={label} disabled={disabled} onClick={onClick}>{children}</button>
}

function Studio() {
  const [history, setHistory] = useState(() => blank())
  const design = history.value
  const [stored, setStored] = useState<Stored>()
  const [saved, setSaved] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const saving = useRef(false)
  const [status, setStatus] = useState('')
  const [recoveryCopy, setRecoveryCopy] = useState<Design>()
  const [dialog, setDialog] = useState<Dialog>(null)
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [saveName, setSaveName] = useState('')
  const [revisionName, setRevisionName] = useState('')
  const [projects, setProjects] = useState<ProjectSummary[]>([])
  const [route, setRoute] = useState('/')
  const [navigationRequest, setNavigationRequest] = useState(0)
  const [rendered, setRendered] = useState<{ route: string; layers: CanvasLayer[] }>({ route: '/', layers: [] })
  const [mode, setMode] = useState<Mode>('edit')
  const [showLiveStatus, setShowLiveStatus] = useState(false)
  const [desktopLayout, setDesktopLayout] = useState<Extract<FrameEvent, { type: 'desktop-layout' }>>()
  const [size, setSize] = useState<keyof typeof sizes>('Normal')
  const [theme, setTheme] = useState<'light' | 'dark'>('light')
  const [platform, setPlatform] = useState<FrameState['platform']>(() => {
    if (prototype || /win/i.test(navigator.platform)) return 'windows'
    return /mac/i.test(navigator.platform) ? 'macos' : 'linux'
  })
  const [scene, setScene] = useState<Scene>('empty')
  const [selected, setSelected] = useState<string[]>(['nav.capabilities'])
  const [left, setLeft] = useState<'layers' | 'assets' | 'showcase'>('layers')
  const [search, setSearch] = useState('')
  const [local, setLocal] = useState(false)
  const [snapping, setSnapping] = useState(true)
  const [expanded, setExpanded] = useState<string[]>(['nav.capabilities'])
  const [dragging, setDragging] = useState('')
  const [fit, setFit] = useState(1)
  const [zoom, setZoom] = useState<'fit' | 'actual'>('fit')
  const scale = zoom === 'fit' ? fit : 1
  const frame = useRef<HTMLIFrameElement>(null)
  const frameArea = useRef<HTMLDivElement>(null)
  const importInput = useRef<HTMLInputElement>(null)
  const dirty = Boolean(stored) && designFingerprint(design) !== saved
  const [width, height] = sizes[size]
  const notify = useCallback((message: string, failed = false) => { setStatus(failed ? '' : message); setError(failed ? message : '') }, [])
  const change = useCallback((apply: (value: Design) => Design) => {
    setHistory(current => edit(current, apply(current.value)))
  }, [])
  const pick = useCallback((id: string, multi = false) => {
    setSelected(current => multi ? current.includes(id) ? current.filter(key => key !== id) : [...current, id] : [id])
  }, [])
  const navigate = useCallback((next: string) => {
    const destination = prototype ? routes.find(item => item.path === routePath(next))?.path : desktopRoute(next)
    if (!destination) return
    setRoute(destination)
    setNavigationRequest(previous => previous + 1)
  }, [])
  const position = useCallback((id: string, point: { x: number; y: number }) => {
    change(current => {
      const visual = current.visuals.find(item => item.id === id)
      if (layerFor(current, id, route).locked) return current
      if (!visual) return writeLayer(current, id, { x: boundedPosition(point.x), y: boundedPosition(point.y) }, local ? route : undefined)
      return { ...current, visuals: current.visuals.map(item => (item.id === id || visual.group && item.group === visual.group) && !current.layers[item.id]?.locked
        ? { ...item, x: boundedPosition(point.x + item.x - visual.x), y: boundedPosition(point.y + item.y - visual.y) } : item) }
    })
  }, [change, route, local])

  const load = useCallback(async (id: string, recover: boolean) => {
    const result = await request<Stored>(`designs/${id}`)
    const latest = result.revisions.at(-1)!
    setStored(result)
    setSaved(designFingerprint(latest.design))
    localStorage.setItem('elnox-ui:current', id)
    let value = latest.design
    setRecoveryCopy(undefined)
    if (recover) {
      const raw = localStorage.getItem(`elnox-ui:draft:${id}`)
      if (raw) {
        try {
          const draft = JSON.parse(raw)
          if (draft.number === latest.number) {
            value = parseDesign(draft.design)
            notify('Unsaved draft recovered.')
          } else {
            setRecoveryCopy(parseDesign(draft.design))
            notify('A newer disk revision exists. The older draft is available in Export.')
          }
        } catch { notify('A recovery draft could not be read.', true) }
      }
    }
    setHistory(blank(value))
  }, [notify])

  useEffect(() => {
    void load(initialId(), true).catch(() => load('baseline', true)).catch(error => notify(error.message, true))
  }, [load, notify])
  useEffect(() => {
    if (!stored || !dirty) return
    try { localStorage.setItem(`elnox-ui:draft:${stored.id}`, JSON.stringify({ number: stored.revisions.at(-1)!.number, design })) }
    catch { notify('Browser recovery storage is full. Save to disk.', true) }
  }, [stored, dirty, design, notify])
  useEffect(() => {
    if (!dirty) return
    const unload = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = '' }
    addEventListener('beforeunload', unload)
    return () => removeEventListener('beforeunload', unload)
  }, [dirty])
  useEffect(() => {
    if (!dialog) dialogRef.current?.close()
    else if (!dialogRef.current?.open) dialogRef.current?.showModal()
  }, [dialog])

  const persist = useCallback(async (name?: string, checkpoint?: string) => {
    if (!stored || saving.current) return
    setBusy(true)
    saving.current = true
    const document = name ? { ...design, name } : design
    try {
      const expected = stored.revisions.at(-1)!.number
      const next = await request<Stored>(name ? 'designs' : `designs/${stored.id}`,
        { expected, name: checkpoint || name || `Checkpoint ${expected + 1}`, design: document })
      const latest = next.revisions.at(-1)!
      setStored(next)
      setSaved(designFingerprint(latest.design))
      if (name) setHistory(current => edit(current, { ...current.value, name }))
      localStorage.setItem('elnox-ui:current', next.id)
      if (!name) localStorage.removeItem(`elnox-ui:draft:${stored.id}`)
      setDialog(null)
      setRevisionName('')
      notify(`Saved revision ${latest.number} to disk.`)
    } catch (error) { notify(error instanceof Error ? error.message : 'Save failed.', true) }
    finally { saving.current = false; setBusy(false) }
  }, [design, stored, notify])

  const handleCommand = useCallback((command: 'save' | 'undo' | 'redo' | 'edit') => {
    if (command === 'save') void persist()
    if (command === 'undo' || command === 'redo') setHistory(current => step(current, command))
    if (command === 'edit') setMode('edit')
  }, [persist])

  const pageLayers = rendered.route === route ? rendered.layers : []
  const byLayer = new Map(pageLayers.map(layer => [layer.id, layer]))
  const activeLayer = byLayer.get(selected[0])
  const ancestors: CanvasLayer[] = []
  for (let layer = activeLayer; layer && !ancestors.includes(layer); layer = byLayer.get(layer.parent ?? '')) ancestors.unshift(layer)
  const contentIds = new Set(pageLayers.filter(layer => layer.text || layer.id.endsWith('.icon')).map(layer => layer.id.slice(0, layer.id.lastIndexOf('.'))))
  const iconTarget = (id: string) => {
    const parent = id.replace(/\.(icon|label)$/, '')
    return editorControl(parent) || contentIds.has(parent) ? (id.startsWith('source.') || id.startsWith('surface.')) && id.endsWith('.icon') ? id : parent : undefined
  }
  const editText = useCallback((id: string, update: LayerEdit) => {
    change(current => layerFor(current, id, route).locked ? current
      : writeLayer(current, id, update, local ? route : undefined))
  }, [change, local, route])
  const deleteText = useCallback(() => {
    const id = selected[0]
    const metadata = rendered.route === route && rendered.layers.find(layer => layer.id === id)?.text
    if (!metadata || selected.length !== 1) return false
    editText(id, { textVisibility: metadata.removable ? 'remove' : 'hide' })
    return true
  }, [selected, rendered, route, editText])

  const publishFrame = useCallback(() => {
    frame.current?.contentWindow?.postMessage({ type: 'frame', value: { design, route, navigationRequest, mode, selected, scene, theme, platform, snapping } satisfies FrameState }, location.origin)
  }, [design, route, navigationRequest, mode, selected, scene, theme, platform, snapping])
  useEffect(() => publishFrame(), [publishFrame])
  useEffect(() => {
    const receive = (event: MessageEvent<FrameEvent>) => {
      if (event.source !== frame.current?.contentWindow || event.origin !== location.origin) return
      const data = event.data
      if (data.type === 'ready') publishFrame()
      if (data.type === 'shortcut') handleCommand(data.command)
      if (data.type === 'desktop-layout') setDesktopLayout(data)
      if (data.type === 'layers') setRendered({ route: data.route, layers: data.layers })
      if (data.type === 'route' && prototype && mode === 'preview') navigate(data.route)
      if (data.type === 'route-changed' && !prototype) {
        const observed = desktopRoute(data.route)
        if (observed) setRoute(observed)
      }
      if (mode !== 'edit') return
      if (data.type === 'delete-text') deleteText()
      if (data.type === 'clear-selection') setSelected([])
      if (data.type === 'layer-command') {
        const layer = rendered.layers.find(item => item.id === data.id)
        if (data.command === 'parent' && layer?.parent) pick(layer.parent)
        if (data.command === 'reset') change(current => resetLayer(current, data.id, local ? route : undefined))
        if (data.command === 'hide' || data.command === 'remove') editText(data.id, { visibility: data.command })
      }
      if (data.type === 'nudge') {
        change(current => selected.reduce((draft, id) => {
          const layer = layerFor(draft, id, route)
          if (layer.locked) return draft
          const move = (point: { x?: number; y?: number }) => ({
            x: boundedPosition((point.x ?? 0) + data.dx), y: boundedPosition((point.y ?? 0) + data.dy)
          })
          const visual = draft.visuals.find(item => item.id === id)
          return visual ? { ...draft, visuals: draft.visuals.map(item => item.id === id ? { ...item, ...move(item) } : item) }
            : writeLayer(draft, id, move(layer), local ? route : undefined)
        }, current))
      }
      if (data.type === 'text' && typeof data.value === 'string' && data.value.length <= maxLayerText &&
        rendered.route === route && rendered.layers.some(layer => layer.id === data.id && layer.text)) {
        const binding = rendered.layers.find(layer => layer.id === data.id)?.text
        editText(data.id, { label: data.value, textVisibility: 'show',
          ...(/^(surface|source)\./.test(data.id) && binding ? { originalText: binding.original } : {}) })
      }
      if (data.type === 'select') pick(data.id, data.multi)
      if (data.type === 'notice') notify(data.message, true)
      if (data.type === 'position') position(data.id, data)
      if (data.type === 'resize' && !layerFor(design, data.id, route).locked) change(current =>
        writeLayer(current, data.id, { style: { width: data.width, height: data.height } }, local ? route : undefined))
      if (data.type === 'reorder') change(current => reorderNavigation(current, data.source, data.target, data.after))
    }
    addEventListener('message', receive)
    return () => removeEventListener('message', receive)
  }, [publishFrame, mode, design, route, local, handleCommand, navigate, pick, notify, change, position, rendered, selected, editText, deleteText])

  useEffect(() => {
    const keyboard = (event: KeyboardEvent) => {
      const writing = event.target instanceof HTMLElement && ['INPUT', 'TEXTAREA', 'SELECT'].includes(event.target.tagName)
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') { event.preventDefault(); handleCommand('save'); return }
      if (writing || dialog) return
      if (mode === 'edit' && ['Delete', 'Backspace'].includes(event.key) && deleteText()) event.preventDefault()
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z') {
        event.preventDefault(); handleCommand(event.shiftKey ? 'redo' : 'undo')
      }
      if (event.key === 'Escape' && mode === 'preview') setMode('edit')
      const offsets: Record<string, [number, number]> = { ArrowLeft: [-1,0], ArrowRight: [1,0], ArrowUp: [0,-1], ArrowDown: [0,1] }
      const visual = design.visuals.find(item => item.id === selected[0])
      if (mode === 'edit' && visual && offsets[event.key]) {
        event.preventDefault()
        const [dx,dy] = offsets[event.key]
        const distance = event.shiftKey ? 8 : 1
        position(visual.id, { x: visual.x + dx * distance, y: visual.y + dy * distance })
      }
    }
    addEventListener('keydown', keyboard)
    return () => removeEventListener('keydown', keyboard)
  }, [handleCommand, design.visuals, selected, mode, dialog, position, deleteText])

  useEffect(() => {
    const target = frameArea.current
    if (!target) return
    const observer = new ResizeObserver(([entry]) => setFit(Math.max(.2,
      Math.min(1, (entry.contentRect.width - 42) / width, (entry.contentRect.height - 32) / height))))
    observer.observe(target)
    return () => observer.disconnect()
  }, [width, height])

  const editSelected = (update: LayerEdit) => change(current => selected.reduce((result, id) => {
    const locked = layerFor(result, id, route).locked
    if (locked && update.locked !== false) return result
    const layer = rendered.layers.find(entry => entry.id === id)
    const copy = layer?.text ?? rendered.layers.find(entry => entry.id === id + '.label')?.text
    const originalText = update.label !== undefined && layer?.source && copy ? copy.original : undefined
    return writeLayer(result, id, originalText ? { ...update, originalText } : update, local ? route : undefined)
  }, current))
  const applyIcon = (icon: IconChoice) => {
    const parents = [...new Set(selected.map(iconTarget).filter(id => id !== undefined))]
    if (!parents.length) { notify('Select a source-bound control, label or icon before applying an icon.', true); return }
    change(current => parents.reduce((result, id) => layerFor(result, id, route).locked ? result
      : writeLayer(result, id, { icon, ...(layerFor(result, id, route).display === 'text' ? { display: 'both' as const } : {}) }, local ? route : undefined), current))
    notify(`Applied ${icon.name}.`)
  }

  function newVisual(kind: VisualLayer['kind']) {
    const id = `visual.${crypto.randomUUID()}`
    const label = kind[0].toUpperCase() + kind.slice(1)
    change(current => ({ ...current, visuals: [...current.visuals, { id, kind, label, x: 260, y: 75 + current.visuals.length * 14 }] }))
    pick(id)
    setLeft('layers')
    setMode('edit')
  }
  const canGroup = selected.length > 1 && selected.every(id => design.visuals.some(visual => visual.id === id))
  function groupVisuals(remove = false) {
    if (!canGroup && !remove) { notify('Group two or more visual layers.', true); return }
    const value = remove ? undefined : 'group-' + crypto.randomUUID()
    change(current => ({ ...current, visuals: current.visuals.map(row => selected.includes(row.id) ? { ...row, group: value } : row) }))
  }
  function distribute(axis: 'x' | 'y', align = false) {
    if (!canGroup) { notify('Select multiple visual layers to align or distribute.', true); return }
    change(current => {
      const items = current.visuals.filter(row => selected.includes(row.id)).sort((a, b) => a[axis] - b[axis])
      const amount = (items.at(-1)![axis] - items[0][axis]) / (items.length - 1)
      return { ...current, visuals: current.visuals.map(row => {
        const index = items.indexOf(row)
        return index < 0 ? row : { ...row, [axis]: boundedPosition(items[0][axis] + (align ? 0 : index * amount)) }
      }) }
    })
  }
  function duplicate() {
    const visual = design.visuals.find(row => row.id === selected[0])
    if (!visual) { notify('Duplicate is available for visual layers.', true); return }
    const id = `visual.${crypto.randomUUID()}`
    change(current => writeLayer({ ...current, visuals: [...current.visuals, { ...visual, id, x: visual.x + 12, y: visual.y + 12 }] },
      id, { ...current.layers[visual.id], locked: false }))
    pick(id)
  }
  function removeVisual() {
    const ids = selected.filter(id => id.startsWith('visual.') && !layerFor(design, id, route).locked)
    if (!ids.length) { notify('Inherited controls can be hidden or reset.', true); return }
    change(current => ids.reduce((draft, id) => resetLayer({ ...draft, visuals: draft.visuals.filter(row => row.id !== id) }, id), current))
    setSelected([])
  }
  function shiftRow(offset: number) {
    const id = selected[0]
    const index = design.order.findIndex(key => key === id)
    if (index < 0 || !design.order[index + offset]) return
    change(current => reorderNavigation(current, id, current.order[index + offset], offset > 0))
  }
  const setPanel = (panel: typeof left) => { setLeft(panel); setSearch('') }
  const openProjects = async () => {
    try { setProjects(await request<ProjectSummary[]>('designs')); setDialog('projects') }
    catch (error) { notify((error as Error).message, true) }
  }

  const pageDestination = editorControl(selected[0]?.replace(/\.(icon|label)$/, '') ?? '')?.route ?? activeLayer?.destination
  const openForEditing = (next: string) => {
    navigate(next)
    setMode('edit')
    setSelected([])
    setPanel('layers')
  }

  function treeRow(id: string, depth = 0, nested = false) {
    const label = pageLayers.find(layer => layer.id === id)?.label ?? layerName(design, id)
    const properties = layerFor(design, id, route)
    if (search && !label.toLowerCase().includes(search.toLowerCase()) && !selected.includes(id)) return null
    return <div key={id} className={`tree-row ${selected.includes(id) ? 'selected' : ''}`}
      draggable={navById.has(id) && !properties.locked} onDragStart={event => {
        setDragging(id)
        event.dataTransfer.setData('application/x-elnox-layer', id)
      }} onDragEnd={() => setDragging('')}
      onDragOver={event => { if (dragging) event.preventDefault() }}
      onDrop={event => {
        event.preventDefault()
        const source = event.dataTransfer.getData('application/x-elnox-layer')
        if (!navById.has(id)) notify('Navigation rows can move within the sidebar.', true)
        else change(current => reorderNavigation(current, source, id, event.clientY > event.currentTarget.getBoundingClientRect().top + 14))
        setDragging('')
      }} style={{ paddingLeft: 5 + depth * 14 }}>
      {nested ? <button className={`twisty ${expanded.includes(id) ? 'expanded' : ''}`} aria-label={`Toggle ${label} children`}
        onClick={() => setExpanded(current => current.includes(id) ? current.filter(row => row !== id) : [...current, id])}><ChevronRight size={13}/></button>
        : <span className="tree-indent"/>}
      <button className="layer-name" type="button" aria-label={`Select ${label} layer`} aria-pressed={selected.includes(id)}
        onClick={event => { setMode('edit'); pick(id, event.shiftKey || event.ctrlKey || event.metaKey) }}>
        {nested ? <PanelTop size={13}/> : <Circle size={9}/>}<span>{label}</span>
      </button>
      {properties.locked && <Lock size={11}/>}
      <button className="tree-eye" aria-label={`${properties.hidden ? 'Show' : 'Hide'} ${label} layer`} onClick={() =>
        change(current => properties.locked ? current : writeLayer(current, id, { hidden: !properties.hidden }, local ? route : undefined))}>
        {properties.hidden ? <EyeOff size={13}/> : <Eye size={13}/>}
      </button>
    </div>
  }

  const authored = pageLayers.filter(layer => /^(desktop|copy|source|surface)\./.test(layer.id))
  const authoredTree = new Map<string, CanvasLayer[]>()
  const authoredIds = new Set(authored.map(layer => layer.id))
  for (const layer of authored) {
    const parent = !layer.destination && !layer.id.startsWith('copy.') && authoredIds.has(layer.parent ?? '') ? layer.parent! : ''
    authoredTree.set(parent, [...authoredTree.get(parent) ?? [], layer])
  }
  function branch(parent = '', depth = 1): ReactNode {
    return authoredTree.get(parent)?.map(layer => {
      const children = authoredTree.has(layer.id)
      return <div key={layer.id}>{treeRow(layer.id, depth, children)}
        {children && (expanded.includes(layer.id) || search || ancestors.some(item => item.id === layer.id && item !== activeLayer))
          && branch(layer.id, Math.min(depth + 1, 7))}</div>
    })
  }

  const currentPage = routes.find(entry => entry.path === routePath(route))
  const title = currentPage?.label ?? 'Chat'
  const originLink = `https://github.com/lumesky-nox/elnox-lab/blob/${baseline}/${navSource}`
  return <div className="studio-shell">
    <header className="studio-toolbar">
      <div className="wordmark"><span className="brand-emblem"><Layers size={18}/></span><span>elnox <b>UI Studio</b></span></div>
      <div className="toolbar-divider"/>
      <button className="project-select" title="Open design" onClick={openProjects}><FolderOpen size={15}/><span>{design.name}</span><ChevronRight size={13}/></button>
      <div className="mode-switch" aria-label="Editor mode">
        <button type="button" aria-pressed={mode === 'edit'} onClick={() => setMode('edit')}><MousePointer2 size={15}/> Edit</button>
        <button type="button" aria-pressed={mode === 'preview'} onClick={() => setMode('preview')}><Play size={14}/> Preview</button>
      </div>
      <div className="toolbar-actions">
        <IconButton label="Undo" disabled={!history.past.length} onClick={() => handleCommand('undo')}><Undo2 size={17}/></IconButton>
        <IconButton label="Redo" disabled={!history.future.length} onClick={() => handleCommand('redo')}><Redo2 size={17}/></IconButton>
        <span className="toolbar-divider"/>
        <IconButton label="Version history" disabled={!stored} onClick={() => setDialog('history')}><HistoryIcon size={17}/></IconButton>
        <button className="toolbar-text" type="button" onClick={() => { setSaveName(''); setDialog('save-as') }}>Save as</button>
        <button className="toolbar-text" type="button" onClick={() => setDialog('export')}><ArrowDownToLine size={15}/> Export</button>
        <button className="primary-button" type="button" onClick={() => void persist()} disabled={!stored || busy}><Save size={15}/>{busy ? 'Saving…' : 'Save'}</button>
      </div>
    </header>
    <div className="studio-workspace">
      <aside className="left-panel">
        <label className="page-selector"><span>Page</span><select aria-label="Page" value={currentPage?.path ?? '/'} onChange={event => navigate(event.target.value)}>
          {routes.map(row => <option key={row.id} value={row.path}>{row.label}</option>)}</select></label>
        <div className="panel-tabs" role="tablist" aria-label="Left panel">
          {(['layers','assets','showcase'] as const).map(panel => <button role="tab" key={panel} aria-selected={left === panel} onClick={() => setPanel(panel)}>
            {panel[0].toUpperCase() + panel.slice(1)}</button>)}
        </div>
        <div className="left-scroll">
          {left === 'layers' && <>
            <div className="layer-tools">
              <IconButton label="Move up" onClick={() => shiftRow(-1)}><ArrowUp size={14}/></IconButton>
              <IconButton label="Move down" onClick={() => shiftRow(1)}><ArrowDown size={14}/></IconButton>
              <IconButton label="Duplicate visual layer" onClick={duplicate}><Copy size={14}/></IconButton>
              <IconButton label={activeLayer?.text ? "Delete selected text" : "Remove visual layer"} onClick={() => { if (!deleteText()) removeVisual() }}><X size={14}/></IconButton>
              <select aria-label="Add visual component" value="" onChange={event => {
                if (event.target.value) newVisual(event.target.value as VisualLayer['kind'])
              }}><option value="">Add layer</option>{['text','badge','card','divider','empty','loading','panel'].map(kind => <option key={kind}>{kind}</option>)}</select>
            </div>
            <label className="search-box"><Search size={14}/><input aria-label="Search layers" placeholder="Search layers" value={search} onChange={event => setSearch(event.target.value)}/></label>
            {!prototype && selected.length === 1 && <div className="selection-tools">
              <button onClick={() => setMode('edit')}>Edit Element</button>
              {pageDestination && <button onClick={() => openForEditing(pageDestination)}>Open Page for Editing</button>}
            </div>}
            {ancestors.length > 0 && <nav className="selection-tools" aria-label="Selection breadcrumbs">
              {ancestors.map(layer => <button type="button" key={layer.id} data-layer-id={layer.id} aria-current={layer === activeLayer ? 'true' : undefined}
                onClick={() => pick(layer.id)}>{layer.label}</button>)}
            </nav>}
            <div className="tree-group">
              <div className="tree-group-title"><Layers size={13}/> Application</div>
              <div className="tree-subtitle">Sidebar navigation</div>
              {design.order.map(id => <div key={id}>{treeRow(id, 1, true)}
                {expanded.includes(id) && <>{treeRow(`${id}.icon`, 2)}{treeRow(`${id}.label`, 2)}</>}</div>)}
              <div className="tree-subtitle">Workspace</div>
              {canvasLayers.filter(row => row.id.startsWith('app.')).map(row => treeRow(row.id, 1))}
              <div className="tree-subtitle">Overlays</div>
              {canvasLayers.filter(row => row.id.startsWith('overlay.')).map(row => treeRow(row.id, 1))}
              {routePath(route) === '/settings' && <><div className="tree-subtitle">Settings navigation</div>
                {settingsNavigation.map(item => <div key={item.id}>{treeRow(item.id, 1, true)}
                  {expanded.includes(item.id) && <>{treeRow(`${item.id}.icon`, 2)}{treeRow(`${item.id}.label`, 2)}</>}</div>)}</>}
              {!prototype && authored.length > 0 && <>
                <div className="tree-subtitle">Rendered page</div>{branch()}
              </>}
              {design.visuals.length > 0 && <><div className="tree-subtitle">Visual layers</div>
                {design.visuals.map(row => treeRow(row.id, row.group ? 2 : 1))}</>}
            </div>
            {selected.length > 1 && <div className="selection-tools">
              <button onClick={() => groupVisuals()}>Group</button><button onClick={() => groupVisuals(true)}>Ungroup</button>
              <button onClick={() => distribute('x', true)}>Align left</button><button onClick={() => distribute('y', true)}>Align top</button>
              <button onClick={() => distribute('x')}>Distribute X</button><button onClick={() => distribute('y')}>Distribute Y</button>
            </div>}
          </>}
          {left === 'assets' && <Library assets={design.assets} onApply={applyIcon} onError={message => notify(message, true)}
            onUpload={icon => { change(current => ({ ...current, assets: { ...current.assets, [`asset-${crypto.randomUUID()}`]: icon } })); notify('SVG added to this design.') }}/>}
          {left === 'showcase' && <section className="showcase">
            <div className="panel-heading">Audited features <span>{audit.features.length}</span></div>
            <label className="search-box"><Search size={14}/><input aria-label="Search showcase" placeholder="Search features or states" value={search} onChange={event => setSearch(event.target.value)}/></label>
            <label className="state-choose">Fixture state<select aria-label="Showcase state" value={scene}
              onChange={event => setScene(event.target.value as Scene)}>{Object.entries(fixtureOptions).map(([id, value]) =>
                <option value={id} key={id} disabled={!prototype && id !== 'empty' && id !== 'populated'}>{value}</option>)}</select></label>
            {(search ? audit.features.filter(row => `${row.label} ${row.route} ${row.states}`.toLowerCase().includes(search.toLowerCase())) : audit.features).map(row => {
              const destination = prototype ? routes.find(item => item.path === row.route)?.path : showcaseDestination(row.route, row.label)
              const availability = fixtureStatus(row, destination)
              return <details className="catalog-item" key={row.id}><summary>{row.label}<small>{availability}</small></summary>
                <p>{row.states}</p><code>{row.source}</code>{destination && !['Electron only', 'External account', 'Unsupported'].includes(availability) &&
                  <button onClick={() => openForEditing(destination)}>{prototype ? 'Open fixture route' : 'Open Page for Editing'}</button>}</details>
            })}
            <div className="panel-heading">State inventory <span>{audit.states.reduce((total, row) => total + row.variants.length, 0)}</span></div>
            {audit.states.filter(row => !search || `${row.label} ${row.variants.join(' ')}`.toLowerCase().includes(search.toLowerCase())).map(row => {
              const ready = prototype ? [] : availableStates(row.id, row.variants)
              return <details className="catalog-item" key={row.id}>
                <summary>{row.label}<small>{ready.length ? `${ready.length} of ${row.variants.length} previewable` : prototype && fixtures.has(row.id) ? 'Prototype only' : 'No direct preview'}</small></summary>
                <p>{row.variants.join(' · ')}</p>
                {ready.map(({ state, route, scene }) => <button key={state} onClick={() => {
                  if (scene) setScene(scene)
                  openForEditing(route)
                }}>{state}</button>)}
              </details>
            })}
          </section>}
        </div>
      </aside>
      <main className="canvas-workspace">
        <div className="canvas-bar">
          <div className="canvas-title"><Monitor size={15}/><strong>{title}</strong><span>{prototype ? 'Prototype fixture' : 'Pinned Desktop · fixture data'}</span></div>
          <div className="canvas-actions">
            {!prototype && <select aria-label="Preview backend" value={showLiveStatus ? 'live' : 'fixture'} onChange={event => setShowLiveStatus(event.target.value === 'live')}>
              <option value="fixture">Fixture Preview</option><option value="live">Live Desktop Preview</option>
            </select>}
            <select aria-label="Fixture state" value={scene} onChange={event => setScene(event.target.value as Scene)}>
              {Object.entries(fixtureOptions).map(([id, value]) => <option value={id} key={id} disabled={!prototype && id !== 'empty' && id !== 'populated'}>{value}</option>)}</select>
            <select aria-label="Window size" value={size} onChange={event => setSize(event.target.value as keyof typeof sizes)}>
              {Object.keys(sizes).map(preset => <option key={preset}>{preset}</option>)}</select>
            <select aria-label="Canvas zoom" value={zoom} onChange={event => setZoom(event.target.value as 'fit' | 'actual')}>
              <option value="fit">Fit to screen</option><option value="actual">100%</option>
            </select>
            <IconButton label="Fullscreen canvas" onClick={() => {
              if (document.fullscreenElement) void document.exitFullscreen()
              else void frameArea.current?.requestFullscreen().catch(() => notify('Fullscreen is unavailable in this host.', true))
            }}><PanelTop size={15}/></IconButton>
            <select aria-label="Platform preview" value={platform} title={prototype ? undefined : 'Switching platforms restarts the disposable preview.'} onChange={event => setPlatform(event.target.value as FrameState['platform'])}>
              <option value="windows">Windows</option><option value="macos">macOS</option><option value="linux">Linux</option></select>
            <IconButton label={theme === 'light' ? 'Dark canvas theme' : 'Light canvas theme'} onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}>
              {theme === 'light' ? <Moon size={15}/> : <Sun size={15}/>}</IconButton>
          </div>
        </div>
        <div ref={frameArea} className={`canvas-area ${zoom === 'actual' ? 'actual-size' : ''}`}>
          {showLiveStatus && <section className="preview-admission" aria-label="Live Desktop Preview status">
            <h2>Live Desktop Preview is gated</h2>
            <p>Windows needs the inherited renderer admitted to the ownership-bound gateway and preload. The verified Windows window probe currently uses the restricted renderer contract.</p>
            <button type="button" onClick={() => setShowLiveStatus(false)}>Return to Fixture Preview</button>
          </section>}
          <div className="canvas-frame" hidden={showLiveStatus} style={{ width: width * scale, height: height * scale }}>
            <iframe title="Inherited Desktop preview" src={prototype ? './canvas.html' : `/__desktop/index.html?studio-platform=${platform}`} ref={frame} onLoad={publishFrame}
              style={{ width, height, transform: `scale(${scale})` }} />
          </div>
        </div>
        <div className="canvas-status">
          <span><i data-dirty={dirty || undefined}/>{dirty ? 'Unsaved changes' : stored ? stored.revisions.at(-1)!.number === 0 ? 'Original template' : 'Saved local design' : 'Loading design'}{stored ? ` · Rev ${stored.revisions.at(-1)!.number}` : ''}</span>
          <span className={error ? 'status-error' : ''} role={error ? 'alert' : 'status'}>{error || status}</span>
          {desktopLayout && !showLiveStatus && <span data-layout-revision={desktopLayout.revision} title="Inherited Desktop layout settings">
            {desktopLayout.editing ? 'Editing Desktop layout' : `Desktop layout · ${desktopLayout.preset}`}</span>}
          <label><input type="checkbox" checked={snapping} onChange={event => setSnapping(event.target.checked)}/> Snap</label>
          <span>{width} × {height} · {Math.round(fit * 100)}%</span>
        </div>
      </main>
      <Inspector design={design} ids={selected} route={route} renderedLabel={activeLayer?.label} text={activeLayer?.text} layer={activeLayer} canEditIcon={Boolean(iconTarget(selected[0] ?? ''))} local={local} setLocal={setLocal} onEdit={editSelected}
        onReset={() => change(current => selected.reduce((result, id) => resetLayer(result, id, local ? route : undefined), current))}
        onTokens={tokens => change(current => ({ ...current, tokens: { ...current.tokens, ...tokens } }))}
        onChooseIcon={() => setPanel('assets')} onPosition={position}/>
    </div>
    <dialog ref={dialogRef} className="studio-dialog" onClose={() => setDialog(null)} aria-label={dialog === 'history' ? 'Version history' : 'Design actions'}>
      <header><h2>{dialog === 'history' ? 'Version history' : dialog === 'save-as' ? 'Save as' : dialog === 'projects' ? 'Open design' : 'Export design'}</h2>
        <IconButton label="Close dialog" onClick={() => setDialog(null)}><X size={17}/></IconButton></header>
      {dialog === 'save-as' && <form onSubmit={event => { event.preventDefault(); if (saveName.trim()) void persist(saveName.trim()) }}>
        <label className="form-label">Design name<input autoFocus required maxLength={80} value={saveName} onChange={event => setSaveName(event.target.value)}/></label>
        <button type="submit" className="primary-button" disabled={busy}>Save copy</button>
      </form>}
      {dialog === 'history' && <div className="history-list">
        {[...(stored?.revisions ?? [])].reverse().map(revision => <button key={revision.number} onClick={() => {
          change(() => revision.design); setDialog(null); notify(`Revision ${revision.number} restored to the editor.`)
        }}><strong>{revision.name}</strong><span>Rev {revision.number}{revision.time ? ` · ${new Date(revision.time).toLocaleString()}` : ''}</span></button>)}
        <form onSubmit={event => {
          event.preventDefault()
          if (revisionName.trim()) void persist(undefined, revisionName.trim())
        }}><label className="form-label">Revision name<input maxLength={80} value={revisionName} onChange={event => setRevisionName(event.target.value)} /></label>
          <button type="submit" disabled={busy || !revisionName.trim()}>Save named revision</button></form>
        <button onClick={() => { change(current => initialDesign(current.name)); setDialog(null); notify('Original template restored to the editor.') }}>
          <strong>{baselineName}</strong><span>Restore layout and presentation</span></button>
      </div>}
      {dialog === 'projects' && <div className="history-list">{projects.map(project => <button key={project.id}
        onClick={async () => {
          try { await load(project.id, true); setDialog(null) } catch (error) { notify((error as Error).message, true) }
        }}><strong>{project.name}</strong><span>Revision {project.number}</span></button>)}</div>}
      {dialog === 'export' && <div className="export-actions">
        <p>Download a portable design. Source patches include supported shared edits on inherited components, including layout, icons and text. Preview-only changes are listed by the exporter.</p>
        <button className="primary-button" onClick={() => saveFile('elnox-design.json', design)}><ArrowDownToLine size={15}/> Download design JSON</button>
        {recoveryCopy && <button onClick={() => saveFile('elnox-recovery-draft.json', recoveryCopy)}>Download older recovery draft</button>}
        <button onClick={() => importInput.current?.click()}>Import a design file</button>
        <button onClick={() => { change(current => ({ ...current, pageLayers: { ...current.pageLayers, [route]: {} } })); setDialog(null); notify('Page overrides reset.') }}>Reset this page’s overrides</button>
        <a target="_blank" rel="noreferrer" href={originLink}>Inspect inherited navigation source ↗</a>
      </div>}
    </dialog>
    <input type="file" accept="application/json,.json" ref={importInput} hidden aria-label="Import design file"
      onChange={async event => {
        const file = event.currentTarget.files?.[0]
        event.currentTarget.value = ''
        if (!file) return
        try {
          if (file.size > 1024 * 1024) throw new Error('Choose a design smaller than 1 MiB.')
          const imported = parseDesign(JSON.parse(await file.text()))
          change(() => imported); setDialog(null); notify('Design imported. Save to persist it.')
        } catch { notify('Invalid or unsupported design file.', true) }
      }}/>
  </div>
}

createRoot(document.getElementById('root')!).render(<Studio />)
