import { useSyncExternalStore } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import { layerFor } from '../design.ts'
import { navById, settingsNavigation } from '../registry.ts'
import { SvgIcon } from '../studio/icons.tsx'
import { useCopyLayer } from './copy-bindings'
import { onFrame, readFrame } from './frame-state'

export function useStudioNavigation<T extends { id: string }>(items: T[]) {
  const frame = useSyncExternalStore(onFrame, readFrame, readFrame)
  if (!frame) return items
  const rank = frame.design.order
  const ordered = items.filter(item => navById.has(`nav.${item.id}`))
    .sort((a, b) => rank.findIndex(id => id === `nav.${a.id}`) - rank.findIndex(id => id === `nav.${b.id}`))
  let index = 0
  return items.map(item => navById.has(`nav.${item.id}`) ? ordered[index++] : item)
}

export function studioSettingsId(id?: string) {
  return settingsNavigation.find(item => item.tab === id)?.id
}

export function StudioRowContents({ id, label, icon, children }: { id?: string; label: string; icon: ReactNode; children: ReactNode }) {
  const frame = useSyncExternalStore(onFrame, readFrame, readFrame)
  useCopyLayer(id ? `${id}.label` : undefined, label, false, Boolean(id?.startsWith('nav.')))
  if (!id || !frame) return <>{icon}{children}</>
  const edit = layerFor(frame.design, id, frame.route)
  const iconEdit = layerFor(frame.design, `${id}.icon`, frame.route)
  const labelEdit = layerFor(frame.design, `${id}.label`, frame.route)
  const themeSize = frame.design.tokens.iconSize
  // Preserve the inherited DOM when the user has made no content override.
  const iconEdited = edit.icon || edit.iconWidth !== undefined || edit.iconHeight !== undefined || edit.iconColor ||
    edit.iconRotation !== undefined || edit.iconOpacity !== undefined || edit.iconPadding !== undefined ||
    edit.iconMargin !== undefined || iconEdit.hidden || Object.keys(iconEdit.style ?? {}).length || themeSize !== undefined
  const labelEdited = edit.label !== undefined || labelEdit.label !== undefined || labelEdit.hidden || labelEdit.textVisibility === 'hide' ||
    Object.keys(labelEdit.style ?? {}).length
  const iconStyle: CSSProperties = {
    width: edit.iconWidth ?? themeSize ?? 16, height: edit.iconHeight ?? themeSize ?? 16,
    display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
    color: edit.iconColor, opacity: edit.iconOpacity, padding: edit.iconPadding, margin: edit.iconMargin,
    transform: edit.iconRotation ? `rotate(${edit.iconRotation}deg)` : undefined
  }
  return <>
    {edit.display !== 'text' && !iconEdit.hidden && (iconEdited
      ? <span aria-hidden className="studio-renderer-icon" data-studio-layer={`${id}.icon`} style={iconStyle}>
        {edit.icon ? <SvgIcon icon={edit.icon.asset} strokeWidth={edit.iconStroke} style={{ width: '100%', height: '100%' }}/> : icon}
      </span> : icon)}
    {edit.display !== 'icon' && !labelEdit.hidden && (labelEdited
      ? <span className="min-w-0 truncate" data-studio-layer={`${id}.label`} style={{ opacity: labelEdit.textVisibility === 'hide' ? 0 : undefined, whiteSpace: 'pre-wrap' }}>{labelEdit.label ?? edit.label ?? label}</span> : children)}
  </>
}

export function useStudioAriaName(id: string | undefined, original: string) {
  const frame = useSyncExternalStore(onFrame, readFrame, readFrame)
  if (!id || !frame) return undefined
  const edit = layerFor(frame.design, id, frame.route)
  const label = layerFor(frame.design, `${id}.label`, frame.route)
  return edit.display === 'icon' || edit.label !== undefined || label.label !== undefined || label.hidden || label.textVisibility === 'hide' ? original : undefined
}

export function useStudioNavNames(items: { id: string; label: string }[], copy: Record<string, string>) {
  const frame = useSyncExternalStore(onFrame, readFrame, readFrame)
  const names: Record<string, string | undefined> = {}
  if (!frame) return names
  for (const item of items) {
    const edit = layerFor(frame.design, `nav.${item.id}`, frame.route)
    const label = layerFor(frame.design, `nav.${item.id}.label`, frame.route)
    if (edit.display === 'icon' || edit.label !== undefined || label.label !== undefined || label.hidden || label.textVisibility === 'hide') {
      names[item.id] = copy[item.id] ?? item.label
    }
  }
  return names
}
