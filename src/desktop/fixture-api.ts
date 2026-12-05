import { demoSessionRoute } from './routes'

export interface DesktopRequest {
  path: string
  method?: string
  profile?: string | null
  connectionId?: string | null
  body?: unknown
}

const epoch = 1_780_228_800
const model = { provider: 'custom', default: 'studio-model', base_url: '' }
const defaultConfig = {
  model, agent: { max_turns: 90 }, display: { show_reasoning: true, language: 'en' },
  terminal: { cwd: '/studio/project', backend: 'local' }, onboarding: { run: false },
  approvals: { mode: 'manual' },
  memory: { memory_enabled: true, user_profile_enabled: true, memory_char_limit: 2200, user_char_limit: 1400, provider: '' },
  context: { engine: 'default' },
  compression: { enabled: true, threshold: 0.85, target_ratio: 0.25, protect_last_n: 20 }
}
let config: Record<string, unknown> = structuredClone(defaultConfig)
const fields = {
  'memory.memory_enabled': { type: 'boolean' },
  'memory.user_profile_enabled': { type: 'boolean' },
  'memory.memory_char_limit': { type: 'number' },
  'memory.user_char_limit': { type: 'number' },
  'memory.provider': { type: 'select', options: [''] },
  'context.engine': { type: 'select', options: ['default'] },
  'compression.enabled': { type: 'boolean' },
  'compression.threshold': { type: 'number' },
  'compression.target_ratio': { type: 'number' },
  'compression.protect_last_n': { type: 'number' }
} as const
export let fixtureScene = 'empty'
export const setFixtureScene = (value: string) => { fixtureScene = value }
export const fixtureHomeProfile = 'fenko'
const fixtureWorkspace = '/studio/project'
export function fixtureDirectory(path: string) {
  if (path !== fixtureWorkspace) return { entries: [], error: 'This directory is outside the synthetic workspace.' }
  return { entries: [{ name: 'Studio README.md', path: fixtureWorkspace + '/Studio README.md', isDirectory: false }] }
}
const profiles = [
  { name: fixtureHomeProfile, display_name: 'Fenko', path: '/studio/fenko', is_active: true, is_default: true, description: 'Home assistant' },
  { name: 'scout', path: '/studio/scout', is_active: false, is_default: false, description: 'Research' },
  { name: 'echo', path: '/studio/echo', is_active: false, is_default: false, description: 'Coding and debugging' },
  { name: 'null', path: '/studio/null', is_active: false, is_default: false, description: 'Reasoning and planning' }
]
const skills = [
  { name: 'research', category: 'research', description: 'Collect and compare source references.', enabled: true, source: 'builtin', path: '/studio/skills/research/SKILL.md' },
  { name: 'document-review', category: 'productivity', description: 'Review an outline for gaps and unclear language.', enabled: true, source: 'builtin', path: '/studio/skills/document-review/SKILL.md' },
  { name: 'project-notes', category: 'development', description: 'Organize implementation notes in a workspace.', enabled: false, source: 'builtin', path: '/studio/skills/project-notes/SKILL.md' }
]
const plugins = [
  { name: 'kanban', id: 'kanban', description: 'Collaborative task board for agent work.', version: '1.0.0', source: 'bundled', kind: 'standalone', enabled: false, installed: true, status: 'disabled' },
  { name: 'studio-review', id: 'studio-review', description: 'Sample review workflow integration.', version: '1.0.0', source: 'user', key: 'studio-review', kind: 'standalone', enabled: true, installed: true, status: 'enabled' }
]
const toolsets = [
  { name: 'file', label: 'Files', description: 'Read and edit workspace files.', enabled: true, available: true, tools: ['read_file', 'write_file'] },
  { name: 'web', label: 'Web', description: 'Search public material and read documents.', enabled: false, available: true, tools: ['web_search'] }
]
const foreignSessions = [
  { id: 'studio-import-codex', source: 'codex', label: 'Codex', title: 'Review the project outline', cwd: '/studio/project',
    mtime: epoch, turn_count: 2, excerpt: 'Read the outline and suggest a shorter introduction.' },
  { id: 'studio-import-claude', source: 'claude', label: 'Claude Code', title: 'Draft release notes', cwd: '/studio/notes',
    mtime: epoch - 86400, turn_count: 2, excerpt: 'Summarize the changes in the next draft.' }
]
const foreignMessages = {
  'studio-import-codex': 'Keep the introduction to two paragraphs and explain the review scope first.',
  'studio-import-claude': 'The draft release notes cover setup, UI changes and verification.'
}
const jobs = [
  { id: 'studio-weekly', name: 'Weekly reading list', description: 'Summarize this week’s reading notes.', prompt: 'Collect the weekly reading notes.',
    schedule: { kind: 'cron', expr: '0 9 * * 1', display: 'Mondays at 9:00' }, schedule_display: 'Mondays at 9:00',
    schedule_text: '0 9 * * 1', enabled: false, state: 'paused', profile: fixtureHomeProfile, deliver: 'local', skills: [], next_run_at: null,
    last_run_at: null, last_status: null, last_error: null, created_at: '2026-06-01T09:00:00Z' }
]
export const demoSession = {
  id: demoSessionRoute.slice(1), title: 'Design review', source: 'desktop', profile: fixtureHomeProfile,
  started_at: epoch, updated_at: epoch + 120, last_active: epoch + 120, message_count: 2,
  preview: 'Review the Desktop layout.', model: 'studio-model', cwd: '/studio/project', ended_at: null
}
export const catalogEntries = {
  skills: skills.map(skill => ({ ...skill, identifier: skill.name, source: 'official' })),
  plugins: plugins.map(plugin => ({ ...plugin, identifier: plugin.id, tier: 'official', category: 'productivity' }))
}
export const demoMessages: { id: number; role: 'user' | 'assistant'; content: string; timestamp: number }[] = [
  { id: 1, role: 'user', content: 'What should we review first?', timestamp: epoch },
  { id: 2, role: 'assistant', content: 'Start with the sidebar and Settings. Then review the Skills and Plugins pages together.', timestamp: epoch + 1 }
]

