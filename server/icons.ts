import { createRequire } from 'node:module'
import { getIconData } from '@iconify/utils'
import type { IconifyJSON } from '@iconify/types'

const require = createRequire(import.meta.url)
export const families = {
  lucide: 'Lucide', tabler: 'Tabler', ph: 'Phosphor', 'material-symbols': 'Material Symbols',
  heroicons: 'Heroicons', ri: 'Remix Icon'
}
const sets = new Map<string, IconifyJSON>()
const suggestions = ['brain', 'book-open', 'message-circle', 'settings', 'sparkles', 'bookmark', 'layers', 'layout-grid']
const synonyms: Record<string, string[]> = {
  brain: ['brain', 'neuro', 'psychology', 'mind', 'cognition'],
  book: ['book', 'library', 'journal', 'reading', 'notebook', 'manual'],
  memory: ['brain', 'memory', 'archive', 'psychology', 'bookmark'],
  chat: ['chat', 'message', 'dialog', 'conversation'],
  settings: ['settings', 'gear', 'sliders', 'adjust']
}
function load(family: string) {
  let set = sets.get(family)
  if (!set) {
    set = require(`@iconify-json/${family}/icons.json`) as IconifyJSON
    if (!set.info) set.info = require(`@iconify-json/${family}/info.json`)
    sets.set(family, set)
  }
  return set
}

export function findIcons(query: string, family: string, variant: string) {
  const selected = Object.keys(families).filter(key => !family || family === key)
  const words = query.toLowerCase().trim().split(/[\s-]+/).filter(Boolean)
  const terms = synonyms[words.join(' ')] ?? words
  const result = selected.map(key => {
    const set = load(key)
    const items = Object.keys(set.icons)
      .filter(name => {
        const matches = terms.length ? terms.some(term => name.includes(term)) : suggestions.some(term => name === term || name.startsWith(`${term}-`))
        if (!matches) return false
        if (variant === 'filled') return /(^|-)fill(ed)?(-|$)|-solid$/.test(name)
        if (variant === 'light') return /(^|-)(thin|light)(-|$)/.test(name)
        if (variant === 'bold') return /(^|-)(bold|solid)(-|$)/.test(name)
        if (variant === 'duotone') return name.includes('duotone')
        return variant !== 'outline' || !/(^|-)(fill|filled|solid|duotone)(-|$)/.test(name)
      })
      .sort((a, b) => a.length - b.length || a.localeCompare(b))
      .slice(0, family ? 108 : 16)
      .flatMap(name => {
        const icon = getIconData(set, name)
        return icon ? [{ id: `${key}:${name}`, name, collection: families[key as keyof typeof families],
          license: set.info?.license.spdx ?? set.info?.license.title ?? 'See collection license',
          attribution: set.info ? { author: set.info.author.name, source: set.info.author.url, licenseUrl: set.info.license.url } : undefined,
          body: icon.body, width: icon.width ?? 24, height: icon.height ?? 24, left: icon.left ?? 0, top: icon.top ?? 0 }] : []
      })
    return items
  })
  // Interleave collections so useful alternatives stay adjacent in the grid.
  return Array.from({ length: Math.max(0, ...result.map(rows => rows.length)) },
    (_, index) => result.flatMap(rows => rows[index] ? [rows[index]] : [])).flat()
}
