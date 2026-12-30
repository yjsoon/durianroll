import { hash, smooth, clamp } from './geo'
import { makeProp, type Item } from './items'
import { level, pitchAt } from './road-level'
import type { Expressways, Carriageway } from './expressways'
import { motor } from './motion'
import { roadKind, singleDeck } from './fleet'
import type { Game } from './game'

const wrap = (v: number, max: number) => v - Math.floor(v / max) * max
export type HighwayCar = {
  route: Carriageway
  lane: number
  at: number
  y: number
  angle: number
  lower: number
  upper: number
  // The live leader is ahead in this same directed lane. Stored only
  // on the simulated car, never on a souvenir or in the save file.
  leader?: HighwayCar
  gap: number
  timestamp: number
  target: number
  slotId: string
}
type Trip = { first: number; last: number; service: string; to: string }
const timetable = new WeakMap<Carriageway, Schedule>()
class Schedule {
  times = [0]
  seconds = 0
  from = 0
  to: number
  buses: Trip[] = []
  constructor(public road: Carriageway) {
    const { distance, segment, data } = road
    this.to = road.length
    if (road.link?.mode === 'exit') {
      this.to = Math.min(this.to, road.sharedTail)
      // Let the split open up before inserting an independent stream.
      for (const f of road.forks) {
        if (!f.branch) continue
        const mouth = Math.min(f.length, f.hold + 24)
        if (f.direction > 0) this.from = Math.min(mouth, road.length * 0.35)
        else this.to = Math.min(this.to, road.length - mouth)
      }
    }
    for (let i = 0; i < segment.length; i++) {
      this.seconds += (3.6 * (distance[i + 1] - distance[i])) / (segment[i].speed || 80)
      this.times.push(this.seconds)
    }
    for (const [a, b, service, to] of data.buses) {
      const first = Math.max(this.from, distance[a]),
        last = Math.min(this.to, distance[b])
      if (last - first >= 95) this.buses.push({ first, last, service, to })
    }
  }
  when(at: number) {
    const r = this.road,
      i = r.index(at)
    return this.times[i] + ((at - r.distance[i]) * 3.6) / (r.segment[i].speed || 80)
  }
  where(t: number) {
    let a = 0,
      b = this.times.length - 2
    while (a < b) {
      const m = (a + b + 1) >>> 1
      if (this.times[m] <= t) a = m
      else b = m - 1
    }
    return this.road.distance[a] + ((t - this.times[a]) * (this.road.segment[a].speed || 80)) / 3.6
  }
}
function clock(r: Carriageway) {
  let schedule = timetable.get(r)
  if (!schedule) timetable.set(r, (schedule = new Schedule(r)))
  return schedule
}

export function laneOffset(road: Carriageway, at: number, lane: number) {
  const half = road.width(at)
  // Use a single lane of traffic on each ramp. Centre the car as a two-lane
  // section tapers to a single lane, without a sudden lane change.
  if (road.arterial) {
    if (road.singleStream) return -Math.max(0, Math.min(2.1, half - 1.68))
    const off = Math.min(half - 1.54, Math.max(2.43, half - 1.92))
    return lane ? off : -off
  }
  if (road.link?.mode === 'exit') return -clamp((half - 2.53) * 1.45, 0, half - 1.82)
  // Number the active lanes from the road edges. Leave space for the
  // shoulder and for a player following the centre of the carriageway.
  const n = road.span(at).lanes
  const offset = Math.max(2.45, half - Math.max(1.48, half / n) - 0.28)
  return lane ? offset : -offset
}

