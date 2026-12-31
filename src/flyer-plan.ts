import plan from './flyer-decks.json'
import type { Pt } from './geo'

// Axis and terminal from the same map as the rest of Marina Bay. Local
// positive u follows the rim north-east. v points out along the axle.
// The top of a capsule reaches 165 m. All distances are metres.
export const flyerPlan = {
  x: 793,
  z: -488,
  hub: 90,
  outer: 75,
  rim: 69.8,
  cabin: 72.93,
  halfWidth: 3.1,
  bearing: (52 * Math.PI) / 180,
  column: 14.5,
  capsules: 28,
  period: 240,
  floors: plan.decks as { h: number; points: Pt[] }[],
  inner: plan.inner as Pt[],
}
export const flyerYaw = Math.PI / 2 - flyerPlan.bearing
const c = Math.cos(flyerYaw),
  s = Math.sin(flyerYaw)
export function terminalPoint(u: number, v: number): Pt {
  return [c * u + s * v, c * v - s * u]
}
export const supports = [-1, 1].map((d) => terminalPoint(0, d * flyerPlan.column))