export function fixtureRest(request: DesktopRequest): unknown {
  const url = new URL(request.path, 'http://studio.invalid')
  if (url.origin !== 'http://studio.invalid' || !url.pathname.startsWith('/api/')) throw new Error('Studio fixture refuses external REST requests.')
  const path = url.pathname
  const method = (request.method ?? 'GET').toUpperCase()
  if (method !== 'GET') {
    if (path === '/api/config' && method === 'PUT' && request.body && typeof request.body === 'object' && 'config' in request.body) {
      const incoming = request.body.config
      if (incoming && typeof incoming === 'object' && !Array.isArray(incoming)) {
        config = { ...config, ...incoming }
        return { ok: true }
      }
    }
    if (path === '/api/skills/toggle' && request.body && typeof request.body === 'object' && 'name' in request.body && 'enabled' in request.body) {
      const skill = skills.find(row => row.name === (request.body as { name: string }).name)
      if (skill) { skill.enabled = Boolean(request.body.enabled); return { ok: true, name: skill.name, enabled: skill.enabled } }
    }
    throw new Error('This operation is unavailable in the Studio fixture.')
  }

  if (path === '/api/status') return {
    status: 'ok', ready: true, gateway_running: true, version: '0.23.6', hermes_version: '0.23.6',
    profile: request.profile || fixtureHomeProfile, active_profile: request.profile || fixtureHomeProfile,
    model: model.default, provider: model.provider, configured: true, hermes_home: '/studio/fenko',
    cwd: '/studio/project', config_path: '/studio/fenko/config.yaml', tools: [], platforms: {}
  }
  if (path === '/api/fs/default-cwd') return { cwd: fixtureWorkspace }
  if (path === '/api/fs/git-root' && url.searchParams.get('path') === fixtureWorkspace) return { root: null }
  if (path === '/api/fs/list') return fixtureDirectory(url.searchParams.get('path') ?? '')
  if (path === '/api/config') return config
  if (path === '/api/config/defaults') return defaultConfig
  if (path === '/api/config/schema') return { fields }
  if (path === '/api/profiles/sessions/sidebar') {
    const sessions = fixtureScene === 'empty' ? [] : [demoSession]
    const blank = { sessions: [], total: 0, has_more: false }
    return { recents: { sessions, total: sessions.length, has_more: false }, cron: blank, messaging: blank }
  }
  if (path === '/api/profiles') return { profiles, active: 'default', active_profile: fixtureHomeProfile, default: 'default' }
  if (/^\/api\/profiles\/[^/]+\/soul$/.test(path)) return { content: '# Assistant\nUse the local Studio fixture.', exists: true, path: '/studio/SOUL.md' }
  if (path === '/api/skills') return skills
  if (path === '/api/skills/content') return { content: '# Fixture skill\nA sample document for inspecting the inherited Skills interface.', name: url.searchParams.get('name'), path: '/studio/SKILL.md' }
  if (path === '/api/skills/hub/official') return { skills: [] }
  if (path === '/api/skills/hub/sources') return { sources: [] }
  if (path === '/api/skills/hub/updates') return { updates: [] }
  if (path === '/api/plugins' || path === '/api/plugins/installed') return { plugins }
  if (path === '/api/tools/toolsets') return toolsets
  if (/^\/api\/tools\/toolsets\/[^/]+\/config$/.test(path)) return { tools: [], fields: [] }
  if (path === '/api/tools/terminal/backends') return { active: 'local', backends: [{ name: 'local', available: true }] }
  if (path === '/api/cron/jobs') return jobs
  if (path.endsWith('/runs') && path.startsWith('/api/cron/jobs/')) return { runs: [], total: 0 }
  if (path.startsWith('/api/cron/jobs/')) return jobs[0]
  if (path === '/api/cron/blueprints') return { blueprints: [] }
  if (path === '/api/cron/delivery-targets') return { targets: [] }
  if (path === '/api/sessions' || path === '/api/profiles/sessions') {
    const sessions = fixtureScene === 'empty' || url.searchParams.get('source') === 'cron' ? [] : [demoSession]
    return { sessions, total: sessions.length, has_more: false, offset: 0 }
  }
  if (/^\/api\/sessions\/[^/]+(?:\/messages|\/transcript)?$/.test(path)) return { session: demoSession, messages: demoMessages, total: 2, has_more: false }
  if (path.startsWith('/api/sessions/') || path === '/api/inbox') return { sessions: [], items: [], count: 0, total: 0 }
  if (path === '/api/env') return {}
  if (path === '/api/providers/custom-endpoints') return { endpoints: [] }
  if (path === '/api/providers/oauth') return { providers: [] }
  if (path.includes('/mcp')) return { servers: [], entries: [], status: {} }
  if (path.startsWith('/api/models')) return { models: [{ id: model.default, name: 'Studio model', provider: model.provider }], provider: model.provider, current: model.default }
  if (path === '/api/usage' || path.startsWith('/api/usage/')) return { totals: {}, sessions: [], models: [], days: [] }
  if (path.startsWith('/api/messaging')) return { platforms: [], adapters: [], configured: [] }
  if (path === '/api/pairing') return { pending: [], approved: [] }
  if (path === '/api/artifacts') return { artifacts: [] }
  if (path === '/api/learning/graph') return { nodes: [], edges: [] }
  if (path === '/api/ui-preferences') return { exists: false, revision: 0, values: {} }
  throw new Error(`Studio has no fixture for ${path}`)
}

