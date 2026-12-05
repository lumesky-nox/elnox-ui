import type { Design } from '../design.ts'
import type { Scene } from '../registry.ts'
export type Mode = 'edit' | 'preview'
export type FrameState = {
  design: Design; route: string; mode: Mode; selected: string[]; scene: Scene;
  theme: 'light' | 'dark'; platform: 'windows' | 'macos' | 'linux'; snapping: boolean
}
export type CanvasLayer = { id: string; label: string; destination?: string; kind: 'section' | 'control' }

export type FrameEvent =
  | { type: 'ready' }
  | { type: 'route-changed'; route: string }
  | { type: 'layers'; route: string; layers: CanvasLayer[] }
  | { type: 'select'; id: string; multi?: boolean }
  | { type: 'route'; route: string }
  | { type: 'reorder'; source: string; target: string; after: boolean }
  | { type: 'resize'; id: string; width: number; height: number }
  | { type: 'position'; id: string; x: number; y: number }
  | { type: 'notice'; message: string }
  | { type: 'shortcut'; command: 'save' | 'undo' | 'redo' | 'edit' }
