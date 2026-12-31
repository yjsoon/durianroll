import { Game, makeProp, type Item } from '../../game'
import { along, clamp, segDist, smooth, type Pt } from '../../geo'
import { box, circle, type Contact } from '../../contact'
import { Buoyancy } from '../../buoyancy'
import { Shore } from '../../water'
import { calico, mynah } from '../../neighbours'
import { firstParkItem as park } from '../../park-art'
import { ball, shell, spade } from '../../beach-finds'

export const city: Pt = [65, -220],
  island: Pt = [0, 0]
// Island metres / 10 about the St John's landing. The two shores of the
// channel end at (-490,7007) and (-460,6961) in the parent survey.
export const walk: Pt[] = [
  island,
  [0, 19],
  [5, 24],
  [22, 33],
  [31, 29],
  [36.9, 20.3],
  [40, 15.7],
  [46, 6],
  [47, -7],
  [49, -16],
  [57, -22],
  [65, -19],
  [72, -19],
]
export const picnic = walk.at(-1)!
export const beach: Pt[] = [
  picnic,
  [65, -19],
  [59, -22],
  [54, -30],
  [52.5, -41],
  [53, -50],
  [57, -59],
  [64, -65.5],
  [72, -66],
]
export const tip = beach.at(-1)!
export const docks = [city, island]
export const period = 66
const waiting: Pt = [65, -232],
  home: Pt = [65, -238]
const basket: Pt = [65, -236],
  iceCream = walk[3]
const landPath = walk.slice(1)
const gap = (g: Game, [x, z]: Pt) => Math.hypot(x - g.x, z - g.z)
const angle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))
const overPath = (x: number, z: number, path: Pt[]) =>
  path.some((p, i) => i && segDist(x, z, path[i - 1], p) < 2.6)

// Double-ended launch. Round the west headland before swinging east
// towards the jetty. Retrace the same water, with no yaw snap at either end.
function channel(z: number) {
  return 65 - 124 * smooth(-211, -124, z) + 59 * smooth(-65, -5, z)
}
export function boatAt(time: number) {
  const t = ((time % period) + period) % period
  const u = t < 32 ? smooth(10, 32, t) : 1 - smooth(44, 66, t)
  const z = city[1] * (1 - u)
  return {
    x: channel(z),
    z,
    turn: Math.atan((channel(z - 0.05) - channel(z + 0.05)) * 10),
    y: 0.86 + 0.11 * Math.sin(time * 2.62) + 0.035 * Math.sin(4.7 * time),
    dock: t < 10 ? 0 : t >= 32 && t < 44 ? 1 : -1,
    outbound: t < 32,
    t,
  }
}
type Boat = ReturnType<typeof boatAt>
export function local(b: Boat, x: number, z: number): Pt {
  const c = Math.cos(b.turn),
    s = Math.sin(b.turn)
  return [(x - b.x) * c + (z - b.z) * s, (z - b.z) * c - (x - b.x) * s]
}
export function world(b: Boat, u: number, v: number): Pt {
  const c = Math.cos(b.turn),
    s = Math.sin(b.turn)
  return [b.x + u * c - v * s, b.z + u * s + v * c]
}

class Foreshore extends Shore {
  constructor(readonly trip: Ferry) {
    super({ land: trip.rings.map((r) => r.flat()), water: [] })
  }
  override contactAt(g: Game, x: number, z: number) {
    return this.trip.floor(x, z) === 0
  }
}

