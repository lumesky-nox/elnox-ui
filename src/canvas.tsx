import { useEffect, useRef, useState } from 'react'
import type { CSSProperties, MouseEvent, PointerEvent } from 'react'
import { createRoot } from 'react-dom/client'
import { SidebarMenu, SidebarMenuButton, SidebarMenuItem } from '@/components/ui/sidebar'
import { Codicon } from '@/components/ui/codicon'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { OverlayView } from '@/app/overlays/overlay-view'
import { navRowClass, activeNavRowClass } from '@/navigation-classes'
import { cn } from '@/lib/utils'
import { initialDesign, layerFor } from './design.ts'
import { navById } from './registry.ts'
import routes from './routes.json'
import { SvgIcon } from './studio/icons.tsx'
import { presentation, fonts, shadows } from './studio/presentation.ts'
import type { FrameEvent, FrameState } from './studio/protocol.ts'
import './canvas.css'

const send = (message: FrameEvent) => window.parent.postMessage(message, location.origin)
const overlayRoutes = new Set(['/settings', '/profiles', '/agents', '/cron', '/starmap', '/command-center', '/session-import', '/webhooks'])
const samplePages: Record<string, { description: string; tabs: string[]; rows: string[][] }> = {
  '/capabilities': { description: 'Manage the skills, plugins and tools available to this profile.', tabs: ['Skills', 'Plugins', 'Connectors', 'Toolsets'], rows: [
    ['Research notes', 'Summarize a source and record citations.'], ['Document review', 'Inspect a document and surface gaps.'], ['Workspace tools', 'Browse files in the selected project.']
  ] },
  '/messaging': { description: 'Messaging connections for the current profile.', tabs: ['Platforms', 'Status'], rows: [['Telegram', 'Unconfigured'], ['Discord', 'Unconfigured'], ['Slack', 'Unconfigured']] },
  '/artifacts': { description: 'Files and previews created in your conversations.', tabs: ['All artifacts', 'Files'], rows: [['Design notes.md', 'Markdown · Fixture'], ['Project outline.txt', 'Text · Fixture']] },
  '/inbox': { description: 'Results from scheduled work and connected conversations.', tabs: ['All', 'Unread'], rows: [['Weekly reading list', 'New scheduled result'], ['Workspace brief', 'Read']] },
  '/settings': { description: 'Configure the current Desktop workspace.', tabs: ['Model', 'Appearance', 'Workspace', 'Safety', 'Memory & context'], rows: [['Interface mode', 'Advanced'], ['Theme', 'System'], ['Tool Call Display', 'Product']] },
  '/profiles': { description: 'Switch between separate agent profiles.', tabs: ['Profiles'], rows: [['Fenko', 'Home profile'], ['scout', 'Research'], ['echo', 'Coding'], ['null', 'Planning']] },
  '/agents': { description: 'Activity associated with the current conversation.', tabs: ['Activity'], rows: [['Read design brief', 'Complete'], ['Review source references', 'Queued']] },
  '/cron': { description: 'Scheduled jobs for the selected profile.', tabs: ['Jobs', 'History'], rows: [['Weekly reading list', 'Paused · no delivery'], ['Review notes', 'Monday · fixture']] },
  '/starmap': { description: 'Memory graph availability.', tabs: [], rows: [] },
  '/command-center': { description: 'Inspect session and gateway status.', tabs: ['Sessions', 'System', 'Usage'], rows: [['Preview workspace', 'Ready'], ['Fixture conversation', 'Available']] },
  '/webhooks': { description: 'Webhook configuration for the current gateway.', tabs: [], rows: [] },
  '/session-import': { description: 'Review available conversation imports.', tabs: [], rows: [] }
}

