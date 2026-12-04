export const baseline = '1527b04536eaa252f440ee302a81bc7f6ce59211'
export const auditBaseline = 'a2e392cf5934186c780fc0a1fc556c3c498d2957'
export const navSource = 'apps/desktop/src/app/chat/sidebar/index.tsx'

export const navigation = [
  { id: 'nav.new-session', label: 'New session', icon: 'robot', route: '/', action: 'session.new' },
  { id: 'nav.capabilities', label: 'Capabilities', icon: 'symbol-misc', route: '/capabilities', action: 'nav.capabilities' },
  { id: 'nav.messaging', label: 'Messaging', icon: 'comment', route: '/messaging', action: 'nav.messaging' },
  { id: 'nav.inbox', label: 'Inbox', icon: 'inbox', route: '/inbox', action: 'nav.inbox' },
  { id: 'nav.artifacts', label: 'Artifacts', icon: 'files', route: '/artifacts', action: 'nav.artifacts' },
  { id: 'nav.cron', label: 'Scheduled jobs', icon: 'watch', route: '/cron', action: 'nav.cron' }
] as const

export type NavId = (typeof navigation)[number]['id']
export const navIds = navigation.map(item => item.id)
export const navById = new Map<string, (typeof navigation)[number]>(navigation.map(item => [item.id, item]))
export const fixtureOptions = {
  empty: 'Empty conversation',
  populated: 'Conversation history',
  streaming: 'Streaming reply',
  offline: 'Disconnected',
  approval: 'Waiting for approval',
  error: 'Connection error'
} as const
export type Scene = keyof typeof fixtureOptions

export const canvasLayers = [
  { id: 'app.workspace', label: 'Workspace', source: 'apps/desktop/src/app/contrib/surfaces.tsx' },
  { id: 'app.composer', label: 'Composer wrapper', source: 'apps/desktop/src/app/chat/composer' },
  { id: 'overlay.surface', label: 'Overlay surface', source: 'apps/desktop/src/app/overlays/overlay-view.tsx' },
  { id: 'overlay.heading', label: 'Overlay title', source: 'apps/desktop/src/app/overlays/overlay-view.tsx' },
  { id: 'overlay.toast', label: 'Notification fixture', source: 'apps/desktop/src/components/notifications.tsx' }
] as const
