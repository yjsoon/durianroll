import { Yard } from '../../../src/swarm/container-port/yard'

// Coordinate inputs are thumbstick goals, never assignments to the player.
export function drive(g: Yard, x: number, z: number, boost = false): [number, number, boolean] {
  const dx = x - g.x,
    dz = z - g.z
  const norm = Math.max(Math.hypot(dx, dz), boost ? 1.4 : 0.7)
  return [dx / norm, -dz / norm, boost]
}

export function pilot(g: Yard, route: string): [number, number, boolean] {
  if (g.atHome && (route === 'home' || g.giant)) return [0, 0, false]
  if (g.giant) return [0, +(g.streetTime > 4), false]
  if (g.sailing || g.voyages) {
    if (g.z > 15 && g.x < 7) return drive(g, 8, 21, true)
    if (route === 'miss' && !g.voyages) return drive(g, 8, 1)
    if (!g.sailing && !g.caught) g.depart()
    if (g.caught) {
      if (route === 'home') {
        if (g.z > -18 || g.x > 1) return drive(g, 0, -18, true)
        return drive(g, 0, -24, true)
      }
      return drive(g, 14, 2, true)
    }
    if (g.z > -1 && g.x < 7) return drive(g, 8, g.z, true)
    if (g.z > -10) return drive(g, Math.max(8, g.shipX), -12, true)
    return drive(g, g.ringX, g.ringZ, true)
  }
  if (g.job) return [0, 0, false]
  if (g.support !== 'lift' || Math.abs(g.z - 17) > 0.15) return drive(g, 0, 17)
  const spare = route === 'alternate' ? 2 : 1
  const moves = [
    [0, 3],
    [0, spare],
    [0, 3],
    [spare, 3],
  ]
  if (route === 'unload') moves.splice(1, 0, [3, 2], [2, 3])
  const next = moves[g.moves]
  if (next) {
    g.select(next[0])
    g.select(next[1])
  } else g.depart()
  return [0, 0, false]
}
