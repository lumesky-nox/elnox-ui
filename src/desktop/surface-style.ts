import type { LayerEdit } from '../design.ts'
import { presentation } from '../studio/presentation.ts'

const dimensions = new Set(['width', 'height', 'min-width', 'max-width', 'min-height', 'max-height',
  'padding', 'margin', 'gap', 'font-size', 'letter-spacing', 'border-width', 'border-radius'])

export function surfaceRules(selector: string, edit: LayerEdit, editing = false): string[] {
  const style = Object.entries(presentation(edit.style) ?? {}).flatMap(([name, value]) => {
    if (value === undefined || name.startsWith('--')) return []
    const css = name.replace(/[A-Z]/g, match => '-' + match.toLowerCase())
    return `${css}:${value}${typeof value === 'number' && dimensions.has(css) ? 'px' : ''} !important`
  })
  if (edit.x || edit.y) {
    style.push(`translate:${edit.x ?? 0}px ${edit.y ?? 0}px !important`)
    if (selector.endsWith('.label"]')) style.push('display:inline-block')
  }
  if (selector.endsWith('.label"]') && (edit.style?.width !== undefined || edit.style?.height !== undefined)) style.push('display:inline-block')
  if (edit.depth !== undefined) style.push('position:relative', `z-index:${edit.depth} !important`)
  if (edit.order !== undefined) style.push(`order:${edit.order} !important`)
  if (edit.hidden || edit.visibility === 'remove') style.push(editing ? 'opacity:.25 !important' : 'display:none !important')
  else if (edit.visibility === 'hide') style.push(editing ? 'opacity:.25 !important' : 'visibility:hidden !important')
  const rules = style.length ? [`${selector}{${style.join(';')}}`] : []
  if (selector.endsWith('.icon"]')) {
    const width = edit.style?.width ?? edit.iconWidth
    const height = edit.style?.height ?? edit.iconHeight
    if (width !== undefined || height !== undefined) {
      rules.push(`${selector} :is(svg,.codicon){${width !== undefined ? `width:100%!important;font-size:${width}px!important;` : ''}${height !== undefined ? 'height:100%!important;' : ''}}`)
    }
  }
  const { hoverColor, hoverBackground, focusColor, activeBackground, disabledOpacity } = edit.style ?? {}
  if (hoverColor || hoverBackground) rules.push(`${selector}:hover{${hoverColor ? `color:${hoverColor}!important;` : ''}${hoverBackground ? `background:${hoverBackground}!important;` : ''}}`)
  if (focusColor) rules.push(`${selector}:focus-visible{outline:2px solid ${focusColor}!important}`)
  if (activeBackground) rules.push(`${selector}:is(:active,[aria-current="page"],[aria-selected="true"]){background:${activeBackground}!important}`)
  if (disabledOpacity !== undefined) rules.push(`${selector}:is(:disabled,[aria-disabled="true"]){opacity:${disabledOpacity}!important}`)
  return rules
}

export const surfaceSelector = (id: string) => id.startsWith('source.') && !/\.(label|icon)$/.test(id)
  ? `[data-studio-source="${id}"]` : `[data-studio-layer="${id}"]`
