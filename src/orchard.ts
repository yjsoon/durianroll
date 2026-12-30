import raw from './orchard.json'
import type { Pt } from './geo'

// Four surveyed pieces of ION Orchard share one collectible and pivot.
// +x is east and +z south. Keep local and map-space rings aligned.
export const ionOrigin: Pt = [-2673, -2095]
const layer = (p: typeof raw.base) => {
  const local: Pt[] = p.ring.map(([x, z]) => [x * 0.1, z * 0.1])
  const points: Pt[] = local.map(([x, z]) => [x + ionOrigin[0], z + ionOrigin[1]])
  return { local, points, low: p.low, high: p.high }
}
export const ionBase = layer(raw.base),
  ionUpper = layer(raw.upper),
  ionCanopy = layer(raw.canopy),
  ionTower = layer(raw.tower)
export const ionLevels = [ionBase, ionUpper, ionCanopy, ionTower]
export const ionRadius = Math.ceil(
  Math.max(...ionLevels.flatMap((p) => p.local.map(([x, z]) => Math.hypot(x, z)))),
)
// Branching supports are illustrative, inside the recorded overhang.
export const ionPosts: Pt[] = [
  [-28, -53],
  [-14, -67],
  [-3, -65],
  [12, -59],
]
export const ionVisit = {
  name: 'ION Orchard',
  landing: [-2658.94, -2198.9] as Pt,
  yaw: -3.018,
  words: 'ion orchard orchard residences orchard turn mall shopping',
  index: -1,
}
