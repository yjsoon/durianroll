import { turns } from './drive'
import { aisle, hallLocal, local, world } from './market'
import type { GoalPoint } from './guide'
import type { Game } from './game'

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
const distance = (g: Game, p: { x: number; z: number }) => Math.hypot(p.x - g.x, p.z - g.z)
const point = (i: number) => ({ name: signs[i], x: turns[i].x, z: turns[i].z })
const bearing = (g: Game, p: GoalPoint) => Math.atan2(p.x - g.x, g.z - p.z)
const limit = (g: Game) => Math.max(53, Math.min(6250, 9 * g.d))

/** Optional compass directions only. Never supplies input or changes the
 * world. A player can take a detour at any time. We only join a nearby
 * part of the market route if the suggested pickups match their size. */
export class Directions {
  private at = -1
  private island?: string
  private lastDistance = Infinity
  private lastApproach = 0
  private rejoinAt = 0
  next?: GoalPoint
  goal?: GoalPoint
  reset(preserveIsland = false) {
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
      const { u } = hallLocal(g.x, g.z)
      const exit = u < 22 ? 23 : u < 32 ? 34 : 51
      this.next = exit < 51 ? aisleGoal(exit === 23 ? 34 : 51) : undefined
      return (this.goal = { ...aisle(exit, 0), name: exit === 23 ? 'Food stalls' : 'Market exit' })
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
      this.reset()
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
function aisleGoal(u: number) {
  return { ...aisle(u, 0), name: 'Market exit' }
}
