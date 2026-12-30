import type { Item } from './items'
import { area, centroid, inPoly, type Pt } from './geo'

// The longest straight line across an island connects vertices of its
// convex hull. Never use the shorter of two axis-aligned projections.
export function span(points: Pt[]) {
  if (points.length < 2) return 0
  const line = points.slice().sort(([a, b], [x, z]) => a - x || b - z)
  const half = (p: Pt[]) => {
    const edge: Pt[] = []
    for (const c of p) {
      while (edge.length >= 2) {
        const a = edge[edge.length - 2],
          b = edge[edge.length - 1]
        if ((b[0] - a[0]) * (c[1] - a[1]) > (b[1] - a[1]) * (c[0] - a[0])) break
        edge.pop()
      }
      edge.push(c)
    }
    return edge.slice(0, -1)
  }
  const hull = half(line).concat(half(line.reverse()))
  let squared = 0
  for (let i = 0; i < hull.length; i++)
    for (let j = i + 1; j < hull.length; j++) {
      const dx = hull[i][0] - hull[j][0],
        dz = hull[i][1] - hull[j][1]
      squared = Math.max(squared, dx * dx + dz * dz)
    }
  return Math.ceil(Math.sqrt(squared))
}

export type Island = Item & { idx: number; area: number; points: Pt[] }
export function measureIsland(points: Pt[], idx: number, name: string): Island {
  const centre = centroid(points)
  const [x, z] = inPoly(centre[0], centre[1], points) ? centre : points[0]
  const s = span(points)
  return {
    id: 'i' + idx,
    name,
    idx,
    k: -3,
    x,
    z,
    s,
    points,
    area: Math.abs(area(points)) / 1e6,
    r: Math.min(1150, s * 0.18),
    yaw: 0,
  }
}

// Each piece of land has an independent payoff. The small island bonus
// keeps the Southern Islands useful. Industrial and reclaimed land supply
// most of the mass for the mainland. No reference to the next target.
export function islandGain(areaKm2: number) {
  return Math.round(800 + 590 * areaKm2 + 36 * areaKm2 * areaKm2)
}
export function landingRadius(it: Item, d: number) {
  return it.idx === 0 ? 2400 : Math.min(1650, Math.max(145, d * 0.105) + it.r * 0.54)
}
export const finalSize = 210000
