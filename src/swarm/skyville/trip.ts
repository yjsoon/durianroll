import { box, type Contact } from '../../contact'
import { Game } from '../../game'
import { smooth } from '../../geo'
import { makeProp, type Item } from '../../items'
import { mynah } from '../../neighbours'
import { firstParkItem as park } from '../../park-art'

export type Level = 1 | 36 | 47
export const levels: Level[] = [1, 36, 47]
export const height = (level: Level) => (level - 1) * 3
// The middle deck opens north; the street and roof aprons face south.
export const side = (level: Level) => (level === 36 ? -1 : 1)
export const stops: Record<Level, { x: number; to: Level }[]> = {
  1: [
    { x: -16, to: 47 },
    { x: 0, to: 36 },
  ],
  36: [
    { x: 0, to: 1 },
    { x: 16, to: 47 },
  ],
  47: [
    { x: -16, to: 1 },
    { x: 16, to: 36 },
  ],
}
export const beds = [-20, -8, 8, 20]
export const maxSize = 3.2
const ice = park + 4,
  boat = park + 5,
  wind = park + 6,
  pop = park + 7
const disc = park + 9,
  basket = park + 10,
  kite = park + 11
const flowers = [park + 2, park]
export type Find = Item & { level: Level }
function trail() {
  const items: Find[] = []
  function add(level: Level, k: number, x: number, u: number) {
    const id = `skyville/${level}/${items.length}`
    items.push({ ...makeProp(id, k, x, side(level) * u, items.length * 2.4), level })
  }
  for (let i = 0; i < 10; i++) add(1, [ice, pop, wind][i % 3], 0, 14 - i)
  for (const level of levels) {
    for (const { x } of stops[level]) {
      if (level === 1 && x === 0) continue
      for (let i = 0; i < 6; i++) add(level, [boat, wind, pop][i % 3], x, 5 + i)
    }
    for (let i = -15; i <= 15; i += 1.5) {
      if (i === 0) continue
      add(level, level === 1 ? ice : level === 36 ? disc : basket, i, 12)
    }
    if (level === 1) continue
    add(level, mynah, level === 36 ? 4 : -4, 12)
    // The outer lap has progressively bigger prizes, away from the short path.
    for (let i = -16; i <= 16; i += 2) add(level, level === 36 ? disc : kite, i, 19)
  }
  add(36, flowers[0], 0, 12)
  add(47, flowers[1], 16, 12)
  return items
}

