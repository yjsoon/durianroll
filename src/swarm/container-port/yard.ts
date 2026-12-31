import { Game, makeProp, type Item } from '../../game'
import { Buoyancy } from '../../buoyancy'
import { Shore } from '../../water'
import { box } from '../../contact'
import { clamp, smooth } from '../../geo'
import { crane, stack, ship } from '../../harbour'

export const quay = { land: [[-800, 0, 800, 0, 800, 600, -800, 600]], water: [] }
export const lanes = [12, 8, 4, -5],
  labels = ['A', 'B', 'C', 'Ship']
export const short = 6.058,
  long = 12.192,
  width = 2.438,
  height = 2.591
export const columns = [-4.7, 4.7],
  rails = [2, 17]
export const giantGate = -119
// Nearest mapped berths from quay.json have collectible miniature gantries on giant return.
export const neighbours = [-54.49, 45.84]
const home = 17,
  deck = 0.22,
  high = 11,
  prefix = 'container-port/'
const cargo = (name: string, k: number, x: number, z: number, s: number): Item => ({
  id: prefix + name,
  name,
  x,
  z,
  s,
  k,
  r: s / 2,
  yaw: 0,
  lift: 0,
})

class Sea extends Shore {
  override contactAt(g: Game, x: number, z: number) {
    return z < 0 && g.roof < 0.04
  }
}

export class Yard extends Game {
  readonly boxes = ['Gold', 'Red', 'Blue'].map((name) => cargo(name, stack, 0, lanes[0], short))
  readonly manifest = this.boxes.map((t) => t.id)
  readonly bays = [[this.manifest[1], this.manifest[2], this.manifest[0]], [], [], []] as string[][]
  readonly crane = cargo('Yard crane', crane, 0, 5.5, 27)
  readonly neighbours: Item[]
  private docked = -Infinity
  private catchEnd = -Infinity
  private catchArmed = true

