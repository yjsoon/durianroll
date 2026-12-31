import { clamp, lerp, smooth } from '../geo'
import { finish } from './course'
import { curvature, ideal, safeSpeed, snacks, splits, start } from './line'
import type { Snack } from './line'

export const tick = 1 / 120
export const countIn = 3
export const chargeCost = 1
export const burstTime = 2.65
export type Input = { steer: number; brake: boolean; boost: boolean }
export const coast: Input = { steer: 0, brake: false, boost: false }
export type Phase = 'grid' | 'lights' | 'race' | 'parade'
export type Rider = {
  id: number
  s: number
  lane: number
  speed: number
  strafe: number
  radius: number
  shaft: number
  finish: number
  bias: number
  avoid: number
  line: number
}
export type RaceEvent =
  | { event: 'treat'; snack: Snack; set: boolean }
  | { event: 'bump'; wall: boolean; side: number; power: number }
  | { event: 'split'; sector: number; clock: number; rank: number }
  | { event: 'light'; red: number }
  | { event: 'pass'; rank: number }
  | { event: 'full' | 'burst' | 'go' }

const grid = [-7.4, -15.4, -23.4, -31.4, -39.4, start]
const pace = [1.046, 1.037, 1.051, 1.016, 1.004]
const bias = [1.58, -1.46, 0.46, -0.72, 1]
const radius = 0.95
const halfBody = 5.35 / 2 - radius
const metric = (s: number, lane: number) => clamp(1 - curvature(s) * lane, 0.56, 1.44)
const inside = (a: Rider) => 7 - a.radius - (a.shaft ? 0.26 : 0.08)

function rider(s: number, id: number): Rider {
  const lane = id % 2 ? -3.16 : 3.16
  return {
    id,
    s,
    lane,
    speed: 0,
    strafe: 0,
    radius,
    shaft: id === 5 ? 0 : halfBody,
    finish: 0,
    bias: bias[id] ?? 0,
    avoid: 0,
    line: lane,
  }
}

/** Arcade single-lap race in metres. The ribbon supplies steering along the
 * tangent. Lane choice, passing, height of the fruit, braking and boosts are
 * up to the driver. Integrate at 120 Hz even on a phone rendering at 20 Hz. */
export class Race {
  racers = grid.map(rider)
  player = this.racers[5]
  phase: Phase = 'grid'
  lights = 0
  time = 0
  finishTime = 0
  parade = 0
  rank = 6
  food = 0
  sets = 0
  boosted = 0
  hits = 0
  charge = 0
  surge = 0
  drafting = 0
  impact = 0
  side = 0
  lastFood = -1
  bestSpeed = 0
  sectors: number[] = []
  picked = new Uint8Array(snacks.length)
  events: RaceEvent[] = []
  // Called after each full tick, before any between-frame interpolation.
  sample?: (r: Race) => void
  private nextSnack = 0
  private runTicks = 0
  private startTicks = 0
  private contact = 0
  private carry = 0
  private boostHeld = false
  private queued = 0