export class Ferry {
  readonly g = new Game()
  readonly coast: Foreshore
  readonly finds: Item[] = []
  readonly food: Item[]
  readonly cat: Item
  boat = boatAt(0)
  aboard = false
  paused = false
  guide = true
  shortcut = false
  washedOut = false
  sailed = false
  crossed = false
  homeward = false
  returned = false
  stamped = -1
  private route = 0
  private back = 0
  private onboardFrom = -1
  private approach = false
  private arc = beach.length - 2
  chasing = false
  roll = (_dx: number, _dz: number, _turn: number) => {}
  cue = (_sound: 'pop' | 'horn' | 'stamp' | 'splash') => {}
  constructor(readonly rings: Pt[][]) {
    const g = this.g
    Object.assign(g, {
      x: 65,
      z: -242,
      yaw: Math.PI,
      d: 2.2,
      quick: true,
      outing: true,
      onDeck: false,
      items: [],
      footbridges: [],
    })
    this.coast = new Foreshore(this)
    g.buoyancy = new Buoyancy(this.coast)
    const add = (k: number, [x, z]: Pt) => {
      const item = makeProp('southern-ferry/' + this.finds.length, k, x, z, this.finds.length * 1.7)
      this.finds.push(item)
      return item
    }
    this.food = [add(park + 10, basket), add(park + 4, iceCream), add(park + 7, tip)]
    this.cat = add(calico, [69, -233])
    for (const [i, k] of [park + 9, ball, mynah, spade, park + 9, ball].entries())
      add(k, [65 + 0.56 * Math.sin(i * 2), -240 + i * 1.65])
    for (const p of along([...walk.slice(1), ...beach.slice(1)], 5.7, 2))
      add([shell, ball, park + 5, park + 9, spade][this.finds.length % 5], [p.x, p.z])
    for (let i = 0; i < 7; i++) add(park + 5, [72, -25 - i * 5.8])
  }
  get pieces() {
    return this.food.filter((o) => this.g.taken.has(o.id)).length
  }
  get needsBasket() {
    return !this.g.taken.has(this.food[0].id)
  }
  get tide() {
    return this.g.streetTime % 40
  }
  get low() {
    return this.tide < 21
  }
  get ramp() {
    const d = (this.g.z - this.boat.z) * (this.boat.dock ? 1 : -1)
    return this.boat.dock >= 0 && Math.abs(this.g.x - this.boat.x) <= 2.8 && d > 6 && d < 10
  }
  get atBay() {
    return this.g.x > 39 && this.g.z < 17 && this.g.z > -80
  }
  get onIsland() {
    return this.g.z > -115 && !this.aboard
  }
  available(o: Item) {
    return !this.g.taken.has(o.id) && (o !== this.cat || (!this.sailed && this.g.streetTime >= 10))
  }
  floor(x: number, z: number) {
    const b = this.boat
    if (Math.abs(x - b.x) < 8 && Math.abs(z - b.z) < 8) {
      const [u, v] = local(b, x, z)
      if (Math.abs(u) <= 4.5 && Math.abs(v) <= 6) return b.y
    }
    for (const [i, [px, pz]] of docks.entries()) {
      const dx = Math.abs(x - px),
        d = (z - pz) * (i ? 1 : -1)
      if (b.dock === i && d >= 6 && d < 10 && dx <= 2.8) return b.y + ((0.55 - b.y) * (d - 6)) / 4
      if (d >= 10 && d <= (i ? 20 : 30) && dx < (i ? 4 : 8)) return 0.55
    }
    if (z > -82 && (overPath(x, z, landPath) || overPath(x, z, beach))) return 0.55
    if (this.low && Math.abs(x - 72) <= 2.5 && z >= -66 && z <= -19) return 0.095
    return this.coast.wet(x, z, this.g.taken) ? 0 : 0.5
  }
  private push({ nx, nz, distance }: Contact, margin: number) {
    const g = this.g
    if (distance >= margin) return
    g.x += nx * (margin - distance)
    g.z += nz * (margin - distance)
    const speed = Math.min(0, g.vx * nx + g.vz * nz)
    g.vx -= nx * speed
    g.vz -= nz * speed
    if (speed < -2) g.traction.impact(1)
  }
  private obstacles() {
    const { g, boat: b } = this
    // Keep a shoulder for the projecting basket. The middle side gates
    // stay open for a swim, even under way.
    const load = g.d * (g.count ? 0.67 : 0.54)
    if (Math.hypot(g.x - b.x, g.z - b.z) < 10) {
      for (const side of [-1, 1])
        for (const end of [-1, 1]) {
          const [x, z] = world(b, side * 3.96, end * 4.35)
          this.push(box(g.x, g.z, x, z, -b.turn, 1.08, 3.3, 3), load)
        }
    }
    for (const [i, [x, z]] of docks.entries()) {
      if (Math.abs(g.z - z) > 30) continue
      const sign = i ? 1 : -1
      for (const side of [-1, 1]) {
        this.push(circle(g.x - x - side * 3.1, g.z - z - sign * 10.6, 0.25, 2), load)
        if (b.dock === i) this.push(box(g.x, g.z, x + side * 2.8, z + sign * 8, 0, 0.1, 4, 1), load)
      }
    }
    // A west-going rip floods the sandbar. Drift towards the beach,
    // never teleport to a checkpoint or block the dry arc.
    if (!this.low && g.x > 56 && g.x < 86 && g.z < -29 && g.z > -55 && !this.floor(g.x, g.z)) {
      if (Math.abs(g.z + 42) < 1)
        this.push({ nx: 0, nz: g.z < -42 ? -1 : 1, distance: Math.abs(g.z + 42), top: 0 }, 1)
    }
    g.x = clamp(g.x, -85, 104)
    g.z = clamp(g.z, -248, 58)
  }
  private progress() {
    const { g, boat: b } = this
    for (const o of this.finds) {
      if (!this.available(o) || Math.hypot(g.x - o.x, g.z - o.z) > g.d * 0.53 + o.r || !g.eligible(o))
        continue
      g.take(o)
      this.cue(this.food.includes(o) ? 'stamp' : 'pop')
    }
    if (this.aboard && b.dock >= 0) {
      if (b.dock === 1 && this.onboardFrom === 0) {
        this.sailed = true
        // Players can free-steer around the basket. Offer a spare on the
        // landing, using the same pickup and points, never a free award.
        if (this.needsBasket) Object.assign(this.food[0], { x: 0, z: 15 })
        this.route = Math.max(this.route, 1)
      }
      if (b.dock === 0 && this.onboardFrom === 1 && this.stamped >= 0) this.homeward = true
      this.onboardFrom = b.dock
    }
    if (this.sailed && gap(g, walk[5]) < 2.6) this.approach = true
    if (this.approach && gap(g, walk[6]) < 2.6) this.crossed = true
    const path = this.route < walk.length ? walk : beach
    const index = path === walk ? this.route : this.route - walk.length + 1
    if (
      this.sailed &&
      path[index] &&
      gap(g, path[index]) < 1.7 &&
      (path[index] !== iceCream || g.taken.has(this.food[1].id))
    )
      this.route++
    if (this.pieces === 3 && this.crossed && this.stamped < 0) {
      if (this.arc && gap(g, beach[this.arc]) < 1.8) this.arc--
      if (gap(g, picnic) < 2.1) {
        this.stamped = g.streetTime
        g.points += 1000
        this.cue('stamp')
      }
    }
    if (
      this.stamped >= 0 &&
      !this.homeward &&
      this.back < walk.length - 1 &&
      gap(g, walk[walk.length - 1 - this.back]) < 2.1
    )
      this.back++
    if (!this.returned && this.homeward && gap(g, home) < 2) {
      this.returned = true
      this.cue('stamp')
      g.points += 500
    }
  }
  get target(): Pt {
    const { g, boat: b } = this
    if (this.homeward) return home
    if ((this.aboard && b.dock < 0) || this.chasing) return [b.x, b.z]
    if (!this.sailed) {
      if (this.needsBasket) return basket
      if (b.dock !== 0 && this.available(this.cat)) return [this.cat.x, this.cat.z]
      return b.dock === 0 ? city : waiting
    }
    if (this.needsBasket) return [this.food[0].x, this.food[0].z]
    if (this.stamped >= 0) {
      if (g.streetTime - this.stamped < 3) return picnic
      if (this.back >= walk.length - 1) return b.dock === 1 ? island : [0, 12]
      return walk[walk.length - 1 - this.back]
    }
    if (this.pieces === 3 && this.crossed) {
      if (this.shortcut && this.low) return picnic
      return beach[this.arc]
    }
    if (this.route < walk.length) return walk[this.route]
    return beach[this.route - walk.length + 1] ?? tip
  }
  step(dt: number, side = 0, forward = 0, boost = false) {
    if (this.paused || dt <= 0) return
    const n = Math.ceil(90 * dt)
    for (let i = 0; i < n; i++) this.tick(dt / n, side, forward, boost)
  }
  private tick(dt: number, side: number, forward: number, boost: boolean) {
    const { g, boat: old, aboard } = this
    const b = (this.boat = boatAt(g.streetTime + dt))
    if (old.dock >= 0 && b.dock < 0 && gap(g, [b.x, b.z]) < 38) this.cue('horn')
    const turn = b.turn - old.turn,
      c = Math.cos(turn),
      s = Math.sin(turn)
    const [x, z] = world(b, ...local(old, g.x, g.z))
    const dx = x - g.x,
      dz = z - g.z
    if (aboard) {
      g.x = x
      g.z = z
      const { vx, vz } = g
      g.vx = c * vx - s * vz
      g.vz = s * vx + c * vz
    }
    const startX = g.x,
      startZ = g.z
    if (this.guide && !side) {
      const dest = this.target,
        distance = gap(g, dest)
      const lookBack = aboard && b.outbound && b.t > 11 && b.t < 27 && !g.steady
      const showPicnic = this.stamped >= 0 && g.streetTime - this.stamped < 3 && !g.steady
      const yaw = showPicnic
        ? 0.28
        : lookBack
          ? Math.atan2(city[0] - g.x, g.z - city[1])
          : distance > 0.4
            ? Math.atan2(dest[0] - g.x, g.z - dest[1])
            : g.yaw
      g.yaw += angle(yaw - g.yaw) * (1 - Math.exp(-dt * (aboard ? 2 : 5)))
      if (forward > 0) {
        const a = Math.atan2(dest[0] - g.x, g.z - dest[1]) - g.yaw
        forward *= clamp((distance - 0.12) / 1.95, 0, 1)
        side = forward * Math.sin(a)
        forward *= Math.cos(a)
      }
    }
    if (!this.low && this.shortcut && this.stamped < 0) {
      this.shortcut = false
      this.washedOut = true
      while (this.arc && beach[this.arc][1] < g.z) this.arc--
    }
    if (!this.low && g.waterContact && g.x > 56 && g.x < 86 && g.z < -29 && g.z > -55) g.vx -= dt * 48
    if (this.chasing && boost && (forward || side)) {
      g.vx += dt * 110 * (forward * Math.sin(g.yaw) + side * Math.cos(g.yaw))
      g.vz += dt * 110 * (side * Math.sin(g.yaw) - forward * Math.cos(g.yaw))
    }
    g.step(dt, side, forward, boost)
    this.obstacles()
    const [u, v] = local(b, g.x, g.z)
    this.aboard = Math.abs(u) <= 4.5 && Math.abs(v) <= 6
    if (aboard !== this.aboard) {
      // Transform velocity at the contact point, including angular motion.
      const sign = aboard ? 1 : -1
      g.vx += (sign * dx) / dt
      g.vz += (sign * dz) / dt
      // The last bit of momentum off a folding gangway can still land
      // on the departing boat. Credit the same port as an early boarding.
      if (this.aboard && b.dock < 0 && gap(g, b.outbound ? city : island) < 10)
        this.onboardFrom = b.outbound ? 0 : 1
      this.chasing = !this.aboard && b.dock < 0
      if (this.chasing) this.cue('splash')
    }
    if (this.chasing && b.dock >= 0 && !g.waterContact) this.chasing = false
    this.roll(g.x - startX, g.z - startZ, aboard ? turn : 0)
    this.progress()
  }
}
