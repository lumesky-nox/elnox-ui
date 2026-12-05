import type { CSSProperties, ReactNode } from 'react'

type SurfaceIcon = {
  viewBox: readonly number[]
  nodes: readonly { tag: 'path' | 'circle' | 'rect' | 'line' | 'polygon' | 'polyline' | 'ellipse'; attributes: Record<string, string | undefined> }[]
}

type SurfaceEdit = {
  label?: string
  originalText?: string
  textVisibility?: 'show' | 'hide' | 'remove'
  display?: 'both' | 'text' | 'icon'
  iconPlacement?: 'before' | 'after'
  icon?: { asset: SurfaceIcon }
  iconColor?: string
  iconWidth?: number
  iconHeight?: number
  iconStroke?: number
  iconOpacity?: number
  iconRotation?: number
  iconPadding?: number
  iconMargin?: number
}

export type SurfaceProps = { id: string; label: string; original?: ReactNode; icon?: ReactNode; retainName?: boolean }

export function SurfaceContents({ id, label, original, icon, retainName, edit, labelEdit, iconEdit }: SurfaceProps & {
  edit: SurfaceEdit; labelEdit: SurfaceEdit; iconEdit: SurfaceEdit
}) {
  const appearance = { ...edit, ...iconEdit }
  const asset = appearance.icon?.asset
  const matchingCopy = (value: SurfaceEdit) => value.originalText === undefined || value.originalText === label ? value.label : undefined
  const copy = matchingCopy(labelEdit) ?? matchingCopy(edit)
  const textVisibility = labelEdit.textVisibility ?? edit.textVisibility
  const showText = edit.display !== 'icon' && textVisibility !== 'remove'
  const hasCaption = showText && (original != null || copy !== undefined)
  const showIcon = edit.display !== 'text' && Boolean(asset || icon)
  const symbolStyle: CSSProperties = {
    display: 'inline-flex', alignItems: 'center', justifyContent: 'center', verticalAlign: 'middle', flexShrink: 0,
    width: appearance.iconWidth, height: appearance.iconHeight, color: appearance.iconColor, opacity: appearance.iconOpacity,
    padding: appearance.iconPadding, margin: appearance.iconMargin,
    rotate: appearance.iconRotation === undefined ? undefined : appearance.iconRotation + 'deg',
    marginInlineEnd: hasCaption && edit.iconPlacement !== 'after' ? '.35em' : undefined,
    marginInlineStart: hasCaption && edit.iconPlacement === 'after' ? '.35em' : undefined
  }
  const symbol = showIcon && <span aria-hidden="true" data-studio-layer={id + '.icon'} style={symbolStyle}>
    {asset ? <svg height="1em" width="1em" viewBox={asset.viewBox.join(' ')} fill="currentColor" style={{ width: '100%', height: '100%' }}>
      {asset.nodes.map(({ tag: Shape, attributes }, index) =>
        <Shape key={index} {...attributes} strokeWidth={attributes.stroke && attributes.stroke !== 'none' ? appearance.iconStroke ?? attributes.strokeWidth : attributes.strokeWidth} />)}
    </svg> : icon}
  </span>
  const caption = hasCaption &&
    <span data-studio-layer={id + '.label'} style={{ whiteSpace: copy?.includes('\n') ? 'pre-wrap' : undefined, opacity: textVisibility === 'hide' ? 0 : undefined }}>
      {copy ?? original}
    </span>
  // Interactive tab and titlebar accessible names are supplied by their original hosts.
  return <>
    {edit.iconPlacement !== 'after' && symbol}
    {caption}
    {retainName && (!caption || copy === '' || textVisibility === 'hide') && <span className="sr-only">{label}</span>}
    {edit.iconPlacement === 'after' && symbol}
  </>
}