type Ride = { x: number; to: Level; time: number; duration: number }
export class SkyVille {
  readonly game = new Game()
  readonly items = trail()
  readonly blooms = this.items.filter((t) => flowers.includes(t.k))
  readonly birds = this.items.filter((t) => t.k === mynah)
  level: Level = 1
  ride?: Ride
  floor = 0
  paused = false
  complete = false
  bonus = false
  cue = (_name: 'lift' | 'bell' | 'bloom' | 'finish' | 'pick' | 'bump') => {}
  armed = true
  // Closed fraction of each landing door. The call zone is larger than
  // the threshold, with dwell and a separate light curtain for cargo.
  readonly panels = [1, 1]
  readonly dwell = [0, 0]
  private updateDoors(dt: number) {
    const g = this.game,
      u = side(this.level) * g.z
    for (const [i, { x }] of stops[this.level].entries()) {
      const dx = Math.abs(g.x - x)
      const load = g.d * 0.8
      const across = dx < 2.6 + load && Math.abs(u - 3) < load + 0.15
      const near = dx < 4.3 && u < 10.8
      if (across || near) this.dwell[i] = 0.92
      else this.dwell[i] = Math.max(0, this.dwell[i] - dt)
      const opening = this.dwell[i] > 0
      this.panels[i] = Math.max(0, Math.min(1, this.panels[i] + (opening ? -2.84 : 1.93) * dt))
    }
  }
  constructor() {
    Object.assign(this.game, {
      x: 0,
      z: 15.5,
      yaw: 0,
      quick: true,
      outing: true,
      onDeck: false,
      items: [],
      footbridges: [],
    })
  }
  get found() {
    return this.blooms.filter((t) => this.game.taken.has(t.id)).length
  }
  get door() {
    const r = this.ride
    return r ? smooth(0, 0.45, Math.min(r.time, r.duration - r.time)) : 0
  }
  private push({ distance, nx, nz }: Contact) {
    const g = this.game,
      overlap = g.d / 2 - distance
    if (overlap <= 0) return
    g.x += nx * overlap
    g.z += nz * overlap
    const speed = Math.max(0, -g.vx * nx - g.vz * nz)
    g.vx += speed * nx
    g.vz += speed * nz
    if (speed > g.d && g.elapsed - g.lastHit > 0.4) {
      g.hitPower = Math.min(1, speed / (3 * g.d))
      g.lastHit = g.elapsed
      g.hitX = nx
      g.hitZ = nz
      g.hitSide = nx * Math.cos(g.yaw) + nz * Math.sin(g.yaw)
      g.traction.impact(g.hitPower)
      if (g.flick.running) g.flick.hit(g.elapsed, g.hitPower)
      this.cue('bump')
    }
  }
  private walls() {
    const g = this.game,
      s = side(this.level)
    const plane = (distance: number, nx: number, nz: number) => this.push({ distance, nx, nz, top: 5 })
    plane(24 - Math.abs(g.x), -Math.sign(g.x), 0)
    plane(22 - s * g.z, 0, -s)
    plane(3 + s * g.z, 0, s)
    const mouths = stops[this.level]
    let edge = -25
    for (const stop of mouths) {
      const end = stop.x - 2.5
      this.push(box(g.x, g.z, (end + edge) / 2, 0, 0, end - edge, 6, 5))
      edge = stop.x + 2.5
    }
    this.push(box(g.x, g.z, (25 + edge) / 2, 0, 0, 25 - edge, 6, 5))
    // Solid jambs and moving leaves. Test both sides of the opening at
    // every 90 Hz substep, including a fast reversal across the sill.
    for (const [i, { x }] of mouths.entries()) {
      const width = this.panels[i] * 2.5
      if (width > 0.001)
        for (const j of [-1, 1])
          this.push(box(g.x, g.z, x + j * (2.5 - width / 2), s * 3, 0, width, 0.14, 4.5))
      if (Math.abs(g.x - x) < 2.5 && s * g.z < 4.9) {
        const delta = g.x - x
        // Funnel the load gently through the pocket, keeping room for
        // protruding cargo. Start before the sill to avoid a lateral jump.
        const margin = 2.5 - g.d * 0.5 - smooth(4.9, 2.8, s * g.z) * (0.15 + 0.137 * g.d)
        if (Math.abs(delta) > margin) {
          g.x = x + Math.sign(delta) * margin
          if (g.vx * delta > 0) g.vx = 0
        }
      }
    }
    for (const x of beds) {
      this.push(box(g.x, g.z, x, s * 8, 0, 3.4, 3, 4))
      this.push(box(g.x, g.z, x, s * 16, 0, 3.4, 2, 4))
    }
    // A low garden trellis shades the central shortcut. The main aisles
    // and all three lifts have headroom for a fully loaded return.
    if (this.level !== 1) {
      if (g.d > 1.6) this.push(box(g.x, g.z, 0, 16 * s, 0, 6, 1.4, 2))
      else for (const x of [-2.9, 2.9]) this.push(box(g.x, g.z, x, 16 * s, 0, 0.2, 1.4, 2))
    }
  }
  private gather() {
    const g = this.game
    for (const t of this.items) {
      if (t.level !== this.level || Math.abs(t.x - g.x) > 2 || Math.abs(t.z - g.z) > 2) continue
      if (Math.hypot(t.x - g.x, t.z - g.z) > g.d * 0.55 + t.r || !g.eligible(t)) continue
      g.take(t)
      this.cue(this.blooms.includes(t) ? 'bloom' : 'pick')
    }
    if (this.level === 1 && g.z >= 12 && this.found === 2) {
      const kite = g.book.has('Diamond kite')
      if (this.complete && (this.bonus || !kite)) return
      if (!this.complete) g.points += 1000
      if (kite) g.points += 500
      this.complete = true
      this.bonus = kite
      g.lastSite = g.elapsed
      this.cue('finish')
    }
  }
  step(dt: number, sideInput = 0, forward = 0, boost = false) {
    if (this.paused || dt <= 0) return
    const g = this.game,
      n = Math.ceil(dt * 90),
      tick = dt / n
    for (let i = 0; i < n; i++) {
      const r = this.ride
      if (r) {
        // The cabin holds the load in its own frame while doors move.
        g.streetTime += tick
        g.elapsed += tick
        r.time += tick
        this.floor =
          height(this.level) + (height(r.to) - height(this.level)) * smooth(0.45, r.duration - 0.45, r.time)
        if (r.time >= r.duration) {
          this.level = r.to
          this.ride = undefined
          this.floor = height(this.level)
          const arrival = stops[this.level].findIndex((a) => a.x === r.x)
          for (let j = 0; j < 2; j++) {
            this.panels[j] = j === arrival ? 0 : 1
            this.dwell[j] = j === arrival ? 1.2 : 0
          }
          this.cue('bell')
        }
        continue
      }
      const d = g.d
      g.step(tick, sideInput, forward, boost)
      for (const t of this.birds) {
        if (g.taken.has(t.id)) continue
        t.x = (t.level === 36 ? 4.6 : -4.6) + Math.sin(2 * g.streetTime) * 0.65
        t.yaw = Math.cos(2 * g.streetTime) > 0 ? Math.PI / 2 : -Math.PI / 2
      }
      const under =
        this.level !== 1 && box(g.x, g.z, 0, side(this.level) * 16, 0, 6, 1.4, 2).distance < g.d / 2
      const cap = d <= 1.6 && under ? 1.6 : maxSize
      if (g.d > cap) {
        g.bank += g.d - cap
        g.d = cap
      }
      this.updateDoors(tick)
      this.walls()
      this.gather()
      this.walls()
      const u = side(this.level) * g.z
      if (u >= 3 + g.d / 2) this.armed = true
      if (this.armed && u < 0.35) {
        const stop = stops[this.level].find((a) => Math.abs(g.x - a.x) <= 2.5)
        if (!stop) continue
        this.ride = { ...stop, time: 0, duration: 1.8 + Math.abs(stop.to - this.level) / 14 }
        this.armed = false
        g.vx = g.vz = 0
        g.traction.reset()
        g.flick.clear()
        this.cue('lift')
      }
    }
  }
}
