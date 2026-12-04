import { createElement } from 'react'
import type { CSSProperties } from 'react'
import { iconAssetSchema } from '../design.ts'
import type { IconAsset, IconChoice } from '../design.ts'

export type LibraryIcon = {
  id: string; name: string; collection: string; license: string;
  attribution?: IconChoice['attribution'];
  body: string; width: number; height: number; left: number; top: number
}

const shapes = new Set(['path', 'circle', 'rect', 'line', 'polygon', 'polyline', 'ellipse'])
const attributeNames: Record<string, string> = {
  d: 'd', points: 'points', x: 'x', y: 'y', cx: 'cx', cy: 'cy', r: 'r', rx: 'rx', ry: 'ry',
  width: 'width', height: 'height', x1: 'x1', x2: 'x2', y1: 'y1', y2: 'y2',
  fill: 'fill', stroke: 'stroke', 'stroke-width': 'strokeWidth', opacity: 'opacity', 'fill-opacity': 'fillOpacity',
  'stroke-opacity': 'strokeOpacity', 'stroke-linejoin': 'strokeLinejoin', 'stroke-linecap': 'strokeLinecap',
  'fill-rule': 'fillRule', 'clip-rule': 'clipRule'
}

export function parseSvg(source: string): IconAsset {
  if (source.length > 100_000 || /<!/i.test(source)) throw new Error('Use a small SVG containing geometry.')
  const root = new DOMParser().parseFromString(source, 'image/svg+xml').documentElement
  if (root.localName !== 'svg' || root.namespaceURI !== 'http://www.w3.org/2000/svg') throw new Error('Choose a valid SVG icon.')
  const nodes: unknown[] = []
  function visit(element: Element, inherited: Record<string, string> = {}) {
    const tag = element.localName
    if (tag !== 'svg' && tag !== 'g' && !shapes.has(tag)) throw new Error('SVG must use basic shapes and paths.')
    const attributes = { ...inherited }
    for (const { name, value } of [...element.attributes]) {
      if (name === 'xmlns' || name === 'viewBox') continue
      const key = attributeNames[name]
      if (!key) throw new Error(`SVG attribute “${name}” is outside the supported icon format.`)
      attributes[key] = value
    }
    if (shapes.has(tag)) {
      if (element.childElementCount) throw new Error('Nested SVG geometry is invalid.')
      nodes.push({ tag, attributes })
    } else {
      for (const child of [...element.children]) visit(child, attributes)
    }
  }
  visit(root)
  const viewBox = root.getAttribute('viewBox')?.trim().split(/[\s,]+/).map(Number) ?? [0, 0, 24, 24]
  return iconAssetSchema.parse({ viewBox, nodes })
}

export function libraryChoice(icon: LibraryIcon): IconChoice {
  const asset = parseSvg(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${icon.left} ${icon.top} ${icon.width} ${icon.height}">${icon.body}</svg>`)
  return { name: icon.name, collection: icon.collection, license: icon.license, attribution: icon.attribution, asset }
}

export function SvgIcon({ icon, style, strokeWidth }: { icon: IconAsset; style?: CSSProperties; strokeWidth?: number }) {
  return <svg viewBox={icon.viewBox.join(' ')} style={style} aria-hidden focusable="false" fill="currentColor">
    {icon.nodes.map((node, index) => createElement(node.tag, {
      ...node.attributes, key: index,
      strokeWidth: strokeWidth !== undefined && node.attributes.stroke && node.attributes.stroke !== 'none'
        ? strokeWidth : node.attributes.strokeWidth
    }))}
  </svg>
}
