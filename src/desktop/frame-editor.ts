import { layerFor, maxLayerText } from '../design.ts'
import { canvasLayers, editorControl, navById } from '../registry.ts'
import { fonts, shadows } from '../studio/presentation.ts'
import type { CanvasLayer, FrameState, Mode } from '../studio/protocol.ts'
import { $layoutTree, $activePresetId } from 'studio:layout-store'
import { $layoutEditMode } from 'studio:layout-edit-mode'
import { notifySessionsChanged } from 'studio:live-sync'
import { onTextLayers, textLayers } from './copy-bindings'
import { setFixtureScene } from './fixture-api'
import { surfaceRules, surfaceSelector } from './surface-style'
import { readFrame, sendFrame, setFrame } from './frame-state'
import { desktopRoute, routePath, settingsNavDestination, tabDestination } from './routes'

const layerSelector = '[data-studio-layer],[data-studio-source]'
const idOf = (node: Element | null | undefined) => node?.getAttribute('data-studio-layer') ?? node?.getAttribute('data-studio-source') ?? undefined
const sourceId = (id: string) => /^(source|surface)\./.test(id)
const locate = (id: string) => Array.from(document.querySelectorAll(surfaceSelector(id)))
  .find(node => node.getClientRects().length) ?? null
const staticLayers = [
  ['[data-composer-target="main"]', 'app.workspace'],
  ['[data-slot="composer-root"]', 'app.composer'],
  ['[data-overlay-surface]', 'overlay.surface'],
  ['[data-overlay-surface] h1', 'overlay.heading'],
  ['[data-sonner-toast]', 'overlay.toast']
]
function mark(node: HTMLElement | SVGElement, id: string) {
  if (!node.dataset.studioLayer) node.dataset.studioLayer = id
}

function fingerprint(value: string) {
  let number = 2166136261
  for (const character of value) number = Math.imul(number ^ character.charCodeAt(0), 16777619)
  return (number >>> 0).toString(36)
}

