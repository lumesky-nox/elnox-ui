declare module 'studio:browser-stubs' {
  export const BROWSER_BRIDGE_STUBS: Record<string, unknown>
}

declare module 'studio:theme-request' {
  export const $pendingModeApply: { set(value: 'light' | 'dark'): void }
}

declare module 'studio:live-sync' {
  export function notifySessionsChanged(): void
}
