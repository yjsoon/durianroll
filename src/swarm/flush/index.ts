import type { Item, Motion } from '../../items'
import { mynah, pigeon } from '../../neighbours'

export const flushCooldown = 7

// A bird the durian can collect no longer takes off, but it still startles:
// one wingbeat and a hop a third of its own length high, less for fowl. The
// hop adds height only. The bird keeps its seeded walk along the corridor,
// so the durian finds it on the ground exactly where it would have been.
export type Hop = { at: number; duration: number; lift: number; descent?: number }

// A flick can bring the durian in before the original landing. Join the
// descent at the current height and finish within the available time.
export function hopHeight(hop: Hop, age: number) {
  if (age >= hop.duration) return 0
  if (hop.descent !== undefined) return hop.descent * (hop.duration - age)
  const f = age / hop.duration
  return hop.lift * 4 * f * (1 - f)
}

type Roll = { x: number; z: number; d: number; vx?: number; vz?: number }
const hops = new WeakMap<Motion, Hop>()

export function flutter(it: Item, t: number, dt: number, roll: Roll) {
  const m = it.motion!,
    last = m.flight
  let hop = last === undefined ? undefined : hops.get(m)
  if (hop?.at !== last) hop = undefined
  const since = t - (last ?? t)
  const airborne = hop && since >= 0 && since < hop.duration
  // A hop may repeat after 3 s. A full flush still holds the bird at its
  // landing spot for up to 7 s, and a hop must not cut that short.
  const rested = last === undefined || since < 0 || since > (hop ? 3 : flushCooldown)
  if (dt > 0 && (airborne || rested) && it.s * 4 <= roll.d + 1e-7) {
    const flier = it.k === pigeon || it.k === mynah
    const duration = flier ? 0.36 : 0.3
    // Seconds until the ordinary pickup reach could arrive, at the durian's
    // present speed plus a bird's walking pace, less two physics steps.
    const dx = roll.x - it.x,
      dz = roll.z - it.z,
      vx = roll.vx ?? 0,
      vz = roll.vz ?? 0
    const gap = Math.sqrt(dx * dx + dz * dz) - roll.d * 0.65 - it.r - 0.2
    const spare = gap / (Math.sqrt(vx * vx + vz * vz) + 1) - 2 * dt
    if (hop && airborne) {
      // Use the previous rendered height as the start of a shorter
      // descent. Keep one step in hand for possible acceleration.
      const landing = since + Math.max(0, spare + dt)
      if (landing < hop.duration) {
        hop.descent = (it.lift ?? 0) / (landing - since + dt)
        hop.duration = landing
      }
    } else if (spare >= duration && spare < duration + 0.12) {
      // Hop only while there is time to land first. A bird that is already
      // too close stays down and is simply collected. Flockmates rise to
      // slightly different heights, fixed by their seed.
      const height = (flier ? 0.26 : 0.13) + 0.06 * ((m.offset * 7.31) % 1)
      hops.set(m, (hop = { at: t, duration, lift: it.s * height }))
      m.flight = t
    }
  }
  return hop
}