function FixturePage({ route }: { route: string }) {
  const page = samplePages[route]
  const [tab, setTab] = useState(page.tabs[0])
  const [selected, choose] = useState('')
  const title = routes.find(item => item.path === route)?.label ?? route
  return <section className="fixture-page" aria-label={title}>
    <header><h1>{title}</h1><p>{page.description}</p></header>
    {page.tabs.length > 0 && <div className="fixture-tabs" role="tablist">
      {page.tabs.map(value => <Button key={value} role="tab" variant={tab === value ? 'secondary' : 'ghost'}
        aria-selected={tab === value} onClick={() => { setTab(value); choose('') }}>{value}</Button>)}
    </div>}
    {page.rows.length > 0 && (!page.tabs.length || tab === page.tabs[0])
      ? <div className="fixture-list">{page.rows.map(([name, detail]) => <Button key={name} variant="outline"
        aria-pressed={selected === name} onClick={() => choose(name)} className="fixture-row">
        <span><strong>{name}</strong><small>{detail}</small></span><Codicon name="chevron-right" />
      </Button>)}</div>
      : <div className="fixture-empty"><Codicon name="folder" size={26} /><strong>No fixture records</strong>
        <span>This view has no seeded data.</span></div>}
    {selected && <p className="fixture-selection" role="status">{selected} selected in the preview.</p>}
  </section>
}

