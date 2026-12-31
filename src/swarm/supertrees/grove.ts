import { Game, makeProp, type Item } from '../../game'
import { circle, type Contact } from '../../contact'
import { clamp, dist, lerp, smooth, type Pt } from '../../geo'
import { supertrees } from '../../landmarks'
import { firstParkItem } from '../../park-art'
import { mynah } from '../../neighbours'
import { Shore } from '../../water'
import { Buoyancy } from '../../buoyancy'

export type Survey = { deck: Pt[]; paths: Pt[][] }
export const trees = supertrees.map(([x, z, h, w]) => ({ x: 880 + x, z: 335 + z, h, r: w * 0.15 }))
export const height = 22,
  half = 2.1,
  liftLimit = 2.6,
  platform = 2.45
export const colours = ['Coral', 'Gold', 'Violet'],
  petals = [0xff495d, 0xffbf16, 0xb263fa]
export const orchid = -201 // local to this outing, never stored in the field guide
export type Find = Item & { colour?: number; upper?: boolean }
export const start: Pt = [830.8, 370.3]
export const trail: Pt[] = [
  start,
  [841, 372.13],
  [841, 358],
  [842.3, 339.4],
  [855, 337],
  [870, 326],
  [884, 310],
  [902.6, 292.1],
]
export const pond = { x: 902.6, z: 273, radius: 9 }
export const water = {
  land: [[0, 0, 2000, 0, 2000, 1000, 0, 1000]],
  water: [
    Array.from({ length: 48 }, (_, i) => {
      const a = (i * Math.PI) / 24
      return [pond.x + pond.radius * Math.cos(a), pond.z + pond.radius * Math.sin(a)]
    }).flat(),
  ],
}
export function bearing(a: Pt, b: Pt) {
  return Math.atan2(b[0] - a[0], a[1] - b[1])
}
const turn = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))

// The strip, rail normals, clues and steering all use the same metres
// along the survey. Project against segments, not just their vertices.
export class Walkway {
  metres = [0]
  length = 0
  lifts: Pt[]
  constructor(readonly points: Pt[]) {
    this.lifts = [points[0], points.at(-1)!]
    for (let i = 1; i < points.length; i++) this.metres.push((this.length += dist(points[i - 1], points[i])))
  }
  at(s: number, offset = 0): Pt {
    const i = Math.max(
      1,
      this.metres.findIndex((m) => m >= Math.min(s, this.length)),
    )
    const a = this.points[i - 1],
      b = this.points[i],
      angle = bearing(a, b)
    const f = clamp((s - this.metres[i - 1]) / (this.metres[i] - this.metres[i - 1]), 0, 1)
    return [lerp(a[0], b[0], f) + offset * Math.cos(angle), lerp(a[1], b[1], f) + offset * Math.sin(angle)]
  }
  project(x: number, z: number) {
    let best = Infinity,
      s = 0,
      dx = 0,
      dz = 0
    for (let i = 1; i < this.points.length; i++) {
      const [a, b] = this.points[i - 1],
        u = this.points[i][0] - a,
        v = this.points[i][1] - b
      const f = clamp(((x - a) * u + (z - b) * v) / (u * u + v * v), 0, 1)
      const p = x - a - f * u,
        q = z - b - f * v,
        r = p * p + q * q
      if (r >= best) continue
      best = r
      s = lerp(this.metres[i - 1], this.metres[i], f)
      dx = p
      dz = q
    }
    return { s, dx, dz, gap: Math.sqrt(best) }
  }
}

