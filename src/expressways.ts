import { clamp, lerp } from './geo'
import type { Path } from './items'

export type Exit = [vertex: number, ref: string, name: string, towards: string[], node: number]
export type Section = [vertex: number, grade: number, lanes: number, speed: number, name: string]
export type Motorway = {
  code: string
  // Additional trunk/primary crossings carry a street name instead of
  // an expressway code. A compass heading distinguishes their directions.
  crossing?: string
  heading?: string
  ways?: number[]
  // First and last expressway centreline crossings in decimetres.
  crown?: [number, number]
  access?: number[]
  joins?: [vertex: number, firstWayOfExit: number][]
  source: number
  start: number
  end: number
  line: number[]
  spans: Section[]
  exits: Exit[]
  buses: [start: number, end: number, service: string, to: string, relation: number][]
  divider: number[]
}
export type BranchData = [
  road: number,
  vertex: number,
  label: string,
  toRoad: number,
  toVertex: number,
  ways: number[],
  line: number[],
  spans: [number, number, number, number][],
  ref: string,
  mode: 'approach' | 'through' | 'exit',
  buses?: Motorway['buses'],
]
export type RoadJoin = { road: Carriageway; at: number }
export type Choice = RoadJoin & {
  name: string
  ref: string
  node: number
  on: number
  from: number
  side: number
}
export type Junction = {
  at: number
  ref: string
  name: string
  towards: string[]
  node: number
  choice?: Choice
}
export type Link = { from?: RoadJoin; into?: RoadJoin; label: string; ref: string; mode: BranchData[9] }
export type ExpressData = {
  connectors?: BranchData[]
  elevated?: Motorway[]
  names: Record<string, string>
  routes: Motorway[]
  arteries: [string, number, number[]][]
}
export type RoadPoint = { road: Carriageway; at: number; lateral: number }
export type Centre = { x: number; z: number; yaw: number }
export type Span = { start: number; end: number; grade: number; lanes: number; speed: number; name: string }
type Piece = { road: Carriageway; i: number; x: number; z: number; dx: number; dz: number; len: number }
const key = (x: number, z: number) => x * 1024 + z
const cell = 256
const lower = (a: number[], v: number) => {
  let lo = 0,
    hi = a.length - 1
  while (lo < hi) {
    const i = (lo + hi + 1) >>> 1
    if (a[i] <= v) lo = i
    else hi = i - 1
  }
  return lo
}
const direction: Record<string, [string, string]> = {
  PIE: ['Changi', 'Tuas'],
  AYE: ['MCE', 'Tuas'],
  CTE: ['Seletar', 'AYE'],
  ECP: ['Changi', 'City'],
  KPE: ['TPE', 'MCE'],
  MCE: ['KPE', 'AYE'],
  BKE: ['Woodlands', 'PIE'],
  KJE: ['BKE', 'PIE'],
  SLE: ['BKE', 'CTE'],
  TPE: ['SLE', 'PIE'],
}
/** One directed line in world metres. The divider limits are conservative
 * half-gaps measured to the opposite carriageway, in decimetres. */
