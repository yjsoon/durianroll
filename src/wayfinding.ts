// SingaRide and OpenStreetMap, ODbL 1.0. See /map/RIDE.txt and /map/FOOTBRIDGES.txt.
import { addFootbridges, type Overpass } from './footbridges'
export type { Overpass } from './footbridges'
import layer from './wayfinding.json'
import type { Item } from './items'
import type { LampCells } from './junctions'
import type { Expressways } from './expressways'
import type { Traffic } from './traffic'
import { level } from './road-level'
import { inPoly } from './geo'
import type { Pt } from './geo'
type Layers = {
  lights: Record<string, [number, number, number, number][]>
  words: Record<string, [number, number, number, string][]>
  bridges: [string, number, number, number, number, number, Pt[], Pt[]][]
  names: Record<number, string>
  finishes: Record<number, [number | null, number | null]>
}
export const ways = layer as unknown as Layers
export const signal = 59,
  crossing = 60,
  overhead = 61,
  beacon = 69
export const overpasses: Overpass[] = ways.bridges.map(
  ([id, x, z, s, clearance, roof, piers, points], idx) => ({
    id: 'overpass/' + id,
    k: overhead,
    name: 'Overhead bridge',
    x,
    z,
    s,
    idx,
    yaw: 0,
    r: Math.max(...points.map(([a, b]) => Math.hypot(x - a, z - b))),
    points,
    height: clearance + (roof ? 3.48 : 1.61),
    clearance,
    posted: clearance,
    piers,
    roof,
  }),
)
// Saves contain numeric indices for the original survey. Only append new entries.
addFootbridges(overpasses, overhead)

// Footbridge clearances are relative to the road underneath, not sea
// level. Sample the perimeter against elevated carriageways. If a high
// viaduct already clears the whole footbridge, retain the walk below it.
export function fitFootbridges(express: Expressways, traffic: Traffic) {
  return overpasses.map((o) => {
    let shift = 0,
      ceiling = Infinity
    for (const [i, [x, z]] of o.points.entries()) {
      const [u, v] = o.points[(i + 1) % o.points.length]
      const n = Math.ceil(Math.hypot(u - x, v - z))
      for (let j = 0; j < n; j++) {
        express.around(
          x + ((u - x) * j) / n,
          z + ((v - z) * j) / n,
          18,
          ({ road }, at, _, gap) => {
            if (road.span(at).grade < 0 || gap > road.width(at) + 1.22) return
            const y = level(road, at)
            if (y > o.height + 1.65) ceiling = Math.min(ceiling, y - 1.5)
            else if (y > 0.2) shift = Math.max(shift, y)
          },
          true,
        )
      }
    }
    if (!shift) return o
    if (shift + o.height > ceiling) shift = ceiling + 1.5
    const piers = o.piers.map(([x, z]): Pt => {
      // Move a support along the approach rather than into a moving lane.
      // Only consider points inside the measured walkway polygon.
      const clear = (u: number, v: number) =>
        !express.nearest(
          u,
          v,
          18,
          (r, at) => {
            if (r.span(at).grade < 0 || level(r, at) > o.clearance + shift + 1.3) return false
            const p = r.point(at)
            return Math.hypot(p.x - u, p.z - v) < r.width(at) + 2.05
          },
          true,
        )
      if (clear(x, z)) return [x, z]
      for (let r = 0.5; r <= 10; r += 0.5)
        for (let a = 0; a < 32; a++) {
          const angle = Math.atan2(o.z - z, o.x - x) + (a * Math.PI) / 16
          const u = x + Math.cos(angle) * r,
            v = z + Math.sin(angle) * r
          if (inPoly(u, v, o.points) && clear(u, v) && traffic.verge.allows({ x: u, z: v, s: 2.6 }))
            return [u, v]
        }
      return [x, z]
    })
    return { ...o, piers, clearance: o.clearance + shift, height: o.height + shift }
  })
}

// Crossing directions are true azimuths. The front of the model faces
// local +z. Group co-located heads into one pole for collisions.
const cells = new Map<number, Item[]>()
const cell = (x: number, z: number) => Math.floor(x / 64) * 10000 + Math.floor(z / 64)
export function lightsFor(key: string) {
  return (ways.lights[key] ?? []).map(([x, z, bearing, ped], i) => {
    const s = ped ? 2.84 : 3.85
    return {
      x,
      z,
      s,
      k: ped ? crossing : signal,
      id: 'light/' + key + '/' + i,
      yaw: Math.PI - (bearing * Math.PI) / 180,
      name: ped ? 'Crossing signal' : 'Traffic light',
      r: 0.25,
    }
  })
}
const lights = new Map<string, Item[]>()
for (const tile of Object.keys(ways.lights)) {
  const row = lightsFor(tile)
  lights.set(tile, row)
  for (const t of row) {
    const id = cell(t.x, t.z)
    if (!cells.has(id)) cells.set(id, [])
    cells.get(id)!.push(t)
  }
}
export function poles(key: string) {
  return lights.get(key) ?? []
}
export function nearbySignal(x: number, z: number, r: number, cellsForTest: LampCells = cells) {
  for (let i = Math.floor((x - r) / 64); i <= Math.floor((x + r) / 64); i++)
    for (let j = Math.floor((z - r) / 64); j <= Math.floor((z + r) / 64); j++) {
      const list = cellsForTest.get(i * 10000 + j)
      if (list) for (const p of list) if (Math.hypot(p.x - x, p.z - z) < r) return true
    }
  return false
}
// This is a simulated two-phase intersection, not a live LTA feed.
export function signalPhase(yaw: number, t: number) {
  return (t + (Math.abs(Math.sin(yaw)) > 0.707 ? 14 : 0)) % 28
}
export function lampState(yaw: number, t: number, pedestrian = false) {
  const phase = signalPhase(yaw, t)
  if (pedestrian) return phase < 8 || (phase < 11 && Math.floor(phase * 3) % 2 === 0) ? 2 : 0
  return phase < 11 ? 2 : phase < 13 ? 1 : 0
}

export function lightLimit(
  x: number,
  z: number,
  yaw: number,
  t: number,
  size: number,
  gone: Set<string>,
  extra?: LampCells,
) {
  let rate = 1
  const dx = Math.cos(yaw),
    dz = -Math.sin(yaw)
  for (let i = Math.floor((x - 20) / 64); i <= Math.floor((x + 20) / 64); i++)
    for (let j = Math.floor((z - 20) / 64); j <= Math.floor((z + 20) / 64); j++) {
      const id = i * 10000 + j
      for (let k = 0; k < (extra ? 2 : 1); k++) {
        const list = (k ? extra! : cells).get(id)
        if (!list) continue
        for (const p of list) {
          if (p.k !== signal || gone.has(p.id)) continue
          const a = p.x - x,
            b = p.z - z
          const gap = dx * a + dz * b - size * 0.5
          // Ignore a head that looks across the road or toward another lane.
          if (
            gap < 0.32 ||
            gap > 17 ||
            Math.abs(dx * b - dz * a) > 8.6 ||
            dx * Math.sin(p.yaw) + dz * Math.cos(p.yaw) > -0.79
          )
            continue
          const state = lampState(p.yaw, t)
          if (state === 0 || (state === 1 && gap > 6)) rate = Math.min(rate, Math.max(0, (gap - 2.8) / 11))
        }
      }
    }
  return rate
}
