import { spots, canTake, type Game, type Item } from './game'
import { aisle, hallLocal } from './market'
import { specs } from './props'

export const stages = [
  0.42, 1, 2, 4, 8, 16, 35, 48, 100, 250, 500, 1000, 1600, 4000, 10000, 20000, 40000, 200000,
]
export function progress(d: number) {
  const next = stages.findIndex((s) => s > d)
  return next < 1 ? 1 : (d - stages[next - 1]) / (stages[next] - stages[next - 1])
}
export function place(g: Game) {
  if (g.sea) return 'Singapore Strait'
  if (g.indoors) return 'Tiong Bahru'
  if (g.showcase > 0) return 'Marina Bay'
  const { x, z } = g
  if (g.traffic && g.d < 55) {
    const street = g.traffic.nearest(x, z, Math.min(25, Math.max(16, g.d)))
    if (street && street.length < 25) return street
    for (const [u, v, s] of g.traffic.data.centres)
      if (s.length < 25 && Math.hypot(u - x, v - z) < 50) return s
  }
  let dist = Infinity,
    name = 'Singapore'
  for (const [s, u, v] of spots) {
    const r = Math.hypot(u - x, v - z)
    if (r < dist) {
      name = s
      dist = r
    }
  }
  return name
}
// Advertise a nearby vehicle by its actual destination display. Stay
// quiet inside the market, at city scale and when the bus is behind us.
export function nearbyBus(g: Game) {
  if (g.indoors || g.d > 46 || g.showcase > 0) return
  const s = Math.sin(g.yaw),
    c = Math.cos(g.yaw)
  let found: Item | undefined,
    minimum = Math.max(36, Math.min(66, g.d * 3.1))
  for (const it of g.actors) {
    if (it.k !== 19 || !it.route || g.taken.has(it.id) || !it.motion || it.motion.fade < 0.6) continue
    const dx = it.x - g.x,
      dz = it.z - g.z
    const distance = Math.hypot(dx, dz)
    if (distance < minimum && dx * s - dz * c > -0.3 * g.d - 4) {
      minimum = distance
      found = it
    }
  }
  return found
}
export function label(t: Item) {
  if (t.k === 19 && t.route) return 'Bus ' + t.route + ' · ' + t.dest
  if (t.k === 35 && t.stop) return 'Bus stop ' + t.stop
  return t.name
}
export function pickupTone(t: Item, g: Game) {
  // Give larger things more weight without turning repeated pickups
  // into a tune. The slight variation is stable across replays.
  const variation = ((g.count * 137) % 167) / 167
  if (t.k === -2) return t.id === 'LMarina Bay Sands' ? 1175 : 920 + variation * 161
  if (t.k === -3) return 540 + variation * 187
  if (t.k === 19) return 283
  if (t.k === -1) return 204 + variation * 128
  if (t.k === 2 || t.k === 24 || t.k === 27) return 657 + variation * 130
  return 575 + variation * 184 - Math.min(337, Math.log2(t.s + 1) * 95)
}
export function caption(t: Item) {
  if (t.id === 'i0') return 'Win liao lor!'
  if (t.id === 'LMarina Bay Sands') return 'Got the whole SkyPark!'
  return t.k >= 0
    ? specs[t.k][2]
    : t.k === -3
      ? 'Island hopping!'
      : t.k === -2
        ? 'Wah, landmark!'
        : 'Can fit lah!'
}
// Don't let a flurry of tiny objects immediately overwrite the bus or
// landmark the player just collected.
export class Ticker {
  item?: Item
  until = -1
  priority = 0
  add(t: Item, g: Game) {
    const landmark = t.k === -2 || t.k === -3
    const score = landmark ? 4 : t.k === 19 ? 3 : t.k === -1 ? 1 : 2
    if (
      !landmark &&
      (t.s / g.visual < 0.032 ||
        this.until - g.elapsed > (this.priority > score ? 0 : this.priority === 1 ? 0.92 : 1.36))
    )
      return false
    this.priority = score
    this.item = t
    this.until = g.elapsed + (landmark ? 2.78 : 1.94)
    return true
  }
}
export type GoalPoint = { name: string; x: number; z: number }
export function objective(g: Game, last: number): GoalPoint | undefined {
  if (g.sea) return g.islands.find((i) => !g.taken.has(i.id))
  const hotel = g.special.find((i) => i.id === 'LMarina Bay Sands')
  if (hotel && !g.taken.has(hotel.id) && canTake(g.d, hotel.s)) return hotel
  if (g.elapsed - last < 5) return
  if (g.indoors && g.d >= 2.45) {
    const { u } = hallLocal(g.x, g.z)
    return { name: 'Seng Poh Road', ...aisle(u < 32 ? 34 : 51, 0) }
  }
  if (g.bank > 0) return
  let best: GoalPoint | undefined,
    score = Infinity
  const consider = (item: Item) => {
    if (g.taken.has(item.id) || !canTake(g.d, item.s)) return
    if ((item.lift && item.lift > g.d + 0.042) || (item.table && g.taken.has(item.table))) return
    const worth = Math.min(1, (4 * item.s) / g.d)
    const s = Math.hypot(g.x - item.x, g.z - item.z) / (0.4 + worth)
    if (s < score) {
      best = item
      score = s
    }
  }
  for (const it of g.items) {
    if (it.k < 0 || !!it.indoor !== g.indoors || (it.motion && !it.motion.turn)) continue
    consider(it)
  }
  if (g.indoors) return best ?? { name: 'Seng Poh Road', ...aisle(34, 0) }
  for (const site of g.special) consider(site)
  // Above street scale, static props disappear. The skyline is always
  // available, so the compass can point to a genuinely eligible building
  // even if the player has rolled out to sea or through a cleared area.
  if (g.d >= 12) {
    let radius = Math.max(280, g.d * 1.8)
    const search = (i: number) => {
      const [x, z, w, l, h] = g.sky[i]
      const size = Math.max(3, w, l, h)
      if (!canTake(g.d, size) || g.taken.buildings[i]) return
      const rank = Math.hypot(x - g.x, z - g.z) / (0.4 + (4 * size) / g.d)
      if (rank < score) {
        best = { x, z, name: g.names.get(i) || (h > 35 ? 'Tower block' : 'Building') }
        score = rank
      }
    }
    g.nearby(g.x, g.z, radius, search)
    if (!best && g.d >= 35) {
      while (!best && radius < 7000) {
        radius *= 2
        g.nearby(g.x, g.z, radius, search)
      }
    }
  }
  if (!best && g.traffic) {
    for (const site of g.traffic.visits) {
      for (const it of site.items) if (it.k >= 0) consider(it)
    }
  }
  return best
}
