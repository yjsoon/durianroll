import type { Game } from '../../game'
import type { Item } from '../../items'
import { box, circle, type Contact } from '../../contact'
import { clamp, type Pt } from '../../geo'
import { shuttleRoutes } from '../../aviation'
import { mynah } from '../../neighbours'
import { airportAngle, changi, doors, terminalName } from '../../changi'
import airport from '../../changi.json'

// Local -Z points from the northern end of T3's departure hall to Jewel.
// Compress walking distances, not rolling or baggage sizes. The existing
// T2–T3 guideway stays in the runway frame, through v = -14 m.
const [u, v] = airport.terminals[2].outline.find(([x, z]) => x > -100 && x < -90 && z > 340 && z < 350)!
export const bearing = Math.atan2(-u, v)
const c = Math.cos(bearing), s = Math.sin(bearing)
export const track = shuttleRoutes[0][4][1]
export const local = (a: number, b: number): Pt => [a * c + b * s, b * c - a * s]
export const centre = local(0, track)
export const trainX = (t: number) => ((t * 8 + 48) % 112) - 56
export const height = (x: number, z: number) =>
  z > 30 ? clamp((72 - z) / 16, 0, 1) * 6 : clamp((Math.hypot(x, z) - 12) / 12, 0, 1) * 6
export const pool = 7.6, hole = 3.5, mouth = Math.sqrt(30 ** 2 - 25)
export const planters: Pt[] = []
for (let i = 0; i < 12; i++) {
  const a = ((i + 0.5) * Math.PI) / 6
  for (const r of [16, 20.5]) planters.push([Math.sin(a) * r, Math.cos(a) * r])
}
export const pillars = [-10, 10].flatMap(x => [76, 84, 92].map(z => [x, z] as Pt))
export const lap = 16 + Math.PI * 3.2
export function carousel(distance: number, sign: number) {
  const half = lap / 2, m = distance % half, dir = distance % lap < half ? 1 : -1
  const a = Math.max(0, m - 8) / 1.6
  return {
    x: sign * (5 - dir * 1.6 * Math.cos(a)),
    z: 83 + dir * (4 - Math.min(8, m) - 1.6 * Math.sin(a)),
    yaw: -sign * a + (dir < 0 ? Math.PI : 0),
  }
}

// The bird uses the game's living cargo catalogue. Everything else is
// private to the outing, with no global catalogue or save allocation.
export const kinds = { tag: -101, pineapple: -102, gold: -103, case: -104, orchid: -105, cart: -106, mynah }
export type Kind = keyof typeof kinds
export type Find = Item & { kind: Kind; belt: number; offset: number }
const names = { tag: 'Bag tag', pineapple: 'Pineapple tart', gold: 'Gold suitcase', case: 'Cabin bag', orchid: 'Vanda', cart: 'Trolley', mynah: 'Javan myna' }
function baggage() {
  const items: Find[] = []
  function add(kind: Kind, x: number, z: number, span: number, belt = 0, offset = 0) {
    items.push({ id: `jewel-interior/${kind}/${items.length}`, k: kinds[kind], kind, x, z, belt, offset,
      s: span, yaw: 0, name: names[kind], r: span * 0.46, lift: belt ? 0.36 : height(x, z) })
  }
  for (let i = 0; i < 16; i++) add(i % 2 ? 'tag' : 'pineapple', Math.sin(i) * 0.16, 92 - 0.8 * i, Math.min(0.25, 0.15 + i * 0.012))
  for (const sign of [-1, 1]) {
    for (let i = 0; i < 12; i++) add(i ? 'case' : 'gold', 0, 0, i ? [0.56, 0.39, 0.68][i % 3] : 0.31, sign, i * lap / 12 + (sign < 0 ? 16 : 5))
    for (let i = 0; i < 7; i++) add('tag', sign * 2.26, 86 - i, 0.15)
    for (let i = 0; i < 4; i++) add('cart', sign * 8, 78 + 2.8 * i, 1.04)
    for (let i = 0; i < 7; i++) add('pineapple', sign * 8, 89 + 0.82 * i, 0.15)
  }
  for (let i = 0; i < 18; i++) add(i % 3 ? 'tag' : 'pineapple', 0, 76 - i * 2.65, 0.15)
  for (let i = 0; i < 48; i++) {
    const a = i * Math.PI / 24
    add(i % 3 ? 'pineapple' : 'tag', Math.sin(a) * 10, Math.cos(a) * 10, 0.15)
    if (i % 2 === 0) add('tag', Math.sin(a) * 26, Math.cos(a) * 26, 0.15)
  }
  for (const a of [0.5, 1, 1.5]) add('orchid', 26 * Math.sin(a), 26 * Math.cos(a), 0.15)
  for (const a of [0, Math.PI / 2, Math.PI]) add('mynah', 9.4 * Math.sin(a), 9.4 * Math.cos(a), 0.246)
  return items
}