  start() {
    if (this.phase !== 'grid') return
    this.phase = 'lights'
    this.lights = 1
    this.events.push({ event: 'light', red: 1 })
  }
  get diameter() {
    return this.player.radius * 2
  }
  get remaining() {
    return Math.max(0, finish - this.player.s)
  }
  get elapsed() {
    return this.finishTime || this.time
  }
  get canBoost() {
    return this.phase === 'race' && this.charge >= chargeCost && this.surge <= 0
  }
  requestBoost() {
    if (this.phase === 'race') this.queued = 0.23
  }
  advance(dt: number, input: Input = coast) {
    if (!Number.isFinite(dt) || dt <= 0 || this.phase === 'grid') return
    if (input.boost && !this.boostHeld) this.requestBoost()
    this.boostHeld = input.boost
    this.carry += Math.min(1, dt)
    while (this.carry + 1e-10 >= tick) {
      this.carry -= tick
      if (this.phase === 'lights') {
        this.startTicks++
        const on = Math.min(5, Math.floor((5 * this.startTicks * tick) / countIn) + 1)
        if (this.startTicks * tick >= countIn) {
          this.phase = 'race'
          this.lights = 0
          this.events.push({ event: 'go' })
          this.sample?.(this)
        } else if (on !== this.lights) {
          this.lights = on
          this.events.push({ event: 'light', red: on })
        }
      } else if (this.phase === 'race') this.step(input)
      else if (this.parade < 7) this.coastHome()
    }
  }
  private coastHome() {
    const p = this.player
    const end = finish + 18
    // Hold the player's lane for the flag shot. Only trailing cars
    // choose a passing side. Commit once so a close finisher never
    // turns back across the fruit as the speed difference changes.
    if (!this.parade) {
      for (const car of this.racers) {
        if (car === p) continue
        car.line = car.lane
        const room = p.radius + car.radius + 1.05
        if (car.s >= p.s || Math.abs(car.lane - p.lane) >= room) continue
        const side = Math.sign(car.lane - p.lane) || (p.lane > 0 ? -1 : 1)
        const edge = Math.max(inside(car) - 0.3, Math.abs(car.lane))
        const outside = edge - p.lane * side
        car.line =
          outside > p.radius + car.radius + 0.1
            ? clamp(p.lane + side * room, -edge, edge)
            : p.lane - side * room
      }
    }
    this.parade += tick
    p.speed = Math.max(0, Math.min(p.speed, (end - p.s) * 3.5))
    p.strafe *= 0.9
    for (const car of this.racers) {
      if (car === p) continue
      car.speed += clamp(17 - car.speed, -6 * tick, 9 * tick)
      const shift = car.line - car.lane
      const target = clamp(shift * 5, -6.2, 6.2)
      const strafe = lerp(car.strafe, target, 1 - Math.exp(-13 * tick))
      // A car alongside has the space until its rear wing clears. Stop
      // the merge, never push either car sideways or back over the flag.
      let slide = clamp(strafe * tick, Math.min(0, shift), Math.max(0, shift))
      for (const other of this.racers) {
        if (!slide) break
        if (car === other) continue
        const side = other.lane - car.lane
        if (side * slide <= 0 || Math.abs(side) > car.radius + other.radius + 0.38) continue
        if (Math.abs(other.s - car.s) < car.shaft + other.shaft + car.radius + other.radius + 0.66)
          slide = 0
      }
      car.lane += slide
      car.strafe = slide / tick
    }

    // Brake in the occupied lane, allowing the queue to settle from
    // front to back in at most one pass per follower. Finishing times,
    // events and the player's lane stay untouched.
    for (let pass = 0; pass < this.racers.length - 1; pass++) {
      let changed = false
      for (const car of this.racers) {
        for (const other of this.racers) {
          const gap = other.s - car.s
          if (gap <= 0 || gap > 36) continue
          const side = other.lane - car.lane
          const width = car.radius + other.radius
          const length = car.shaft + other.shaft + width
          const clearance = width + (car === p || other === p ? 0.09 : 0.34)
          if (Math.abs(side) > clearance) {
            // Anticipate a lane change ahead, but don't slow cars
            // that are already passing abreast.
            if (gap < length + 0.66) continue
            const from = car === p ? car.lane : car.line
            const to = other === p ? other.lane : other.line
            if ((to - from) * Math.sign(side) > clearance) continue
          }
          // Leave a metre for wings and the rind. Within that margin,
          // ease apart instead of applying a positional correction.
          const room = gap - length - 1.12
          const limit = Math.max(0, other.speed + (room > 0 ? room * 3 : Math.max(room, -1) * 1.5))
          if (limit >= car.speed) continue
          car.speed = limit
          changed = true
        }
      }
      if (!changed) break
    }
    for (const car of this.racers) car.s += car.speed * tick
    this.surge = 0
    this.drafting = 0
    this.impact *= 0.94
  }
  private bank(add: number) {
    const old = this.charge
    this.charge = Math.min(chargeCost, this.charge + add)
    if (old < chargeCost && this.charge === chargeCost) this.events.push({ event: 'full' })
  }

  private drive(input: Input) {
    const p = this.player
    const steer = clamp(input.steer, -1, 1)
    this.contact = Math.max(0, this.contact - tick)
    this.surge = Math.max(0, this.surge - tick)
    this.impact *= 0.958
    this.queued -= tick
    if (this.queued > 0 && this.canBoost) {
      this.surge = burstTime
      this.boosted++
      this.charge = 0
      this.queued = 0
      this.events.push({ event: 'burst' })
    }
    let wake = 0
    for (const car of this.racers) {
      const g = car.s - p.s
      if (g < 3 || g > 42) continue
      wake = Math.max(wake, smooth(42, 11, g) * smooth(3.8, 0.28, Math.abs(car.lane - p.lane)))
    }
    this.drafting = lerp(this.drafting, wake * smooth(10, 31, p.speed), tick * 5)
    if (this.drafting > 0.12) this.bank(this.drafting * tick * 0.057)
    const k = curvature(p.s)
    const limit = safeSpeed(p.s)
    const corner = smooth(55, 22, limit)
    const over = this.surge > 0 ? smooth(0, 0.32, this.surge) : 0
    const error = Math.abs(ideal(p.s) - p.lane)
    const speedBonus = over * (14.7 - 11.4 * corner) + this.drafting * (4.6 - 3.3 * corner)
    const top = limit * (0.938 + 0.087 * smooth(4, 0.4, error)) + speedBonus
    const target = input.brake ? Math.min(9, top * 0.47) : top
    const force = 14.6 + over * 13 + this.drafting * 3
    p.speed += clamp(target - p.speed, -tick * (input.brake ? 31 : 23), tick * force)
    // A little outward load makes the apex matter. Releasing the steering
    // holds a lane on a straight and drifts gently back off the wall.
    const pull = clamp(k * p.speed * p.speed, -36, 36) * 0.094
    const grip = smooth(0, 6, p.speed)
    const wall = smooth(4, inside(p), Math.abs(p.lane))
    const intend =
      (steer * (10.6 + 1.72 * over) - pull * (input.brake ? 0.44 : 1) - Math.sign(p.lane) * wall * 1.55) *
      grip
    p.strafe = lerp(p.strafe, intend, 1 - Math.exp(-9.5 * tick))
  }

