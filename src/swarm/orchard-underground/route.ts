import type { Game } from '../../game'
import { clamp, smooth } from '../../geo'
import { box } from '../../contact'
import { makeProp } from '../../items'
import { firstPavementItem } from '../../crumb-art'
import { instant, charm } from '../../bay-souvenirs'
import source from '../../mrt.json'
import { rail } from './rail'

const [, , east, south, heading] = source.gates.find(([code, exit]) => code === 'NS22' && exit === '7')!
const yaw = -Math.PI / 2 - Number(heading) / 10000
const dx = Math.sin(yaw),
  dz = -Math.cos(yaw)
const street = (u: number) => ({ x: Number(east) / 10 - dx * u, z: Number(south) / 10 - dz * u })
export const start = { ...street(9.2), yaw, d: 0.6, hall: false }
export const ramps = [4, 26, 50, 78, 102, 124]
export const centres = [41, 93]
export const gates = [18, 116]
export const doors = [-5.5, 0, 5.5]
export const height = (s: number) => {
  const u = Math.min(s, 134 - s)
  return -0.43 * (clamp(u - 4, 0, 6) + clamp(u - 26, 0, 6) + clamp(u - 50, 0, 6))
}

// s = -z along the unfolded walk. Zero is the NS side of the common street landing.
export const aisle = [-3.3, 0, 3.3]
export const posts = [-4.55, -2.05, -1.25, 1.25, 2.05, 4.55]
export const pillars = [13, 23, 38, 44, 61, 73, 90, 96, 111, 121]
// On B4 the left travelator occupies x = -4.2 … -1.4. Keep both belts
// and the lift approach clear even at the maximum admitted diameter.
export const pillarX = (s: number) => (s === 61 || s === 73 ? 5.02 : 2.72)
export const partition = [
  [-3.62, 4.76],
  [1.72, 0.96],
  [5.2, 1.6],
]
export const screens = [
  [-7.7, 2.6],
  [-2.75, 3.7],
  [2.75, 3.7],
  [7.7, 2.6],
]
export const liftX = 3.3
export const clearance = 1.12
const sweet = 0,
  tissue = 1,
  kopi = 2,
  puff = 3,
  can = 4
const card = firstPavementItem + 3,
  stones = firstPavementItem,
  feather = stones + 1
export const lost = [card, instant, charm, feather]
const prefix = 'orchard-underground/'
function piece(key: string, k: number, x: number, s: number) {
  return { ...makeProp(prefix + key, k, x, -s, 0.3), pavingY: height(s) + 0.035 }
}
const finds = [
  piece('card', card, 0, 2),
  piece('tissue', tissue, 0, 12),
  piece('camera', instant, 0, 21),
  piece('stones', stones, 0, 34),
  piece('kopi', kopi, -2, 41),
  piece('tag', charm, 0, 48),
  piece('puff', puff, 0, 58),
  piece('chapteh', feather, 0, 65),
  piece('packet', tissue, 0, 71),
  piece('game', stones, 0, 76),
  piece('sweet', sweet, 0, 86),
  piece('can', can, 2, 93),
  piece('keys', charm, 0, 99),
  piece('photo', instant, 0, 113),
  piece('pass', card, 0, 121),
  piece('welcome', tissue, 0, 132),
  piece('waffle', stones + 7, liftX, 63),
]

export class Service {
  readonly line
  readonly stop
  readonly edge
  readonly centre
  readonly letter
  readonly cabin
  phase = 0
  dwell = 0
  period = 0
  holding = 0
  clearing = 0
  constructor(
    readonly id: number,
    readonly side: number,
    index: number,
  ) {
    this.line = rail[index]
    this.stop = this.line.services[side > 0 ? 1 : 0]
    this.edge = this.line.width / 2
    this.centre = centres[index]
    this.letter = (index ? 'DC' : 'AB')[side > 0 ? 1 : 0]
    this.cabin = piece(this.letter, card, side * (this.edge + 1.6), this.centre)
  }
  schedule(rush: boolean) {
    this.period = (this.line.line === 'NS' ? 10 : 12) * (rush ? 1 : 1.65)
    this.dwell = rush ? 4.8 : 7.2
    this.phase = (this.id * 3.7) % this.period
    this.holding = this.clearing = 0
  }
  get open() {
    return smooth(0, 0.58, Math.min(this.phase, this.dwell - this.phase))
  }
  get until() {
    return this.dwell - this.phase + (this.phase >= this.dwell ? this.period : 0)
  }
  get shift() {
    if (this.phase <= this.dwell) return 0
    const out = this.phase - this.dwell,
      incoming = this.period - this.phase
    return this.side * (out < incoming ? 1 : -1) * 6 * Math.min(out, incoming) ** 2
  }
}

