import type { Scene } from '../registry.ts'
import { demoSessionRoute } from './routes'

type Preview = { route: string; scene?: Scene }

// Each mapping opens a real renderer state for which the fixture has data.
const statePreviews: Record<string, Record<string, Preview>> = {
  V04: { 'initial full shell': { route: '/' } },
  V10: {
    'first empty': { route: '/', scene: 'empty' },
    'saved active': { route: demoSessionRoute, scene: 'populated' }
  },
  V27: { several: { route: '/profiles' } },
  V31: { installed: { route: '/capabilities?tab=skills' } },
  V32: {
    'no server': { route: '/capabilities?tab=connectors' },
    'hosted signed-out': { route: '/capabilities?tab=connectors' }
  },
  V33: {
    loaded: { route: '/capabilities?tab=toolsets' },
    enabled: { route: '/capabilities?tab=toolsets' },
    disabled: { route: '/capabilities?tab=toolsets' }
  },
  V34: { paused: { route: '/cron' } },
  V37: {
    'default Model': { route: '/settings?tab=config:model' },
    'Appearance subsections': { route: '/settings?tab=config:appearance&page=theme' }
  },
  V38: { 'theme choices': { route: '/settings?tab=config:appearance&page=theme' } },
  V48: { 'full inherited shell': { route: '/' } }
}

export function availableStates(family: string, states: string[]) {
  const previews = statePreviews[family] ?? {}
  return states.flatMap(state => previews[state] ? [{ state, ...previews[state] }] : [])
}
