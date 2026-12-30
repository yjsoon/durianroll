/** Surface MRT. Static stations and connected spans are indexed once. The
 * six-car trains use a single timetable per consist and independent bogie
 * positions on bends. See /map/MRT.txt for map data attribution. */
import type { Item } from './items'
import type { Sky } from './game'
import source from './mrt.json'

type RailData = {
  names: Record<string, [string, string[]]>
  gates: [string, string, number, number, number][]
  platforms: [string, number, number, number, number][]
  replaced: number[]
  lines: { key: string; stops: [number, string][]; points: number[]; skip: number; portals: number }[]
}
const data = source as unknown as RailData
export const mrtNames = data.names
export const mrtLine = (code: string) =>
  code.startsWith('NS')
    ? 'North South Line'
    : code.startsWith('CG')
      ? 'Changi Airport branch'
      : 'East West Line'
export const mrtColours: Record<string, number> = {
  NS: 0xdc303f,
  EW: 0x009358,
  CG: 0x009358,
  NE: 0x9b2da6,
  CC: 0xffa522,
  DT: 0x0758bf,
  TE: 0x975d43,
}
export const railCode = (it: Item) => it.id.split(':')[1] ?? 'EW17'
export const trainCar = (it: Item) => +(it.id.split(':')[3] ?? '0')
export const trainPaint = (it: Item) => (+it.id.split(':')[2] % 3 === 1 ? 1 : 0)
export const colonial = (it: Item) => it.id === 'mE:NS26:A' || it.id === 'mE:NS26:B'
export const isMrt = (it: Item) => it.k <= -5 && it.k >= -8
export type RailBox = { length: number; width: number; height: number; bottom: number }
type Support = { x: number; z: number; r: number; height: number }
export type RailItem = Item & {
  box: RailBox
  pier?: Support
  tilt: number
  active: boolean
  span?: string
  end?: -2 | -1 | 1 | 2
  railY?: number
  reversed?: boolean
  visibleLength?: number
}
const widths: Record<string, number> = Object.fromEntries(data.platforms.map((s) => [s[0], s[4]]))
// Additional platform height on the Tuas West Extension. Keep these
// offsets synchronised with the rail heads in public/map/mrt.py.
export const deckRise = (code: string) => (code === 'EW30' ? 5 : code === 'EW31' || code === 'EW32' ? 8.7 : 0)
export function mrtBounds(it: Item): RailBox {
  if ('box' in it) return it.box as RailBox
  if (it.k === -5)
    return colonial(it)
      ? { length: 19.5, width: 10.2, height: 7.4, bottom: 0 }
      : { length: 10, width: 5.5, height: 4.65, bottom: 0 }
  if (it.k === -6) {
    const code = railCode(it)
    return {
      length: 148,
      width: code === 'CG1' ? 40 : widths[code] || 21,
      height: (code === 'EW30' ? 28 : 21.5) + deckRise(code),
      bottom: 0,
    }
  }
  if (it.k === -7) return { length: it.s, width: 4.48, height: 3.34, bottom: it.lift ?? 8.12 }
  return { length: it.s, width: 3.2, height: 3.7, bottom: it.lift ?? 10.5 }
}
export function mrtPier(it: Item): Support | undefined {
  return (it as RailItem).pier
}

