import type { CSSProperties } from 'react'
import type { LayerStyle } from '../design.ts'

export const fonts = {
  system: 'system-ui, sans-serif', serif: 'Georgia, serif', monospace: 'ui-monospace, monospace'
}
export const shadows = {
  none: 'none', small: '0 1px 3px #0002', medium: '0 5px 15px #0003', large: '0 12px 32px #0004'
}

export function presentation(style?: LayerStyle): CSSProperties | undefined {
  if (!style) return undefined
  const { fontFamily, hoverColor, hoverBackground, focusColor, activeBackground, disabledOpacity,
    shadow, blur, gradientEnd, ...css } = style
  return {
    ...css,
    ...(fontFamily && { fontFamily: fonts[fontFamily] }),
    ...(shadow && { boxShadow: shadows[shadow] }),
    ...(blur !== undefined && { backdropFilter: `blur(${blur}px)` }),
    ...(gradientEnd && { backgroundImage: `linear-gradient(135deg, ${style.backgroundColor ?? 'transparent'}, ${gradientEnd})` }),
    '--override-hover-color': hoverColor, '--override-hover-bg': hoverBackground,
    '--override-focus-color': focusColor, '--override-active-bg': activeBackground,
    '--override-disabled-opacity': disabledOpacity
  } as CSSProperties
}