  // Keep a passing side for the duration of each overtake. A change has a
  // finite lateral speed and a damped yaw, including through the hairpin.
  private rival(car: Rider) {
    const { s, lane, id } = car
    const release = smooth(-26, 162, s)
    const path = ideal(s + Math.min(17, car.speed * 0.32))
    let route = lerp(
      id % 2 ? -3.16 : 3.16,
      path * 0.6 + car.bias + 0.55 * Math.sin(0.021 * s + id * 1.72),
      release,
    )
    const lead = safeSpeed(s)
    let target = lead * pace[id] * (1 + 0.023 * Math.sin(0.0051 * s + id))
    let closest = 50
    let ahead: Rider | undefined
    for (const other of this.racers) {
      const dx = other.s - s
      if (car === other || dx < -0.5 || dx >= closest || Math.abs(other.lane - lane) > 3.15) continue
      ahead = other
      closest = dx
    }
    if (ahead && closest < 31) {
      if (car.avoid === 0) {
        car.avoid =
          Math.abs(lane - ahead.lane) > 0.75 ? Math.sign(lane - ahead.lane) : ahead.lane > 0 ? -1 : 1
        if (Math.abs(ahead.lane + car.avoid * 3) > 5.3) car.avoid *= -1
      }
      const off = ahead.lane + car.avoid * (3 + ahead.radius - radius)
      const amount = smooth(31, 7, closest)
      route = lerp(route, car.avoid > 0 ? Math.max(route, off) : Math.min(route, off), amount)
      if (closest < 12 && Math.abs(ahead.lane - lane) < 2.1)
        target = Math.min(target, ahead.speed + 1.4 * (closest - 6))
    } else if (!ahead || closest > 40) car.avoid = 0
    car.line = lerp(car.line, clamp(route, -5.04, 5.04), tick * 7)
    const lateral = clamp((car.line - lane) * 4.9, -6.7, 6.7)
    car.strafe = lerp(car.strafe, lateral * smooth(0, 12, car.speed), tick * 9)
    const startForce = 13.35 + 0.4 * Math.sin(id * 5.23)
    car.speed += clamp(Math.max(4, target) - car.speed, -tick * 24, tick * startForce)
  }

  private bump(wall: boolean, side: number, power: number) {
    if (this.contact > 0 || power < 0.09 || this.player.finish) return
    this.hits++
    this.contact = 0.34
    this.impact = clamp(power, 0.18, 1)
    this.side = side
    this.events.push({ event: 'bump', wall, side, power: this.impact })
    // Preserve momentum when brushing a wing. Repeated pressure against
    // the wall still costs time, even while the contact cue cools down.
    this.player.speed *= 1 - (wall ? 0.24 : 0.13) * this.impact * (this.surge > 0 ? 0.4 : 1)
  }

  private contain(r: Rider) {
    const bound = inside(r)
    const side = Math.sign(r.lane)
    if (Math.abs(r.lane) <= bound) return
    const impact = r.strafe * side
    r.lane = side * bound
    if (impact > 0.005) {
      r.strafe = -side * impact * 0.39
      if (r === this.player) {
        this.bump(true, side, impact / 8)
        r.speed = Math.max(Math.min(r.speed, 10), r.speed - tick * (3.6 + 0.4 * impact))
      }
    }
  }

