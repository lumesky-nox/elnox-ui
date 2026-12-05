import { BROWSER_BRIDGE_STUBS } from 'studio:browser-stubs'
import { $pendingModeApply } from 'studio:theme-request'
import { installFrameEditor } from './frame-editor'
import { catalogEntries, demoMessages, demoSession, fixtureDirectory, fixtureHomeProfile, fixtureRest, fixtureRpc } from './fixture-api'
import type { FixtureRpcParams } from './fixture-api'

const platform = new URLSearchParams(location.search).get('studio-platform')
const platformLabels = { windows: 'Win32', macos: 'MacIntel', linux: 'Linux x86_64' }
if (window.parent !== window && (platform === 'windows' || platform === 'macos' || platform === 'linux')) {
  // Only renderer glyphs and platform-conditioned layout are exercised here.
  Object.defineProperty(navigator, 'platform', { value: platformLabels[platform] })
}

const disconnect = () => undefined
const subscribe = () => disconnect
const unavailable = async () => ({ ok: false, supported: false, error: 'Unavailable in the Studio fixture.' })
const bridgeProfile = { profile: fixtureHomeProfile }
const windowState = { nativeOverlayWidth: 0, isFullscreen: false, isMaximized: false, windowButtonPosition: null }
const config = { mode: 'local', profile: null, envOverride: false, remoteUrl: '', remoteTokenSet: false }
const connection = (profile = fixtureHomeProfile) => ({
  ...windowState, mode: 'local', connectionId: 'local', source: 'local', profile, token: '',
  baseUrl: location.origin, wsUrl: `${location.protocol === 'https:' ? 'wss:' : 'ws:'}//${location.host}/__desktop/fixture-gateway`, logs: []
})

class FixtureSocket extends EventTarget {
  static readonly CONNECTING = 0
  static readonly OPEN = 1
  static readonly CLOSING = 2
  static readonly CLOSED = 3
  readyState = FixtureSocket.CONNECTING
  binaryType = 'blob'
  readonly bufferedAmount = 0
  private turnTimers: ReturnType<typeof setTimeout>[] = []
  constructor(readonly url: string) {
    super()
    setTimeout(() => {
      if (this.readyState !== FixtureSocket.CONNECTING) return
      if (url !== connection().wsUrl) {
        this.dispatchEvent(new Event('error'))
        this.close()
        return
      }
      this.readyState = FixtureSocket.OPEN
      this.dispatchEvent(new Event('open'))
      this.deliver({ method: 'event', params: { type: 'gateway.ready', payload: { replay_epoch: 'studio', change_events: false } } })
      setTimeout(() => this.deliver({ method: 'event', params: { type: 'setup.ready', payload: {
        provider_configured: true, inference_provider: 'custom', free_tier_account: false, free_tier_route: false,
        has_identity: false, other_providers: true, finished_at: 1
      } } }), 100)
    })
  }
  private deliver(frame: Record<string, unknown>) {
    queueMicrotask(() => {
      if (this.readyState === FixtureSocket.OPEN) this.dispatchEvent(new MessageEvent('message', { data: JSON.stringify({ jsonrpc: '2.0', ...frame }) }))
    })
  }
  send(raw: string) {
    if (this.readyState !== FixtureSocket.OPEN) return
    const request = JSON.parse(raw) as { id?: unknown; method?: string; params?: FixtureRpcParams }
    if (request.id === undefined || typeof request.method !== 'string') return
    if (request.method === 'prompt.submit' && request.params?.session_id === demoSession.id && typeof request.params.text === 'string') {
      this.deliver({ id: request.id, result: { ok: true, status: 'accepted' } })
      this.reply(request.params.text)
      return
    }
    if (['prompt.cancel', 'session.interrupt'].includes(request.method) && request.params?.session_id === demoSession.id) {
      this.stopTurn()
      this.emitTurn('message.complete', { text: '', status: 'interrupted' })
      this.deliver({ id: request.id, result: { ok: true } })
      return
    }
    const result = fixtureRpc(request.method, request.params)
    this.deliver(result === undefined
      ? { id: request.id, error: { code: -32601, message: 'Studio fixture does not provide this method.' } }
      : { id: request.id, result })
  }
  private emitTurn(type: string, payload: Record<string, unknown>) {
    this.deliver({ method: 'event', params: { type, session_id: demoSession.id, payload } })
  }
  private stopTurn() {
    this.turnTimers.forEach(clearTimeout)
    this.turnTimers = []
  }
  private reply(prompt: string) {
    this.stopTurn()
    const parts = ['This is a Studio fixture reply. ', 'The inherited Desktop renders it in the conversation.']
    demoMessages.push({ id: demoMessages.length + 1, role: 'user', content: prompt, timestamp: demoSession.updated_at })
    this.emitTurn('message.start', {})
    this.turnTimers = parts.map((part, index) => setTimeout(() => this.emitTurn('message.delta', { text: part }), 180 * (index + 1)))
    this.turnTimers.push(setTimeout(() => {
      const text = parts.join('')
      demoMessages.push({ id: demoMessages.length + 1, role: 'assistant', content: text, timestamp: demoSession.updated_at })
      this.emitTurn('message.complete', { text, status: 'done' })
      this.turnTimers = []
    }, 620))
  }
  close() {
    if (this.readyState === FixtureSocket.CLOSED) return
    this.stopTurn()
    this.readyState = FixtureSocket.CLOSED
    this.dispatchEvent(new CloseEvent('close', { code: 1000 }))
  }
}

