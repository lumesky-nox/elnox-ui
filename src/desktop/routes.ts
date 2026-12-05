import routes from '../routes.json'
import { settingsNavigation } from '../registry.ts'

export const demoSessionRoute = '/studio-design-review'

const settingsParams = ['tab', 'page', 'pview', 'kview', 'bview']
const capabilityTabs = ['skills', 'plugins', 'connectors', 'toolsets']

export function routePath(route: string) {
  return route.split('?')[0]
}

export function desktopRoute(value: string) {
  if (!value.startsWith('/') || value.length > 160 || /[\\#]/.test(value)) return undefined
  const [path, query, ...extra] = value.split('?')
  if (extra.length || (!routes.some(route => route.path === path) && !/^\/studio-[a-z0-9-]+$/.test(path))) return undefined
  if (query === undefined) return path
  const params = new URLSearchParams(query)
  const tab = params.get('tab')
  if (path === '/capabilities' && tab && capabilityTabs.includes(tab)) return `${path}?tab=${tab}`
  if (path === '/settings' && tab && /^[a-z0-9:-]+$/.test(tab)) {
    const query = settingsParams.flatMap(key => {
      const value = params.get(key)
      return value && /^[a-z0-9:-]+$/.test(value) ? [`${key}=${value}`] : []
    })
    return `${path}?${query.join('&')}`
  }
  return path
}

export function tabDestination(route: string, label: string) {
  if (routePath(route) !== '/capabilities') return undefined
  const key = label.toLowerCase().replace(/\s*\d+$/, '').replace(/^tools$/, 'toolsets')
  return capabilityTabs.includes(key) ? `/capabilities?tab=${key}` : undefined
}

export function showcaseDestination(value: string, label: string) {
  const exact = desktopRoute(value.startsWith('tab=') ? `/settings?${value}` : value)
  if (exact && !exact.includes('?') && exact === '/capabilities') {
    const tab = capabilityTabs.find(name => new RegExp(`\\b${name}\\b`, 'i').test(label))
    return tab ? `${exact}?tab=${tab}` : exact
  }
  if (exact) return exact
  const description = `${value} ${label}`
  if (value.startsWith('/settings') || value === 'Settings') return settingsNavigation.find(item => description.toLowerCase().includes(item.label.toLowerCase()))?.route ?? '/settings'
  if (value.startsWith('/capabilities')) return showcaseDestination('/capabilities', description)
  return undefined
}


export function settingsNavDestination(route: string, marker: string | null) {
  if (routePath(route) !== '/settings' || !marker?.startsWith('nav-') || marker.startsWith('nav-toggle-')) return undefined
  const id = marker.slice(4)
  const [kind, name, page] = id.split(':')
  if (kind === 'pview') return desktopRoute(`/settings?tab=providers&pview=${name}`)
  if (kind === 'bview') return desktopRoute(`/settings?tab=billing&bview=${name}`)
  if (kind === 'kview') return desktopRoute(`/settings?tab=keys&kview=${name}`)
  if (kind === 'config' && page) return desktopRoute(`/settings?tab=config:${name}&page=${page}`)
  if (kind === 'gateway' && name) return desktopRoute(`/settings?tab=gateway&page=${name}`)
  return desktopRoute(`/settings?tab=${id}`)
}