export class Carriageway implements Path {
  line: number[]
  distance = [0]
  length = 0
  offset = 0
  sharedTail = Infinity
  singleStream = false
  sections: Span[] = []
  segment: Span[] = []
  next?: Carriageway
  prev?: Carriageway
  code: string
  to: string
  exits: Junction[]
  link?: Link
  merge?: RoadJoin
  approaches: RoadJoin[] = []
  // A shared mouth at either end of a slip road. Cache its length once
  // instead of doing neighbour searches for each stripe, pier and lamp.
  forks: Fork[] = []
  constructor(
    public id: number,
    public data: Motorway,
    public name: string,
  ) {
    this.code = data.code
    this.line = data.line.map((n) => n * 0.1)
    const p = this.line
    for (let i = 2; i < p.length; i += 2) {
      this.length += Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1])
      this.distance.push(this.length)
    }
    const dx = p.at(-2)! - p[0],
      dz = p.at(-1)! - p[1]
    const positive = ['BKE', 'CTE', 'KPE'].includes(data.code)
      ? dz < 0
      : ['SLE', 'TPE'].includes(data.code)
        ? dx < 0
        : dx > 0
    this.to = data.heading ?? direction[this.code][positive ? 0 : 1]
    for (const [j, [i, grade, n, speed, name]] of data.spans.entries()) {
      const endIndex = data.spans[j + 1]?.[0] ?? this.distance.length - 1
      const section = {
        start: this.distance[i],
        end: this.distance[endIndex],
        grade,
        lanes: n || 3,
        speed,
        name,
      }
      this.sections.push(section)
      for (let k = i; k < endIndex; k++) this.segment.push(section)
    }
    if (this.arterial) this.singleStream = this.segment.some((_, i) => this.half(i) < 4.3)
    this.exits = data.exits.map(([i, ref, name, towards, node]) => ({
      at: this.distance[i],
      ref,
      name,
      towards,
      node,
    }))
  }
  get arterial() {
    return this.data.heading !== undefined
  }
  index(at: number) {
    return Math.min(this.distance.length - 2, lower(this.distance, at))
  }
  span(at: number) {
    return this.segment[this.index(at)]
  }
  half(i: number) {
    const half = this.segment[i].lanes * 1.7 + 0.38
    if (this.link) return Math.max(2.53, half)
    const limit = this.data.divider[i] * 0.1 - 0.25
    return this.arterial ? Math.max(2.37, Math.min(half, limit - 0.35)) : Math.min(half, limit)
  }
  private widthAtVertex(i: number) {
    return Math.min(this.half(Math.max(0, i - 1)), this.half(Math.min(this.segment.length - 1, i)))
  }
  width(at: number, i = this.index(at)) {
    const from = this.widthAtVertex(i),
      to = this.widthAtVertex(i + 1)
    return lerp(from, to, clamp((at - this.distance[i]) / (this.distance[i + 1] - this.distance[i]), 0, 1))
  }
  // Smooth the direction of travel over the length of a small car, but
  // keep the position exactly on the mapped alignment at each vertex.
  axis(at: number, coord: 0 | 1) {
    const i = this.index(at)
    const f = clamp((at - this.distance[i]) / (this.distance[i + 1] - this.distance[i]), 0, 1)
    return lerp(this.line[i * 2 + coord], this.line[i * 2 + 2 + coord], f)
  }
  point(at: number, lateral = 0, out: Centre = { x: 0, z: 0, yaw: 0 }) {
    at = clamp(at, 0, this.length)
    const a = at - 4.5,
      b = at + 4.5
    const dx = this.axis(b, 0) - this.axis(a, 0),
      dz = this.axis(b, 1) - this.axis(a, 1)
    const l = Math.hypot(dx, dz) || 1
    out.x = this.axis(at, 0) - (dz / l) * lateral
    out.z = this.axis(at, 1) + (dx / l) * lateral
    out.yaw = Math.atan2(dx, -dz)
    return out
  }
  selected(at: number) {
    const span = this.span(at)
    return span.name || (span.grade < 0 ? this.code + ' Tunnel' : this.name)
  }
}

export type Fork = {
  at: number
  direction: number
  other: Carriageway
  offset: number
  branch: boolean
  side: number
  length: number
  hold: number
}
function fork(main: Carriageway, at: number, other: Carriageway, offset: number, direction: number) {
  const max = Math.min(
    460,
    direction > 0 ? Math.min(main.length - at, other.length - offset) : Math.min(at, offset),
  )
  if (max < 4) return
  let length = 0,
    side = -1,
    hold = 0
  const a = main.point(at),
    b = other.point(offset)
  for (; length < max; length += 2) {
    const t = at + length * direction,
      u = offset + length * direction
    main.point(t, 0, a)
    other.point(u, 0, b)
    const delta = (b.x - a.x) * Math.cos(a.yaw) + (b.z - a.z) * Math.sin(a.yaw)
    if (length <= 52 && Math.abs(delta) > 0.15) side = Math.sign(delta)
    const sep = Math.hypot(b.x - a.x, b.z - a.z)
    if (sep > main.width(t) + other.width(u) + 2.2) break
    if (sep < main.width(t) + 0.85) hold = length
  }
  if (length < 2) return
  main.forks.push({ at, direction, other, offset, branch: false, side, length, hold })
  other.forks.push({
    at: offset,
    direction,
    other: main,
    offset: at,
    branch: true,
    side: -side,
    length,
    hold,
  })
}