export type Goal = 'cases' | 'orchids' | 'train'
export const stamps = { cases: 'Matching pair', orchids: 'Orchid trail', train: 'Skytrain spotter' }
export const departure = (terminal: boolean) => {
  const [x, z] = terminal ? doors.get(terminalName(3))! : changi(84, 82)
  return { x, z, yaw: terminal ? airportAngle : Math.atan2(14893 - x, z + 8314) }
}

export class Jewel {
  readonly items = baggage()
  readonly goals = new Set<Goal>()
  matched = new Set<number>()
  orchids = 0
  wet = false
  paused = false
  departed = false
  splash = -10
  notice = ''
  until = -1
  private bridges
  constructor(readonly game: Game) {
    this.bridges = game.footbridges
    game.footbridges = []
    Object.assign(game, { x: 0, z: 93, yaw: 0, onDeck: false, outing: true, quick: true, items: [] })
    this.belts()
  }
  leave() {
    const g = this.game
    this.departed = true
    g.footbridges = this.bridges
    g.flick.clear()
    g.traction.reset()
    g.items = g.stock
    Object.assign(g, departure(g.z > 56), { vx: 0, vz: 0, moving: false, boosting: false, quick: false })
  }
  private belts() {
    for (const t of this.items) if (t.belt && !this.game.taken.has(t.id))
      Object.assign(t, carousel(t.offset + this.game.streetTime * 1.45, t.belt))
  }
  private stamp(id: Goal) {
    if (this.goals.has(id)) return
    this.goals.add(id)
    this.game.points += 500
    this.game.lastSite = this.game.elapsed
    this.notice = (this.goals.size === 3 ? 'All three stamps!' : stamps[id]) + '  +500'
    this.until = this.game.streetTime + 2.3
  }
  private push({ distance, nx, nz }: Contact) {
    const g = this.game, overlap = g.d / 2 - distance
    if (overlap <= 0) return
    g.x += overlap * nx
    g.z += overlap * nz
    const speed = Math.max(0, -g.vx * nx - g.vz * nz)
    g.vx += nx * speed
    g.vz += nz * speed
    if (speed > 0.6) {
      g.hitPower = Math.min(1, speed / (g.d * 3))
      g.lastHit = g.elapsed
      g.traction.impact(g.hitPower)
    }
  }
  private walls() {
    const g = this.game
    if (g.z > 68) {
      g.x = clamp(g.x, -13 + g.d / 2, 13 - g.d / 2)
      g.z = Math.min(98 - g.d / 2, g.z)
      for (const side of [-1, 1]) this.push(circle(g.x - side * 5, g.z - clamp(g.z, 79, 87), 1.78, 0.36))
      for (const [x, z] of pillars) this.push(circle(g.x - x, g.z - z, 0.44, 9))
    }
    if (g.z > 25 && g.z < 76) {
      for (const sign of [-1, 1]) this.push(box(g.x, g.z, sign * 17, (mouth + 72) / 2, 0, 24, 72 - mouth, 15))
    }
    if (g.z <= 30) {
      const r = Math.hypot(g.x, g.z)
      if (r + g.d / 2 > 30 && (g.z < 0 || Math.abs(g.x) * 30 > 5 * r))
        this.push({ distance: 30 - r, nx: -g.x / r, nz: -g.z / r, top: 14 })
      this.push(circle(g.x, g.z, hole, 1))
      for (const [x, z] of planters) this.push(circle(g.x - x, g.z - z, 1.5, 10))
      // At the two high banks the viaduct becomes a wall. The central
      // arch stays open to small fruit and to giants down at pool level.
      const clear = 8.93 - g.d
      if (clear < 6) {
        const cutoff = Math.sqrt((12 + 2 * clear) ** 2 - track ** 2)
        for (const sign of [-1, 1]) {
          const [x, z] = local(sign * (cutoff + 16), track)
          this.push(box(g.x, g.z, x, z, bearing, 32, 3.26, 10.6))
        }
      }
    }
  }
  private collect() {
    const g = this.game
    const y = height(g.x, g.z) + g.d / 2
    for (const t of this.items) {
      if (Math.abs(g.z - t.z) > 4 || Math.abs(g.x - t.x) > 4 || g.taken.has(t.id)) continue
      const dx = g.x - t.x, dz = g.z - t.z
      const reach = g.d * 0.55 + t.r
      if (Math.hypot(dx, dz, Math.max(0, t.lift! - y, y - t.lift! - t.s)) > reach &&
          !(Math.hypot(dx, dz) < reach && Math.abs(height(g.x, g.z) - t.lift!) < g.d * 0.45)) continue
      // Only the exposed side of this carousel can surrender a case.
      if (t.belt && (Math.abs(g.x) - 5) * (Math.abs(t.x) - 5) + (g.z - clamp(g.z, 79, 87)) * (t.z - clamp(t.z, 79, 87)) <= 0) continue
      if (!g.eligible(t)) {
        if (t.kind === 'cart') this.push(circle(dx, dz, 0.46, 1))
        if (this.until <= g.streetTime) {
          this.notice = `${t.name} · ${(4 * t.s).toFixed(2)} m needed`
          this.until = g.streetTime + 1
        }
        continue
      }
      g.take(t)
      if (t.kind === 'gold') {
        this.matched.add(t.belt)
        if (this.matched.size === 2) this.stamp('cases')
      }
      if (t.kind === 'orchid' && ++this.orchids === 3) this.stamp('orchids')
    }
  }
  step(dt: number, side: number, forward: number, boost = false) {
    if (this.paused || this.departed || dt <= 0) return
    const g = this.game
    const n = Math.ceil(dt * 90)
    for (let i = 0; i < n; i++) {
      g.step(dt / n, side, forward, boost)
      this.belts()
      if (g.z < 55 && g.z > 32 && Math.abs(g.x) < 3.8)
        g.z += (g.x > 1.85 ? 1 : -1) * 2.35 * dt / n
      if (g.d > 4.4) {
        g.bank += g.d - 4.4
        g.d = 4.4
      }
      this.walls()
      this.collect()
      const wet = Math.hypot(g.x, g.z) < pool + g.d * 0.24
      if (wet && !this.wet) g.lastShower = this.splash = g.streetTime
      this.wet = wet
      if (Math.hypot(g.x - 9, g.z - 3) < 2.3 && Math.abs(trainX(g.streetTime) - 12) < 8 && Math.cos(g.yaw) > 0.8)
        this.stamp('train')
      if ((g.x > 27 && Math.abs(g.z) < 2.7) || (g.x > 10.5 && Math.abs(g.z - 95) < 2.25)) {
        this.departed = true
        return
      }
    }
  }
}