function scan(route: string): CanvasLayer[] {
  for (const [selector, id] of staticLayers) {
    const node = Array.from(document.querySelectorAll<HTMLElement>(selector)).find(item => item.getClientRects().length)
    if (node) mark(node, id)
  }
  for (const node of document.querySelectorAll<HTMLElement>('button[data-studio-layer^="nav."],button[data-studio-layer^="setting."]')) {
    const id = node.dataset.studioLayer
    const icon = node.querySelector<HTMLElement | SVGElement>('svg,.codicon')
    const label = node.querySelector<HTMLElement>('[data-tour^="sidebar-nav-"],span.truncate')
    if (icon && !icon.closest(`[data-studio-layer="${id}.icon"]`)) mark(icon, `${id}.icon`)
    if (label) mark(label, `${id}.label`)
  }
  const nodes = document.querySelectorAll<HTMLElement>('h1,h2,h3,[role="tab"],[role="dialog"],button,[data-tour^="field-"],' + layerSelector)
  const duplicates = new Map<string, number>()
  for (const node of nodes) {
    const id = idOf(node)
    if (id && node.getClientRects().length) duplicates.set(id, (duplicates.get(id) ?? 0) + 1)
  }
  const entries: CanvasLayer[] = Array.from(textLayers(), ([id, text]) => ({ id, label: text.original, text, kind: 'text' }))
  const byId = new Map(entries.map(entry => [entry.id, entry]))
  const seen = new Set(byId.keys())
  const counts = new Map<string, number>()
  for (const node of nodes) {
    if (!node.getClientRects().length || getComputedStyle(node).visibility === 'hidden' || node.closest('#studio-editor-tools,#studio-design-visuals')) continue
    let id = idOf(node)
    const role = node.getAttribute('role')
    const marker = node.getAttribute('data-tour')
    const field = marker?.startsWith('field-')
      ? (id ? textLayers().get(id + '.label')?.original : undefined) ?? node.querySelector('span.min-w-0')?.textContent ?? marker.slice(6)
      : undefined
    const kind = role === 'dialog' || /^H[1-3]$/.test(node.tagName) ? 'section' : 'control'
    const title = sourceId(id ?? '') && !node.matches('button,a,[role=tab],h1,h2,h3,h4,p,label,span,summary')
      ? node.getAttribute('data-slot') ?? node.tagName.toLowerCase() : undefined
    const name = (editorControl(id ?? '')?.label ?? canvasLayers.find(layer => layer.id === id)?.label ??
      node.getAttribute('aria-label') ?? node.getAttribute('title') ?? field ?? title ?? node.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 110) || (id ? node.tagName.toLowerCase() : '')
    if (!name) continue
    if (!id || id.startsWith('desktop.')) {
      const key = [routePath(route), node.tagName, role, marker ?? name].join(':')
      const count = counts.get(key) ?? 0
      counts.set(key, count + 1)
      id = `desktop.${fingerprint(key)}-${count}`
      node.dataset.studioLayer = id
    }
    const contentHost = /\.(label|icon)$/.test(id) ? node.parentElement?.closest(surfaceSelector(id.slice(0, id.lastIndexOf('.')))) : null
    const parent = idOf(contentHost ?? node.parentElement?.closest(layerSelector))
    const authored = sourceId(id)
    const metadata = { parent: parent === id ? undefined : parent, tag: node.tagName.toLowerCase(),
      source: authored, instances: duplicates.get(id) ?? 1 }
    if (seen.has(id)) {
      const entry = byId.get(id)
      if (entry && !entry.tag) Object.assign(entry, metadata)
      continue
    }
    seen.add(id)
    let destination = editorControl(id)?.route ?? (node.closest('[data-tour="page-tabs"]') ? tabDestination(route, name) : undefined)
    if (!destination && node.closest('[data-tour="overlay-nav"]')) {
      destination = settingsNavDestination(route, marker)
    }
    if (!destination) {
      if (name === 'Open settings') destination = '/settings'
      if (name.startsWith('Manage profiles')) destination = '/profiles'
      if (name === 'Agent activity') destination = '/agents'
    }
    const entry: CanvasLayer = { id, label: id.endsWith('.icon') ? 'Icon' : name, kind, destination, ...metadata }
    entries.push(entry)
    byId.set(id, entry)
  }
  return entries
}

function styles(state: FrameState) {
  const ids = new Set([...Object.keys(state.design.layers), ...Object.keys(state.design.pageLayers[routePath(state.route)] ?? {})])
  const declarations: string[] = []
  for (const id of ids) {
    const edit = layerFor(state.design, id, state.route)
    declarations.push(...surfaceRules(surfaceSelector(id), edit, state.mode === 'edit'))
  }
  const { accent, surface, text, radius, font, duration, spacing, shadow } = state.design.tokens
  const tokens = [
    accent && `--primary:${accent};--theme-primary:${accent}`,
    surface && `--background:${surface};--theme-background-seed:${surface}`,
    text && `--foreground:${text};--theme-foreground:${text}`,
    radius !== undefined && `--radius:${radius}px`,
    font && `font-family:${fonts[font]}`
  ].filter(Boolean)
  if (tokens.length) declarations.push(`:root{${tokens.join(';')}}`)
  if (duration !== undefined) declarations.push(`body *{transition-duration:${duration}ms!important}`)
  if (spacing !== undefined) declarations.push(`[data-studio-layer="app.workspace"]{gap:${spacing}px}`)
  if (shadow) declarations.push(`[data-overlay-surface]{box-shadow:${shadows[shadow]}!important}`)
  return declarations.join('\n')
}

const currentRoute = () => desktopRoute(location.hash.slice(1) || '/') ?? '/'
function findLayer(event: Event) {
  if (!(event.target instanceof Element)) return null
  const icon = event.target.closest('[data-studio-layer$=".icon"]')
  const layer = icon ?? event.target.closest(layerSelector)
  if (!(event instanceof MouseEvent) || !event.altKey || !layer) return layer
  const id = idOf(layer)
  if (id && /\.(icon|label)$/.test(id)) {
    const host = layer.parentElement?.closest(surfaceSelector(id.slice(0, id.lastIndexOf('.'))))
    if (host) return host
  }
  const field = layer.closest('[data-studio-layer^="surface.field-"]')
  if (field && field !== layer) return field
  return layer.parentElement?.closest(layerSelector) ?? layer
}