export class Expressways {
  roads: Carriageway[]
  elevated: Carriageway[] = []
  all: Carriageway[]
  private cells = new Map<number, Piece[]>()
  paints: { line: number[]; road: Carriageway; tunnel: boolean; width: number }[] = []
  constructor(public data: ExpressData) {
    const roads = (this.roads = data.routes.map((r, i) => new Carriageway(i, r, data.names[r.code])))
    for (const road of roads) {
      const next = roads.find((r) => r.data.start === road.data.end)
      if (next) {
        road.next = next
        next.prev = road
      }
    }
    this.all = roads.slice()
    for (const branch of data.connectors ?? []) this.connect(branch)
    // Retain previous road and ramp IDs for saved games and shared links.
    for (const extra of data.elevated ?? []) {
      const road = new Carriageway(this.all.length, extra, extra.code)
      this.elevated.push(road)
      this.all.push(road)
    }
    // A short flyover can have signalled entries on the incline.
    // Only join at a shared OSM node. Don't use a proximity match.
    const byWay = new Map(this.all.filter((r) => r.link).map((r) => [r.data.source, r]))
    for (const road of this.elevated) {
      for (const [i, way] of road.data.joins ?? []) {
        const ramp = byWay.get(way)
        const at = road.distance[i]
        if (!ramp?.link || ramp.merge || road.length - at < 4) continue
        const parent = { road, at }
        ramp.merge = ramp.link.into = parent
        road.approaches.push({ road: ramp, at })
        fork(road, at, ramp, ramp.length, -1)
      }
    }
    for (const road of roads) {
      for (const j of road.exits) if (j.choice) fork(road, j.at, j.choice.road, j.choice.at, 1)
      for (const a of road.approaches) {
        if (a.at === 0 && road.prev && road.prev !== a.road)
          fork(road.prev, road.prev.length, a.road, a.road.length, -1)
        else fork(road, a.at, a.road, a.road.length, -1)
      }
      if (road.merge && !road.merge.road.link) fork(road.merge.road, road.merge.at, road, road.length, -1)
    }
    // A handful of pairs of slip roads finish on identical OSM ways.
    // Feed the shared tail from one approach so cars cannot overlap.
    const used = new Set<string>()
    for (const road of this.all) {
      const { line, distance, segment } = road
      if (road.link?.mode === 'exit') {
        for (let i = 0; i < segment.length; i++) {
          const key = line.slice(i * 2, i * 2 + 4).join(',')
          if (used.has(key)) {
            road.sharedTail = distance[i]
            break
          }
          used.add(key)
        }
      }
      let start = 0
      for (let i = 0; i < segment.length; i++) {
        const x = line[2 * i],
          z = line[2 * i + 1],
          u = line[2 * i + 2],
          v = line[2 * i + 3]
        const part = { road, i, x, z, dx: u - x, dz: v - z, len: distance[i + 1] - distance[i] }
        for (let a = Math.floor(Math.min(x, u) / cell); a <= Math.floor(Math.max(x, u) / cell); a++)
          for (let b = Math.floor(Math.min(z, v) / cell); b <= Math.floor(Math.max(z, v) / cell); b++) {
            const k = key(a, b)
            let pieces = this.cells.get(k)
            if (!pieces) this.cells.set(k, (pieces = []))
            pieces.push(part)
          }
        const tunnel = segment[i].grade < 0
        if (
          i === segment.length - 1 ||
          segment[i + 1].grade < 0 !== tunnel ||
          distance[i + 1] - distance[start] > 1400
        ) {
          this.paints.push({ road, line: line.slice(start * 2, i * 2 + 4), width: road.half(i) * 2, tunnel })
          start = i + 1
        }
      }
    }
  }
  private connect([src, i, label, dst, j, ways, line, spans, ref, mode, buses]: BranchData) {
    const main = this.roads[src]
    const at = main.distance[i]
    const junction = main.exits.find((e) => e.at === at)
    let join: RoadJoin | undefined =
      dst >= 0 ? { road: this.roads[dst], at: this.roads[dst].distance[j] } : undefined
    if (line.length) {
      const approach = mode === 'approach'
      const ramp = new Carriageway(
        this.all.length,
        {
          code: main.code,
          source: ways[0],
          start: -1,
          end: -1,
          line,
          spans: spans.map(([v, grade, lanes, speed]) => [v, grade, lanes, speed || 50, '']),
          exits: [],
          buses: buses ?? [],
          divider: [],
        },
        label,
      )
      this.all.push(ramp)
      const node = { road: main, at }
      ramp.to = label
      ramp.link = { from: approach ? undefined : node, into: approach ? node : join, label, ref, mode }
      if (ramp.link.into) {
        const target = ramp.link.into
        ramp.merge = target
        target.road.approaches.push({ road: ramp, at: target.at })
      }
      if (approach) {
        main.prev = ramp
        ramp.next = main
        return
      }
      join = { road: ramp, at: 0 }
    }
    if (!join) return
    if (mode === 'through') {
      main.merge = join
      return
    }
    if (!junction) throw new Error('Unmatched exit ' + ref)
    const a = main.point(at + 55),
      b = join.road.point(join.at + 55)
    const side = Math.sign((b.x - a.x) * Math.cos(a.yaw) + (b.z - a.z) * Math.sin(a.yaw)) || -1
    junction.choice = { ...join, on: main.id, from: at, ref, name: label, node: junction.node, side }
  }
  // One search covers both directions. An exact route filter matters where
  // two elevated roads cross or a tunnel passes below a surface carriageway.
  around(
    x: number,
    z: number,
    range: number,
    visit: (part: Piece, at: number, lateral: number, dist: number) => void,
    links = false,
  ) {
    for (let a = Math.floor((x - range) / cell); a <= Math.floor((x + range) / cell); a++)
      for (let b = Math.floor((z - range) / cell); b <= Math.floor((z + range) / cell); b++) {
        const pieces = this.cells.get(key(a, b))
        if (!pieces) continue
        for (const p of pieces) {
          if (!links && p.road.link) continue
          const u = x - p.x,
            v = z - p.z
          const s = clamp((p.dx * u + p.dz * v) / p.len, 0, p.len)
          const dist = (u - (p.dx * s) / p.len) ** 2 + (v - (p.dz * s) / p.len) ** 2
          if (dist <= range * range)
            visit(p, p.road.distance[p.i] + s, (p.dx * v - p.dz * u) / p.len, Math.sqrt(dist))
        }
      }
  }
  nearest(
    x: number,
    z: number,
    range = 15,
    filter?: (road: Carriageway, at: number) => boolean,
    links = false,
  ) {
    let best = Infinity,
      result: RoadPoint | undefined
    this.around(
      x,
      z,
      range,
      ({ road }, at, lateral, d) => {
        if (d >= best || (filter && !filter(road, at))) return
        best = d
        result = { road, at, lateral }
      },
      links,
    )
    return result
  }
  // The suggested starts face a recognisable feature, exit or portal.
  start(code: string) {
    const [to, at] = starts[code]
    const road = this.roads.find((r) => r.code === code && r.to === to)!
    return { road, at: Math.min(at, road.length - 1), lateral: 0 }
  }
}
const starts: Record<string, [string, number]> = {
  PIE: ['Tuas', 11978],
  AYE: ['MCE', 20486],
  CTE: ['Seletar', 2302],
  ECP: ['City', 14312],
  KPE: ['MCE', 2969],
  MCE: ['KPE', 772],
  BKE: ['Woodlands', 4202],
  KJE: ['PIE', 3465],
  SLE: ['CTE', 4238],
  TPE: ['SLE', 3307],
}
