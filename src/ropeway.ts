import survey from './cable.json'
import type { Item } from './items'

// Distances run from the first stop to the last, in the local SG grid.
// The ridgeline game uses elevations. In the street game each building
// stands on its local ground plane, so the rope must use that plane too.
export type Node = {
  x: number
  z: number
  h: number
  base: number
  name?: string
  block?: number
  ring?: number[]
  size?: number
}
export type Support = Node & {
  s: number
  angle: number
  level: number
  title: string
  line: number
  index: number
}
export type Line = {
  id: 'faber' | 'sentosa'
  title: string
  stops: Support[]
  end: number
  half: number
  speed: number
  count: number
}
function route(row: Node[], line: number): Line {
  let s = 0,
    p = row[0]
  const stops = row.map((o, index) => {
    const n = row[index + 1] ?? o
    s += Math.hypot(o.x - p.x, o.z - p.z)
    const a = Math.atan2(n.x - p.x, p.z - n.z)
    p = o
    const level = [
      [18, 0, 28, 0, 18],
      [13, 0, 0, 0, 18, 0, 0, 0, 0, 0, 0, 25],
    ][line][index]
    const title =
      o.name ??
      (line === 0
        ? index === 1
          ? 'Mount Faber pylon'
          : 'Keppel Harbour pylon'
        : 'Sentosa pylon ' + (index > 4 ? index - 1 : index))
    return { ...o, s, angle: a, level, title, line, index }
  })
  return {
    id: line ? 'sentosa' : 'faber',
    title: line ? 'Sentosa Line' : 'Mount Faber Line',
    stops,
    end: s,
    half: line ? 2.2 : 2.85,
    speed: line ? 4.2 : 5.1,
    count: line ? 48 : 78,
  }
}
export const cableLines = survey.map(route)
export const gondola = -16
export const cabinNames = ['Cable car', 'SkyOrb cabin', 'Sentosa gondola'] as const
export const hang = 5.4
export const cableArea = (x: number, z: number, extra = 0) =>
  Math.abs(x + 4510) < 530 + extra && Math.abs(z - 2470) < 980 + extra
export function spanIndex(line: Line, s: number) {
  const stops = line.stops
  let i = 0
  while (i < stops.length - 2 && stops[i + 1].s < s) i++
  return i
}
export function spot(line: Line, s: number, lane: number, hills: boolean, span = spanIndex(line, s)) {
  const a = line.stops[span],
    b = line.stops[span + 1]
  const mix = (u: number, v: number, t: number) => u + (v - u) * t
  const f = (s - a.s) / (b.s - a.s)
  // Each side of the cable has a shared endpoint at the sheave.
  const x = mix(a.x + Math.cos(a.angle) * lane, b.x + Math.cos(b.angle) * lane, f)
  const z = mix(a.z + Math.sin(a.angle) * lane, b.z + Math.sin(b.angle) * lane, f)
  const l = b.s - a.s - a.level - b.level
  const t = Math.max(0, Math.min(1, (s - a.s - a.level) / l))
  const sag = Math.min(l * 0.019, 7.4) * 4 * t * (1 - t)
  const y = mix(a.h + (hills ? a.base : 0), b.h + (hills ? b.base : 0), t) - sag
  return { x, z, y, angle: Math.atan2(b.x - a.x, a.z - b.z), span }
}
export type Car = Item & {
  k: typeof gondola
  idx: number
  lift: number
  span: number
  lean: number
  scale: number
}
export class CableTraffic {
  cars: Car[][] = []
  byId = new Map<string, Car>()
  private time = [NaN, NaN]
  constructor() {
    for (const [i, line] of cableLines.entries()) {
      const cars = (this.cars[i] = [] as Car[])
      for (let j = 0; j < line.count; j++) {
        const idx = i ? 2 : j % 11 === 4 ? 1 : 0
        const id = 'cab' + i + '-' + j
        const car: Car = {
          id,
          k: gondola,
          idx,
          name: cabinNames[idx],
          s: hang,
          r: 1.4,
          yaw: 0,
          x: 0,
          z: 0,
          lift: 0,
          span: 0,
          lean: 0,
          scale: 1,
        }
        cars.push(car)
        this.byId.set(id, car)
      }
    }
  }
  run(index: number, time: number, hills: boolean, taken: Set<string>) {
    const line = cableLines[index]
    const stamp = hills ? -(time + 1) : time
    if (this.time[index] === stamp) return this.cars[index]
    this.time[index] = stamp
    const cycle = line.end * 2
    for (let j = 0; j < line.count; j++) {
      const car = this.cars[index][j]
      if (taken.has(car.id)) continue
      const d = (((j + 0.37) * cycle) / line.count + time * line.speed) % cycle
      const s = d > line.end ? cycle - d : d,
        reverse = d > line.end
      const p = spot(line, s, reverse ? -line.half : line.half, hills)
      car.span = p.span
      car.x = p.x
      car.z = p.z
      car.lift = p.y - hang
      car.yaw = p.angle + (reverse ? Math.PI : 0)
      car.lean = Math.sin(j * 1.3 + time * 2.4) * (car.idx === 1 ? 0.017 : 0.032)
      // Turn round inside the terminal, clear of the platform edge.
      car.scale = Math.min(1, s * 0.34, (line.end - s) * 0.34)
    }
    return this.cars[index]
  }
  contact(time: number, taken: Set<string>, x: number, z: number, d: number, fn: (car: Item) => void) {
    if (d < hang * 4 - 1e-7 || d > 2100 || !cableArea(x, z, d * 0.51)) return
    for (const i of [0, 1]) {
      const line = cableLines[i]
      for (const car of this.run(i, time, false, taken)) {
        if (
          Math.abs(car.x - x) > d * 0.51 + car.r ||
          Math.abs(car.z - z) > d * 0.51 + car.r ||
          car.scale < 0.9 ||
          taken.has(car.id)
        )
          continue
        if (connected(line, car.span, taken)) fn(car)
      }
    }
  }
}
export function connected(line: Line, i: number, taken: Set<string>) {
  return !taken.has('L' + line.stops[i].title) && !taken.has('L' + line.stops[i + 1].title)
}
export function touchesCabin(distance: number, base: number, diameter: number, t: Item) {
  const y = base + diameter * 0.5,
    bottom = t.lift ?? 0
  return Math.hypot(Math.max(0, distance - t.r), Math.max(0, bottom - y, y - bottom - 3.2)) <= diameter * 0.5
}