// Keep all renderer host calls inside the canvas. Optional native capabilities
// are absent, and gated operations have no filesystem, credential or OS bridge.
Object.assign(window, {
  fetch: async (input: RequestInfo | URL, options?: RequestInit) => {
    const url = input instanceof Request ? input.url : String(input)
    const method = options?.method ?? (input instanceof Request ? input.method : 'GET')
    const catalog = 'https://nousresearch.github.io/hermes-agent/docs/api/'
    const kind = url === catalog + 'skills.json' ? 'skills' : url === catalog + 'plugins.json' ? 'plugins' : undefined
    if (kind && method === 'GET') return Response.json(catalogEntries[kind])
    throw new TypeError('Network requests are unavailable in the Studio fixture.')
  },
  WebSocket: FixtureSocket,
  hermesDesktop: {
    ...BROWSER_BRIDGE_STUBS,
    getConnection: async (profile?: string) => connection(profile),
    getConnectionFor: async ({ profile }: { profile?: string }) => connection(profile),
    getGatewayWsUrl: async () => connection().wsUrl,
    getGatewayWsUrlFor: async () => connection().wsUrl,
    getConnectionConfig: async () => config,
    getWindowState: async () => windowState,
    getRemoteDisplayReason: async () => null,
    getBootProgress: async () => ({ phase: 'ready', progress: 100, running: false, error: null, message: 'Studio fixture', timestamp: Date.now() }),
    getBootstrapState: async () => ({ active: false, bundled: false, completedAt: 1, error: null, log: [], manifest: null, stages: {} }),
    api: async (request: Parameters<typeof fixtureRest>[0]) => structuredClone(fixtureRest(request)),
    profile: {
      get: async () => bridgeProfile,
      getDefault: async () => ({ connectionId: null, profile: bridgeProfile.profile }),
      remember: async (name: string) => { bridgeProfile.profile = name; return bridgeProfile },
      setDefault: async (value: { profile: string }) => { bridgeProfile.profile = value.profile; return value }
    },
    windowControls: { custom: false },
    onBootProgress: subscribe, onBootstrapEvent: subscribe, onBackendExit: subscribe,
    onWindowStateChanged: subscribe, onAppFocus: subscribe, onNewSession: subscribe,
    getSyncStatus: async () => null,
    getVersion: async () => '0.23.6',
    getRecentLogs: async () => ({ lines: [], path: '' }),
    getPathForFile: () => '',
    readDir: async (path: string) => fixtureDirectory(path),
    gitRoot: async () => null,
    openExternal: unavailable,
    revealLogs: unavailable,
    cloud: { status: async () => ({ signedIn: false }), discover: async () => ({ agents: [] }), login: unavailable },
    updates: { check: unavailable, apply: unavailable, onProgress: subscribe },
    updateHold: { recheck: unavailable, startAnyway: unavailable, quit: unavailable },
    sanitizeWorkspaceCwd: async (cwd?: string) => ({ cwd: cwd || '/studio/project', sanitized: false }),
    preview: { openTab: unavailable }
  }
})

installFrameEditor(theme => $pendingModeApply.set(theme))