  // Round-ended chassis in the local track frame. The inside of a corner
  // covers fewer metres per station. Never compare raw knot distances at T13.
  private separate(a: Rider, b: Rider) {
    const ds = b.s - a.s
    if (Math.abs(ds) > 10 || a.finish || b.finish) return
    // Leave room for the front wing, wheels, the slight yaw as a car
    // changes lanes, and the first layer of snacks on the rind. Bound the
    // track-frame chord error in very tight bends with a curvature term.
    const wing =
      b === this.player
        ? 0.125 + Math.abs(a.strafe) * 0.018 + Math.min(0.19, Math.abs(curvature(a.s)) * 3.25)
        : 0.09
    const width = a.radius + b.radius + wing
    const dy = b.lane - a.lane
    if (Math.abs(dy) >= width) return
    const scale = metric((a.s + b.s) / 2, (a.lane + b.lane) / 2)
    const dx = Math.sign(ds) * Math.max(0, Math.abs(ds) * scale - a.shaft - b.shaft)
    const dd = dx * dx + dy * dy
    if (dd >= width * width) return
    const length = Math.sqrt(dd)
    const nx = length > 1e-5 ? dx / length : 0
    const ny = length > 1e-5 ? dy / length : 1
    // When rubbing panels, avoid instantly transferring the whole fore-aft
    // speed into a spin. Split response even when a car touches the fence.
    const penetration = width - length + 0.001
    const slow = a.speed - b.speed
    const approach = slow * nx + (a.strafe - b.strafe) * ny
    const fenceA = Math.abs(a.lane - ny * penetration * 0.5) > inside(a)
    const fenceB = Math.abs(b.lane + ny * penetration * 0.5) > inside(b)
    const weight = fenceA ? 0.03 : fenceB ? 0.97 : 0.5
    if (nx !== 0) {
      a.s -= (nx * penetration * weight) / scale
      b.s += (nx * penetration * (1 - weight)) / scale
    }
    a.lane -= ny * penetration * weight
    b.lane += ny * penetration * (1 - weight)
    if (approach <= 0) return
    // A light nudge lets two rivals slide around one another. In a head-on
    // rear contact the kart in front yields a side until they separate.
    const j = approach * 0.56
    a.speed = Math.max(0, a.speed - j * nx)
    b.speed = Math.max(0, b.speed + j * nx)
    const glancing = Math.abs(ny) < 0.15 && Math.abs(nx) > 0.95
    const jy = clamp(ny * j + (glancing ? (dy < 0 ? -1 : 1) * Math.min(2, approach * 0.31) : 0), -6.4, 6.4)
    a.strafe -= jy
    b.strafe += jy
    if (b === this.player) this.bump(false, Math.sign(-dy), approach / 14)
  }

  private eat() {
    const p = this.player
    for (let i = this.nextSnack; i < snacks.length; i++) {
      const snack = snacks[i]
      const ds = snack.s - p.s
      if (ds > 3.5) break
      if (this.picked[i] || ds < -3.5) {
        this.nextSnack = i + 1
        continue
      }
      const l = p.lane - snack.lane
      const d = ds * metric(p.s, p.lane)
      const reach = p.radius + 0.56
      if (l * l + d * d > reach * reach) continue
      this.picked[i] = 1
      this.nextSnack = i + 1
      this.food++
      p.radius = Math.cbrt(radius ** 3 + this.food * 0.0135)
      this.lastFood = i
      const set = i % 3 === 2 && !!this.picked[i - 1] && !!this.picked[i - 2]
      if (set) {
        this.sets++
      }
      this.events.push({ event: 'treat', snack, set })
      this.bank(set ? 0.203 : 0.092)
      p.speed += set ? 2.4 : 1.1
    }
  }
  private step(input: Input) {
    this.time = ++this.runTicks * tick
    const p = this.player
    const last = p.s
    this.drive(input)
    for (let i = 0; i < 5; i++) this.rival(this.racers[i])
    for (const a of this.racers) {
      a.s += (tick * a.speed) / metric(a.s, a.lane)
      a.lane += a.strafe * tick
      this.contain(a)
    }
    for (let k = 0; k < 3; k++) {
      for (let i = 0; i < this.racers.length; i++) {
        const a = this.racers[i]
        for (let j = i + 1; j < this.racers.length; j++) this.separate(a, this.racers[j])
      }
      for (const a of this.racers) this.contain(a)
    }
    this.eat()
    this.contain(p)
    this.bestSpeed = Math.max(this.bestSpeed, p.speed)
    // Sub-tick timing for the flag, sectors and tight finishes.
    for (const a of this.racers) {
      if (!a.finish && a.s >= finish)
        a.finish = this.time - clamp((a.s - finish) / Math.max(0.01, a.speed), 0, tick)
    }
    let rank = 1
    for (const a of this.racers)
      if (a !== p && (p.finish ? a.finish && a.finish < p.finish : a.s > p.s)) rank++
    if (rank < this.rank) this.events.push({ event: 'pass', rank })
    this.rank = rank
    const i = this.sectors.length
    if (p.s >= splits[i]) {
      const clock =
        p.finish || this.time - clamp(((p.s - splits[i]) * tick) / Math.max(1e-5, p.s - last), 0, tick)
      this.sectors.push(clock)
      if (p.finish) {
        this.phase = 'parade'
        this.finishTime = p.finish
      }
      this.events.push({ event: 'split', sector: i, clock, rank })
    }
    this.sample?.(this)
  }
}