function Canvas() {
  const [frame, setFrame] = useState<FrameState>({
    design: initialDesign(), route: '/', mode: 'edit', selected: [], scene: 'empty', theme: 'light', platform: 'windows', snapping: true
  })
  const [draft, setDraft] = useState('')
  const [lastMessage, setLastMessage] = useState('')
  const [response, setResponse] = useState('')
  const [modelOpen, setModelOpen] = useState(false)
  const [model, setModel] = useState('mock-model')
  const [toast, setToast] = useState('')
  const [dropTarget, setDropTarget] = useState('')
  const root = useRef<HTMLDivElement>(null)
  const drag = useRef<{ id: string; x: number; y: number; width: number; height: number; operation: 'resize' | 'move'; pointer: number; active: boolean } | null>(null)
  const suppressClick = useRef(false)

  useEffect(() => {
    const receive = (event: MessageEvent) => {
      if (event.origin === location.origin && event.source === window.parent && event.data?.type === 'frame') setFrame(event.data.value)
    }
    addEventListener('message', receive)
    send({ type: 'ready' })
    return () => removeEventListener('message', receive)
  }, [])

  useEffect(() => {
    const shortcuts = (event: KeyboardEvent) => {
      const accelerator = event.ctrlKey || event.metaKey
      const command = accelerator && event.key.toLowerCase() === 's' ? 'save'
        : accelerator && event.key.toLowerCase() === 'z' ? event.shiftKey ? 'redo' : 'undo'
        : event.key === 'Escape' && frame.mode === 'preview' && !overlayRoutes.has(frame.route) ? 'edit' : null
      if (command) {
        event.preventDefault()
        send({ type: 'shortcut', command })
      }
    }
    addEventListener('keydown', shortcuts)
    return () => removeEventListener('keydown', shortcuts)
  }, [frame.mode, frame.route])

  const { design, route, selected, mode, scene, snapping } = frame
  const overrides = (id: string) => layerFor(design, id, route)
  const interactive = mode === 'preview'
  const select = (id: string, multi = false) => send({ type: 'select', id, multi })
  const go = (path: string) => send({ type: 'route', route: path })
  const snap = (n: number) => Math.round(n / (snapping ? 4 : 1)) * (snapping ? 4 : 1)
  const layerElement = (event: { target: EventTarget | null }) =>
    event.target instanceof Element ? event.target.closest<HTMLElement>('[data-layer]') : null
  const stateFor = (id: string) => ({ 'data-selected': !interactive && selected.includes(id) ? 'true' : undefined })

  function pointerStart(event: PointerEvent<HTMLDivElement>) {
    if (interactive || event.button !== 0) return
    const element = layerElement(event)
    if (!element) return
    event.preventDefault()
    event.stopPropagation()
    const inner = element.dataset.layer!
    const id = event.altKey ? inner : inner.replace(/\.(label|icon)$/, '')
    if (event.ctrlKey || event.metaKey || event.shiftKey) { select(id, true); return }
    select(id)
    if (overrides(id).locked || !navById.has(id) && !id.startsWith('visual.')) return
    const handle = event.target instanceof Element && event.target.closest('[data-resize]')
    const box = root.current?.querySelector<HTMLElement>(`[data-measure="${id}"]`)?.getBoundingClientRect() ?? element.getBoundingClientRect()
    drag.current = { id, x: event.clientX, y: event.clientY, width: box.width, height: box.height, pointer: event.pointerId,
      operation: handle ? 'resize' : 'move', active: false }
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  function pointerMove(event: PointerEvent<HTMLDivElement>) {
    const start = drag.current
    if (!start || Math.hypot(event.clientX - start.x, event.clientY - start.y) < 5 && !start.active) return
    start.active = true
    if (start.operation === 'move' && navById.has(start.id)) {
      setDropTarget(document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>('[data-nav]')?.dataset.nav ?? '')
    }
  }

  function pointerEnd(event: PointerEvent<HTMLDivElement>) {
    const start = drag.current
    drag.current = null
    setDropTarget('')
    if (!start?.active) return
    suppressClick.current = true
    const dx = event.clientX - start.x
    const dy = event.clientY - start.y
    if (start.operation === 'resize') {
      send({ type: 'resize', id: start.id, width: Math.min(1600, Math.max(16, snap(start.width + dx))),
        height: Math.min(1600, Math.max(16, snap(start.height + dy))) })
    } else if (start.id.startsWith('visual.')) {
      const visual = design.visuals.find(item => item.id === start.id)
      if (visual) send({ type: 'position', id: start.id, x: snap(visual.x + dx), y: snap(visual.y + dy) })
    } else {
      const target = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>('[data-nav]')
      if (!target) send({ type: 'notice', message: 'Navigation rows can move within the sidebar.' })
      else if (target.dataset.nav !== start.id) {
        const box = target.getBoundingClientRect()
        send({ type: 'reorder', source: start.id, target: target.dataset.nav!, after: event.clientY > box.top + box.height / 2 })
      }
    }
  }

  function onClickCapture(event: MouseEvent) {
    if (interactive) return
    event.preventDefault()
    event.stopPropagation()
    const element = layerElement(event)
    if (!suppressClick.current && event.detail === 0 && element) select(element.dataset.layer!)
    suppressClick.current = false
  }

  function handle(id: string) {
    return !interactive && selected.includes(id) && !overrides(id).locked
      ? <span className="resize-handle" data-resize="" data-layer={id} aria-hidden /> : null
  }

  const tokens = design.tokens
  const tokenStyle = {
    '--fixture-accent': tokens.accent, '--fixture-surface': tokens.surface, '--fixture-text': tokens.text,
    '--fixture-radius': tokens.radius === undefined ? undefined : `${tokens.radius}px`,
    '--fixture-gap': tokens.spacing === undefined ? undefined : `${tokens.spacing}px`,
    '--fixture-duration': tokens.duration === undefined ? undefined : `${tokens.duration}ms`,
    '--fixture-shadow': tokens.shadow ? shadows[tokens.shadow] : undefined,
    fontFamily: tokens.font ? fonts[tokens.font] : undefined
  } as CSSProperties

  const layoutPage = !overlayRoutes.has(route) && samplePages[route]
  const visibleMessage = lastMessage || scene !== 'empty' && 'Outline the design review for this week.'
  const visibleResponse = response || (scene === 'populated' ? 'Start with the Desktop navigation, then review the settings overlay and captured conversation states.' : '')

  return <div ref={root} className={cn('desktop-frame', frame.theme === 'dark' && 'dark', !interactive && 'editing')}
    style={tokenStyle} onPointerDownCapture={pointerStart} onPointerMove={pointerMove} onPointerUp={pointerEnd}
    onPointerCancel={() => { drag.current = null; setDropTarget('') }} onClickCapture={onClickCapture}
    onDoubleClickCapture={event => { const layer = layerElement(event); if (!interactive && layer) select(layer.dataset.layer!) }}>
    <header className="desktop-titlebar">
      <span className="desktop-brand"><Codicon name="layout" /> Hermes</span>
      <div className="desktop-window-controls" aria-hidden>
        {frame.platform === 'macos' ? <span className="traffic-lights"><i/><i/><i/></span>
          : <><Codicon name="chrome-minimize" /><Codicon name="chrome-maximize" /><Codicon name="chrome-close" /></>}
      </div>
    </header>
    <div className="desktop-body">
      <aside className="desktop-sidebar">
        <SidebarMenu className="desktop-nav" aria-label="Desktop navigation">
          {design.order.map(id => {
            const item = navById.get(id)!
            const edit = overrides(id)
            const iconEdit = overrides(`${id}.icon`)
            const labelEdit = overrides(`${id}.label`)
            const active = route === item.route && id !== 'nav.new-session'
            const display = edit.display ?? 'both'
            const iconStyle: CSSProperties = {
              width: edit.iconWidth ?? tokens.iconSize ?? 16, height: edit.iconHeight ?? tokens.iconSize ?? 16,
              color: edit.iconColor, opacity: edit.iconOpacity, padding: edit.iconPadding, margin: edit.iconMargin,
              transform: edit.iconRotation ? `rotate(${edit.iconRotation}deg)` : undefined,
              ...presentation(iconEdit.style)
            }
            if (edit.hidden && interactive) return null
            return <SidebarMenuItem key={id} data-nav={id} data-layer={id} data-measure={id}
              data-drop={dropTarget === id || undefined} data-ghost={edit.hidden || undefined} {...stateFor(id)}>
              <SidebarMenuButton type="button" className={cn(navRowClass, active && activeNavRowClass, 'fixture-nav-row')}
                style={presentation(edit.style)} isActive={active} aria-current={active ? 'page' : undefined}
                aria-label={item.label} title={item.label} onClick={() => go(item.route)}
                data-action={item.action}>
                {display !== 'text' && !iconEdit.hidden && <span className="nav-icon" style={iconStyle}
                  data-layer={`${id}.icon`} {...stateFor(`${id}.icon`)}>
                  {edit.icon ? <SvgIcon icon={edit.icon.asset} strokeWidth={edit.iconStroke} /> : <Codicon name={item.icon} size={edit.iconWidth ?? tokens.iconSize ?? 16} />}
                </span>}
                {display !== 'icon' && !labelEdit.hidden && <span className="min-w-0 truncate" data-tip-arrow-only=""
                  style={presentation(labelEdit.style)} data-layer={`${id}.label`} data-tour={`sidebar-nav-${id.slice(4)}`}
                  {...stateFor(`${id}.label`)}>{labelEdit.label ?? edit.label ?? item.label}</span>}
              </SidebarMenuButton>
              {handle(id)}
            </SidebarMenuItem>
          })}
        </SidebarMenu>
        <div className="sidebar-sessions">
          <Input aria-label="Search sessions" placeholder="Search sessions…" disabled={scene === 'offline'} />
          <div className="session-heading">Sessions</div>
          {scene === 'empty' ? <span className="no-sessions">No conversations yet.</span>
            : <Button variant="ghost" onClick={() => go('/')}><Codicon name="comment-discussion" /> Design review</Button>}
        </div>
        <div className="profile-rail" aria-label="Fixture profiles">
          {['Fenko', 'scout', 'echo', 'null'].map((name, idx) => <button type="button" title={name} aria-label={name} key={name}
            onClick={() => go('/profiles')} className={`profile-dot dot-${idx}`}>{name.at(0)?.toUpperCase()}</button>)}
        </div>
      </aside>
      <main className="desktop-workspace" data-layer="app.workspace" style={presentation(overrides('app.workspace').style)}
        {...stateFor('app.workspace')} data-ghost={overrides('app.workspace').hidden || undefined}>
        {(!interactive || !overrides('app.workspace').hidden) && (layoutPage ? <FixturePage key={route} route={route} /> : <>
          <div className="desktop-tab"><Codicon name="comment-discussion" /><span>{scene === 'empty' ? 'New session' : 'Design review'}</span></div>
          <div className="chat-scroll">
            {!visibleMessage ? <div className="chat-empty"><Codicon name="sparkle" size={34} /><h1>Hermes Agent</h1><p>What’s on your mind?</p></div>
              : <div className="messages"><p className="user-message">{visibleMessage}</p>
                {scene === 'streaming' && !response ? <p role="status">Drafting the review…</p> : <p>{visibleResponse}</p>}
                {scene === 'approval' && <div className="approval-card">
                  <strong>Review requested</strong><p>Preview request to inspect the sample project.</p>
                  <Button variant="outline" onClick={() => setToast('Fixture request declined')}>Decline</Button>
                  <Button onClick={() => setToast('Fixture request acknowledged')}>Acknowledge</Button>
                </div>}
                {scene === 'error' && <p role="alert">The preview connection could not be reached.</p>}
              </div>}
          </div>
          {(!interactive || !overrides('app.composer').hidden) && <form className="fixture-composer" data-layer="app.composer"
            {...stateFor('app.composer')} style={presentation(overrides('app.composer').style)} onSubmit={event => {
              event.preventDefault()
              if (draft.trim()) { setLastMessage(draft.trim()); setDraft(''); setResponse('This scripted reply is part of the browser showcase.') }
            }}>
            <textarea aria-label="Message Hermes" value={draft} onChange={event => setDraft(event.currentTarget.value)}
              placeholder="What’s on your mind?" disabled={scene === 'offline'} />
            <div className="composer-bar">
              <Button type="button" variant="ghost" onClick={() => setModelOpen(!modelOpen)}><Codicon name="symbol-method" /> {model}</Button>
              {modelOpen && <div className="model-popover" aria-label="Model selector">{['mock-model', 'mock-alternate'].map(value =>
                <Button key={value} variant="ghost" type="button" onClick={() => { setModel(value); setModelOpen(false) }}>{value}</Button>)}</div>}
              <Button type="submit" size="icon-sm" aria-label="Send message" disabled={!draft.trim() || scene === 'offline'}>
                <Codicon name="arrow-up" />
              </Button>
            </div>
          </form>}
        </>)}
      </main>
    </div>
    <footer className="desktop-status">
      <span><i className={scene === 'offline' || scene === 'error' ? 'offline' : ''}/>{scene === 'offline' || scene === 'error' ? 'Disconnected' : 'Gateway ready'}</span>
      <Button variant="ghost" size="xs" onClick={() => go('/agents')}><Codicon name="organization"/> Agents</Button>
      <Button variant="ghost" size="xs" onClick={() => go('/settings')}><Codicon name="gear"/> Settings</Button>
    </footer>
    {overlayRoutes.has(route) && (!interactive || !overrides('overlay.surface').hidden) &&
      <OverlayView onClose={() => go('/')} closeLabel="Close Desktop overlay" rootClassName="fixture-overlay-card">
        <div className="overlay-edit-surface" data-layer="overlay.surface" {...stateFor('overlay.surface')}
          style={presentation(overrides('overlay.surface').style)}>
          <div className="overlay-edit-heading" data-layer="overlay.heading" {...stateFor('overlay.heading')}
            style={presentation(overrides('overlay.heading').style)}>
            {overrides('overlay.heading').label ?? 'Workspace'}
          </div>
          <FixturePage key={route} route={route}/>
        </div>
      </OverlayView>}
    {(toast || scene === 'error') && (!interactive || !overrides('overlay.toast').hidden) &&
      <div className="fixture-toast" data-layer="overlay.toast" role="status" {...stateFor('overlay.toast')}
        style={presentation(overrides('overlay.toast').style)}>{overrides('overlay.toast').label ?? (toast || 'Connection unavailable')}
        <Button variant="ghost" size="icon-xs" aria-label="Dismiss notification" onClick={() => setToast('')}><Codicon name="close" /></Button>
      </div>}
    {design.visuals.map(item => {
      const override = overrides(item.id)
      if (interactive && override.hidden) return null
      return <div key={item.id} className={`visual-layer visual-${item.kind}`} data-layer={item.id} data-measure={item.id}
        data-ghost={override.hidden || undefined} {...stateFor(item.id)}
        style={{ left: item.x, top: item.y, ...presentation(override.style) }}>
        {item.kind !== 'divider' && (override.label ?? item.label)}
        {handle(item.id)}
      </div>
    })}
  </div>
}
createRoot(document.getElementById('root')!).render(<Canvas />)
