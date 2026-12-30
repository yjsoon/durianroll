// Projected LTA DataMall gantry lines from Fly Around SG, matched there
// against physical OSM gantries. See public/map/CREDITS.txt.
import rows from './erp.json'
import type { Item } from './items'
import type { Expressways } from './expressways'
import type { Traffic } from './traffic'
import { laneOffset } from './express-traffic'
import { level } from './road-level'
import { clamp } from './geo'

export const erp = 68
// Surface ways not named in the street layer. Matched to the Singapore
// extract, ways 1275950166, 476986397, 654238373 and 244833526 respectively.
const localLabels: Record<number, string> = {
  24: 'Queen Street',
  46: 'KPE approach',
  47: 'KPE approach',
  48: 'Sheares Avenue approach',
}
export const erpName = 'ERP gantry'
export const freePass = 'ERP · $0.00 · Durian exempt lah!'
export const passTone = 1250
export type Gantry = Item & {
  idx: number
  span: number
  clearance: number
  stop: string
  height: number
  routeId?: number
  metres?: number
}
export const frames = rows.map(([a, b, c, d, h], idx) => {
  const span = Math.hypot(a - c, b - d)
  return { x: (a + c) / 2, z: (b + d) / 2, idx, axis: Math.atan2(d - b, c - a), span, h }
})

// The two ends of a gantry can lie on the road shoulder. Set each
// pillar just outside the traffic envelope, keeping the frame on the
// survey axis. The visual beam and contact boxes share these dimensions.
export function placeGantries(traffic: Traffic, express?: Expressways): Gantry[] {
  const streets = new Map<string, number[][]>()
  for (const [name, , , line] of traffic.data.roads) {
    if (!name) continue
    if (!streets.has(name)) streets.set(name, [])
    streets.get(name)!.push(line)
  }
  return frames.map(({ x, z, idx, axis, span, h }) => {
    const pos = express?.nearest(
      x,
      z,
      16,
      (r, s) => {
        if (r.span(s).grade < 0) return false
        const p = r.point(s)
        return Math.abs(Math.cos(p.yaw - axis)) > 0.76 && Math.hypot(p.x - x, p.z - z) < r.width(s) + 1.5
      },
      true,
    )
    const name = traffic.nearest(x, z, 24)
    const road = pos?.road,
      at = pos?.at ?? 0
    const clearance = h + (road ? level(road, at) : 0)
    const height = clearance + 2.45
    const stop =
      (road?.link?.mode === 'exit' ? road.code + ' slip road' : road?.name) ||
      name ||
      localLabels[idx] ||
      'Singapore'
    // Choose the closest matching direction for the approach.
    let facing = axis
    if (road) {
      if (Math.cos(road.point(at).yaw - axis) < 0) facing += Math.PI
    } else {
      let best = Infinity
      for (const path of streets.get(name) ?? []) {
        for (let i = 2; i < path.length; i += 2) {
          const dx = path[i] - path[i - 2],
            dz = path[i + 1] - path[i - 1]
          const u = x - path[i - 2],
            v = z - path[i - 1]
          const a = clamp((u * dx + v * dz) / (dx * dx + dz * dz || 1), 0, 1)
          const dist = Math.hypot(u - a * dx, v - a * dz)
          const yaw = Math.atan2(dx, -dz)
          if (dist < best && Math.abs(Math.cos(yaw - axis)) > 0.72) {
            facing = axis + (Math.cos(yaw - axis) < 0 ? Math.PI : 0)
            best = dist
          }
        }
      }
    }
    const c = Math.cos(facing),
      s = Math.sin(facing)
    // Collect neighbouring line segments only once per survey frame.
    // On split roads a post often belongs in the narrow median between
    // two streams. Search both inwards and outwards for that gap.
    const segments: { x: number; z: number; dx: number; dz: number; length2: number; half: number }[] = []
    express?.around(
      x,
      z,
      span * 0.5 + 26,
      (p, along) => {
        const r = p.road
        if (r.span(along).grade < 0 || level(r, along) > height + 1.5) return
        const half = Math.max(Math.abs(laneOffset(r, along, 0)), Math.abs(laneOffset(r, along, 1))) + 1.32
        segments.push({ x: p.x, z: p.z, dx: p.dx, dz: p.dz, length2: p.len * p.len, half })
      },
      true,
    )
    const post = (sign: number) => {
      let best = -Infinity,
        result = span * 0.5
      for (let n = -26; n <= 60; n++) {
        const d = span * 0.5 + n * 0.15
        if (d < 3.05) continue
        const u = x + c * d * sign,
          v = z + s * d * sign
        let gap = 0.67
        const distance = (edges: typeof segments, margin: number) => {
          for (const b of edges) {
            const a = u - b.x,
              z0 = v - b.z
            const t = clamp((a * b.dx + z0 * b.dz) / b.length2, 0, 1)
            const limit = b.half + margin
            const d2 = (a - t * b.dx) ** 2 + (z0 - t * b.dz) ** 2
            if (d2 < (limit + gap) ** 2) gap = Math.min(gap, Math.sqrt(d2) - limit)
          }
        }
        distance(segments, 0)
        distance(traffic.verge.edges(Math.floor(u / 64), Math.floor(v / 64)), 0.25)
        const score = gap - 0.012 * Math.abs(n)
        if (score > best) {
          best = score
          result = d
        }
      }
      return result
    }
    const left = post(-1),
      right = post(1)
    const shift = (right - left) * 0.5
    const width = left + right
    const size = Math.max(width + 0.8, height)
    return {
      k: erp,
      name: erpName,
      id: 'erp/' + idx,
      idx,
      x: x + c * shift,
      z: z + s * shift,
      span: width,
      s: size,
      r: width * 0.5 + 0.65,
      yaw: -facing,
      clearance,
      height,
      stop,
      routeId: road?.id,
      metres: pos?.at,
    }
  })
}

// Use a segment-plane crossing, so a low frame rate or boost cannot
// miss the gate. A short debounce covers paired sensor frames.
export function crossedERP(frame: Gantry, x: number, z: number, u: number, v: number) {
  const c = Math.cos(frame.yaw),
    s = Math.sin(frame.yaw)
  const a = (x - frame.x) * s + (z - frame.z) * c,
    b = (u - frame.x) * s + (v - frame.z) * c
  if (a >= 0 === b >= 0) return false
  const f = a / (a - b)
  return Math.abs((x + (u - x) * f - frame.x) * c - (z + (v - z) * f - frame.z) * s) < frame.span * 0.5 - 0.3
}