  readonly ferry = cargo('Feeder', ship, 0, -5, 18)
  readonly tug = cargo('Tug', ship, 6, -12, 5)
  readonly lift = { x: 0, y: deck, z: home, rail: home }
  support = ''
  carriedX = 0
  carriedZ = 0
  private fall = 0
  selected = -1
  moves = 0
  hook?: string
  loose?: string
  job?: { from: number; to: number; start: number; pickup: number; drop: number }
  private rewarded = false
  get sorted() {
    return this.manifest.every((id, i) => this.bays[3][i] === id)
  }
  matched = false
  sailing = false
  voyages = 0
  private launch = 0
  caught = false
  wash = 0
  cue = (_sound: 'lock' | 'deck' | 'horn' | 'win' | 'pop' | 'bump') => {}
  constructor(readonly giant = false) {
    super()
    this.outing = this.quick = true
    this.onDeck = false
    this.footbridges = []
    this.buoyancy = new Buoyancy(new Sea(quay))
    this.d = giant ? 105 : 0.6
    this.x = this.yaw = 0
    this.z = giant ? 148 : 22
    this.items = []
    this.neighbours = giant ? neighbours.map((x, i) => cargo('Pier crane ' + (i + 1), crane, x, 5.5, 27)) : []
    if (!giant) {
      for (const [i, k] of [1, 2, 3, 4].entries()) this.items.push(makeProp(prefix + i, k, 0, 21 - i))
      for (const side of [-1, 1])
        for (let i = 0; i < 12; i++)
          this.items.push(makeProp(prefix + side + '/' + i, [4, 90, 2, 3][i % 4], 8 * side, 20 - i * 2))
    } else {
      // The working lift is already dispatched on the giant shift.
      this.begin(0, 3)
      this.items.push(makeProp(prefix + 'foreman', 101, 0, 87))
    }
    for (const side of [-1, 1])
      for (let i = 0; i < 12; i++) {
        this.boxes.push(cargo(`40ft ${side}/${i}`, stack, side * 17, 4 + 4 * i, long))
        if (giant) this.boxes.push(cargo(`Export ${side}/${i}`, stack, side * 9, 59 + 3 * i, long))
      }
    this.placeBoxes()
  }
  get shipX() {
    return this.ferry.x
  }
  get tugX() {
    return this.tug.x
  }
  get shipY() {
    return this.feederDeckAt(this.streetTime)
  }
  private feederDeckAt(t: number) {
    return 0.31 + 0.042 * Math.sin(t * 2.2) + 0.017 * Math.sin(t * 3.3 + 1)
  }
  get tugYaw() {
    // Keep turning smoothly even if the player casts off on the very tick
    // the ship returns. Always turn away from the side of the feeder.
    const leaving = -Math.PI * (1 - smooth(0, 1.6, this.streetTime - this.docked))
    return this.sailing ? leaving - Math.PI * smooth(14, 16, this.streetTime - this.launch) : leaving
  }
  get ringX() {
    return this.tugX - 4 * Math.cos(this.tugYaw)
  }
  get ringZ() {
    return -12 + 4 * Math.sin(this.tugYaw)
  }
  get thrust() {
    if (!this.sailing) return 0
    const t = this.streetTime - this.launch,
      u = t < 16 ? t / 14 : (t - 16) / 12
    return u > 1 ? 0 : 4 * u * (1 - u) * (t < 16 ? 1 : -1)
  }
  get atHome() {
    return this.giant
      ? this.taken.has(this.crane.id) && Math.abs(this.x) < 56 && this.z < giantGate + 12
      : this.z < -21 && Math.abs(this.x) < 4
  }
  get phase() {
    if (!this.job) return ''
    const t = this.streetTime - this.job.start
    return t < 2
      ? 'Lift off'
      : t < 3.5
        ? 'Align'
        : t < 5
          ? 'Lower'
          : t < 5.5
            ? 'Lock'
            : t < 7
              ? 'Hoist'
              : t < 9.5
                ? 'Carry'
                : t < 11
                  ? 'Lower'
                  : t < 11.5
                    ? 'Release'
                    : 'Return'
  }
  select(bay: number) {
    if (this.giant || this.job || this.sailing || this.support !== 'lift' || !this.bays[bay]) return
    if (this.selected < 0) {
      if (this.bays[bay].length) this.selected = bay
    } else {
      if (this.selected !== bay) this.begin(this.selected, bay)
      this.selected = -1
    }
  }
  private begin(from: number, to: number) {
    this.job = {
      from,
      to,
      start: this.streetTime,
      pickup: height * this.bays[from].length,
      drop: height * (this.bays[to].length + 1),
    }
  }
  depart() {
    if (this.giant || this.sailing || this.job || this.bays[3][0] !== this.manifest[0]) return
    this.launch = this.streetTime
    this.sailing = true
    this.selected = -1
    this.cue('horn')
  }
  private moveLift(now: number) {
    if (!this.job) return
    const { from, to, start, pickup, drop } = this.job,
      t = now - start
    const a = lanes[from],
      b = lanes[to]
    const rise = (bay: number) => (bay === 3 ? this.feederDeckAt(now) : 0)
    const u = smooth(2, 3.5, t),
      v = smooth(7, 9.5, t),
      w = smooth(13, 15, t)
    const l = this.lift
    l.rail = home + (a - home) * u + (b - a) * v + (home - b) * w
    l.z = l.rail + 0.18 * Math.sin(2 * Math.PI * (u + v + w))
    l.y =
      deck +
      high * (smooth(0, 2, t) - smooth(15, 17, t)) -
      (high - pickup - rise(from)) * (smooth(3.5, 5, t) - smooth(5.5, 7, t)) -
      (high - drop - rise(to)) * (smooth(9.5, 11, t) - smooth(11.5, 13, t))
    if (t >= 5 && t < 11 && !this.hook) {
      this.hook = this.bays[from].pop()
      this.cue('lock')
    }
    if (t >= 11 && this.hook) {
      this.bays[to].push(this.hook)
      this.hook = undefined
      this.moves++
      const bonus = this.sorted && !this.rewarded
      if (bonus) this.points += 750
      if (!this.matched && this.bays[3][0] === this.manifest[0]) {
        this.matched = true
        this.points += 250
      }
      this.cue(bonus ? 'win' : 'deck')
      this.rewarded ||= bonus
    }
    if (t >= 17) this.job = undefined
  }
  private placeBoxes() {
    for (let i = 0; i < 3; i++) {
      const item = this.boxes[i]
      if (this.taken.has(item.id)) continue
      if (item.id === this.hook) {
        item.z = this.lift.z
        item.x = 0
        item.lift = this.lift.y - deck - height
      } else {
        const bay = this.bays.findIndex((ids) => ids.includes(item.id))
        if (bay < 0) continue
        item.x = bay === 3 ? this.shipX : 0
        item.z = lanes[bay]
        item.lift =
          this.bays[bay].indexOf(item.id) * height +
          (bay === 3 && !this.taken.has(this.ferry.id) ? this.shipY : 0)
      }
    }
  }
  override contact(t: Item) {
    if (Math.abs(this.roof - (t.lift ?? 0)) < this.d * 0.45 && this.eligible(t)) super.contact(t)
  }
  override take(t: Item) {
    if (!this.eligible(t)) return
    super.take(t)
    if (t.k === stack) {
      for (const bay of this.bays) if (bay.includes(t.id)) bay.splice(bay.indexOf(t.id), 1)
      if (this.loose === t.id) this.loose = undefined
      if (this.hook === t.id) {
        this.hook = undefined
        this.job = undefined
      }
    }
    if (t === this.crane) {
      this.job = undefined
      // A lost spreader lets its box fall independently. Never put a copy
      // back into the stack while the original is on its way to the husk.
      this.loose = this.hook
      this.hook = undefined
    }
    this.cue(t === this.crane ? 'win' : 'pop')
  }
  private floor = 0
  private solid(
    x: number,
    z: number,
    length: number,
    depth: number,
    bottom: number,
    top: number,
    id = '',
    item?: Item,
  ) {
    const r = this.d / 2
    const yaw = item === this.tug ? this.tugYaw : 0
    const radiusHint = yaw ? Math.hypot(length, depth) : 0
    if (
      Math.abs(x - this.x) > (radiusHint || length) / 2 + r ||
      Math.abs(z - this.z) > (radiusHint || depth) / 2 + r
    )
      return
    if (bottom >= this.roof + this.d || (item && this.taken.has(item.id))) return
    const hit = box(this.x, this.z, x, z, yaw, length, depth, top)
    if (hit.distance >= r) return
    if (item && this.eligible(item)) {
      const gap = Math.max(0, bottom - this.roof - r, this.roof + r - top)
      if (Math.hypot(gap, Math.max(0, hit.distance)) <= r) this.take(item)
      return
    }
    // A giant still short of 108 m contacts the top of the crane
    // below the equator. Stop there while fresh boxes settle.
    const radius = this.giant && item?.k === crane && r > top ? Math.sqrt(top * (2 * r - top)) : r
    if (hit.distance >= radius) return
    if (this.roof >= top - 0.065 || top <= 0.4) {
      if (hit.distance <= 0 && top > this.floor) {
        this.floor = top
        this.support = id
      }
      return
    }
    const { nx, nz, distance } = hit
    this.x += (radius - distance) * nx
    this.z += (radius - distance) * nz
    const approach = Math.min(0, nx * this.vx + nz * this.vz)
    this.vx -= nx * approach
    this.vz -= nz * approach
    if (approach < -1 && this.elapsed - this.lastHit > 0.4) {
      this.lastHit = this.elapsed
      this.hitPower = 0.8
      this.hitX = nx
      this.hitZ = nz
      this.traction.impact(1)
      this.cue('bump')
    }
  }
  override step(dt: number, side: number, forward: number, boost = false) {
    if (dt <= 0) return
    const now = this.streetTime + dt,
      prior = this.support
    const oldZ = this.lift.z,
      oldY = this.lift.y,
      oldX = this.shipX,
      oldSea = this.shipY
    this.moveLift(now)
    if (this.sailing) {
      const t = now - this.launch
      this.ferry.x = 29 * (smooth(0, 14, t) - smooth(16, 28, t))
      this.tug.x = this.shipX + 6
      if (t >= 28) {
        this.sailing = false
        this.docked = now
        this.voyages++
        this.cue('horn')
      }
    }
    this.carriedX = prior === 'ship' ? this.shipX - oldX : 0
    this.carriedZ = prior === 'lift' ? this.lift.z - oldZ : 0
    this.x += this.carriedX
    this.z += this.carriedZ
    if (prior === 'lift') this.roof += this.lift.y - oldY
    const y = this.roof
    super.step(dt, side, forward, boost)
    this.roof = y + (prior === 'ship' ? this.shipY - oldSea : 0)
    this.placeBoxes()
    this.x = clamp(this.x, this.giant ? -60 : -31, this.giant ? 60 : 40)
    this.z = clamp(this.z, this.giant ? -145 : -28, this.giant ? 190 : 35)
    this.floor = 0
    this.support = ''
    if (!this.taken.has(this.crane.id)) {
      if (this.giant) this.solid(0, 5.5, 10, 27, 0, 20.3, '', this.crane)
      else {
        for (const x of columns)
          for (const z of rails) {
            this.solid(x, z, 1.4, 3, 0, 1.88)
            this.solid(x, z, 1.02, 1.02, 1.88, 15)
          }
        for (const s of [-1, 1])
          for (const v of [-1, 1])
            this.solid(2.81 * s, this.lift.z + v * 0.96, 0.17, 0.17, this.lift.y, 15.85)
        this.solid(0, this.lift.z, short, width, this.lift.y - deck, this.lift.y, 'lift')
      }
    }
    for (const other of this.neighbours) this.solid(other.x, other.z, 10, 27, 0, 20.3, '', other)
    this.solid(this.shipX, -5, 18, 6, 0, this.shipY, 'ship', this.ferry)
    if (!this.giant && !this.taken.has(this.ferry.id))
      this.solid(this.shipX - 6, -5, 3, 4, this.shipY, this.shipY + 3, 'ship')
    this.solid(this.tugX, -12, 5, 2, 0, 2, '', this.tug)
    if (!this.giant) {
      // One pair of legs of the full-size quay crane at the next berth
      // sits just inside the playable edge (see the model in ships.ts).
      for (const z of [4, 34]) this.solid(neighbours[1] - 26 * 0.415, z, 3, 3, 0, 56)
      // The HOME buoys are obstacles too. Leave the central passage clear.
      for (const sign of [-1, 1]) this.solid(sign * 3, -24, 0.85, 0.85, 0, 2.35)
    }
    for (const b of this.boxes) {
      if (this.loose === b.id) {
        const below = this.boxes.filter(
          (other) =>
            other !== b &&
            !this.taken.has(other.id) &&
            Math.abs(other.z - b.z) < width &&
            Math.abs(other.x - b.x) < short,
        )
        b.lift = Math.max(0, ...below.map((other) => other.lift! + height), b.lift! - dt * 9)
      }
      this.solid(b.x, b.z, b.s, width, b.lift!, b.lift! + height, b.z === -5 ? 'ship' : '', b)
    }
    this.fall += 12 * dt
    this.roof = Math.max(this.floor, this.roof - this.fall * dt)
    if (this.roof === this.floor) this.fall = 0
    else this.support = ''
    if (this.support !== prior) {
      // Steering is relative to the current deck. Convert on boarding too:
      // otherwise a spreader catching up at the lip launches the rider twice.
      const dx = this.support === 'ship' ? this.shipX - oldX : 0
      const dz = this.support === 'lift' ? this.lift.z - oldZ : 0
      this.vx += (this.carriedX - dx) / dt
      this.vz += (this.carriedZ - dz) / dt
      if (prior === 'lift') this.selected = -1
    }
    // Brake briefly when rolling onto RIDE from the start, even at
    // boost. Releasing the stick allows an immediate deliberate roll-off.
    if (!this.giant) {
      if (this.support !== 'lift') {
        this.catchArmed = !this.job && this.z > home + width / 2
        this.catchEnd = -Infinity
      } else if (this.catchArmed && !this.job && !this.sailing && this.z < home + 0.38 && this.vz < -0.3) {
        this.catchArmed = false
        this.catchEnd = now + 0.62
      }
      if (this.job || this.sailing || this.vz > 0 || Math.hypot(side, forward) < 0.12)
        this.catchEnd = -Infinity
      if (now < this.catchEnd) this.vz *= Math.exp(-21 * dt)
    }
    this.wash = 0
    if (this.waterContact && this.sailing) {
      const dx = this.tugX - this.x,
        dz = this.z + 12,
        behind = dx * Math.cos(this.tugYaw) + dz * Math.sin(this.tugYaw),
        offset = dz * Math.cos(this.tugYaw) - dx * Math.sin(this.tugYaw)
      if (behind > 2 && behind < 13) {
        this.wash =
          Math.cos(behind * 3 - now * 3.4) *
          Math.max(0, 1 - Math.abs(offset) / 4) *
          (1 - behind / 13) *
          Math.abs(this.thrust)
        this.vz += this.wash * 6 * dt
      }
      if (!this.caught && Math.hypot(behind - 4, offset) < 1.35) {
        this.caught = true
        this.points += 500
        this.cue('win')
      }
    }
  }
}