export type FixtureRpcParams = {
  action?: string; session_id?: string; text?: string; source?: string | null; id?: string; offset?: number
}

export function fixtureRpc(method: string, params?: FixtureRpcParams): unknown {
  if (method === 'session.create' || method === 'session.resume' || method === 'session.activate' || method === 'session.attach') {
    return { session_id: demoSession.id, stored_session_id: demoSession.id, info: { ...demoSession, provider: model.provider, running: false, desktop_contract: 8 }, messages: demoMessages }
  }
  if (method === 'session.foreign.list') return {
    sessions: params?.offset ? [] : foreignSessions.filter(session => !params?.source || session.source === params.source),
    next_offset: null, host: 'Studio fixture', unreadable: 0
  }
  if (method === 'session.foreign.preview') {
    const session = foreignSessions.find(row => row.id === params?.id)
    if (!session) return undefined
    return {
      truncated: false, total: 2, already_imported: null, cwd: session.cwd,
      messages: [
        { role: 'user', content: session.excerpt },
        { role: 'assistant', content: foreignMessages[session.id as keyof typeof foreignMessages] }
      ]
    }
  }
  if (method === 'session.info') return { ...demoSession, provider: model.provider, running: false, desktop_contract: 8 }
  if (method === 'client.replay' || method === 'events.replay') return { events: [], replay_epoch: 'studio' }
  if (method === 'model.options') return {
    active_provider: model.provider, active_model: model.default,
    providers: [{ slug: model.provider, name: 'Studio fixture', models: [model.default], authenticated: true }]
  }
  if (method === 'setup.status') return { ok: true, ready: true, provider_configured: true, inference_provider: model.provider, other_providers: true }
  if (method === 'setup.runtime_check') return { ok: true, model: model.default, provider: model.provider, source: 'fixture' }
  if (method === 'free_tier.status') return { has_guest: false, enabled: false, available: false, notice_pending: false }
  if (method === 'client.hello' || method === 'client.capabilities') return { server_requests: [] }
  if (method === 'ping' || method === 'gateway.ping') return { pong: true }
  if (method === 'onboarding.state') return { required: false, done: true, run: false, available: false, state: 'complete' }
  if (method === 'inbox.list') return { items: [], unread_count: 0, total: 0 }
  if (method === 'session.list') return { sessions: [demoSession] }
  if (method === 'config.get') return { config }
  if (method === 'skills.list') return { skills }
  if (method === 'plugins.manage' && params?.action === 'list') return { plugins }
  if (method === 'connectors.list' || method === 'connectors.catalog') return { connectors: [], available: false }
  if (method === 'connectors.accounts') return { accounts: [] }
  if (method === 'mcp.servers.list') return { servers: [] }
  if (method === 'mcp.servers.status') return { servers: [], checked_at: epoch }
  return undefined
}
