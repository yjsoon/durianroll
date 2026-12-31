import * as T from 'three'
import type { Art } from '../../art'

// Metres. Six banks of ten seats and five stair aisles make 60 m along Z.
export const rows = 12,
  tread = 0.95,
  rise = 0.5,
  deck = 1.1,
  banks = 6,
  seats = 10,
  pitch = 0.9,
  half = 30,
  back = 12.3
export const blue = 0x3f7fe0,
  yellow = 0xffc62e
export const floor = (row: number) => deck + rise * row
export const bank = (b: number) => -half + 0.5 + b * (seats * pitch + 1)
export const seat = (b: number, column: number) => bank(b) + (column + 0.5) * pitch
// Half a bank by two rows makes way for each boxed entrance.
export const portals = [
  { bank: 1, side: 1, row: 4 },
  { bank: 4, side: 0, row: 4 },
]
export const portal = (b: number, side: number, row: number) =>
  portals.some((p) => p.bank === b && p.side === side && p.row === row)

export type P = [number, number, number]
const u = new T.Vector3(),
  v = new T.Vector3(),
  w = new T.Vector3(),
  hue = new T.Color()

// A flat convex panel, anticlockwise from the side it faces.
export function panel(a: Art, colour: number, ...points: P[]) {
  const base = a.p.length / 3
  u.set(...points[1]).sub(v.set(...points[0]))
  w.set(...points[2]).sub(v)
  u.cross(w).normalize()
  hue.set(colour)
  for (const p of points) {
    a.p.push(...p)
    a.n.push(u.x, u.y, u.z)
    a.c.push(hue.r, hue.g, hue.b)
  }
  for (let i = 2; i < points.length; i++) a.i.push(base, base + i - 1, base + i)
}

// Lean normals up and out from vertex `start`, as if each surface faced the
// track lamps. Folds keep two tones and stay clear of the darkest toon bands.
export function lamplit(a: Art, start = 0) {
  for (let i = start * 3; i < a.n.length; i += 3) {
    u.set(a.n[i] - 0.45, a.n[i + 1] + 0.75, a.n[i + 2]).normalize()
    a.n[i] = u.x
    a.n[i + 1] = u.y
    a.n[i + 2] = u.z
  }
  return a
}

// A panel in the plane of X, seen from the road.
export function facing(a: Art, colour: number, x: number, z: number, y: number, z1: number, y1: number) {
  const start = a.p.length / 3
  panel(a, colour, [x, y, z], [x, y, z1], [x, y1, z1], [x, y1, z])
  lamplit(a, start)
}

// Three-sided tube for scaffolding, rails and flagpoles.
export function bar(a: Art, colour: number, from: P, to: P, width: number) {
  const along = new T.Vector3(...to).sub(new T.Vector3(...from)).normalize()
  const side = new T.Vector3(0, 0, 1)
  if (Math.abs(along.z) > 0.9) side.set(0, 1, 0)
  side.cross(along).normalize()
  const up = along.clone().cross(side)
  const at = (p: P, j: number): P => {
    const t = (j * 2 * Math.PI) / 3,
      c = Math.cos(t) * width * 0.5,
      s = Math.sin(t) * width * 0.5
    return [p[0] + side.x * c + up.x * s, p[1] + side.y * c + up.y * s, p[2] + side.z * c + up.z * s]
  }
  for (let j = 0; j < 3; j++) panel(a, colour, at(from, j), at(from, j + 1), at(to, j + 1), at(to, j))
}
