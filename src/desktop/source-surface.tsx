import { useSyncExternalStore } from 'react'
import { layerFor } from '../design.ts'
import { useCopyLayer } from './copy-bindings'
import { onFrame, readFrame } from './frame-state'
import { SurfaceContents } from './surface-contents'
import type { SurfaceProps } from './surface-contents'

export function StudioSurface(props: SurfaceProps) {
  const frame = useSyncExternalStore(onFrame, readFrame, readFrame)
  const hasLabel = props.original != null
  useCopyLayer(hasLabel && props.id ? props.id + '.label' : undefined, props.label, true, true)
  if (!frame || !props.id) return props.original ?? props.icon
  const edit = (id: string) => layerFor(frame.design, id, frame.route)
  return <SurfaceContents {...props} edit={edit(props.id)} labelEdit={edit(props.id + '.label')} iconEdit={edit(props.id + '.icon')} />
}
