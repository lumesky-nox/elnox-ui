import type { CSSProperties } from 'react'
import { Codicon } from '@/components/ui/codicon'
import { layerFor } from '../design.ts'
import type { Design } from '../design.ts'
import { SvgIcon } from './icons.tsx'
import { presentation } from './presentation.ts'

export function ControlContents({ item, design, route, selected }: {
  item: { id: string; label: string; icon: string }; design: Design; route: string; selected: string[]
}) {
  const id = item.id
  const edit = layerFor(design, id, route)
  const iconEdit = layerFor(design, `${id}.icon`, route)
  const labelEdit = layerFor(design, `${id}.label`, route)
  const display = edit.display ?? 'both'
  const size = design.tokens.iconSize ?? 16
  const iconStyle: CSSProperties = {
    width: edit.iconWidth ?? size, height: edit.iconHeight ?? size, color: edit.iconColor, opacity: edit.iconOpacity,
    padding: edit.iconPadding, margin: edit.iconMargin,
    transform: edit.iconRotation ? `rotate(${edit.iconRotation}deg)` : undefined, ...presentation(iconEdit.style)
  }
  return <>
    {display !== 'text' && !iconEdit.hidden && <span className="nav-icon" style={iconStyle} data-layer={`${id}.icon`}
      data-selected={selected.includes(`${id}.icon`) || undefined}>
      {edit.icon ? <SvgIcon icon={edit.icon.asset} strokeWidth={edit.iconStroke}/> : <Codicon name={item.icon} size={edit.iconWidth ?? size}/>}
    </span>}
    {display !== 'icon' && !labelEdit.hidden && <span className="min-w-0 truncate" data-tip-arrow-only=""
      style={presentation(labelEdit.style)} data-layer={`${id}.label`}
      data-tour={`${id.startsWith('nav.') ? 'sidebar-nav' : 'settings-nav'}-${id.split('.')[1]}`}
      data-selected={selected.includes(`${id}.label`) || undefined}>{labelEdit.label ?? edit.label ?? item.label}</span>}
  </>
}
