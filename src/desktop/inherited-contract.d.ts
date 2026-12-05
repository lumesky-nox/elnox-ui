declare module 'studio:browser-stubs' {
  export const BROWSER_BRIDGE_STUBS: Record<string, unknown>
}

declare module 'studio:theme-request' {
  export const $pendingModeApply: { set(value: 'light' | 'dark'): void }
}

declare module 'studio:live-sync' {
  export function notifySessionsChanged(): void
}

declare module 'studio:layout-store' {
  export const $layoutTree: { get(): unknown; listen(callback: () => void): () => void }
  export const $activePresetId: { get(): string; listen(callback: () => void): () => void }
}

declare module 'studio:layout-edit-mode' {
  export const $layoutEditMode: { get(): boolean; listen(callback: () => void): () => void }
}
