// Turn the LTA-derived lane centres into separate paths for through
// traffic. See public/map/build_lanes.py and public/map/TRANSPORT.txt.
import paths from './lanes.json'
import { roadKind } from './fleet'
import { mulberry } from './geo'
import { makeProp, type Item } from './items'
import { advance, motor, pathFor } from './motion'
import { rankFor } from './swarm/taxi-ranks/ranks'

export const laneData: Record<number, number[][]> = paths
const lanes = new WeakMap<Item, Lane>()
type Player = Parameters<typeof advance>[3]

// Each short one-way section runs as a unit. An off-camera follower must
// still brake if another car has stopped in front of the player.
class Lane {
  cars: Item[] = []
  last = -Infinity
  update(time: number, dt: number, player: Player) {
    if (this.last === time) return
    const jumped = Math.abs(time - this.last - dt) > 0.11
    this.last = time
    for (const car of this.cars) {
      const m = car.motion!
      if (jumped) {
        m.wait = 0
        m.velocity = m.speed
        m.headway = undefined
      }
      if (player.taken?.has(car.id)) continue
      advance(car, time, jumped ? 0 : dt, player)
      m.crossGap = undefined
    }
    // Order around a lane is fixed. A missing vehicle leaves a gap.
    // Evaluate everyone at the same instant, before the next substep.
    for (let i = 0; i < this.cars.length; i++) {
      const car = this.cars[i],
        m = car.motion!
      m.headway = undefined
      if (player.taken?.has(car.id)) continue
      for (let k = 1; k < this.cars.length; k++) {
        const front = this.cars[(i + k) % this.cars.length]
        if (player.taken?.has(front.id)) continue
        const n = front.motion!
        const gap = (n.offset - n.wait - m.offset + m.wait) % m.path.length
        m.headway = (gap < 0 ? gap + m.path.length : gap) - (car.s + front.s) / 2
        break
      }
    }
  }
}
export function moveTraffic(car: Item, time: number, dt: number, player: Player) {
  const lane = car.cabTrim ? rankFor(car.motion!.path) : lanes.get(car)
  if (lane) lane.update(time, dt, player)
  else advance(car, time, dt, player)
}

export function distribute(id: number, objects: Item[], baseSpeed: number) {
  const rows = laneData[id]
  const cars = objects.filter((c) => c.k !== 19)
  if (!rows) {
    // Directed centreline roads also need a queue. Keep all of their
    // original offsets, including the gaps reserved for local services.
    if (cars.length > 1) {
      const lane = new Lane()
      lane.cars = cars
      for (const car of cars) lanes.set(car, lane)
    }
    return
  }
  // Separate RNG preserves the older pickup and pedestrian placements.
  const rng = mulberry(id * 5381 + 197)
  let cursor = 0
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i]
    const path = pathFor(
      Array.from({ length: row.length / 2 }, (_, j) => ({ x: row[2 * j], z: row[2 * j + 1] })),
    )
    const n = Math.max(
      2,
      Math.ceil(path.length / (rows.length > 2 ? 58 : 72)),
      Math.ceil((cars.length - cursor) / (rows.length - i)),
    )
    const lane = new Lane()
    const speed = baseSpeed * (0.93 + i * 0.07)
    const seed = ((0.15 + rng() * 0.7) * path.length) / n
    for (let j = 0; j < n; j++) {
      let car = cars[cursor++]
      if (!car) {
        const key = 'lane' + id + '/' + i + '/' + j
        car = makeProp(key, roadKind(Math.floor(rng() * 5), key), 0, 0)
        objects.push(car)
      }
      const distance = ((j + (rng() - 0.5) * 0.2) * path.length) / n + seed
      car.motion = motor(path, speed, distance)
      lane.cars.push(car)
      lanes.set(car, lane)
    }
  }
}

