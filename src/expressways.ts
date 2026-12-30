import { clamp, lerp } from './geo'
import type { Path } from './items'

export type Exit = [vertex: number, ref: string, name: string, towards: string[], node: number]
export type Section = [vertex: number, grade: number, lanes: number, speed: number, name: string]
export type Motorway = {
  code: string
  source: number
  start: number
  end: number
  line: number[]
  spans: Section[]
  exits: Exit[]
  buses: [start: number, end: number, service: string, to: string, relation: number][]
  divider: number[]
}
export type ExpressData = {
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
  sections: Span[] = []
  segment: Span[] = []
  next?: Carriageway
  prev?: Carriageway
  code: string
  to: string
  exits: { at: number; ref: string; name: string; towards: string[]; node: number }[]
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
    this.to = direction[this.code][positive ? 0 : 1]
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
    this.exits = data.exits.map(([i, ref, name, towards, node]) => ({
      at: this.distance[i],
      ref,
      name,
      towards,
      node,
    }))
  }
  index(at: number) {
    return Math.min(this.distance.length - 2, lower(this.distance, at))
  }
  span(at: number) {
    return this.segment[this.index(at)]
  }
  half(i: number) {
    return Math.min(this.segment[i].lanes * 1.7 + 0.38, this.data.divider[i] * 0.1 - 0.25)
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

export class Expressways {
  roads: Carriageway[]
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
      const { line, distance, segment } = road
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
  // One search covers both directions. An exact route filter matters where
  // two elevated roads cross or a tunnel passes below a surface carriageway.
  around(
    x: number,
    z: number,
    range: number,
    visit: (part: Piece, at: number, lateral: number, dist: number) => void,
  ) {
    for (let a = Math.floor((x - range) / cell); a <= Math.floor((x + range) / cell); a++)
      for (let b = Math.floor((z - range) / cell); b <= Math.floor((z + range) / cell); b++) {
        const pieces = this.cells.get(key(a, b))
        if (!pieces) continue
        for (const p of pieces) {
          const u = x - p.x,
            v = z - p.z
          const s = clamp((p.dx * u + p.dz * v) / p.len, 0, p.len)
          const dist = (u - (p.dx * s) / p.len) ** 2 + (v - (p.dz * s) / p.len) ** 2
          if (dist <= range * range)
            visit(p, p.road.distance[p.i] + s, (p.dx * v - p.dz * u) / p.len, Math.sqrt(dist))
        }
      }
  }
  nearest(x: number, z: number, range = 15, filter?: (road: Carriageway, at: number) => boolean) {
    let best = Infinity,
      result: RoadPoint | undefined
    this.around(x, z, range, ({ road }, at, lateral, d) => {
      if (d >= best || (filter && !filter(road, at))) return
      best = d
      result = { road, at, lateral }
    })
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
