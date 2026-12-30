// Turn the LTA-derived lane centres into separate paths for through
// traffic. See public/map/build_lanes.py and public/map/TRANSPORT.txt.
import paths from './lanes.json'
import { roadKind } from './fleet'
import { mulberry } from './geo'
import { makeProp, type Item } from './items'
import { advance, motor, pathFor } from './motion'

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
  const lane = lanes.get(car)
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
const nearby: Item[] = []
export function giveWay(actors: Item[], player: Player) {
  nearby.length = 0
  for (const a of actors) {
    const m = a.motion!
    if (m.road === undefined) continue
    m.crossGap = undefined
    if (
      Math.abs(a.x - player.x) > 109 ||
      Math.abs(a.z - player.z) > 109 ||
      m.fade < 0.14 ||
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
      if (ma.road === mb.road || Math.abs(x) > 28 || Math.abs(z) > 28 || (a.k === 19 && b.k === 19)) continue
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
