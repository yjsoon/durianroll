import { turns } from './drive'
import { heritageTree, neighbourhood } from './heritage'
import { local, world } from './market'
import { marketExit } from './swarm/copy-guide'
import type { GoalPoint } from './guide'
import { canTake, type Game, type Item } from './game'
import { linkBay } from './swarm/city-gaps'
import { box, surfaces } from './contact'

// Names at the ends of the road segments in the tested Countdown route.
// At CBD scale whole neighbourhoods fit in the width of the durian.
const signs = [
  'Market exit',
  'Seng Poh Rd',
  'Seng Poh Rd',
  'Lim Liak St',
  'Lim Liak St',
  'Lim Liak St',
  'Ice cream cart',
  'Chess tables',
  'Tiong Bahru Rd',
  'Tiong Bahru Rd',
  'Bus stops',
  'Crossing',
  'Bird Corner',
  'Outram Rd',
  'Outram Rd',
  'Outram',
  'Chin Swee Rd',
  'Chinatown',
  'Shophouses',
  'Maxwell',
  'Maxwell',
  'Telok Ayer',
  'China Square',
  'Shenton Way',
  'Tanjong Pagar',
  'Lau Pa Sat',
  'Raffles Place',
  'Clarke Quay',
  'Havelock',
  'Redhill',
  'Tiong Bahru',
  'Outram',
  'Tanjong Pagar',
]
const sizes = [
  0.6, 3, 5, 8, 10, 10, 11, 12, 12, 12, 16, 22, 27, 31, 39, 44, 55, 66, 76, 89, 106, 126, 145, 179, 239, 277,
  298, 360, 470, 618, 790, 998, 1110,
]
const distance = (g: { x: number; z: number }, p: { x: number; z: number }) => Math.hypot(p.x - g.x, p.z - g.z)
const point = (i: number) => ({ name: signs[i], x: turns[i].x, z: turns[i].z })
const bearing = (g: Game, p: GoalPoint) => Math.atan2(p.x - g.x, g.z - p.z)
const limit = (g: Game) => Math.max(53, Math.min(6250, 9 * g.d))

// Contacts ignore ordinary street props from 150 m, before the list refreshes.
// Linkway roofs and heritage trees stay collectable.
const outgrown = (g: Game, t: Item) => g.d >= 150 && !linkBay(t) && t.k !== heritageTree
// Other props leave the world earlier, at sizes that depend on their source. The
// live list lags a rolling durian, so trust a gap only if it was built on the spot.
export const expired = (g: Game, t: Item) =>
  t.k >= 0 &&
  !g.indoors &&
  (outgrown(g, t) ||
    (t.k !== heritageTree && distance(g.listed, t) < 0.5 * g.d && !g.items.some((it) => it.id === t.id)))

// Tall blocks can fence a prop into a gap or a courtyard. Flood outwards from
// where this durian could touch it until there is open street, or the player.
export function reachable(g: Game, t: Item) {
  const d = g.d,
    reach = 0.65 * d + t.r,
    far = reach + 2 * d,
    step = d / 4
  const walls: Item[] = []
  const blocks = (w: Item) => !canTake(d, w.s) && distance(t, w) < w.r + far + d
  const block = (i: number) => {
    if (g.taken.buildings[i]) return
    const w = g.building(i)
    if (blocks(w)) walls.push(w)
  }
  g.nearby(t.x, t.z, far + d + 180, block)
  for (const i of g.large) block(i)
  for (const w of g.special) if (!g.taken.has(w.id) && blocks(w)) walls.push(w)
  const clear = (x: number, z: number) =>
    walls.every((w) => {
      if (Math.hypot(x - w.x, z - w.z) > w.r + d * 0.5) return true
      const [, , a, b, , length, width] = w.idx === undefined ? [] : g.sky[w.idx]
      const hits =
        w.k === -1 && !w.points
          ? [box(x, z, w.x, w.z, w.yaw, length || a!, width || b!, w.height!)]
          : surfaces(w, x, z, d)
      // A lower roof is a step up, so it doesn't close the way.
      return hits.every((h) => h.distance > d * 0.49 || h.top <= d * 0.81 || (h.bottom ?? 0) > d)
    })
  const seen = new Set<number>()
  const open: [number, number][] = []
  const visit = (i: number, j: number) => {
    const key = i * 1024 + j
    if (seen.has(key)) return
    seen.add(key)
    if (clear(t.x + i * step, t.z + j * step)) open.push([i, j])
  }
  const n = Math.floor(reach / step)
  for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) if (Math.hypot(i, j) * step <= reach) visit(i, j)
  while (open.length) {
    const [i, j] = open.pop()!
    if (Math.hypot(i, j) * step > far || distance(g, { x: t.x + i * step, z: t.z + j * step }) < step) return true
    // The last one in goes first, so finish with the steps that lead away.
    const u = Math.sign(i) || 1,
      v = Math.sign(j) || 1
    visit(i - u, j)
    visit(i, j - v)
    visit(i, j + v)
    visit(i + u, j)
  }
  return false
}

