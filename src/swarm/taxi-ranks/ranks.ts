import { smooth } from '../../geo'
import { makeProp, type Item, type Path } from '../../items'
import { motor, type advance } from '../../motion'
import { axlePosition } from '../../steering'
import type { Traffic } from '../../traffic'
import { lightLimit } from '../../wayfinding'
import { fleet } from './cabs'

// Metres along the directed road. Both are one-way. The café pocket
// is on the right; the recessed Orchard bay is on the left. See sites.ts.
export const sites = [
  // End the service lane just before McCallum's merging traffic appears.
  { road: 8183, at: 177, bay: 9.55, lane: 6.65, start: -74, end: 25 },
  { road: 6497, at: 686, bay: -11.75, lane: -9.06, start: -40, end: 48 },
]
type Site = (typeof sites)[number]
type Player = Parameters<typeof advance>[3]
const ranks = new WeakMap<Path, Rank>()
const pitch = 6.6

// The road cache owns the queue. All six cars tick as one lane even
// when a rescan visits them in a different order. No wall-clock timers.
class Rank {
  cars: Item[] = []
  sign: Item
  last = -Infinity
  constructor(
    readonly site: Site,
    path: Path,
  ) {
    const { road, at, bay } = site
    const prefix = `taxi-ranks/${road}/`
    this.sign = makeProp(prefix + 'sign', 64, 0, 0)
    axlePosition(path, at + 2.9, this.sign, bay + Math.sign(bay) * 2.05, 2)
    for (let i = 0; i < 6; i++) {
      const body = i % 3
      const car = makeProp(prefix + i, 15, 0, 0, 0, fleet[body].length)
      car.height = fleet[body].height
      car.cabTrim = 10 + i
      const f = i < 3 ? -pitch * i : -33 - (i - 3) * 19
      car.motion = motor(path, 8.6, f)
      car.motion.road = road
      if (i < 3) car.motion.velocity = 0
      this.place(car)
      this.cars.push(car)
    }
  }
  private place(car: Item) {
    const { at, lane, bay, start, end } = this.site
    const m = car.motion!,
      f = m.offset
    const approach = f < 0
    const u = Math.max(0, Math.min(1, approach ? (-f - 14) / 17 : f / 14))
    const side = bay + (lane - bay) * u * u * (3 - 2 * u)
    axlePosition(m.path, at + f, car, side, 3.05)
    car.yaw -= Math.atan(((lane - bay) * 6 * u * (1 - u)) / (approach ? -17 : 14))
    m.fade = smooth(start, start + 9, f) * smooth(end, end - 11, f)
  }
  update(time: number, dt: number, player: Player) {
    if (time === this.last || !dt) return
    this.last = time
    const { start, end } = this.site
    let front = Infinity,
      slot = 0
    for (const car of this.cars) {
      if (player.taken?.has(car.id)) continue
      const m = car.motion!
      if (m.offset === 0) {
        m.wait += dt
        if (m.wait >= 2.1 && car.cabTrim! < 16) car.cabTrim! += 6
      }
      const leaving = m.wait >= 2.9
      // A fourth car holds short of the taper. Only free up the next
      // berth once the departing bumper has actually moved out of it.
      const goal = leaving ? end : slot < 3 ? -pitch * slot : -28 - (slot - 3) * 9
      if (!leaving) slot++
      let gap = Math.min(goal, front - pitch) - m.offset
      if (m.crossGap !== undefined) gap = Math.min(gap, m.crossGap - 0.8)
      m.crossGap = undefined
      if (player.d < 4.5) {
        const dx = player.x - car.x,
          dz = player.z - car.z
        const c = Math.cos(car.yaw),
          s = Math.sin(car.yaw)
        const along = dx * c - dz * s
        if (along > 0 && Math.abs(dx * s + dz * c) < player.d / 2 + 1.15)
          gap = Math.min(gap, along - car.s / 2 - player.d / 2 - 0.45)
      }
      let cruise = !leaving && m.offset > -21 ? 3.6 : m.speed
      if (leaving && player.taken)
        cruise *= lightLimit(
          car.x,
          car.z,
          car.yaw,
          time,
          car.s,
          player.taken,
          player.pavements?.junctions.cells,
        )
      const speed = Math.min(cruise, Math.sqrt(7 * Math.max(0, gap)))
      m.velocity = Math.max(
        0,
        Math.min(gap / dt, m.velocity + 3.4 * dt, Math.max(speed, m.velocity - 6 * dt)),
      )
      m.offset = Math.min(m.offset + dt * m.velocity, Math.max(goal, m.offset))
      if (Math.abs(goal - m.offset) < 1e-6) m.offset = goal
      front = m.offset
      this.place(car)
    }
    // Like ordinary traffic, recycle only beyond both faded ends. Hold
    // off-stage if a blocked entrance has backed up to the start.
    const first = this.cars.findIndex((car) => !player.taken?.has(car.id))
    if (first < 0 || this.cars[first].motion!.offset < end) return
    const car = this.cars.splice(first, 1)[0],
      m = car.motion!
    m.offset = Math.min(start, front - pitch)
    m.wait = 0
    car.cabTrim! -= 6
    this.place(car)
    this.cars.push(car)
  }
}

export function rankFor(path: Path) {
  return ranks.get(path)
}

export function addRanks(
  traffic: Traffic,
  roads: Set<number>,
  player: Player,
  reach: number,
  objects: Item[],
  streams: Item[],
) {
  for (const site of sites) {
    if (!roads.has(site.road)) continue
    const { path } = traffic.street(site.road)
    let rank = ranks.get(path)
    if (!rank) ranks.set(path, (rank = new Rank(site, path)))
    if (Math.hypot(rank.sign.x - player.x, rank.sign.z - player.z) > reach + 95) continue
    objects.push(rank.sign)
    for (const car of rank.cars) {
      if (player.taken?.has(car.id)) continue
      streams.push(car)
      if (Math.max(Math.abs(car.x - player.x), Math.abs(car.z - player.z)) < reach + 42) objects.push(car)
    }
  }
}
