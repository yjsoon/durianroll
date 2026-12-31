import type { Motion } from './items'
import { laneAt, pathFor, position } from './motion'
import { axlePosition } from './steering'
import { clamp, smooth } from './geo'
import { headings, type through } from './swarm/bus-bends'

// Directed OSM chains in decimetres. A (run, chainage) pair identifies
// the occurrence of a platform in this direction of a particular service.
export type TurnAtlas = {
  edges: [x: number, z: number, dx: number, dz: number, left: number][]
  runs: [relation: number, edges: number[]][]
  matches: Record<string, Record<string, [run: number, at: number]>>
}
type Pose = { x: number; z: number; yaw: number }
const tmp = { x: 0, z: 0, yaw: 0 },
  second = { ...tmp },
  target = { ...tmp }
function arm(atlas: TurnAtlas | undefined, route: string, code: string, joined?: number[]) {
  const matched = atlas?.matches[code]?.[route]
  if (!atlas || !matched) return
  const [run, at] = matched
  const [relation, local] = atlas.runs[run]
  const edges = joined ?? local
  const centres = edges.map((id) => {
    const [x, z] = atlas.edges[id]
    return { x: x / 10, z: z / 10 }
  })
  const [x, z, dx, dz] = atlas.edges[edges.at(-1)!]
  centres.push({ x: (x + dx) / 10, z: (z + dz) / 10 })
  const p = pathFor(centres)
  // Road widths often change by a lane at a stop line. Blend the lateral
  // position over a full coach length to keep the wheels on a continuous path.
  let k = 0
  return {
    start: -at / 10,
    end: p.length - at / 10,
    relation,
    sample(distance: number, out: Pose) {
      const f = at / 10 + distance,
        a = f - 14,
        b = f + 14
      while (k > 0 && p.distance[k] > a) k--
      while (k + 1 < edges.length && p.distance[k + 1] <= a) k++
      let left = 0
      for (let i = k; i < edges.length; i++) {
        const span =
          Math.min(b, i + 1 === edges.length ? b : p.distance[i + 1]) - Math.max(a, i ? p.distance[i] : a)
        if (span > 0) left += span * atlas.edges[edges[i]][4]
        if (p.distance[i + 1] >= b) break
      }
      // Corners inside the turn have a smaller radius than the road
      // axis. Sample the left lane normal over a wider arc to avoid a
      // cusp when turning left across a wide divided road.
      axlePosition(p, f, out, 0, 11.8)
      const x = out.x,
        z = out.z
      axlePosition(p, f, out, -left / 280, 18 + left / 560)
      const turn = out.yaw
      out.x = x - (Math.sin(turn) * left) / 280
      out.z = z - (Math.cos(turn) * left) / 280
    },
  }
}
type Vertex = { x: number; z: number; dx: number; dz: number; at: number }
const spacing = 2.25
function curb(m: Motion, f: number, out: Pose) {
  const { lateral, steer } = laneAt(m, 19, f)
  axlePosition(m.path, f, out, lateral, 6.4)
  out.yaw -= Math.atan(steer)
}
function anchors(m: Motion) {
  return m.bays!.map(([at, off, code]) => {
    position(m.path, at, tmp, off)
    return { at, code, ...tmp }
  })
}
// Build only for the buses on nearby streets. Preserve the chainage of
// every surveyed berth, including through the covered links. The incoming
// and outgoing portions can run well past a clipped street tile.
export class BusCourse {
  start: number
  end: number
  private pts: Vertex[] = []
  private prev = 0
  private angles?: Float64Array
  readonly inRoute?: number
  readonly outRoute?: number
  constructor(m: Motion, route: string, atlas?: TurnAtlas, extension?: ReturnType<typeof through>) {
    const stops = anchors(m)
    const first = stops[0],
      last = stops.at(-1)!
    const incoming = arm(atlas, route, first.code),
      outgoing = arm(atlas, route, last.code, extension?.edges)
    this.inRoute = incoming?.relation
    this.outRoute = outgoing?.relation
    // Bound each side by a single continuous run. Never switch back
    // to a different street at the last sample of a surveyed approach.
    const inSpan = first.at,
      outSpan = m.path.length - last.at
    const allowIn = incoming && -incoming.start >= Math.max(42, inSpan - 0.5)
    const allowOut = outgoing && outgoing.end >= Math.max(42, outSpan - 0.5)
    this.start = allowIn ? Math.min(0, first.at + Math.max(-310, incoming.start)) : 0
    this.end = allowOut ? Math.max(m.path.length, last.at + Math.min(310, outgoing.end)) : m.path.length
    if (extension && allowOut) {
      stops.push(...extension.stops)
      this.end = Math.min(stops.at(-1)!.at + 175, last.at + outgoing.end)
    }
    const bounds = [this.start, ...stops.map((s) => s.at), this.end]
    const pts = this.pts
    // Locate the first change of direction relative to the source road.
    // Approaches often differ by one lane even on the same carriageway.
    // Stay on the local lane up to a real divergence, then join the
    // mapped chain. This avoids following a different through lane
    // solely because two data sources count turn pockets differently.
    const divergence = (direction: number, stop: number, side: ReturnType<typeof arm>, base: number) => {
      if (!side) return base
      // The 10141 lay-by is itself over 7 m from the atlas lane. Give
      // laneAt's 31.4 m island bypass room before blending over 42 m.
      const pocket = extension && direction > 0 && last.code === '10141'
      for (let dist = pocket ? 74 : 12; dist < base; dist += 4) {
        curb(m, stop + direction * dist, tmp)
        side.sample(direction * dist, second)
        if (
          Math.abs(Math.sin(tmp.yaw - second.yaw)) > 0.34 ||
          Math.cos(tmp.yaw - second.yaw) < 0 ||
          (tmp.x - second.x) ** 2 + (tmp.z - second.z) ** 2 > 49
        )
          return dist
      }
      return base
    }
    const joinIn = allowIn ? divergence(-1, first.at, incoming, inSpan) : inSpan
    const joinOut = allowOut ? divergence(1, last.at, outgoing, outSpan) : outSpan
    const offset = (f: number, point: Pose) => {
      curb(m, f, point)
      const before = f < first.at
      if (!before && f <= last.at) return
      const side = before ? incoming : outgoing
      if (!side) return
      const at = before ? first.at : last.at
      const dist = f - at,
        span = Math.abs(dist)
      const join = before ? joinIn : joinOut
      if (!(before ? allowIn : allowOut)) return
      const onto = smooth(Math.max(4, join - 42), Math.max(18, join + 2), span)
      if (!onto) return
      side.sample(dist, second)
      point.x += (second.x - point.x) * onto
      point.z += (second.z - point.z) * onto
    }
    const sample = (f: number) => {
      offset(f, tmp)
      let x = tmp.x,
        z = tmp.z
      for (const stop of stops) {
        const gap = f - stop.at
        const reach = stop.at > last.at ? 40 : 15
        if (Math.abs(gap) > reach) continue
        // Hold the complete wheelbase parallel to the kerb. The first
        // derivative is continuous when the rear wheels clear the bay.
        const w = 1 - smooth(5.65, reach, Math.abs(gap))
        x += (stop.x + gap * Math.cos(stop.yaw) - x) * w
        z += (stop.z - gap * Math.sin(stop.yaw) - z) * w
      }
      pts.push({ at: f, x, z, dx: 0, dz: 0 })
    }
    sample(bounds[0])
    for (let j = 1; j < bounds.length; j++) {
      const a = bounds[j - 1],
        span = bounds[j] - a
      const n = Math.max(1, Math.ceil(span / spacing))
      if (span < 0.0001) continue
      for (let i = 1; i <= n; i++) sample(a + (span * i) / n)
    }
    // Round the remaining lane-width steps and leave measured stops
    // untouched. All samples are fixed in path space, independent of FPS.
    for (let pass = 0; pass < 3; pass++) {
      let x = pts[0].x,
        z = pts[0].z
      for (let j = 1; j < pts.length - 1; j++) {
        const p = pts[j],
          next = pts[j + 1],
          oldX = p.x,
          oldZ = p.z
        if (!stops.some((s) => Math.abs(s.at - p.at) < 6.4)) {
          const w = (p.at - pts[j - 1].at) / (next.at - pts[j - 1].at)
          p.x = p.x * 0.5 + (x + (next.x - x) * w) * 0.5
          p.z = p.z * 0.5 + (z + (next.z - z) * w) * 0.5
        }
        x = oldX
        z = oldZ
      }
    }
    // Spend more of the travel clock on tight turns. Redistribute the
    // distances between each pair of berths, leaving the dwell instants
    // and any subsequent stop choices unchanged. Approach/exit time
    // outside those berths is free to expand.
    const stopsAt = stops.map((stop) => pts.findIndex((p) => Math.abs(p.at - stop.at) < 0.0001))
    const dirs = new Float64Array(pts.length)
    const distance = new Float64Array(pts.length)
    for (let i = 0; i < pts.length; i++) {
      const a = pts[Math.max(i - 2, 0)],
        b = pts[Math.min(i + 2, pts.length - 1)]
      const j = stopsAt.indexOf(i)
      const dir = j < 0 ? Math.atan2(a.z - b.z, b.x - a.x) : stops[j].yaw
      dirs[i] = dir
      if (!i) continue
      const p = pts[i],
        q = pts[i - 1],
        span = p.at - q.at
      const delta = dir - dirs[i - 1]
      const angle = Math.abs(Math.atan2(Math.sin(delta), Math.cos(delta)))
      const travel = Math.hypot(p.x - q.x, p.z - q.z)
      // Preserve unexceptional stretches and allow a long coach time
      // to swing around a sharp angle without bursting out of the bend.
      distance[i] = distance[i - 1] + Math.max(span, travel * 0.92, angle * 13.9)
    }
    if (extension) this.angles = headings(pts, stopsAt, dirs, extension.rear)
    const marks = [0, ...stopsAt, pts.length - 1]
    for (let j = 1; j < marks.length; j++) {
      const lo = marks[j - 1],
        hi = marks[j]
      if (hi <= lo) continue
      const base = pts[lo].at,
        stop = pts[hi].at
      const span = distance[hi] - distance[lo]
      if (span < stop - base + 0.0001) continue
      const head = j === 1,
        tail = j === marks.length - 1
      if (head) this.start = stop - span
      if (tail) this.end = base + span
      const origin = head ? this.start : base
      const rate = head || tail ? 1 : (stop - base) / span
      for (let k = lo; k <= hi; k++) pts[k].at = origin + rate * (distance[k] - distance[lo])
    }
    for (let i = 0; i < pts.length; i++) {
      const a = pts[Math.max(0, i - 1)],
        b = pts[Math.min(pts.length - 1, i + 1)]
      const p = pts[i],
        q = 1 / Math.max(0.0001, b.at - a.at)
      p.dx = (b.x - a.x) * q
      p.dz = (b.z - a.z) * q
      const stop = stops.find((s) => Math.abs(s.at - p.at) < 0.0001)
      if (stop) {
        p.dx = Math.cos(stop.yaw)
        p.dz = -Math.sin(stop.yaw)
      }
    }
  }
  private centre(f: number, out: Pose) {
    const p = this.pts
    let i = this.prev
    if (f < p[i].at || f > p[i + 1].at) {
      let a = 0,
        b = p.length - 2
      while (a < b) {
        const k = (a + b) >>> 1
        if (p[k + 1].at < f) a = k + 1
        else b = k
      }
      i = this.prev = a
    }
    const a = p[i],
      b = p[i + 1],
      span = b.at - a.at
    const t = clamp((f - a.at) / span, 0, 1)
    const u = t * t * (3 - 2 * t),
      v = span * t * (1 - t) * (1 - t),
      w = span * t * t * (t - 1)
    out.x = a.x + (b.x - a.x) * u + a.dx * v + b.dx * w
    out.z = a.z + (b.z - a.z) * u + a.dz * v + b.dz * w
    if (this.angles) out.yaw = this.angles[i] + t * (this.angles[i + 1] - this.angles[i])
  }
  at(f: number, out: Pose) {
    if (this.angles) return this.centre(f, out)
    this.centre(f - 5.4, tmp)
    this.centre(f + 5.4, target)
    this.centre(f, out)
    out.yaw = Math.atan2(tmp.z - target.z, target.x - tmp.x)
  }
}