export class Grove {
  readonly g = new Game()
  readonly walk: Walkway
  readonly finds: Find[] = []
  readonly ground = new Set<number>()
  readonly sky = new Set<number>()
  mode: 'path' | 'lift' | 'sky' | 'flight' = 'path'
  from = 0
  direction = 1
  s = 0
  guide = true
  garden = false
  orchids = 0
  crossed = false
  splashed = false
  bullseye = false
  earned = -Infinity
  lift = 0
  up = true
  locked = -1
  railHits = 0
  ride = false
  private since = 0
  private launchZ = 0
  private launchSpeed = 0
  private heading = 0
  get cameraYaw() {
    return (
      this.g.yaw +
      (this.mode === 'flight' ? this.heading * (1 - smooth(0, 0.62, this.g.streetTime - this.since)) : 0)
    )
  }
  notice = ''
  until = 0
  cue = (_notes: number[]) => {}
  constructor(
    readonly survey: Survey,
    readonly giant = false,
  ) {
    const w = (this.walk = new Walkway(survey.deck))
    const g = this.g
    g.grove = this
    g.outing = true
    g.onDeck = false
    g.quick = true
    g.footbridges = []
    g.items = []
    g.d = giant ? 10 : 0.6
    this.garden = giant
    ;[g.x, g.z] = start
    g.yaw = bearing(start, w.lifts[0])
    g.buoyancy = new Buoyancy(new Shore(water))
    const add = (p: Pt, k: number, upper = false, colour?: number) => {
      const id = `supertrees/${upper ? 'sky' : 'garden'}/${this.finds.length}`
      const item =
        k === orchid
          ? { id, k, x: p[0], z: p[1], yaw: 0, s: 0.145, r: 0.07, name: colours[colour!] + ' orchid' }
          : makeProp(id, k, ...p)
      this.finds.push({ ...item, upper, colour, lift: upper ? height : 0 })
    }
    for (let i = 1; i <= 16; i++) {
      const f = i === 16 ? 0.976 : i / 17
      add(
        [lerp(start[0], w.lifts[0][0], f), lerp(start[1], w.lifts[0][1], f)],
        i === 4 ? orchid : firstParkItem + [0, 2, 6][i % 3],
        false,
        i === 4 ? 0 : undefined,
      )
    }
    for (let i = 2; i < trail.length; i++) {
      const a = trail[i - 1],
        b = trail[i]
      for (let j = 1; j < 7; j++)
        add([lerp(a[0], b[0], j / 7), lerp(a[1], b[1], j / 7)], firstParkItem + (j % 3))
      if (i <= 3) add(b, orchid, false, i - 1)
    }
    for (let i = 1; i <= 41; i++) {
      const flower = i % 7 === 3
      add(
        w.at(i * 3, flower ? 0 : Math.sin(i * 1.2) * 0.25),
        flower ? orchid : i === 13 ? mynah : firstParkItem + (i === 41 ? 10 : [0, 1, 2, 6][i % 4]),
        true,
        flower ? Math.floor(i / 7) % 3 : undefined,
      )
    }
  }
  get complete() {
    return Number.isFinite(this.earned)
  }
  get open() {
    return this.orchids >= 5 && this.sky.size === 3
  }
  get target(): Pt {
    const { x, z } = this.g
    if (this.garden) {
      const next = this.finds.find((i) => !i.upper && i.colour !== undefined && !this.ground.has(i.colour))
      if (next) return [next.x, next.z]
    }
    const [a, b] = this.walk.lifts
    return dist([x, z], a) < dist([x, z], b) ? a : b
  }
  turn() {
    this.direction *= -1
    this.g.yaw += Math.PI
    this.guide = this.mode === 'sky'
  }
  message(text: string, notes: number[]) {
    this.notice = text
    this.until = this.g.streetTime + 2.1
    this.cue(notes)
  }
  private collect() {
    const g = this.g
    for (const item of this.finds) {
      if (item.upper !== (this.mode === 'sky') || Math.abs(item.x - g.x) > g.d + 1 || !g.eligible(item))
        continue
      if (Math.hypot(item.x - g.x, item.z - g.z) > 0.55 * g.d + item.r) continue
      g.take(item)
      if (item.colour !== undefined) {
        this.orchids++
        ;(item.upper ? this.sky : this.ground).add(item.colour)
        this.message(`${colours[item.colour]} orchid!`, [659, 784, 988 + item.colour * 110])
      } else this.cue([440 + 44 * (g.count % 5)])
    }
  }
  private wall({ distance, nx, nz }: Contact) {
    const g = this.g,
      depth = g.d * 0.5 - distance
    if (depth <= 0) return
    g.x += nx * depth
    g.z += nz * depth
    const impact = Math.max(0, -g.vx * nx - g.vz * nz)
    g.vx += nx * impact
    g.vz += nz * impact
    const power = impact / Math.max(1.85, 2.1 * g.d ** 0.77)
    g.traction.impact(power)
    if (g.flick.running) g.flick.hit(g.elapsed, power)
    if (power > 0.33 && g.elapsed - g.lastHit > 0.48) {
      g.lastHit = g.elapsed
      g.lastImpact = {
        id: 'supertrees/barrier',
        name: this.mode === 'sky' ? 'Skyway rail' : 'Grove',
        x: g.x,
        z: g.z,
        yaw: 0,
        s: height,
        r: half,
        k: -1,
      }
      g.hitSide = nx * Math.cos(g.yaw) + nz * Math.sin(g.yaw)
      g.hitX = nx
      g.hitZ = nz
      g.hitPower = Math.min(1, power)
      this.cue([144])
    }
  }
  private board(i: number) {
    this.lift = i
    this.up = this.mode === 'path'
    this.mode = 'lift'
    this.since = this.g.streetTime
    this.heading = this.g.yaw
    this.guide = true
    this.cue(this.up ? [392, 523] : [523, 392])
  }
  private travel(dt: number, x: number, z: number) {
    const g = this.g,
      w = this.walk,
      i = this.lift
    const t = clamp((g.streetTime - this.since) / 4, 0, 1)
    const centre = Math.min(1, dt * 9)
    g.x = lerp(x, w.lifts[i][0], centre)
    g.z = lerp(z, w.lifts[i][1], centre)
    g.vx = g.vz = 0
    g.roof = height * (this.up ? smooth(0.1, 1, t) : smooth(1, 0.1, t))
    const exit = this.up ? w.at(i ? w.length - 5 : 5) : i ? trail.at(-2)! : start
    if (this.guide) g.yaw = this.heading + turn(bearing([x, z], exit) - this.heading) * smooth(0.1, 0.93, t)
    if (t < 1) return
    this.locked = i
    this.mode = this.up ? 'sky' : 'path'
    if (this.up) {
      this.from = i
      this.s = i ? w.length : 0
      this.direction = i ? -1 : 1
    } else {
      this.guide = false
      if (i !== this.from) this.crossed = true
    }
    this.cue([784, 1047])
  }
  private launch() {
    const g = this.g
    this.mode = 'flight'
    this.since = g.streetTime
    this.launchZ = g.z
    this.launchSpeed = g.boosting ? 7.8 : 6.6
    this.heading = turn(g.yaw)
    g.vx = g.yaw = 0
    this.guide = true
    this.cue([523, 784, 1047, 1568])
  }
  private fly() {
    const g = this.g,
      t = (g.streetTime - this.since) / 2.85
    // The spring sets forward velocity; the player can bank either way
    // until touchdown. Even a full-strength flick stays in the basin.
    g.vz = -this.launchSpeed
    g.z = this.launchZ - Math.min(1, t) * 2.85 * this.launchSpeed
    g.roof = Math.max(0, height + 10 * t - 32 * t * t)
    g.x = clamp(g.x, pond.x - 5.8, pond.x + 5.8)
    if (t < 1) return
    this.mode = 'path'
    this.ride = false
    this.guide = false
    this.splashed = this.crossed = true
    this.bullseye = Math.hypot(g.x - pond.x, g.z - pond.z) < 2.6
    this.message(
      this.bullseye ? 'Bullseye! Right in the lily ring' : 'Splash! Swim back to the lift',
      [392, 330, 262],
    )
  }
  resolve(dt: number, oldX: number, oldZ: number) {
    const g = this.g,
      w = this.walk
    if (this.mode === 'lift') this.travel(dt, oldX, oldZ)
    else if (this.mode === 'flight') this.fly()
    else {
      const p = w.project(g.x, g.z)
      if (this.mode === 'sky') {
        this.s = p.s
        if (p.gap > half - g.d * 0.5 - 0.15) {
          this.railHits++
          this.wall({ distance: half - p.gap - 0.15, nx: -p.dx / p.gap, nz: -p.dz / p.gap, top: 23 })
        }
        if (this.guide) {
          const target = w.at(p.s + this.direction * 3.8)
          if (dist([g.x, g.z], target) > 0.35)
            g.yaw += turn(bearing([g.x, g.z], target) - g.yaw) * (1 - Math.exp(-dt * 8))
        }
      } else {
        if (this.guide && this.garden && this.ground.size !== 3) {
          const target = this.target
          g.yaw += turn(bearing([g.x, g.z], target) - g.yaw) * (1 - Math.exp(-dt * 7))
        }
        for (const tree of trees) this.wall(circle(g.x - tree.x, g.z - tree.z, tree.r, tree.h))
        if (g.d > height - 0.46 && p.gap > 0)
          this.wall({ distance: p.gap - half, nx: p.dx / p.gap, nz: p.dz / p.gap, top: height })
        g.x = clamp(g.x, 792, 973)
        g.z = clamp(g.z, 243, 443)
      }
      this.collect()
      for (const [i, lift] of w.lifts.entries()) {
        const gap = dist([g.x, g.z], lift)
        if (this.locked === i) {
          if (gap > platform + 0.5) this.locked = -1
        } else if (g.d > liftLimit) this.wall(circle(g.x - lift[0], g.z - lift[1], platform, height))
        else if (gap < 1.08) {
          if (this.mode === 'sky' && i === 1 && this.from === 0 && this.ride && this.open) this.launch()
          else this.board(i)
        }
      }
    }
    g.grow(dt, false)
    g.buoyancy!.update(g)
    if (!this.complete && (this.ground.size === 3 || (this.crossed && this.sky.size === 3))) {
      this.earned = g.streetTime
      g.points += 500
      this.message((this.bullseye ? 'Bullseye! ' : '') + 'Grove stamp · +500', [523, 659, 784, 1047, 1319])
    }
  }
}