/** Optional compass directions only. Never supplies input or changes the
 * world. A player can take a detour at any time. We only join a nearby
 * part of the market route if the suggested pickups match their size. */
export class Directions {
  private at = -1
  private island?: string
  private lastDistance = Infinity
  private lastApproach = 0
  private rejoinAt = 0
  private detour?: Item
  private searchAt = 0
  private checkAt = 0 // A way in can become too narrow as the durian grows.
  next?: GoalPoint
  goal?: GoalPoint
  reset(preserveIsland = false) {
    this.detour = undefined
    this.searchAt = 0
    this.at = -1
    this.goal = this.next = undefined
    if (!preserveIsland) this.island = undefined
    this.lastDistance = Infinity
    this.rejoinAt = 0
  }
  // The closest island can change as growth clears the next gate. Keep
  // pointing to the same destination until it is picked up or a pin wins.
  strait(g: Game) {
    let target = this.island && g.islands.find((i) => i.id === this.island)
    if (!target || !g.eligible(target)) {
      let best = Infinity
      target = undefined
      for (const it of g.islands) {
        if (!g.eligible(it)) continue
        const r = distance(g, it)
        if (r < best) {
          best = r
          target = it
        }
      }
      this.island = target?.id
    }
    return this.island
  }
  // A separate choice, never a replacement for the player's course. Keep
  // it still long enough to select, even as new pickups enter the map.
  alternative(g: Game, primary = this.goal): Item | undefined {
    if (g.indoors || g.sea || g.d < 4.08 || g.d >= 1360 || g.taken.has('LMarina Bay Sands')) return
    if (g.trial || g.outing || g.spotting || g.walk || g.afterSchool || g.portRun || g.tricks || g.highwayOnly) return
    const range = Math.min(1800, 5 * g.d)
    const heading = primary && bearing(g, primary)
    const distinct = (t: Item) =>
      heading === undefined || (t.id !== primary?.id && Math.cos(heading - bearing(g, t)) < 0.8)
    const held = this.detour
    if (
      held &&
      g.eligible(held) &&
      !expired(g, held) &&
      distance(g, held) <= range &&
      distinct(held) &&
      (held.k === -2 || held.s >= g.d / 16) &&
      (held.k < 0 || g.d < this.checkAt || reachable(g, held))
    ) {
      if (g.d >= this.checkAt) this.checkAt = g.d * 1.05
      return held
    }
    this.detour = undefined
    if (g.elapsed < this.searchAt) return
    this.searchAt = g.elapsed + 0.75

    // Group by neighbourhood at the current scale. Aim at a real pickup,
    // never the empty centre of the group. A landmark can stand alone.
    const cells = new Map<number, { target: Item; weight: number; count: number }>()
    let best = 0
    const consider = (t: Item) => {
      const r = distance(g, t) / g.d
      if (r < (t.k === -2 ? 1 : 1.3) || r > range / g.d || !g.eligible(t) || !distinct(t)) return
      const worth = 4 * t.s / g.d
      if (t.k === -2) {
        const score = (3 + worth) / (1 + r)
        if (score > best) {
          best = score
          this.detour = t
        }
        return
      }
      // At most five cells either side, so a stride of 16 separates rows.
      const key = Math.round((t.x - g.x) / g.d) * 16 + Math.round((t.z - g.z) / g.d)
      const cell = cells.get(key)
      if (!cell) cells.set(key, { target: t, weight: worth, count: 1 })
      else {
        cell.count++
        cell.weight += worth
        if (t.s > cell.target.s) cell.target = t
      }
    }
    for (const t of g.special) if (t.k === -2) consider(t)
    for (const t of g.items) {
      // Void-deck goods stay listed after the durian is too wide to roll in.
      if (t.id.startsWith('vd')) continue
      if (t.k < 0 || t.indoor || t.motion || t.lift || t.table || t.s < g.d / 16 || outgrown(g, t)) continue
      consider(t)
    }
    if (g.d >= 12)
      g.nearby(g.x, g.z, range, (i) => {
        if (g.taken.buildings[i]) return
        const size = g.buildingSize(i)
        if (size >= g.d / 16 && canTake(g.d, size)) consider(g.building(i))
      })
    const groups = [...cells.values()]
      .filter((c) => c.count > 1)
      .map(({ target, weight }) => ({ target, score: Math.min(3, weight) / (1 + distance(g, target) / g.d) }))
      .sort((a, b) => b.score - a.score)
    for (const { target, score } of groups) {
      if (score <= best) break
      if (target.k >= 0 && !reachable(g, target)) continue
      const zone = target.name === 'Building' && neighbourhood(target.x, target.z)
      this.detour = zone ? { ...target, name: zone.area + ' blocks' } : target
      this.checkAt = g.d * 1.05
      break
    }
    return this.detour
  }
  private join(g: Game) {
    let best = Infinity,
      at = -1
    for (let i = 1; i < turns.length; i++) {
      const a = turns[i - 1],
        b = turns[i]
      if (g.d < sizes[i] * 0.62 || g.d > sizes[i] * 2.15) continue
      const u = b.x - a.x,
        v = b.z - a.z
      const t = Math.max(0, Math.min(1, ((g.x - a.x) * u + (g.z - a.z) * v) / (u * u + v * v)))
      const perpendicular = Math.hypot(g.x - a.x - u * t, g.z - a.z - v * t)
      if (perpendicular > Math.max(17, g.d * 1.7)) continue
      const cost = perpendicular + Math.abs(Math.log(g.d / sizes[i])) * g.d * 0.5
      if (cost < best) {
        best = cost
        at = i
      }
    }
    return at
  }
  read(g: Game) {
    this.goal = this.next = undefined
    if (g.sea) return
    if (g.trial || g.outing || g.spotting || g.taken.has('LMarina Bay Sands')) {
      this.reset()
      return
    }
    if (g.indoors && !g.countdown) {
      this.reset()
      return
    }
    if (g.indoors) {
      this.at = 0
      return (this.goal = marketExit)
    }
    if (g.d < 4.08) {
      const p = local(g.x, g.z)
      if (p.f > 45 && p.f < 91.4 && p.r >= -9 && p.r < 1) {
        // Keep the arrow ahead of the curb cut. Aim at the centre
        // of the produce, then the first row of larger stalls. Aiming
        // at the base of the wall blocks a fruit over a metre across.
        const lead = Math.min(5, Math.max(1.6, g.d * 1.4))
        const next = Math.min(95, p.f + lead)
        const pavement = next > 65 ? -5.54 : next > 61 ? -5.95 : -6.5
        const side = Math.max(pavement, -7.4 + g.d * 0.63)
        this.at = next > 76 ? 2 : next > 64 ? 1 : 0
        this.lastDistance = Infinity
        this.lastApproach = g.elapsed
        this.next = point(next > 64 ? 2 : 1)
        return (this.goal = {
          ...world(next, side),
          name: g.d < 2.24 ? 'Fruit delivery' : 'Fruit crates',
        })
      }
    }
    if (!g.countdown) {
      this.at = -1
      this.lastDistance = Infinity
      this.rejoinAt = 0
      return
    }
    if (g.d >= 1360) {
      const sands = g.special.find((a) => a.id === 'LMarina Bay Sands')
      if (sands && g.eligible(sands)) return (this.goal = sands)
      return
    }
    if (g.elapsed < this.rejoinAt) return
    if (this.at < 0) this.at = this.join(g)
    if (this.at < 0) return
    if (this.at === 0 || distance(g, turns[this.at]) < turns[this.at].gate) {
      // Loop back past the bay until there is enough mass for the hotel.
      // The later lap is much larger than the first trip down Shenton.
      this.at = this.at + 1 === turns.length ? turns.length - 9 : this.at + 1
      this.lastDistance = Infinity
    }
    const r = distance(g, turns[this.at])
    if (r < this.lastDistance - Math.max(0.4, g.d * 0.06)) {
      this.lastApproach = g.elapsed
      this.lastDistance = r
    }
    if (
      r > limit(g) ||
      g.elapsed - this.lastApproach > 4.5 ||
      g.d < sizes[this.at] * 0.52 ||
      (this.at < turns.length - 9 && g.d > 50 && g.d > sizes[this.at] * 2.3)
    ) {
      this.reset()
      this.rejoinAt = g.elapsed + 3
      return
    }
    if (this.at + 1 < turns.length) this.next = point(this.at + 1)
    return (this.goal = point(this.at))
  }
  // Use the minimap's existing world-to-pixel transform. The line is
  // dashed so a footpath or gold dot is still visible underneath it.
  paint(p: CanvasRenderingContext2D, g: Game, k: number) {
    const t = this.goal
    if (!t) return
    const { x, z } = g
    p.save()
    p.lineCap = 'round'
    p.lineJoin = 'round'
    p.beginPath()
    p.moveTo(x, z)
    p.lineTo(t.x, t.z)
    if (this.next) p.lineTo(this.next.x, this.next.z)
    p.lineWidth = 10 / k
    p.strokeStyle = '#143e56cf'
    p.stroke()
    p.setLineDash([10 / k, 8 / k])
    p.lineWidth = 5 / k
    p.strokeStyle = '#fff4aa'
    p.stroke()
    p.setLineDash([])
    const q = Math.min(distance(g, t), 130 / k)
    const a = bearing(g, t)
    p.translate(x + q * Math.sin(a), z - q * Math.cos(a))
    p.rotate(a)
    p.beginPath()
    p.moveTo(-10 / k, 6 / k)
    p.lineTo(0, -7 / k)
    p.lineTo(10 / k, 6 / k)
    p.lineWidth = 12 / k
    p.strokeStyle = '#12384e'
    p.stroke()
    p.lineWidth = 6 / k
    p.strokeStyle = '#ffda3e'
    p.stroke()
    p.restore()
  }
}
