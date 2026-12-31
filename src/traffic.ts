import { isAnimal, communityCats } from './neighbours'
import { BusCourse, type TurnAtlas } from './bus-path'
import { following, through } from './swarm/bus-bends'
import { orderBuses } from './swarm/junction-priority'
import { roadKind, singleDeck } from './fleet'
import { poleHeight, type Platform } from './platform'
import { shelterCenter } from './layby'
import { stitchRoutes } from './covered-roads'
import { Verge } from './verge'
import { outings } from './outings'
import { clamp, mulberry } from './geo'
import { aisle, local } from './market'
import { makeProp, type Item, type Path } from './items'
import { distribute, moveTraffic } from './lanes'
import { addRanks } from './swarm/taxi-ranks/ranks'
import { motor, patrol, pathFor, position } from './motion'
type Stop = [number, string, string, string]
export type Service = [string, number, number, number[], Stop[]]
export type Direction = [route: string, destination: string]
export type Network = {
  bays?: Record<string, number>
  pads?: Record<string, Platform>
  calls?: Record<string, number[]>
  panels?: Direction[]
  views?: Record<string, [number, number, number, number]>
  roads: Service[]
  excluded?: Record<number, number[]>
  centres: [number, number, string, number][]
  stops: [number, number, string, string, string, string][]
}
const cell = (i: number, j: number) => i * 1000 + j
const step = 256
export class Traffic {
  private choice?: { id: number; code: string; at: number; route: string; dest: string }
  directions(code: string): Direction[] {
    const { calls, panels } = this.data
    return panels && calls ? (calls[code] ?? []).map((i) => panels[i]) : []
  }
  // A player can ask to see a particular service calling at a stop.
  // Reuse a scheduled vehicle in the same lane so a search never creates
  // an extra bus, an extra pickup or a new path through the streets.
  select(id: number, code: string, route: string) {
    if (this.choice?.id === id && this.choice.code === code && this.choice.route === route) return
    if (this.choice) {
      this.cached.delete(this.choice.id)
      this.choice = undefined
    }
    const stop = this.data.roads[id][4].find((s) => s[1] === code)
    if (!stop) throw Error('Stop is not on this road')
    if (stop[2] === route) return
    const option = this.directions(code).find(([number]) => number === route)
    if (!option) throw Error('Service does not call at this stop')
    this.choice = { id, code, at: stop[0], route, dest: option[1] }
    this.extraBuses(id, code, route)
    this.cached.delete(id)
  }
  visits = outings()
  cells = new Map<number, number[]>()
  private busCells = new Map<number, Set<number>>()
  nextTraffic = Infinity
  private streams: Item[] = []
  private extraBuses(i: number, code: string, route: string) {
    const calls = following(route, code)
    if (calls) for (const next of calls) this.extraBuses(i, next, route)
    const matched = this.turns?.matches[code]?.[route]
    if (!matched || !this.turns) return
    const { edges, runs } = this.turns
    const line = runs[matched[0]][1]
    for (let j = 0; j < line.length; j++) {
      const [x, z, dx, dz] = edges[line[j]]
      const key = cell(Math.floor(x / (step * 10)), Math.floor(z / (step * 10)))
      let set = this.busCells.get(key)
      if (!set) this.busCells.set(key, (set = new Set()))
      set.add(i)
      if (j === line.length - 1) {
        const last = cell(Math.floor((x + dx) / (step * 10)), Math.floor((z + dz) / (step * 10)))
        let end = this.busCells.get(last)
        if (!end) this.busCells.set(last, (end = new Set()))
        end.add(i)
      }
    }
  }
  // Only tick visible vehicles plus a margin. A stationary player
  // still sees arrivals from beyond the active part of the carriageway.
  rescan(x: number, z: number, d: number, t: number, taken: Set<string>) {
    this.nextTraffic = t + 1.65
    const radius = clamp(d * 8 + 32, 148, 435) + 42
    const added: Item[] = []
    const player = { x, z, d, taken }
    for (const car of this.streams) {
      if (taken.has(car.id)) continue
      moveTraffic(car, t, 0, player)
      if (Math.abs(x - car.x) < radius && Math.abs(z - car.z) < radius) added.push(car)
    }
    orderBuses(added, t, player)
    return added
  }
  verge = new Verge(this)
  stopsByCell = new Map<number, Network['stops']>()
  stopServices = new Map<string, { street: number; station: Stop }[]>()
  cached = new Map<number, { path: Path; objects: Item[] }>()
  data: Network
  constructor(
    source: Network,
    readonly turns?: TurnAtlas,
    private readonly throughServices = () => true,
  ) {
    const data = (this.data = stitchRoutes(source))
    data.roads.forEach(([, , , line, stations], i) => {
      if (!line.length) return
      for (const station of stations) {
        const code = station[1]
        this.extraBuses(i, code, station[2])
        if (!this.stopServices.has(code)) this.stopServices.set(code, [])
        this.stopServices.get(code)!.push({ street: i, station })
      }
      let minx = Infinity,
        minz = Infinity,
        maxx = -Infinity,
        maxz = -Infinity
      for (let j = 0; j < line.length; j += 2) {
        minx = Math.min(minx, line[j])
        maxx = Math.max(maxx, line[j])
        minz = Math.min(minz, line[j + 1])
        maxz = Math.max(maxz, line[j + 1])
      }
      for (let col = Math.floor(minx / step); col <= Math.floor(maxx / step); col++)
        for (let row = Math.floor(minz / step); row <= Math.floor(maxz / step); row++) {
          const id = cell(col, row)
          if (!this.cells.has(id)) this.cells.set(id, [])
          this.cells.get(id)!.push(i)
        }
    })
    for (const stop of data.stops) {
      if (!this.stopServices.has(stop[2])) continue
      const key = cell(Math.floor(stop[0] / step), Math.floor(stop[1] / step))
      if (!this.stopsByCell.has(key)) this.stopsByCell.set(key, [])
      this.stopsByCell.get(key)!.push(stop)
    }
  }
  *stopsAround(x: number, z: number, r: number) {
    for (let i = Math.floor((x - r) / step); i <= Math.floor((x + r) / step); i++)
      for (let j = Math.floor((z - r) / step); j <= Math.floor((z + r) / step); j++) {
        const stops = this.stopsByCell.get(cell(i, j))
        if (stops) yield* stops
      }
  }
  nearest(x: number, z: number, r: number) {
    let road = '',
      best = r * r
    const seen = new Set<number>()
    for (let i = Math.floor((x - r) / step); i <= Math.floor((x + r) / step); i++)
      for (let j = Math.floor((z - r) / step); j <= Math.floor((z + r) / step); j++) {
        for (const id of this.cells.get(cell(i, j)) || []) {
          if (seen.has(id)) continue
          seen.add(id)
          const [name, , , p] = this.data.roads[id]
          for (let n = 2; n < p.length; n += 2) {
            const dx = p[n] - p[n - 2],
              dz = p[n + 1] - p[n - 1],
              u = x - p[n - 2],
              v = z - p[n - 1]
            const a = clamp((u * dx + v * dz) / (dx * dx + dz * dz || 1), 0, 1)
            const d = (u - a * dx) ** 2 + (v - a * dz) ** 2
            if (d < best) {
              road = name
              best = d
            }
          }
        }
      }
    return road
  }
  private exitRoads?: number[]
  // The approach to the ramp always exposes the same few road cells.
  // Resolve one street per frame while the canopy is still up. Don't
  // start a simulated journey or touch the moving stream until refresh.
  warmExit() {
    if (!this.exitRoads) {
      const { x, z } = aisle(34, 0)
      const ids = new Set<number>()
      this.neighbourhood(x, z, 172, ids, ids)
      this.exitRoads = [...ids]
    }
    while (this.exitRoads.length) {
      const id = this.exitRoads.pop()!
      if (this.cached.has(id)) continue
      this.street(id)
      return true
    }
    return false
  }
  private neighbourhood(x: number, z: number, reach: number, ids: Set<number>, arms: Set<number>) {
    for (let i = Math.floor((x - reach) / step); i <= Math.floor((x + reach) / step); i++)
      for (let j = Math.floor((z - reach) / step); j <= Math.floor((z + reach) / step); j++) {
        for (const id of this.cells.get(cell(i, j)) || []) ids.add(id)
        for (const id of this.busCells.get(cell(i, j)) || []) arms.add(id)
      }
  }
  street(i: number) {
    const cached = this.cached.get(i)
    if (cached) return cached
    const [street, width, oneWay, line, stops] = this.data.roads[i]
    if (!line.length) return { path: pathFor([]), objects: [] as Item[] }
    const path = pathFor(
      Array.from({ length: line.length / 2 }, (_, n) => ({ x: line[n * 2], z: line[n * 2 + 1] })),
      oneWay ? Math.min(0, -width / 2 + 1.79) : -Math.max(0.98, width / 2 - 1.68),
    )
    const objects: Item[] = [],
      rand = mulberry(701 * i + 1449)
    const count = Math.max(1, Math.round(path.length / (oneWay ? 49 : 61)))
    const speed = width < 5 ? 5.88 : width > 9 ? 10.31 : 7.91
    const chosen =
      stops.find((x) => ['03501', '03509', '10141', '10149'].includes(x[1])) ||
      stops[Math.floor(rand() * stops.length)]
    const seed = chosen ? chosen[0] : rand() * path.length
    const assign = (m: NonNullable<Item['motion']>, calls: Stop[]) => {
      calls.sort((a, b) => a[0] - b[0])
      m.halts = calls.map((st) => st[0])
      m.bays = calls.map(([at, code]) => [at, this.data.bays?.[code] ?? path.offset, code])
    }
    // Every highlighted stop service gets a bus. A longer section can
    // contain stops serving different routes or different directions.
    const departures: Stop[] = chosen ? [chosen] : []
    for (const st of stops) if (!departures.some((b) => b[2] === st[2] && b[3] === st[3])) departures.push(st)
    for (let n = 0; n < Math.max(count, departures.length); n++) {
      const id = 'car' + i + '/' + n
      const service = departures[n]
      const type = n === 0 && chosen ? 19 : roadKind(Math.floor(rand() * 5), id)
      const k = service ? 19 : type
      const car = makeProp(id, k, 0, 0)
      const motion = motor(path, speed, (seed + ((n + 0.46) * path.length) / count) % path.length)
      if (service) {
        car.route = service[2]
        if (singleDeck(car.route)) car.name = 'Single-decker'
        car.dest = service[3]
        car.stop = service[1]
        motion.stop = service[0]
        assign(
          motion,
          stops.filter((s) => s[2] === car.route && s[3] === car.dest),
        )
        motion.dwell = speed * 3.6
        // Stagger both directions. This also gives the normal unboosted
        // roll a chance to meet the 33 in front of Blk 18.
        const arrival = car.stop === '10141' ? 45.2 : car.stop === '10149' ? 47.5 : 2.4 + n * 11.7
        motion.offset = service[0] + motion.halts!.indexOf(service[0]) * motion.dwell - speed * arrival
      } else if (chosen && oneWay && width >= 6.4) {
        // Keep through traffic clear of the lane used by stopping buses.
        motion.lateral = path.offset + Math.min(3.13, width * 0.45)
      }
      car.motion = motion
      objects.push(car)
    }
    distribute(i, objects, speed)
    for (const car of objects) car.motion!.road = i
    const selected = this.choice
    if (selected?.id === i) {
      const { route, dest, code, at } = selected
      const original = stops.find((st) => st[1] === code)!
      const car =
        objects.find((item) => item.route === route && item.dest === dest) ??
        objects.find((item) => item.route === original[2] && item.dest === original[3])!
      car.route = route
      car.name = singleDeck(route) ? 'Single-decker' : 'Double-decker'
      car.dest = dest
      const m = car.motion!
      const calls = stops.filter((st) =>
        this.directions(st[1]).some(([no, to]) => no === route && to === dest),
      )
      assign(m, calls)
      car.stop = code
      m.stop = at
    }
    for (const car of objects)
      if (car.route && car.motion?.bays?.length) {
        const extension = this.throughServices() ? through(this, car.motion, car.route, car.dest!) : undefined
        car.motion.course = new BusCourse(car.motion, car.route, this.turns, extension)
      }
    // Populate the verge at separated, plausible destinations. Keep the
    // carriageway clear and leave junctions free of furniture.
    const endpoint = (f: number, lateral: number) => {
      const point = { x: 0, z: 0, yaw: 0 }
      position(path, f, point, lateral)
      return point
    }
    const away = ({ x, z }: { x: number; z: number }) => {
      const { f, r } = local(x, z)
      return f < -16 || f > 101 || r > 13 || r < -10
    }
    const side = -width * 0.5 - 1.09
    // Sparse bit masks from the offline pass over the complete asphalt,
    // back lane, building, water and coastline geometries.
    const exclusions = this.data.excluded?.[i] || []
    let cursor = 0
    for (let f = 11 + rand() * 12; f < path.length - 7; f += 24 + rand() * 13) {
      const a = endpoint(f, side)
      // The reserve entrance has verges, guardrails and wildlife fencing.
      // Never spawn snack piles or pedestrian groups on the through road.
      if (street === 'Mandai Lake Road' && a.x > -8230) continue
      if (!away(a) || (a.x > -2661 && a.x < -2594 && a.z > -103 && a.z < -93.8)) continue
      const cluster = Math.round(f)
      const id = 'edge' + i + '/' + cluster + '/'
      while (cursor < exclusions.length && exclusions[cursor] < cluster) cursor += 2
      const blocked = exclusions[cursor] === cluster ? exclusions[cursor + 1] : 0
      const add = (k: number, n: number, along = 0, offset = 0, turn = 0) => {
        const c = endpoint(f + along, side + offset)
        const thing = makeProp(id + n, k, c.x, c.z, c.yaw + turn)
        if (!(blocked & (1 << n))) objects.push(thing)
        return thing
      }
      const which = rand()
      if (which < 0.48) {
        add(33, 0, 0, -0.67)
        for (let j = 0; j < 3; j++) add(13, j + 1, (j - 1) * 0.785, -0.51, 1.35)
      } else if (which < 0.76) {
        add(32, 0)
        add(13, 1, 1.6)
        if (rand() > 0.53) add(11, 2, 2.9)
      } else if (width < 9) {
        add(12, 0, 0, -0.82)
        add(8, 1, -0.94, -0.82)
        add(8, 2, 0.94, -0.82)
        add(14, 3, 0, -0.82)
      } else add(38, 0, 0, -0.94)
      if (rand() > 0.53) {
        const pet = add(communityCats[(cluster + i) % communityCats.length], 10, 3.71)
        pet.motion = motor(
          pathFor([endpoint(f - 4, side - 0.04), endpoint(f + 6, side - 0.04)]),
          0.42,
          rand() * 7,
          0.44 * pet.s,
          true,
        )
      }
      const style = Math.floor(rand() * 6)
      const b = endpoint(f + Math.min(18, path.length - f), side - 0.03)
      if (Math.abs(Math.sin(a.yaw - b.yaw)) < 0.34) {
        const offset = rand() * 13
        if (!(blocked & (1 << 11)))
          objects.push(
            patrol(
              id + 'walker',
              endpoint(f - 4, side - 0.03),
              b,
              style,
              [1, 4].includes(style) ? 1.94 : 1.04,
              offset,
              false,
            ),
          )
      }
      // A few dropped items on the pavement, not an even distribution of
      // unrelated things over carriageways, rooftops, parks and water.
      const group = rand() < 0.28 ? 5 : 2
      for (let n = 0; n < group; n++) {
        add(
          [0, 1, 2, 3, 4, 24, 27, 37][Math.floor(rand() * 8)],
          20 + n,
          2 + rand() * 3,
          rand() - 0.55,
          rand() * 5,
        )
      }
      if (rand() < 0.33) add(30, 30, 3.74, -0.42)
    }
    const localVisits = this.visits.filter(
      (site) =>
        Math.abs(site.x - line[0]) < path.length + 42 && Math.abs(site.z - line[1]) < path.length + 42,
    )
    const entry = {
      objects: objects.filter(
        (item) => this.verge.allows(item) && localVisits.every((site) => site.clear(item)),
      ),
      path,
    }
    this.cached.set(i, entry)
    return entry
  }
  around(x: number, z: number, d: number, t: number, taken?: Set<string>) {
    const reach = clamp(d * 8 + 32, 148, 435)
    this.streams.length = 0
    this.nextTraffic = t + 1.65
    const ids = new Set<number>(),
      arms = new Set<number>(),
      objects: Item[] = []
    this.neighbourhood(x, z, reach, ids, arms)
    const player = { x, z, d, taken }
    addRanks(this, ids, player, reach, objects, this.streams)
    if (d < 14)
      for (const site of this.visits) {
        if (Math.abs(site.x - x) > 67 || Math.abs(site.z - z) > 67) continue
        objects.push(...site.items)
      }
    for (const id of ids) {
      const { objects: all } = this.street(id)
      for (const it of all) {
        let limit = it.s < 0.4 ? (d < 3 ? 66 : 24) : it.s < 1 ? 64 : it.s < 3 ? Math.max(78, d * 5) : reach
        if ((d > 32 && it.s < 0.025 * d) || (d > 14 && it.k === -4)) continue
        if (it.motion) {
          if (it.k === -4 || isAnimal(it.k)) {
            if (Math.hypot(it.motion.path.line[0] - x, it.motion.path.line[1] - z) > 90) continue
          } else {
            limit += 42
            if (it.motion.road !== undefined) this.streams.push(it)
          }
          moveTraffic(it, t, 0, player)
        }
        if (Math.abs(it.x - x) < limit && Math.abs(it.z - z) < limit) objects.push(it)
      }
    }
    // A through bus may belong to the next street's timetable. Do
    // not load that street's furniture, walkers or other cars here.
    for (const id of arms) {
      if (ids.has(id)) continue
      ids.add(id)
      for (const it of this.street(id).objects) {
        if (!it.motion?.course) continue
        this.streams.push(it)
        moveTraffic(it, t, 0, player)
        if (Math.abs(it.x - x) < reach + 42 && Math.abs(it.z - z) < reach + 42) objects.push(it)
      }
    }
    orderBuses(objects, t, player)
    if (this.cached.size > 620)
      for (const key of this.cached.keys()) if (!ids.has(key)) this.cached.delete(key)
    for (const [u, v, id, name, routes] of this.stopsAround(x, z, reach)) {
      if (Math.abs(u - x) > reach || Math.abs(v - z) > reach) continue
      let heading = 0,
        best = 1e6,
        service = '',
        cx = u,
        cz = v
      for (const { street: i, station: bus } of this.stopServices.get(id) || []) {
        if (!ids.has(i)) continue
        const pt = { x: 0, z: 0, yaw: 0 }
        position(this.street(i).path, bus[0], pt, this.data.bays?.[id])
        const distance = Math.hypot(pt.x - u, pt.z - v)
        if (distance < best) {
          service = bus[2]
          heading = pt.yaw
          cx = pt.x
          cz = pt.z
          best = distance
        }
      }
      if (best > 25) continue
      // A published pole is a point, not a measured platform. Stand
      // the shelter on the nearside of the actual vehicle, including
      // where the marker falls in the middle of a divided road.
      const center = shelterCenter(id, u, v, cx, cz, heading)
      const platform = this.data.pads?.[id]
      const length = platform?.[0] ?? 9
      const stop = makeProp('stop' + id, 35, center.x, center.z, heading, length || poleHeight)
      stop.platform = platform
      if (!length && platform) {
        const ux = platform[2] ?? 0,
          out = platform[3] ?? 0
        const c = Math.cos(heading),
          s = Math.sin(heading)
        stop.x += c * ux - s * out
        stop.z -= s * ux + c * out
        stop.name = 'Bus stop pole'
      }
      // Broad phase must cover the end columns as well as the centre.
      stop.r = length ? Math.hypot(length * 0.5 + 0.1, 1.38) : 0.405
      stop.stop = id
      stop.placard = [name, routes, this.choice?.code === id ? this.choice.route : service]
      objects.push(stop)
    }
    return objects
  }
}