function item(id: string, k: number, x: number, z: number, yaw: number, s: number, name: string, lift = 0) {
  const a: Item = { id, k, name, x, z, yaw, lift, s, r: 0 }
  const box = mrtBounds(a)
  a.r = Math.hypot(box.length, box.width) * 0.5
  return Object.assign(a, { box, tilt: 0, active: true }) as RailItem
}
const cell = 512
const key = (x: number, z: number) => x * 1024 + z
type Path = {
  key: string
  data: number[]
  dist: number[]
  spans: RailItem[]
  portals: number
  end: number
  pauses: number[]
}
type Train = {
  revision: number
  path: Path
  cars: RailItem[]
  offset: number
  speed: number
  cycle: number
  dwell: number
  reverse: boolean
  returnPath?: Path
  firstEnd: boolean
  terminal?: number
}
function build() {
  const cells = new Map<number, RailItem[]>()
  const fixed: RailItem[] = []
  function add(it: RailItem) {
    const bucket = key(Math.floor(it.x / cell), Math.floor(it.z / cell))
    if (!cells.has(bucket)) cells.set(bucket, [])
    cells.get(bucket)!.push(it)
    fixed.push(it)
  }
  const paths: Path[] = []
  for (const [code, exit, x, z, yaw] of data.gates) {
    const id = 'mE:' + code + ':' + exit
    const length = code === 'NS26' && (exit === 'A' || exit === 'B') ? 19.5 : 10
    add(item(id, -5, x / 10, z / 10, yaw / 10000, length, mrtNames[code][0] + ' MRT · Exit ' + exit))
  }
  for (const [code, x, z, yaw] of data.platforms)
    add(item('mS:' + code, -6, x / 10, z / 10, yaw / 10000, 148, mrtNames[code][0] + ' MRT'))
  for (const { key, stops, points: p, skip, portals } of data.lines) {
    const dist = [0],
      spans: RailItem[] = []
    let travel = 0
    for (let i = 0; i < p.length - 4; i += 4) {
      const x = p[i] / 10,
        z = p[i + 1] / 10,
        y = p[i + 2] / 10
      const dx = (p[i + 4] - p[i]) / 10,
        dz = (p[i + 5] - p[i + 1]) / 10,
        dy = (p[i + 6] - p[i + 2]) / 10
      const length = Math.hypot(dx, dz)
      const span = item(
        'mV:' + key + ':' + i / 4,
        -7,
        x + dx / 2,
        z + dz / 2,
        Math.atan2(-dz, dx),
        length,
        mrtLine(key) + ' viaduct',
        Math.max(0, y + dy * 0.5 - 2.38),
      )
      // The collision box includes a sloping beam's lower end at a portal.
      span.box.bottom = Math.max(0, Math.min(y, y + dy) - 2.38)
      if (i === 0) span.end = portals & 1 ? -1 : -2
      if (i === p.length - 8) span.end = portals & 2 ? 1 : 2
      span.railY = y + dy * 0.5
      span.box.height =
        Math.max(y, y + dy) + (span.end && Math.abs(span.end) === 1 ? 5.21 : 0.96) - span.box.bottom
      span.lift = span.box.bottom
      span.tilt = Math.atan2(dy, length)
      // A shallow beam near a ramp can have no room for a full pillar.
      const t = p[i + 3] / 100
      if (t) span.pier = { x: x + dx * t, z: z + dz * t, r: 1.14, height: y + t * dy - 2.21 }
      travel += length
      dist.push(travel)
      spans.push(span)
      if (i / 4 >= skip) add(span)
    }
    paths.push({ key, data: p, spans, dist, portals, end: travel, pauses: stops.map((a) => a[0] / 10) })
  }
  // The shuttle uses one reversible rail near Tanah Merah. Do not
  // inadvertently leave an invisible, collectible duplicate there.
  for (const p of paths) {
    if (p.key !== 'CG10') continue
    const link = paths.find((t) => t.key === 'CG00')!
    const skip = data.lines.find((t) => t.key === 'CG10')!.skip
    for (let i = 0; i < skip; i++) {
      p.spans[i] = link.spans[i]
    }
  }
  return { cells, fixed, paths }
}
let built: ReturnType<typeof build> | undefined
// Positions are measured from the train centre, including the longer cab ends.
const spacing = [57.515, 34.2, 11.4, -11.4, -34.2, -57.515]
function makeTrains(paths: Path[]) {
  const trains: Train[] = []
  for (const path of paths) {
    const code = path.key,
      reverse = code[2] === '1'
    const speed = code.startsWith('CG') ? 14 : 17.5
    const dwell = 8 * speed
    const period = path.end + 144 + dwell * path.pauses.length
    const count = Math.max(1, Math.round(period / 2210))
    // At a terminal use one timetable for the outbound and return legs.
    // Both schedules meet on the platform. Only change the driving cab
    // once the whole train is stationary, keeping each collected car gone.
    const terminal = path.portals === 3 ? undefined : path.portals === 2 ? 0 : path.pauses.length - 1
    const firstEnd = terminal === 0
    const returnPath =
      terminal === undefined
        ? undefined
        : paths.find((p) => p.key === code.slice(0, 2) + (reverse ? '0' : '1') + code[3])
    const length = (p: Path) => (firstEnd ? p.end - p.pauses[0] : p.pauses[p.pauses.length - 1])
    const cycle = returnPath
      ? length(path) + length(returnPath) + 144 + dwell * (path.pauses.length * 2 - 1)
      : period
    const stop =
      code === 'EW02'
        ? 0
        : code === 'EW12'
          ? 1
          : code.startsWith('CG')
            ? 1
            : Math.floor(path.pauses.length / 2)
    const stagger = returnPath ? 0 : reverse ? (0.48 * period) / count : 0
    for (let i = 0; i < count; i++) {
      const cars: RailItem[] = []
      for (let n = 0; n < 6; n++) {
        const badge = n === 0 || n === 5
        const a = item(
          'mC:' + code + ':' + i + ':' + n,
          -8,
          0,
          0,
          0,
          badge ? 23.83 : 22.8,
          mrtLine(code) + ' carriage',
          10.5,
        )
        a.active = false
        cars.push(a)
      }
      let phase = path.pauses[stop] + dwell * (stop + 0.25) + 72 + stagger
      if (returnPath) {
        const end = path.pauses[terminal!]
        const distance = Math.abs(path.pauses[stop] - end) + dwell * Math.abs(stop - terminal!)
        // Stagger both sets of departures. The first western pair
        // opens on neighbouring platforms at Redhill and Queenstown.
        if (code === 'EW02') phase = -(distance + dwell * 0.23)
        else if (code === 'EW12') phase = cycle / 2 + 72 + path.pauses[1] + dwell * 1.25
        else phase = (reverse ? cycle / (2 * count) : 0) + (code.startsWith('CG') ? distance : 0)
      }
      const offset = (phase + cycle * (i / count)) % cycle
      trains.push({
        revision: -1,
        cars,
        speed,
        dwell,
        path,
        cycle,
        reverse,
        offset,
        returnPath,
        terminal,
        firstEnd,
      })
    }
  }
  return trains
}
function segment(p: Path, at: number) {
  let l = 0,
    r = p.spans.length
  while (l + 1 < r) {
    const i = (l + r) >> 1
    if (p.dist[i] <= at) l = i
    else r = i
  }
  return l
}
// Work in metres of scheduled travel, inserting a dwell at each stop.
function trainPosition(path: Path, dwell: number, at: number) {
  for (const stop of path.pauses) {
    const delta = at - stop
    if (delta > dwell) at -= dwell
    else if (delta >= 0) return stop
    const gap = at - stop
    const range = Math.min(85, stop, path.end - stop)
    if (Math.abs(gap) < range) {
      const f = Math.abs(gap) / range
      return stop + gap * f * (2 - f)
    }
    if (at < stop) break
  }
  return at
}
function placeTrain(t: Train, time: number, taken?: ReadonlySet<string>, x = 0, z = 0, range = Infinity) {
  const { cars, speed, dwell, cycle } = t
  let { path, reverse } = t
  let phase = t.offset + (t.returnPath ? 1 : reverse ? -1 : 1) * time * speed
  let flipped = false
  if (t.returnPath) {
    // Build a triangle wave around the terminal berth. When travelling
    // away from the station the train occupies the other running rail.
    const terminal = t.terminal!
    const nearStart = t.firstEnd
    const forward = reverse !== nearStart
    const outbound = forward ? path : t.returnPath,
      inbound = forward ? t.returnPath : path
    const until =
      (nearStart ? outbound.end - outbound.pauses[0] : outbound.pauses[terminal]) +
      72 +
      dwell * (path.pauses.length - 0.5)
    const clock = ((phase % cycle) + cycle) % cycle
    const leg = clock < until ? clock : clock - cycle
    path = leg >= 0 ? outbound : inbound
    reverse = nearStart ? leg < 0 : leg >= 0
    flipped = t.reverse !== reverse
    phase = path.pauses[terminal] + dwell * (terminal + 0.5) + (nearStart ? 1 : -1) * Math.abs(leg)
  } else phase = (((phase % cycle) + cycle) % cycle) - 72
  const centre = trainPosition(path, dwell, phase)
  const p = path.data
  if (range !== Infinity) {
    // A car is at most 57.515 m along this very same polyline from
    // the centre. Clamp at a portal while part of a train is in tunnel.
    const at = Math.max(0, Math.min(path.end, centre))
    const span = segment(path, at)
    const j = span * 4
    const f = (at - path.dist[span]) / (path.dist[span + 1] - path.dist[span])
    const dx = (p[j] + (p[j + 4] - p[j]) * f) * 0.1 - x
    const dz = (p[j + 1] + (p[j + 5] - p[j + 1]) * f) * 0.1 - z
    if (dx * dx + dz * dz > (range + 58) ** 2) return false
  }
  const sign = t.reverse ? -1 : 1
  for (let n = 0; n < 6; n++) {
    const it = cars[n],
      at = centre + sign * spacing[n]
    it.reversed = flipped
    if (at <= 0 || at >= path.end) {
      it.active = false
      continue
    }
    const room = Math.min(at, path.end - at)
    it.visibleLength = Math.min(1, room / (it.s * 0.5))
    const i = segment(path, at),
      span = path.spans[i],
      j = i * 4
    it.span = span.id
    const f = (at - path.dist[i]) / (path.dist[i + 1] - path.dist[i])
    it.x = (p[j] + (p[j + 4] - p[j]) * f) * 0.1
    it.z = (p[j + 1] + (p[j + 5] - p[j + 1]) * f) * 0.1
    it.lift = (p[j + 2] + (p[j + 6] - p[j + 2]) * f) * 0.1
    it.box.bottom = it.lift
    it.active = !(taken && (taken.has(it.id) || taken.has(span.id)))
    const dir = t.reverse !== (n === 5)
    // Interpolate the tangent between adjacent spans rather than snapping
    // the whole carriage body to the next direction at each track joint.
    const other = path.spans[i + (f > 0.5 ? 1 : -1)]
    let yaw = span.yaw
    if (other) {
      let delta = other.yaw - yaw
      if (delta > Math.PI) delta -= Math.PI * 2
      else if (delta < -Math.PI) delta += Math.PI * 2
      yaw += delta * Math.abs(f - 0.5)
    }
    it.yaw = yaw + (dir ? Math.PI : 0)
    it.tilt = dir ? -span.tilt : span.tilt
  }
  return true
}
export class MRT {
  readonly replaced: Set<number>
  readonly items: RailItem[]
  readonly gates: RailItem[]
  readonly stations: RailItem[]
  readonly trains: Train[]
  readonly byId: Map<string, RailItem>
  private cells: Map<number, RailItem[]>
  private previous?: ReadonlySet<string>
  private last = -1
  private size = -1
  private revision = 0
  constructor(sky: Sky[]) {
    built ??= build()
    this.cells = built.cells
    this.replaced = new Set(data.replaced.filter((i) => i < sky.length))
    this.gates = built.fixed.filter((i) => i.k === -5)
    this.stations = built.fixed.filter((i) => i.k === -6)
    this.trains = makeTrains(built.paths)
    this.items = built.fixed.concat(this.trains.flatMap((t) => t.cars))
    this.byId = new Map(this.items.map((i) => [i.id, i]))
    this.update(0)
  }
  // Gameplay asks for local cars through near(). A timetable jump, a
  // turnback at a terminal and a collected span invalidate the same cache.
  schedule(time: number, taken?: ReadonlySet<string>) {
    if (time === this.last && (taken?.size ?? -1) === this.size && taken === this.previous) return
    this.previous = taken
    this.last = time
    this.size = taken?.size ?? -1
    this.revision++
  }
  // Full update for inspections that read all 420 cars directly.
  update(time: number, taken?: ReadonlySet<string>) {
    this.schedule(time, taken)
    for (const t of this.trains) {
      if (t.revision === this.revision) continue
      placeTrain(t, time, taken)
      t.revision = this.revision
    }
  }
  near(x: number, z: number, r: number, includeTrains = true) {
    const out: RailItem[] = []
    const r2 = r * r
    // Each car centre lies on a mapped segment. Include the longest
    // half span plus the shared-track offset at Tanah Merah.
    const radius = includeTrains ? r + 32 : r
    const outer = radius * radius
    let tracks = false
    for (let i = Math.floor((x - radius) / cell); i <= Math.floor((x + radius) / cell); i++)
      for (let j = Math.floor((z - radius) / cell); j <= Math.floor((z + radius) / cell); j++) {
        const group = this.cells.get(key(i, j))
        if (!group) continue
        for (const a of group) {
          const dist = (a.x - x) ** 2 + (a.z - z) ** 2
          if (a.k === -7 && dist <= outer) tracks = true
          if (dist <= r2) out.push(a)
        }
      }
    if (!includeTrains || !tracks) return out
    for (const t of this.trains) {
      if (t.revision !== this.revision) {
        if (!placeTrain(t, this.last, this.previous, x, z, r)) continue
        t.revision = this.revision
      }
      for (const a of t.cars) if (a.active && (a.x - x) ** 2 + (a.z - z) ** 2 <= r2) out.push(a)
    }
    return out
  }
}
// At street level only the central ticket hall is solid. Upper decks can
// straddle carriageways, especially at Gul Circle, above the Tuas viaduct.
// These plans fit between the mapped traffic lanes and adjoining blocks.
export function lobby(code: string): [number, number, number, number] {
  switch (code) {
    case 'NS3':
    case 'CG1':
      return [-20, 0, 76, 11]
    case 'EW28':
      return [-40, 0, 53, 11]
    case 'EW29':
      return [-10, 0, 90, 11]
    case 'EW30':
      return [0, 7, 90, 5.5]
    default:
      return [0, 0, 90, 11]
  }
}
export function mrtConcourse(it: Item) {
  const [u, v, length, width] = lobby(railCode(it))
  const c = Math.cos(it.yaw),
    s = Math.sin(it.yaw)
  return {
    x: it.x + c * u + s * v,
    z: it.z - s * u + c * v,
    yaw: it.yaw,
    length,
    width,
    bottom: 0,
    height: 6.5 + deckRise(railCode(it)),
  }
}
