import { useLayoutEffect, useSyncExternalStore } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import { layerFor } from '../design.ts'
import type { TextLayer } from '../studio/protocol.ts'
import { onFrame, readFrame } from './frame-state'

const labels = new Map<string, TextLayer>()
const copies = new Map<string, Set<TextLayer>>()
const listeners = new Set<() => void>()
export const textLayers = () => labels
export function onTextLayers(listener: () => void) {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

export function useCopyLayer(id?: string, original?: string, removable = false, exportable = true) {
  useLayoutEffect(() => {
    if (!id || original === undefined) return
    const entry = { original, removable, exportable }
    const instances = copies.get(id) ?? new Set<TextLayer>()
    copies.set(id, instances)
    instances.add(entry)
    labels.set(id, entry)
    listeners.forEach(listener => listener())
    return () => {
      instances.delete(entry)
      const remaining = instances.values().next().value
      if (remaining) labels.set(id, remaining)
      else {
        copies.delete(id)
        labels.delete(id)
      }
      listeners.forEach(listener => listener())
    }
  }, [id, original, removable, exportable])
}

type Attributes = { 'data-studio-layer'?: string; style?: CSSProperties }
export function StudioCopy({ id, original, children, removable = false, placeholder = false }: {
  id: string; original: string; removable?: boolean; placeholder?: boolean;
  children: (value: string, attributes: Attributes) => ReactNode
}) {
  const frame = useSyncExternalStore(onFrame, readFrame, readFrame)
  useCopyLayer(id, original, removable)
  if (!frame) return children(original, {})
  const edit = layerFor(frame.design, id, frame.route)
  const hide = edit.textVisibility === 'hide'
  if (removable && edit.textVisibility === 'remove') return null
  return children(hide && placeholder ? '' : edit.label ?? original, {
    'data-studio-layer': id,
    style: hide && !placeholder ? { opacity: 0 } : edit.label?.includes('\n') ? { whiteSpace: 'pre-wrap' } : undefined
  })
}
