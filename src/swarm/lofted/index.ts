import { surfaces } from '../../contact'
import type { Game } from '../../game'
import type { Item } from '../../items'

// An ordinary pickup used to test the plan only: anything inside the reach
// disc was taken, however far beneath a durian riding the rooftops. Below
// skyline scale the catch now ends a skirt under the rind. On the ground,
// and on anything lower than the skirt, nothing changes.
export const Lofted = {
  /** Depth of the catch under the rind, in diameters: one radius of air. */
  skirt: 0.5,
  /** Seconds a durian must be pinned before it bears down. */
  patience: 1,
  /** From this diameter the durian crosses the city on its roofs and feeds on what is under them. */
  skyline: 100,
  /** The tests switch these off to roll the original rule, or the skirt without relief. */
  enabled: true,
  relief: true,
}
// Pushed out by a wall again within this long, it is still being held.
const lapse = 0.3
// Sliding further than this many diameters is headway, not being held.
const slack = 0.25

type Hold = { x: number; z: number; since: number; pushed: number }
const holds = new WeakMap<Game, Hold>()

/** A solid wall pushed the durian out on this step. */
export function pressed(g: Game) {
  const now = g.elapsed
  let h = holds.get(g)
  if (!h) holds.set(g, (h = { x: g.x, z: g.z, since: now, pushed: now }))
  if (now < h.pushed || now - h.pushed > lapse || Math.hypot(g.x - h.x, g.z - h.z) > g.d * slack) {
    h.x = g.x
    h.z = g.z
    h.since = now
  }
  h.pushed = now
}

// The skirt alone strands a durian wedged on a roof between towers it can
// neither climb nor pass: its food is on the street. Pushing at the walls
// without headway, it bears down and takes what is under it as it used to.
export function pinned(g: Game) {
  const h = holds.get(g),
    now = g.elapsed
  return !!h && Lofted.relief && now >= h.pushed && now - h.pushed <= lapse && now - h.since >= Lofted.patience
}

/** True when a top stands too far under the rind, `base` above the ground, to be touching it. */
export function lofted(g: Game, base: number, top: number) {
  return Lofted.enabled && g.d < Lofted.skyline && base - top > g.d * Lofted.skirt && !pinned(g)
}

/** The same test for a loose prop or walker, by the height of its modelled body. */
export function beneath(g: Game, t: Item, base: number) {
  const floor = t.lift ?? 0
  // Nearly every call ends here: a durian on the street, or one low enough
  // to reach the ground the item stands on.
  if (!lofted(g, base, floor)) return false
  let top = 0
  for (const hit of surfaces(t, g.x, g.z, Infinity)) top = Math.max(top, hit.top)
  return lofted(g, base, floor + top)
}
