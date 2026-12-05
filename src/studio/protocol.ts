import type { Design } from '../design.ts'
import type { Scene } from '../registry.ts'
export type Mode = 'edit' | 'preview'
export type FrameState = {
  design: Design; route: string; navigationRequest: number; mode: Mode; selected: string[]; scene: Scene;
  theme: 'light' | 'dark'; platform: 'windows' | 'macos' | 'linux'; snapping: boolean
}
export type TextLayer = { original: string; removable: boolean; exportable: boolean }
export type CanvasLayer = { id: string; label: string; destination?: string; kind: 'section' | 'control' | 'text'; text?: TextLayer; parent?: string; tag?: string; source?: boolean; instances?: number }

export type FrameEvent =
  | { type: 'ready' }
  | { type: 'route-changed'; route: string }
  | { type: 'desktop-layout'; preset: string; editing: boolean; revision: string }
  | { type: 'layers'; route: string; layers: CanvasLayer[] }
  | { type: 'text'; id: string; value: string }
  | { type: 'delete-text' }
  | { type: 'clear-selection' }
  | { type: 'layer-command'; id: string; command: 'parent' | 'reset' | 'hide' | 'remove' }
  | { type: 'nudge'; dx: number; dy: number }
  | { type: 'select'; id: string; multi?: boolean }
  | { type: 'route'; route: string }
  | { type: 'reorder'; source: string; target: string; after: boolean }
  | { type: 'resize'; id: string; width: number; height: number }
  | { type: 'position'; id: string; x: number; y: number }
  | { type: 'notice'; message: string }
  | { type: 'shortcut'; command: 'save' | 'undo' | 'redo' | 'edit' }