type Lift = { at: number; dir: number; time: number; x: number }
type Cue = 'gate' | 'lift' | 'closing' | 'run' | 'arrival' | 'win' | 'miss'
export class Route {
  inside = false
  reverse = false
  rush = false
  paid = false
  transfer = false
  completed = false
  away?: Service
  ride?: Service
  travel = 0
  rides = 0
  runs = 0
  lifts = 0
  lift?: Lift
  raceEnd = 0
  raced = false
  entry = 0
  frameChanged = false
  exitRequested = false
  time = 0
  gate = [0, 0]
  readonly services = [
    new Service(1, -1, 0),
    new Service(2, 1, 0),
    new Service(3, -1, 1),
    new Service(4, 1, 1),
  ]
  readonly pieces = [...finds, ...this.services.map((t) => t.cabin)]
  readonly found = new Set<number>()
  sound = (_key: Cue) => {}
  message = ''
  until = 0
  private awards = new Set<string>()
  floor(x: number) {
    const l = this.lift
    if (l)
      return (
        height(l.at) +
        (height(l.at + 6) - height(l.at)) * smooth(0.4, 1.95, l.dir > 0 ? l.time : 2.35 - l.time)
      )
    if (x > 2)
      for (const at of ramps) {
        if (this.s >= at && this.s <= at + 6) return height(this.s < at + 3 ? at : at + 6)
      }
    return height(this.s)
  }
  instructions(g: Game) {
    return `<p>Roll sideways through open doors. Stay on for the return to Orchard, cross B4 and tap out. Lifts flank the stairs.</p>
      <p>WASD or drag left to roll. Shift or drag farther to boost. Drag right to look. R or ↑ resets the view.</p>
      <p>Lost &amp; found ${this.found.size}/4 · ${g.points} pts<br>${lost.map((k) => (this.found.has(k) ? '✓ ' : '') + finds.find((p) => p.k === k)!.name).join(' · ')}</p>
      <p>Rush hour: catch the marked departure after transferring. The street lift keeps your haul.</p>
      <p>Illustrative interiors and shuttles. <a href="/swarm/orchard-underground/credits.txt" target="_blank" rel="noopener">Rail data &amp; credits</a></p>`
  }
  get duration() {
    return this.ride ? 4 + this.ride.stop.metres / 500 : 0
  }
  get progress() {
    return this.ride ? smooth(0, this.duration, this.travel) : 0
  }
  s = 0
  private say(text: string, cue: Cue) {
    this.message = text
    this.until = this.time + 2.1
    this.sound(cue)
  }
  private award(g: Game, id: string, text: string, points: number) {
    if (this.awards.has(id)) return
    this.awards.add(id)
    g.points += points
    this.say(`${text}  +${points}`, 'win')
  }
  private place(g: Game, x: number, s: number, angle: number) {
    g.x = x
    g.z = -s
    g.yaw = angle
    g.roof = g.vx = g.vz = 0
    g.traction.reset()
    g.flick.cancel()
    this.frameChanged = true
  }
  distance(g: Game) {
    const b = street(5.6)
    return Math.hypot(g.x - b.x, g.z - b.z)
  }
  private enter(g: Game) {
    if (this.distance(g) > 2.1 || g.d > clearance || g.taken.has('mE:NS22:7')) return false
    const b = street(5.64),
      x = g.x - b.x,
      z = g.z - b.z
    if (
      x * dx + z * dz < 0 ||
      x * dx + z * dz > 0.5 ||
      Math.abs(x * dz - z * dx) > 1.68 ||
      g.vx * dx + g.vz * dz <= 0
    )
      return false
    this.inside = true
    this.entry = this.reverse ? 134 : 0
    this.paid = this.transfer = this.raced = false
    this.belt = this.reverse ? -1 : 1
    this.rides = this.raceEnd = 0
    this.gate.fill(0)
    this.until = 0
    this.s = this.reverse ? 133 : 1
    this.place(g, 0, this.s, this.reverse ? Math.PI : 0)
    for (const t of this.services) t.schedule(this.rush)
    this.sound('lift')
    return true
  }
  private leave(g: Game, finished: boolean) {
    const p = street(6.65)
    this.place(g, p.x, -p.z, yaw + Math.PI)
    this.inside = this.paid = this.exitRequested = false
    this.away = this.ride = this.lift = undefined
    this.travel = this.raceEnd = this.until = 0
    if (finished && this.rides && this.transfer && Math.abs(this.s - this.entry) > 130) {
      this.completed = true
      this.runs++
      this.award(g, this.reverse ? 'return' : 'out', 'Orchard round trip!', 500)
      this.reverse = !this.reverse
    } else if (!finished) this.say('Exit 7 · Kept your haul', 'lift')
  }
  private wall(g: Game, x: number, s: number, w: number, l: number) {
    if (Math.abs(g.x - x) > w / 2 + g.d || Math.abs(g.z + s) > l / 2 + g.d) return
    const { nx, nz, distance } = box(g.x, g.z, x, -s, 0, w, l, 3)
    const depth = g.d * 0.5 - distance
    if (depth <= 0) return
    g.x += nx * depth
    g.z += nz * depth
    const force = Math.max(0, -nx * g.vx - nz * g.vz)
    g.vx += force * nx
    g.vz += force * nz
    if (force > 1 && g.elapsed - g.lastHit > 0.28) {
      g.lastHit = g.elapsed
      g.hitPower = force * 0.4
      g.hitX = nx
      g.hitZ = nz
      g.traction.impact(g.hitPower)
      g.flick.cancel()
      this.sound('miss')
    }
  }
  private train(g: Game, t: Service, dt: number) {
    const { side, edge, centre } = t
    const x = g.x * side - edge,
      u = -g.z - centre
    const near = Math.abs(u) < 10 && !this.ride && (!this.away || this.away === t)
    const remaining = t.dwell - t.phase
    // Hold both leaves together, then ease a stalled passenger to their nearer side.
    // Once a held doorway is clear, finish closing it. Continuous input
    // against a jamb must not repeatedly restart the same safety hold.
    if (t.clearing && near) {
      const sign = t.clearing
      const gap = g.d / 2 + (sign > 0 ? 0.2 : 0.12)
      if (sign * x < gap) {
        g.x = side * (edge + sign * gap)
        if (sign * side * g.vx < 0) g.vx = 0
      }
    }
    const obstructed =
      near &&
      !t.clearing &&
      x > -g.d / 2 - 0.12 &&
      x < g.d / 2 + 0.2 &&
      remaining > 0 &&
      remaining < 0.58 + dt &&
      doors.some((z) => Math.abs(u - z) < 0.9)
    if (obstructed) {
      t.phase = Math.max(t.dwell - 0.58, t.phase - dt)
      t.holding += dt
      if (t.holding > 0.55) {
        const sign = Math.sign(x || -1)
        const gap = g.d / 2 + (sign > 0 ? 0.2 : 0.12)
        const distance = Math.min(gap, Math.abs(x) + 1.9 * dt)
        if (sign * side * g.vx < 0) g.vx = 0
        g.x = side * (edge + sign * distance)
        if (distance >= gap) t.clearing = sign
      }
      // Keep the sprint countdown in sync with a safety hold on its train.
      if (
        !this.away &&
        this.raceEnd >= this.time &&
        this.raceEnd < this.time + 1 &&
        t === this.services[this.reverse ? 0 : 3]
      )
        this.raceEnd += dt + (t.dwell - t.phase) - remaining
    } else {
      if (t.holding && !t.clearing) t.clearing = Math.sign(x || -1)
      t.holding = 0
      t.phase = (t.phase + dt) % t.period
      if (!near || t.phase >= t.dwell) t.clearing = 0
    }
    if (!near) return
    // When a sideways input catches the lip of an open door, slide towards
    // the opening. Do not pull a passenger walking along the platform.
    if (t.open > 0.85 && !t.clearing && Math.abs(x) < 1 && x * side * g.vx < 0 && Math.abs(g.vz) < 0.45) {
      for (const door of doors) {
        const miss = u - door
        if (Math.abs(miss) < 1.3 && Math.abs(miss) + g.d / 2 > 0.84) g.z += Math.sign(miss) * dt * 1.25
      }
    }
    if (remaining > 1.45 && t.dwell - t.phase <= 1.45 && x > -3) this.sound('closing')
    if (remaining > 0 && t.phase >= t.dwell) {
      if (x > 0) {
        this.ride = t
        this.travel = 0
        this.sound('run')
        if (
          !this.away &&
          this.transfer &&
          t === this.services[this.reverse ? 0 : 3] &&
          this.time <= this.raceEnd + 0.04
        ) {
          this.raced = true
          this.award(g, 'sprint', 'Beat the departure!', 300)
        }
      } else if (this.away)
        this.say(`Missed it? ${t.letter} to Orchard in ${Math.ceil(t.period - t.phase)} s`, 'miss')
      else if (x > -1.3) this.say('Missed it? Next train coming.', 'miss')
    }
  }
  private platform(g: Game, t: Service) {
    const { centre, edge, side } = t,
      pos = side * edge
    const open = this.ride || (this.away && this.away !== t) ? 0 : t.open
    if (Math.abs(g.x - pos) < 1) {
      for (const [u, w] of screens) this.wall(g, pos, centre + u, 0.22, w)
      // The sliding car leaves sit just behind the platform screens.
      for (const u of doors)
        for (const h of [-1, 1])
          this.wall(g, pos + side * 0.04, centre + u + h * (0.45 + 0.9 * open), 0.3, 0.9)
    }
    if (side * g.x > edge) {
      this.wall(g, pos + side * 3.12, centre, 0.2, 19)
      for (const [offset, span] of screens) {
        for (const rail of [0.33, 2.87]) this.wall(g, pos + side * rail, centre + offset, 0.58, span - 0.2)
      }
      for (const end of [-1, 1]) this.wall(g, pos + side * 1.6, centre + end * 8.47, 3.2, 0.2)
    }
  }
  private circulation(g: Game, dt: number) {
    const s = -g.z
    for (const at of ramps) {
      if (s < at - 1 || s > at + 7) continue
      for (const [x, w] of partition) this.wall(g, x, at + 3, w, 6)
      if (s < at || s > at + 6) continue
      if (g.x > 2) {
        if (s >= at + 1 && s <= at + 5) {
          this.lift = { at, dir: s < at + 3 ? 1 : -1, time: 0, x: g.x }
          this.sound('lift')
        }
      } else {
        // Reversible moving stairs: a deliberate reversal changes the belt too.
        if (Math.abs(g.vz) > 0.2) this.belt = -Math.sign(g.vz)
        g.z -= this.belt * dt * 1.1
      }
    }
    for (const [i, at] of gates.entries()) {
      const near = Math.abs(s - at) < 2.1
      const last = this.gate[i]
      this.gate[i] = clamp(last + dt * (near ? 3.2 : -2), 0, 1)
      if (!near) continue
      if (!last) this.sound('gate')
      for (const x of posts) this.wall(g, x, at, 0.44, 1.6)
      for (const x of [-5.35, -1.65, 1.65, 5.35]) this.wall(g, x, at, Math.abs(x) > 5 ? 1.5 : 0.6, 0.22)
      for (const x of aisle)
        for (const sign of [-1, 1]) this.wall(g, x + sign * (0.52 + this.gate[i] * 1.04), at, 1.04, 0.13)
    }
    for (const at of [18, 116])
      for (const sign of [-1, 1]) {
        this.wall(g, sign * 5.39, at - 4.85, 1.22, 4.8)
        this.wall(g, sign * 5.39, at + 4.85, 1.22, 4.8)
      }
    if (s > 56 && s < 78) {
      for (const x of [-4.2, -1.4, 1.4]) this.wall(g, x, 67, 0.18, 17)
      if (Math.abs(s - 67) < 8.5 && g.x > -4.2 && g.x < 1.4)
        g.z += dt * (g.x < -1.4 !== this.reverse ? 1.35 : -1.35)
    }
  }
  belt = 1
  present(p: (typeof finds)[number]) {
    const train = this.services.find((t) => t.cabin === p)
    return train
      ? this.ride === train || (!this.ride && (!this.away || this.away === train) && !train.shift)
      : !this.ride && !this.away
  }
  private collect(g: Game) {
    for (const p of this.pieces) {
      if (Math.hypot(g.x - p.x, g.z - p.z) > g.d * 0.5 + p.r + 0.075 || !g.eligible(p)) continue
      if (!this.present(p)) continue
      g.take(p)
      if (lost.includes(p.k)) {
        const before = this.found.size
        this.found.add(p.k)
        if (this.found.size > before) this.say(`${p.name} · ${this.found.size}/4 found`, 'gate')
        if (this.found.size === 4) this.award(g, 'lost', 'Lost & found complete!', 250)
      }
      // Save growth above the narrowest comfortable gangway for the street.
      if (g.d > clearance) {
        g.bank += g.d - clearance
        g.d = clearance
      }
    }
  }
  resolve(g: Game, dt: number) {
    this.frameChanged = false
    if (!this.inside) return this.enter(g)
    this.time += dt
    if (this.exitRequested || g.d > clearance) {
      this.leave(g, false)
      return true
    }
    if (this.ride) {
      this.travel += dt
      if (this.travel >= this.duration) {
        const t = this.ride
        this.rides++
        this.away = this.away ? undefined : t
        this.ride = undefined
        t.phase = 0
        this.say(this.away ? t.stop.next + ' · Stay for Orchard' : 'Orchard · Roll out!', 'arrival')
      }
    }
    for (const t of this.services) this.train(g, t, dt)
    if (this.lift) {
      const l = this.lift
      l.time += dt
      g.vx = g.vz = 0
      g.x = l.x
      g.z = -(l.at + 3 + l.dir * (4 * smooth(0.4, 1.95, l.time) - 2))
      this.frameChanged = true
      if (l.time > 2.34) {
        this.lifts++
        g.z -= l.dir * 0.06
        this.lift = undefined
        this.sound('arrival')
      }
      this.s = -g.z
      return true
    }
    if (!this.away && !this.ride) this.circulation(g, dt)
    if (!this.ride) {
      for (const at of pillars) for (const sign of [-1, 1]) this.wall(g, sign * pillarX(at), at, 0.76, 0.76)
      if (this.away) for (const end of [-1, 1]) this.wall(g, 0, this.away.centre + end * 8.47, 12, 0.14)
    }
    const platform = centres.find((c) => Math.abs(-g.z - c) < 9)
    if (platform) {
      for (const t of this.services) if (t.centre === platform) this.platform(g, t)
    } else g.x = clamp(g.x, -6 + g.d / 2, 6 - g.d / 2)
    this.s = -g.z
    if (this.s <= 0 || this.s >= 134) {
      this.leave(g, true)
      return true
    }
    if (!this.ride && !this.away) {
      const paid = this.s > 18 && this.s < 116
      if (paid !== this.paid) {
        this.paid = paid
        this.say(paid ? 'Tap in · Follow the yellow tiles' : 'Tap out · Exit 7', 'gate')
      }
      const distance = Math.abs(this.s - this.entry)
      if (this.rush && distance > 67 && !this.raceEnd) {
        const target = this.services[this.reverse ? 0 : 3]
        // Allow a clean boost from the link to the centre door, including
        // braking, turning and rolling fully through the screen.
        this.raceEnd = this.time + target.until + (target.until < 10 ? target.period : 0)
      }
      if (distance > 85 && !this.transfer) {
        this.transfer = true
        this.award(g, 'link', 'Paid transfer!', 200)
      }
    }
    this.collect(g)
    return true
  }
}
