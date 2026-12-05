import { z } from 'zod'
import { baseline, canvasLayers, editorControl, navById, navIds } from './registry.ts'
import type { NavId } from './registry.ts'

const hex = z.string().regex(/^#[\da-fA-F]{6}$/)
const dimension = z.number().int().min(0).max(1600)
const pixel = z.number().int().min(-1600).max(1600)
const identifier = z.string().regex(/^[a-z][a-z0-9-]{0,64}$/)
const plain = z.string().max(120)
const svgAmount = z.string().max(120).regex(/^[\d+.,%\seE-]+$/)
const paint = z.string().regex(/^(currentColor|none|transparent|#[a-fA-F\d]{3,8})$/)
const pathData = z.string().min(1).max(24000).regex(/^[MmZzLlHhVvCcSsQqTtAaEe\d+.,\s-]+$/)
export const iconAssetSchema = z.strictObject({
  viewBox: z.tuple([z.number().min(-2048).max(2048), z.number().min(-2048).max(2048), z.number().gt(0).max(2048), z.number().gt(0).max(2048)]),
  nodes: z.array(z.strictObject({
    tag: z.enum(['path', 'circle', 'rect', 'line', 'polygon', 'polyline', 'ellipse']),
    attributes: z.strictObject({
      d: pathData.optional(), points: svgAmount.optional(), x: svgAmount.optional(), y: svgAmount.optional(),
      cx: svgAmount.optional(), cy: svgAmount.optional(), r: svgAmount.optional(), rx: svgAmount.optional(), ry: svgAmount.optional(),
      width: svgAmount.optional(), height: svgAmount.optional(), x1: svgAmount.optional(), x2: svgAmount.optional(), y1: svgAmount.optional(), y2: svgAmount.optional(),
      fill: paint.optional(), stroke: paint.optional(), strokeWidth: svgAmount.optional(), opacity: svgAmount.optional(),
      fillOpacity: svgAmount.optional(), strokeOpacity: svgAmount.optional(),
      strokeLinejoin: z.enum(['miter', 'round', 'bevel']).optional(), strokeLinecap: z.enum(['butt', 'round', 'square']).optional(),
      fillRule: z.enum(['nonzero', 'evenodd']).optional(), clipRule: z.enum(['nonzero', 'evenodd']).optional()
    })
  })).min(1).max(64)
})
export type IconAsset = z.infer<typeof iconAssetSchema>
export const iconChoiceSchema = z.strictObject({
  name: plain, collection: plain, license: plain, asset: iconAssetSchema,
  attribution: z.strictObject({
    author: plain,
    source: z.url({ protocol: /^https?$/ }).optional(),
    licenseUrl: z.url({ protocol: /^https?$/ }).optional()
  }).optional()
})

export const styleSchema = z.strictObject({
  width: dimension.optional(), height: dimension.optional(), minWidth: dimension.optional(), maxWidth: dimension.optional(),
  minHeight: dimension.optional(), maxHeight: dimension.optional(),
  padding: dimension.optional(), margin: pixel.optional(), gap: dimension.optional(),
  fontSize: z.number().int().min(6).max(120).optional(), fontWeight: z.number().int().min(100).max(900).optional(),
  fontFamily: z.enum(['system', 'serif', 'monospace']).optional(), lineHeight: z.number().min(0.5).max(4).optional(),
  letterSpacing: z.number().min(-10).max(40).optional(),
  textAlign: z.enum(['left', 'center', 'right']).optional(),
  textTransform: z.enum(['none', 'uppercase', 'lowercase', 'capitalize']).optional(),
  textDecoration: z.enum(['none', 'underline', 'line-through']).optional(),
  justifyContent: z.enum(['flex-start', 'center', 'flex-end', 'space-between']).optional(),
  alignItems: z.enum(['flex-start', 'center', 'flex-end']).optional(),
  flexDirection: z.enum(['row', 'row-reverse', 'column', 'column-reverse']).optional(),
  overflow: z.enum(['visible', 'hidden', 'auto']).optional(),
  color: hex.optional(), backgroundColor: hex.optional(), borderColor: hex.optional(),
  borderWidth: z.number().int().min(0).max(64).optional(), borderStyle: z.enum(['solid', 'dashed', 'dotted', 'none']).optional(),
  borderRadius: dimension.optional(), opacity: z.number().min(0).max(1).optional(),
  shadow: z.enum(['none', 'small', 'medium', 'large']).optional(), blur: z.number().min(0).max(16).optional(),
  gradientEnd: hex.optional(), hoverColor: hex.optional(), hoverBackground: hex.optional(), focusColor: hex.optional(),
  activeBackground: hex.optional(), disabledOpacity: z.number().min(0).max(1).optional()
})
export type LayerStyle = z.infer<typeof styleSchema>

export const maxLayerText = 2000

export const layerSchema = z.strictObject({
  x: pixel.optional(), y: pixel.optional(), order: pixel.optional(), depth: pixel.optional(),
  visibility: z.enum(['show', 'hide', 'remove']).optional(), iconPlacement: z.enum(['before', 'after']).optional(),
  label: z.string().max(maxLayerText).optional(), originalText: z.string().max(maxLayerText).optional(), textVisibility: z.enum(['show', 'hide', 'remove']).optional(), display: z.enum(['both', 'text', 'icon']).optional(),
  icon: iconChoiceSchema.optional(), iconWidth: dimension.optional(), iconHeight: dimension.optional(),
  iconColor: hex.optional(), iconRotation: z.number().min(-360).max(360).optional(),
  iconOpacity: z.number().min(0).max(1).optional(), iconStroke: z.number().min(0.25).max(12).optional(),
  iconPadding: dimension.optional(), iconMargin: pixel.optional(),
  style: styleSchema.optional(), hidden: z.boolean().optional(), locked: z.boolean().optional()
})
export type LayerEdit = z.infer<typeof layerSchema>
const visualSchema = z.strictObject({
  id: z.string().regex(/^visual\.[a-z0-9-]{1,70}$/),
  kind: z.enum(['text', 'badge', 'card', 'divider', 'empty', 'loading', 'panel']),
  label: plain, x: pixel, y: pixel, group: identifier.optional()
})
export type VisualLayer = z.infer<typeof visualSchema>
const ids = new Set(canvasLayers.map(item => item.id as string))
const layerId = z.string().refine(value => {
  const root = value.replace(/\.(label|icon)$/, '')
  return /^(?:source\.[a-f0-9]{16}|surface\.[a-z0-9-]{1,50})(?:\.(?:label|icon))?$/.test(value) || Boolean(editorControl(root)) || ids.has(value) || /^visual\.[a-z0-9-]{1,70}$/.test(value) || /^(desktop|copy)\.[a-z0-9-]{1,70}$/.test(value)
}, 'Unknown layer')

const designSchema = z.strictObject({
  schema: z.literal(2),
  baseline: z.literal(baseline),
  name: z.string().trim().min(1).max(80),
  tokens: z.strictObject({
    accent: hex.optional(), surface: hex.optional(), text: hex.optional(), radius: dimension.optional(),
    spacing: dimension.optional(), iconSize: dimension.optional(),
    font: z.enum(['system', 'serif', 'monospace']).optional(),
    duration: z.number().int().min(0).max(2000).optional(),
    shadow: z.enum(['none', 'small', 'medium', 'large']).optional()
  }),
  order: z.array(z.custom<NavId>(value => typeof value === 'string' && navById.has(value)))
    .length(navIds.length).refine(value => new Set(value).size === navIds.length),
  layers: z.record(layerId, layerSchema),
  pageLayers: z.record(z.string().regex(/^\/(?:[a-z-]*|studio-[a-z0-9-]+)$/), z.record(layerId, layerSchema)),
  visuals: z.array(visualSchema).max(100).refine(rows => new Set(rows.map(row => row.id)).size === rows.length),
  assets: z.record(identifier, iconChoiceSchema).refine(assets => Object.keys(assets).length <= 100)
})
export type Design = z.infer<typeof designSchema>
export type IconChoice = z.infer<typeof iconChoiceSchema>
export function initialDesign(name = 'Desktop baseline'): Design {
  return { schema: 2, baseline, name, tokens: {}, order: [...navIds], layers: {}, pageLayers: {}, visuals: [], assets: {} }
}
export function parseDesign(value: unknown): Design {
  // Schema 0 was the initial Studio sketch without local layer overrides or reusable assets.
  if (typeof value === 'object' && value !== null && 'schema' in value && (value.schema === 0 || value.schema === 1)) {
    return designSchema.parse({ pageLayers: {}, assets: {}, ...value, schema: 2 })
  }
  return designSchema.parse(value)
}

export function layerFor(design: Design, id: string, route: string): LayerEdit {
  const shared = design.layers[id]
  const local = design.pageLayers[route.split('?')[0]]?.[id]
  return { ...shared, ...local, style: { ...shared?.style, ...local?.style } }
}

export function reorderNavigation(design: Design, source: string, target: string, after = false): Design {
  if (source === target || !navById.has(source) || !navById.has(target) || design.layers[source]?.locked) return design
  const order = design.order.filter(id => id !== source)
  order.splice(order.indexOf(target as NavId) + Number(after), 0, source as NavId)
  return { ...design, order }
}

export function writeLayer(design: Design, id: string, update: LayerEdit, route?: string): Design {
  if (!layerId.safeParse(id).success) return design
  const page = route?.split('?')[0]
  const layers = page ? design.pageLayers[page] ?? {} : design.layers
  const previous = layers[id]
  const next = { ...previous, ...update, ...(update.style ? { style: { ...previous?.style, ...update.style } } : {}) }
  const updated = { ...layers, [id]: next }
  return page ? { ...design, pageLayers: { ...design.pageLayers, [page]: updated } } : { ...design, layers: updated }
}

export function resetLayer(design: Design, id: string, route?: string): Design {
  const page = route?.split('?')[0]
  const layers = { ...(page ? design.pageLayers[page] : design.layers) }
  delete layers[id]
  return page ? { ...design, pageLayers: { ...design.pageLayers, [page]: layers } } : { ...design, layers }
}

export type History = { past: Design[]; value: Design; future: Design[] }
export function designFingerprint(design: Design) {
  return JSON.stringify(design, (_key, value: unknown) => {
    if (value === null || typeof value !== 'object' || Array.isArray(value)) return value
    return Object.fromEntries(Object.entries(value).sort(([a], [b]) => a.localeCompare(b)))
  })
}
export function edit(history: History, next: Design): History {
  if (designFingerprint(next) === designFingerprint(history.value)) return history
  return { past: [...history.past.slice(-79), history.value], value: next, future: [] }
}
export function step(history: History, direction: 'undo' | 'redo'): History {
  if (direction === 'undo' && history.past.length) {
    return { past: history.past.slice(0, -1), value: history.past.at(-1)!, future: [history.value, ...history.future] }
  }
  if (direction === 'redo' && history.future.length) {
    return { past: [...history.past, history.value], value: history.future[0], future: history.future.slice(1) }
  }
  return history
}