export function installFrameEditor(setTheme: (theme: FrameState['theme']) => void) {
  if (window.parent === window) return
  const style = document.createElement('style')
  const tools = document.createElement('div')
  tools.id = 'studio-editor-tools'
  const selection = document.createElement('div')
  selection.hidden = true
  selection.style.cssText = 'position:fixed;z-index:2147483646;pointer-events:none;outline:1px solid #36a879;'
  const handle = document.createElement('span')
  handle.style.cssText = 'position:absolute;bottom:-4px;right:-4px;width:8px;height:8px;background:#36a879;pointer-events:auto;cursor:nwse-resize;'
  selection.append(handle)
  tools.append(selection)
  const dragStyle = document.createElement('style')
  const menu = document.createElement('div')
  menu.setAttribute('role', 'menu')
  menu.setAttribute('aria-label', 'Canvas layer actions')
  menu.hidden = true
  menu.style.cssText = 'position:fixed;z-index:2147483647;min-width:142px;padding:4px;background:var(--background);color:var(--foreground);border:1px solid var(--border);border-radius:6px;'
  for (const [label, command] of [['Select parent', 'parent'], ['Reset appearance', 'reset'], ['Hide layer', 'hide'], ['Remove from layout', 'remove']] as const) {
    const button = document.createElement('button')
    button.type = 'button'
    button.textContent = label
    button.setAttribute('role', 'menuitem')
    button.style.cssText = 'display:block;width:100%;padding:4px 6px;text-align:left;'
    button.addEventListener('click', () => {
      menu.hidden = true
      if (menu.dataset.id) sendFrame({ type: 'layer-command', command, id: menu.dataset.id })
    })
    menu.append(button)
  }
  tools.append(menu)
  const inline = document.createElement('textarea')
  inline.setAttribute('aria-label', 'Edit canvas text')
  inline.maxLength = maxLayerText
  inline.hidden = true
  inline.style.cssText = 'position:fixed;z-index:2147483647;min-height:36px;min-width:160px;resize:vertical;background:var(--background);color:var(--foreground);border:2px solid #36a879;padding:4px;'
  tools.append(inline)
  let inlineLayer: { id: string; initial: string } | undefined
  function stopInline(save: boolean) {
    const draft = inlineLayer
    inlineLayer = undefined
    inline.hidden = true
    if (draft && save && inline.value !== draft.initial) sendFrame({ type: 'text', id: draft.id, value: inline.value })
  }
  inline.addEventListener('blur', () => stopInline(true))
  const overlays = document.createElement('div')
  overlays.id = 'studio-design-visuals'
  overlays.style.pointerEvents = 'none'
  let editEvents: AbortController | undefined
  let announced = currentRoute()
  let sent = ''
  let scheduled = false
  let overlayKey = ''
  let layoutKey = ''
  let suppressClick = false
  let drag: { id: string; x: number; y: number; bounds: DOMRect; resize: boolean; visual?: { x: number; y: number } } | undefined

  function paint() {
    scheduled = false
    const state = readFrame()
    if (!state) return
    const route = currentRoute()
    if (route !== announced) {
      announced = route
      sendFrame({ type: 'route-changed', route })
    }
    const layout = { preset: $activePresetId.get(), editing: $layoutEditMode.get(), revision: fingerprint(JSON.stringify($layoutTree.get())) }
    const snapshot = JSON.stringify(layout)
    if (snapshot !== layoutKey) {
      layoutKey = snapshot
      sendFrame({ type: 'desktop-layout', ...layout })
    }
    const layers = scan(route)
    const serialized = JSON.stringify([route, layers])
    if (serialized !== sent) {
      sent = serialized
      sendFrame({ type: 'layers', route, layers })
    }
    if (state.mode !== 'edit' || !tools.isConnected) return
    const element = state.selected.length === 1
      ? locate(state.selected[0]) : null
    const box = element?.getBoundingClientRect()
    const visible = Boolean(box?.width && box.height)
    selection.hidden = !visible
    handle.hidden = layerFor(state.design, state.selected[0], state.route).locked ?? false
    if (box && visible) Object.assign(selection.style, { left: box.left + 'px', top: box.top + 'px', width: box.width + 'px', height: box.height + 'px' })
  }

  function schedule() {
    if (scheduled) return
    scheduled = true
    requestAnimationFrame(paint)
  }

  function visuals(state: FrameState) {
    const next = JSON.stringify([state.design.visuals, state.mode])
    if (next === overlayKey) return
    overlayKey = next
    overlays.replaceChildren(...state.design.visuals.map(visual => {
      const element = document.createElement('div')
      element.dataset.studioLayer = visual.id
      element.dataset.studioVisual = visual.kind
      element.textContent = visual.kind === 'divider' ? '' : visual.label
      element.style.cssText = `position:fixed;z-index:1000;top:${visual.y}px;left:${visual.x}px;color:var(--foreground);pointer-events:${state.mode === 'edit' ? 'auto' : 'none'};`
      if (visual.kind === 'divider') element.style.cssText += 'width:140px;border-top:1px solid currentColor;'
      else if (visual.kind !== 'text') element.style.cssText += 'padding:6px 10px;border:1px solid var(--border);border-radius:6px;background:var(--card);'
      return element
    }))
  }

  function applyInteractionMode(mode: Mode) {
    if (mode === 'edit') {
      if (editEvents || !overlays.isConnected) return
      editEvents = new AbortController()
      selection.hidden = true
      document.body.append(tools)
      listenForEdits(editEvents.signal)
    } else if (editEvents) {
      editEvents.abort()
      editEvents = undefined
      drag = undefined
      dragStyle.textContent = ''
      menu.hidden = true
      stopInline(false)
      tools.remove()
    }
  }

  addEventListener('message', event => {
    if (event.origin !== location.origin || event.source !== window.parent || event.data?.type !== 'frame') return
    const state = event.data.value as FrameState
    const route = desktopRoute(state.route)
    if (!route) return
    const previous = readFrame()
    if (state.mode === 'edit' && previous?.route !== state.route) stopInline(false)
    setFrame(state)
    applyInteractionMode(state.mode)
    // Only an explicit Studio command can write the route. Observations from
    // the inherited router may come back during a second click or back/forward.
    if (previous?.navigationRequest !== state.navigationRequest && currentRoute() !== route) {
      location.hash = route
    }
    if (previous?.scene !== state.scene) {
      setFixtureScene(state.scene)
      if (previous) notifySessionsChanged()
    }
    if (previous?.theme !== state.theme) setTheme(state.theme)
    const nextStyle = styles(state)
    if (style.textContent !== nextStyle) style.textContent = nextStyle
    visuals(state)
    schedule()
  })

  onTextLayers(schedule)
  $layoutTree.listen(schedule)
  $activePresetId.listen(schedule)
  $layoutEditMode.listen(schedule)
  addEventListener('hashchange', schedule)
  addEventListener('popstate', schedule)
  addEventListener('resize', schedule)
  for (const name of ['pushState', 'replaceState'] as const) {
    const original = history[name].bind(history)
    history[name] = (data: unknown, unused: string, url?: string | URL | null) => { original(data, unused, url); schedule() }
  }
  function listenForEdits(signal: AbortSignal) {
    addEventListener('scroll', schedule, { capture: true, passive: true, signal })
    document.addEventListener('click', event => {
      if (readFrame()?.mode !== 'edit' || event.target === inline || (event.target instanceof Node && menu.contains(event.target))) return
      menu.hidden = true
      event.preventDefault()
      event.stopImmediatePropagation()
      if (suppressClick) { suppressClick = false; return }
      const id = idOf(findLayer(event))
      if (id) sendFrame({ type: 'select', id, multi: event.shiftKey || event.ctrlKey || event.metaKey })
    }, { capture: true, signal })
    document.addEventListener('dblclick', event => {
      const state = readFrame()
      const element = findLayer(event)
      const id = idOf(element)
      const text = id ? textLayers().get(id) : undefined
      if (state?.mode !== 'edit' || !element || !id || !text) return
      const edit = layerFor(state.design, id, state.route)
      if (edit.locked) return
      event.preventDefault()
      event.stopImmediatePropagation()
      const row = id.endsWith('.label') ? layerFor(state.design, id.slice(0, -6), state.route) : {}
      const box = element.getBoundingClientRect()
      const font = getComputedStyle(element)
      const width = Math.min(Math.max(160, box.width), innerWidth - 12)
      Object.assign(inline.style, { left: Math.max(0, Math.min(box.left, innerWidth - width - 4)) + 'px',
        top: Math.max(0, Math.min(box.top, innerHeight - 58)) + 'px', width: width + 'px',
        fontFamily: font.fontFamily, fontSize: font.fontSize, fontWeight: font.fontWeight })
      inline.value = edit.label ?? row.label ?? text.original
      inlineLayer = { id, initial: inline.value }
      inline.hidden = false
      inline.focus()
      inline.select()
    }, { capture: true, signal })
    document.addEventListener('pointerdown', event => {
      const state = readFrame()
      if (!state || state.mode !== 'edit' || event.button !== 0 || event.target === inline || (event.target instanceof Node && menu.contains(event.target))) return
      if (event.target instanceof HTMLElement && event.target.closest('input,textarea,select,[contenteditable="true"]')) event.preventDefault()
      const resize = event.target === handle
      const element = resize ? locate(state.selected[0]) : findLayer(event)
      const id = idOf(element)
      if (!element || !id || layerFor(state.design, id, state.route).locked) return
      const visual = state.design.visuals.find(item => item.id === id)
      suppressClick = false
      drag = { id, x: event.clientX, y: event.clientY, bounds: element.getBoundingClientRect(), resize, visual }
      event.preventDefault()
      event.stopImmediatePropagation()
      window.focus()
    }, { capture: true, signal })
    document.addEventListener('contextmenu', event => {
      const id = idOf(findLayer(event))
      if (!id || event.target === inline) return
      event.preventDefault()
      event.stopImmediatePropagation()
      sendFrame({ type: 'select', id })
      menu.dataset.id = id
      menu.hidden = false
      menu.style.left = Math.min(event.clientX, innerWidth - menu.offsetWidth - 4) + 'px'
      menu.style.top = Math.min(event.clientY, innerHeight - menu.offsetHeight - 4) + 'px'
      menu.querySelector('button')?.focus()
    }, { capture: true, signal })
    addEventListener('pointermove', event => {
      const state = readFrame()
      if (!state || !drag || event.altKey) return
      const dx = event.clientX - drag.x
      const dy = event.clientY - drag.y
      if (Math.hypot(dx, dy) < 5 && !dragStyle.textContent) return
      const edit = layerFor(state.design, drag.id, state.route)
      dragStyle.textContent = surfaceRules(surfaceSelector(drag.id), drag.resize ? {
        style: { width: Math.max(0, drag.bounds.width + dx), height: Math.max(0, drag.bounds.height + dy) }
      } : { x: (edit.x ?? 0) + dx, y: (edit.y ?? 0) + dy }).join('\n')
      schedule()
    }, { signal })
    addEventListener('pointercancel', () => { drag = undefined; dragStyle.textContent = ''; schedule() }, { signal })
    addEventListener('pointerup', event => {
      const state = readFrame()
      const start = drag
      drag = undefined
      dragStyle.textContent = ''
      schedule()
      if (!start || state?.mode !== 'edit') return
      const dx = event.clientX - start.x
      const dy = event.clientY - start.y
      if (Math.hypot(dx, dy) < 5) return
      suppressClick = true
      if (!state.selected.includes(start.id)) sendFrame({ type: 'select', id: start.id })
      const bound = (value: number) => Math.max(0, Math.min(1600, Math.round(value)))
      const snap = (value: number) => state.snapping ? Math.round(value / 8) * 8 : Math.round(value)
      if (start.resize) {
        sendFrame({ type: 'resize', id: start.id, width: bound(snap(start.bounds.width + dx)), height: bound(snap(start.bounds.height + dy)) })
      } else if (start.visual) {
        sendFrame({ type: 'position', id: start.id, x: snap(start.visual.x + dx), y: snap(start.visual.y + dy) })
      } else if (navById.has(start.id) && event.altKey) {
        const row = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>('button[data-studio-layer^="nav."]')
        const target = row?.dataset.studioLayer
        if (row && target) {
          const rect = row.getBoundingClientRect()
          sendFrame({ type: 'reorder', source: start.id, target, after: event.clientY > rect.top + rect.height / 2 })
        }
      } else {
        const edit = layerFor(state.design, start.id, state.route)
        const clamp = (value: number, start: number, length: number, space: number) =>
          Math.max(16 - start - length, Math.min(space - 16 - start, snap(value)))
        const x = edit.x ?? 0
        const y = edit.y ?? 0
        sendFrame({ type: 'position', id: start.id,
          x: x + clamp(dx, start.bounds.left, start.bounds.width, innerWidth),
          y: y + clamp(dy, start.bounds.top, start.bounds.height, innerHeight) })
      }
    }, { signal })
    addEventListener('keydown', event => {
      const state = readFrame()
      if (state?.mode !== 'edit') return
      const key = event.key.toLowerCase()
      const mod = event.metaKey || event.ctrlKey
      if (event.target === inline) {
        event.stopImmediatePropagation()
        if (key === 'escape' || (mod && key === 'enter')) {
          event.preventDefault()
          stopInline(key !== 'escape')
        }
        return
      }
      if (key === 'escape') {
        event.preventDefault()
        event.stopImmediatePropagation()
        if (!menu.hidden) menu.hidden = true
        else sendFrame({ type: 'clear-selection' })
        return
      }
      const writing = event.target instanceof HTMLElement && (event.target.isContentEditable || ['INPUT','TEXTAREA','SELECT'].includes(event.target.tagName))
      if (!writing && (key === 'delete' || key === 'backspace') && state.selected.some(id => textLayers().has(id))) {
        event.preventDefault()
        event.stopImmediatePropagation()
        sendFrame({ type: 'delete-text' })
        return
      }
      const vectors: Record<string, [number, number]> = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] }
      if (!writing && !mod && menu.hidden && state.selected.length && vectors[key]) {
        event.preventDefault()
        event.stopImmediatePropagation()
        const [dx, dy] = vectors[key]
        const distance = event.shiftKey ? 8 : 1
        sendFrame({ type: 'nudge', dx: dx * distance, dy: dy * distance })
        return
      }
      if (!writing && menu.hidden && (key === 'delete' || key === 'backspace') && state.selected[0]) {
        event.preventDefault()
        event.stopImmediatePropagation()
        sendFrame({ type: 'layer-command', command: 'remove', id: state.selected[0] })
        return
      }
      const command = mod && key === 's' ? 'save' :
        mod && key === 'y' && !writing ? 'redo' :
        mod && key === 'z' && !writing ? event.shiftKey ? 'redo' : 'undo' : undefined
      if (!command) return
      event.preventDefault()
      event.stopImmediatePropagation()
      sendFrame({ type: 'shortcut', command })
    }, { capture: true, signal })
  }

  function start() {
    document.head.append(style, dragStyle)
    document.body.append(overlays)
    applyInteractionMode(readFrame()?.mode ?? 'preview')
    const observer = new MutationObserver(mutations => {
      if (mutations.some(mutation => !tools.contains(mutation.target) && !overlays.contains(mutation.target) && mutation.target !== style)) schedule()
    })
    observer.observe(document.body, { childList: true, subtree: true, characterData: true })
    sendFrame({ type: 'ready' })
    schedule()
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true })
  else start()
}
