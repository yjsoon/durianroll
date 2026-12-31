import { readFileSync } from 'node:fs'
import { River } from '../../../src/swarm/river-run/river'
import type { Run } from '../../../src/swarm/river-run/run'

export const river = new River(JSON.parse(readFileSync('public/swarm/river-run/river.json', 'utf8')))

// Only supply stick axes and the boost button. For the wake challenge let
// the first launch leave its pier, then pulse boost to stay astern.
export function input(g: Run, route: string): [number, number, boolean] {
  const t = g.streetTime
  if (route === 'giant') return [0, +(t >= 10), true]
  if (route === 'water' || route === 'surf') {
    const start = route === 'surf' ? 10 : 0
    if (t < start) return [0, 0, false]
    if (t < start + 0.84) return [1, 0, true]
    if (route === 'surf' && !g.surfed) return [0, 1, t < start + 3 || g.s < g.fleet[0].s - 12]
  }
  return [0, 1, true]
}
