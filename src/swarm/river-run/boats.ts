import { lerp, smooth } from '../../geo'
import { gap, bearing, shift, type Point, type Pose, type River } from './river'
import type { Item } from '../../items'

// Outing-local kinds. Never written to the shared guide or the save slots.
export const kinds = { pepper: 401, tea: 402, silk: 403, letter: 404, launch: 405 }
export const fleetNames = ['KAYA', 'EMAS', 'JADE', 'PANDAN', 'KOPI', 'SAGO', 'BAYU', 'NONYA']
const pace = 6,
  accelerationTime = 2.5,
  dwell = 7
type Leg = { from: number; to: number; start: number; end: number; direction: number }

export class Service {
  legs: Leg[] = []
  cycle = 0
  constructor(readonly river: River) {
    const stops = river.docks.map((d) => d.s)
    const sequence = [18, ...stops.slice(0, 4), river.course.length - 18, ...stops.slice(4).reverse(), 18]
    for (let i = 1; i < sequence.length; i++) {
      const from = sequence[i - 1],
        to = sequence[i],
        start = this.cycle + dwell
      const end = start + Math.abs(from - to) / pace + accelerationTime
      this.legs.push({ from, to, start, end, direction: Math.sign(to - from) })
      this.cycle = end
    }
  }
  private lane(s: number, direction: number) {
    const base = this.river.course.at(s, -direction * 5.6)
    for (const dock of this.river.docks) {
      const ds = s - dock.s
      if (Math.abs(ds) >= 66 || dock.bank.side !== -direction) continue
      const berth = shift(dock, ds, 7.5 * direction),
        t = smooth(66, 9, Math.abs(ds))
      return { x: lerp(base.x, berth.x, t), z: lerp(base.z, berth.z, t) }
    }
    return base
  }
  pose(time: number) {
    const t = ((time % this.cycle) + this.cycle) % this.cycle
    const { from, to, start, end, direction } = this.legs.find((l) => l.end > t) ?? this.legs[0]
    const u = Math.max(0, t - start),
      v = end - t
    const ramp = (x: number) => (pace * x * x) / (2 * accelerationTime)
    const s =
      v < accelerationTime
        ? to - direction * ramp(v)
        : from + direction * (u < accelerationTime ? ramp(u) : pace * (u - accelerationTime / 2))
    const speed = pace * Math.min(1, u / accelerationTime, v / accelerationTime)
    const turn = start > t && (from === 18 || from === this.river.course.length - 18)
    if (turn) {
      const angle = Math.PI * smooth(0, dwell, t - start + dwell)
      const p = this.river.course.at(from)
      const position = shift(p, -direction * 5.6 * Math.sin(angle), direction * 5.6 * Math.cos(angle))
      return { ...position, yaw: p.yaw + (direction > 0 ? Math.PI : 0) + angle, s, speed, direction }
    }
    return {
      ...this.lane(s, direction),
      yaw: bearing(this.lane(s - direction * 3, direction), this.lane(s + direction * 3, direction)),
      s,
      speed,
      direction,
    }
  }
}

export type Crest = Pose & { born: number; power: number }
export const crestRadius = (age: number) => 1.65 + 3.65 * age
export class Launch {
  item: Item
  speed = 0
  s = 0
  heave = 0
  crests: Crest[] = []
  private last = -1
  constructor(
    readonly service: Service,
    readonly offset: number,
    readonly number: number,
  ) {
    this.item = {
      ...service.pose(offset),
      id: 'river-run/launch/' + number,
      k: kinds.launch,
      name: fleetNames[number] + ' · Electric bumboat',
      s: 12,
      r: 6,
    }
    this.move(0)
  }
  move(time: number) {
    const { x, z, yaw, s, speed } = this.service.pose(time + this.offset)
    this.item.x = x
    this.item.z = z
    this.item.yaw = yaw
    this.s = s
    this.speed = speed
    if (time - this.last >= 0.22 && speed > 1) {
      this.last = time
      this.crests.push({ ...shift(this.item, -5, 0), born: time, power: speed / pace })
    }
    while (this.crests.length && time - this.crests[0].born > 3.8) this.crests.shift()
  }
  // The same expanding fronts drive the drawing, the passengers' heave,
  // and the player's impulse. Standing next to a moored boat scores nothing.
  wave(p: Point, time: number) {
    if (gap(p, this.item) > 44) return 0
    let best = 0
    for (const c of this.crests) {
      const age = time - c.born
      const h = (1 - Math.abs(gap(p, c) - crestRadius(age)) / 1.55) * c.power * (1 - age / 3.8)
      best = Math.max(best, h)
    }
    return best
  }
}
