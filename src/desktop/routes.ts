import routes from '../routes.json'
import { settingsNavigation } from '../registry.ts'

const capabilityTabs = ['skills', 'plugins', 'connectors', 'toolsets']

export function routePath(route: string) {
  return route.split('?')[0]
}

export function desktopRoute(value: string) {
  if (!value.startsWith('/') || value.length > 160 || /[\\#]/.test(value)) return undefined
  const [path, query, ...extra] = value.split('?')
  if (extra.length || (!routes.some(route => route.path === path) && !/^\/studio-[a-z0-9-]+$/.test(path))) return undefined
  if (query === undefined) return path
  const tab = new URLSearchParams(query).get('tab')
  if (path === '/capabilities' && tab && capabilityTabs.includes(tab)) return `${path}?tab=${tab}`
  if (path === '/settings' && tab && /^[a-z0-9:-]+$/.test(tab)) return `${path}?tab=${tab}`
  return path
}

export function tabDestination(route: string, label: string) {
  if (routePath(route) !== '/capabilities') return undefined
  const key = label.toLowerCase().replace(/\s*\d+$/, '').replace(/^tools$/, 'toolsets')
  return capabilityTabs.includes(key) ? `/capabilities?tab=${key}` : undefined
}

export function showcaseDestination(value: string, label: string) {
  const exact = desktopRoute(value)
  if (exact && !exact.includes('?') && exact === '/capabilities') {
    const tab = capabilityTabs.find(name => new RegExp(`\\b${name}\\b`, 'i').test(label))
    return tab ? `${exact}?tab=${tab}` : exact
  }
  if (exact) return exact
  const description = `${value} ${label}`
  if (value.startsWith('/settings')) return settingsNavigation.find(item => description.toLowerCase().includes(item.label.toLowerCase()))?.route ?? '/settings'
  if (value.startsWith('/capabilities')) return showcaseDestination('/capabilities', description)
  return undefined
}
