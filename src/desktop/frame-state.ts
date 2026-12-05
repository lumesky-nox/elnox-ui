import type { FrameEvent, FrameState } from '../studio/protocol.ts'

let current: FrameState | undefined
const listeners = new Set<() => void>()
export const readFrame = () => current
export function setFrame(next: FrameState) {
  current = next
  for (const listener of listeners) listener()
}
export function onFrame(listener: () => void) {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}
export function sendFrame(event: FrameEvent) {
  if (window.parent !== window) window.parent.postMessage(event, location.origin)
}