// Give priority to crossing buses and vehicles already in the junction.
// Predict the intersection of the centre rays and compare occupancy times.
// Only consider moving traffic close enough for a street-level player.
// A larger player still clears each decision, or a held vehicle never moves.
const nearby: Item[] = []
const future = { x: 0, z: 0, yaw: 0 }
// A bus can now turn into a lane whose vehicles belong to another
// street. Forecast the bus centre along the actual bend. Intersecting
// the current tangents alone misses a merge halfway into the turn.
function entering(bus: Item, other: Item) {
  const m = bus.motion!,
    n = other.motion!
  if (!m.course) return
  const c = Math.cos(other.yaw),
    s = Math.sin(other.yaw)
  const half = 0.5 * (bus.s + other.s)
  const delta = bus.yaw - other.yaw
  const lateral = Math.abs(s * (bus.x - other.x) + c * (bus.z - other.z))
  const along = c * (bus.x - other.x) - s * (bus.z - other.z)
  if (Math.cos(delta) > 0.86 && lateral < (other.k === 19 ? 2.73 : 2.38)) {
    if (along >= 0) n.crossGap = Math.min(n.crossGap ?? Infinity, Math.max(0, along - half))
    else m.crossGap = Math.min(m.crossGap ?? Infinity, Math.max(0, -along - half))
    return
  }
  if (other.k === 19 || along < -3 || along > 24 || lateral > 16 || Math.cos(delta) < -0.1) return
  const f = (m.phase * m.pace) / (2 * Math.PI)
  for (const seconds of [0.65, 1.24, 1.9]) {
    const ahead = Math.min(m.course.end, f + seconds * Math.max(2, m.velocity))
    m.course.at(ahead, future)
    const dx = future.x - other.x,
      dz = future.z - other.z
    const gap = c * dx - s * dz
    const across = Math.abs(s * dx + c * dz)
    const turn = future.yaw - other.yaw
    if (gap < 0 || Math.cos(turn) < 0.6 || across > 2.41 + Math.abs(Math.sin(turn)) * 4.2) continue
    if (n.velocity * seconds > gap + half + 1.5) continue
    const clear = gap - half - 1
    n.crossGap = Math.min(n.crossGap ?? Infinity, Math.max(0, clear))
    break
  }
}

export function giveWay(actors: Item[], player: Player) {
  nearby.length = 0
  for (const a of actors) {
    const m = a.motion!
    if (m.road === undefined) continue
    m.crossGap = undefined
    if (
      player.d >= 22 ||
      Math.abs(a.x - player.x) > 109 ||
      Math.abs(a.z - player.z) > 109 ||
      m.fade < (m.course ? 0.01 : 0.14) ||
      player.taken?.has(a.id)
    )
      continue
    nearby.push(a)
  }
  for (let i = 1; i < nearby.length; i++) {
    const a = nearby[i],
      ma = a.motion!
    for (let j = 0; j < i; j++) {
      const b = nearby[j],
        mb = b.motion!
      const x = b.x - a.x,
        z = b.z - a.z
      if (Math.abs(x) > 28 || Math.abs(z) > 28) continue
      if (a.k === 19) entering(a, b)
      else if (b.k === 19) entering(b, a)
      if (ma.road === mb.road || (a.k === 19 && b.k === 19)) continue
      const ax = Math.cos(a.yaw),
        az = -Math.sin(a.yaw),
        bx = Math.cos(b.yaw),
        bz = -Math.sin(b.yaw)
      const cross = ax * bz - az * bx
      if (Math.abs(cross) < 0.42) continue
      const ta = (x * bz - z * bx) / cross,
        tb = (x * az - z * ax) / cross
      const width = (Math.abs(ax * bx + az * bz) + 1.32) / Math.abs(cross)
      const halfA = a.s * 0.5 + width,
        halfB = b.s * 0.5 + width
      if (ta < -halfA || tb < -halfB || ta > halfA + 18 || tb > halfB + 18) continue
      const approachA = ta - halfA,
        approachB = tb - halfB
      const rateA = Math.max(1, ma.velocity),
        rateB = Math.max(1, mb.velocity)
      if (approachA / rateA > (tb + halfB) / rateB + 0.25 || approachB / rateB > (ta + halfA) / rateA + 0.25)
        continue
      const holdA = b.k === 19 || (a.k !== 19 && approachA / rateA > approachB / rateB)
      const gap = holdA ? approachA : approachB
      const m = holdA ? ma : mb
      if (gap > 0) m.crossGap = Math.min(m.crossGap ?? Infinity, gap)
    }
  }
}