// Keep the same IDs and phases when the local tile cache changes. The
// transport clock gives the distance of a car on a variable-speed road.
// Query only a small window in that clock, not every car across Singapore.
export class ExpressTraffic {
  private cache = new Map<string, Item>()
  private ranges = new Map<Carriageway, [number, number]>()
  constructor(public ex: Expressways) {}
  next = Infinity
  around(g: Game) {
    const cars: Item[] = []
    const live = new Map<string, Item>()
    const ranges = this.ranges
    ranges.clear()
    const radius = Math.max(255, g.d * 5 + 80)
    this.ex.around(
      g.x,
      g.z,
      radius,
      ({ road }, at) => {
        const old = ranges.get(road)
        if (old) {
          old[0] = Math.min(at, old[0])
          old[1] = Math.max(at, old[1])
        } else ranges.set(road, [at, at])
      },
      true,
    )
    this.next = ranges.size ? g.streetTime + 0.5 : Infinity
    // Keep a delayed car in its actual position even if its scheduled
    // slot is now off screen. A jump on the transport clock (e.g. looking
    // for a particular bus) starts a new window instead.
    const lanes = new Map<number, Item[]>()
    for (const it of this.cache.values()) {
      const h = it.motion!.highway!
      const window = ranges.get(h.route)
      if (
        !window ||
        g.taken.has(it.id) ||
        h.at >= h.upper - 0.001 ||
        h.at < window[0] - radius ||
        h.at > window[1] + radius ||
        Math.abs(h.timestamp - g.streetTime) > 1
      )
        continue
      live.set(h.slotId, it)
      const key = 2 * h.route.id + h.lane
      if (!lanes.has(key)) lanes.set(key, [])
      lanes.get(key)!.push(it)
    }
    for (const [road, [start, end]] of ranges) {
      const table = clock(road)
      const ramp = road.singleStream || road.link?.mode === 'exit'
      if (table.to - table.from < 58) continue
      const first = table.when(Math.max(table.from, start - radius))
      const last = table.when(Math.min(table.to, end + radius))
      for (let lane = 0; lane < (ramp ? 1 : 2); lane++) {
        const rate = ramp ? 0.86 : lane ? 0.98 : 0.76
        const count = Math.max(ramp ? 1 : 3, Math.floor(table.seconds / (ramp ? 6.4 : lane ? 3.1 : 3.85)))
        const step = table.seconds / count
        const phase = wrap(g.streetTime * rate + road.id * 0.947 + lane * 1.2, table.seconds)
        const min = Math.ceil((first - phase) / step)
        const max = Math.floor((last - phase) / step)
        const queue = lanes.get(2 * road.id + lane) ?? []
        for (let n = max; n >= min; n--) {
          const slot = wrap(n, count)
          const prefix = 'exp/' + road.id + '/' + lane + '/' + slot
          if (live.has(prefix)) continue
          const time = phase + n * step
          const at = table.where(time)
          if ((ramp || road.arterial) && g.carriage?.road === road && Math.abs(g.carriage.at - at) < 14)
            continue
          const bus = !lane && slot % 5 === 0
          let choice: Trip | undefined
          if (bus) {
            const routes = table.buses
            const seed = hash(prefix)
            for (let j = 0; j < routes.length; j++) {
              const trip = routes[(seed + j) % routes.length]
              if (at > trip.first && at < trip.last) {
                choice = trip
                break
              }
            }
            if (!choice && !ramp) continue
          }
          const id = choice ? prefix + '/' + choice.service + '/' + choice.first.toFixed(0) : prefix
          if (g.taken.has(id)) continue
          const k = choice ? 19 : roadKind(hash(id) % 10, id)
          const it = makeProp(id, k, 0, 0)
          if (queue.some((a) => Math.abs(a.motion!.highway!.at - at) < (it.s + a.s) * 0.5 + 3)) continue
          if (choice) {
            it.route = choice.service
            it.dest = choice.to
            if (singleDeck(choice.service)) it.name = 'Single-decker'
          }
          it.motion = motor(road, rate, slot * step + road.id * 0.947 + lane * 1.2)
          it.motion.highway = {
            route: road,
            lane,
            at,
            y: 0,
            angle: 0,
            lower: choice?.first ?? table.from,
            upper: choice?.last ?? table.to,
            gap: 0,
            timestamp: g.streetTime,
            target: time,
            slotId: prefix,
          }
          it.motion.velocity = (rate * (road.span(at).speed || 80)) / 3.6
          this.move(it, g, 0)
          live.set(prefix, it)
          queue.push(it)
        }
        // Front to back so following cars see the leader's new position
        // in the same tick, even when nothing on the map has reloaded.
        queue.sort((a, b) => b.motion!.highway!.at - a.motion!.highway!.at)
        let prev: Item | undefined
        for (const it of queue) {
          const h = it.motion!.highway!
          h.leader = prev?.motion?.highway
          h.gap = prev ? (prev.s + it.s) * 0.5 + 2.6 : 0
          prev = it
          cars.push(it)
        }
      }
    }
    this.cache = live
    return cars
  }
  move(it: Item, g: Game, dt: number) {
    const m = it.motion!,
      info = m.highway!,
      r = info.route
    const path = clock(r)
    const lane = info.lane
    let at = info.at
    const elapsed = Math.max(0, g.streetTime - info.timestamp)
    if (elapsed > 0) {
      info.timestamp = g.streetTime
      info.target += elapsed * m.speed
      const wanted = Math.min(info.upper, path.where(info.target))
      const pace = ((r.span(info.at).speed || 80) * m.speed) / 3.6
      const ahead = info.leader ? info.leader.at - info.gap : Infinity
      let cap = Math.min(ahead, info.at + pace * elapsed * 1.15)
      const active = g.carriage
      if (g.d < 4.5 && active?.road === r && active.at > info.at && active.at - info.at < 45) {
        const side = laneOffset(r, active.at, lane)
        const clear = 1.13 + g.d * 0.5 + (it.k === 19 ? 0.28 : 0)
        if (Math.abs(active.lateral - side) < clear) {
          const limit = active.at - g.d * 0.51 - it.s * 0.52 - 0.95
          cap = Math.min(cap, limit, info.at + Math.max(0, limit - info.at) * elapsed * 2.9)
        }
      }
      at = Math.max(info.at, Math.min(wanted, cap))
      m.velocity = (at - info.at) / elapsed
    } else if (dt > 0) return
    const lateral = laneOffset(r, at, lane)
    const p = r.point(at, lateral)
    it.x = p.x
    it.z = p.z
    it.yaw = Math.PI / 2 - p.yaw
    m.fade = smooth(0, 16, Math.min(at - info.lower, info.upper - at))
    m.phase = at
    m.lateral = lateral
    info.at = at
    info.y = level(r, at, lateral)
    info.angle = pitchAt(r, at, lateral)
  }
}
