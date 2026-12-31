// Singapore Flyer at Marina Promenade. Wheel axis, capsule layout and
// terminal footprints reference the Fly Around SG site model and OSM
// relations r7227094, r7227093 and r7227092. See /map/MARINA.txt.
import * as T from 'three'
import { flyerPlan as f, flyerYaw, terminalPoint } from './flyer-plan'
import type { Batch } from './landmarks'
import type { Pt } from './geo'
import { stencil } from './stencil'
type V = [number, number, number]
const { PI, sin, cos } = Math,
  turn = PI * 2
const shell = 0xfffef3,
  enamel = 0xe5f1ef,
  silver = 0xb3cecf,
  steel = 0x819ca8,
  shadow = 0x365365,
  glass = 0x266987,
  navy = 0x233c54,
  sky = 0x76cee1,
  turquoise = 0x43b6ca,
  signal = 0xed4841,
  warm = 0xfcc151
const sides = [-1, 1]
function frame(u: number, y: number, v: number): V {
  const [x, z] = terminalPoint(u, v)
  return [x, y, z]
}
function lid(b: Batch, outer: Pt[], inner: Pt[], y: number, color: number, flip = false) {
  const points = outer.concat(inner)
  const vertices = points.map(([x, z]): V => [x, y, z])
  const loop = (p: Pt[]) => p.map(([x, z]) => new T.Vector2(x, -z))
  for (const [i, j, k] of T.ShapeUtils.triangulateShape(loop(outer), [loop(inner)]))
    b.tri(vertices[i], vertices[flip ? k : j], vertices[flip ? j : k], color)
}
function level(p: Pt[], y: number): V[] {
  return p.map(([x, z]) => [x, y, z])
}
function terraces(b: Batch, detail: number) {
  const panels = [glass, 0x4597aa, 0x355c72, 0x4b8da2, glass, 0x558e99, 0x346f87]
  const inner = f.inner.slice().reverse()
  if (!detail) {
    const floor = f.floors[0].points
    b.skin(level(floor, 0), level(floor, 12), glass)
    b.skin(level(floor, 12), level(floor, 14), enamel)
    lid(b, floor, inner, 14, shell)
    b.skin(level(inner, 0), level(inner, 14), shadow)
    return
  }
  // Bands trace each setback, including the open central garden. Do
  // not put a second cap on top of a roof at the same elevation.
  for (const [i, { points, h }] of f.floors.entries()) {
    const floor = h - 7,
      next = f.floors[i + 1]?.points ?? f.inner
    b.skin(level(points, floor), level(points, h - 1), panels)
    b.skin(level(points, h - 1), level(points, h), shell)
    b.skin(level(inner, floor), level(inner, h - 1), [glass, navy, shadow])
    b.skin(level(inner, h - 1), level(inner, h), enamel)
    lid(b, points, next, h, i === 2 ? 0xc9dadd : 0xe6dfce)
    if (!i) lid(b, points, f.inner, 0, navy, true)
    if (detail === 1) continue
    // Recessed panels, slim silver mullions, a sunshade and a handrail
    // at each level. Walk the outside in the direction of the survey.
    for (let j = 0; j < points.length; j++) {
      const [x, z] = points[j],
        [nx, nz] = points[(j + 1) % points.length]
      const length = Math.hypot(nx - x, nz - z)
      const c = (nx - x) / length,
        s = (nz - z) / length
      const on = (u: number, y: number, off: number): V => [x + u * c - off * s, y, z + u * s + off * c]
      const n = Math.max(1, Math.round(length / 2.81))
      const bar = (y: number, r: number, col: number, off: number) =>
        b.rod(on(-0.13, y, off), on(length + 0.13, y, off), r, col, 4)
      bar(h - 0.95, 0.19, steel, 0.121)
      bar(h - 0.42, 0.32, enamel, 0.293)
      bar(h + 0.83, 0.069, silver, 0.05)
      bar(floor + 0.35, 0.21, shadow, 0.08)
      for (let k = 0; k < n; k++) {
        const u = (k * length) / n
        b.rod(on(u, floor, 0.07), on(u, h + 0.89, 0.07), k ? 0.083 : 0.171, k ? silver : enamel, 4)
        const a = u + 0.096,
          r = ((k + 1) * length) / n - 0.11
        if (r <= a) continue
        if ((i + j + k) % 4 === 1)
          b.quad(
            on(a, floor + 0.6, 0.023),
            on(a, h - 1.11, 0.023),
            on(r, h - 1.11, 0.023),
            on(r, floor + 0.6, 0.023),
            i ? 0x487f9a : 0x387b8a,
          )
        b.quad(
          on(a, h - 1.17, 0.044),
          on(a, h - 1.83, 0.044),
          on(r, h - 2.51, 0.044),
          on(r, h - 1.17, 0.044),
          i === 0 ? 0x498fa9 : 0x73bcca,
        )
      }
    }
  }
  if (detail < 2) return
  // South-facing sign on the long glass entry between the two corners.
  b.box(-6, 4.34, 50.88, 20.33, 2.44, 0.46, 0x213a58)
  stencil(b, 'SINGAPORE FLYER', (u, y) => [u - 6, 5.56 + y, 51.13], 18.85, 1.38, shell)
  b.box(-6, 4.06, 51.34, 21, 0.28, 1.77, enamel)
  b.box(-6, 3.94, 52.19, 21, 0.18, 0.23, signal)
  for (const d of sides) {
    b.box(-6 + d * 3.11, 0.05, 50.79, 5.98, 3.87, 0.251, 0x23526b)
    b.box(-6 + d * 3, 0.12, 50.94, 5.73, 3.63, 0.1, 0x44aac9)
    b.box(-6 + d * 3, 0.22, 51.06, 0.11, 3.67, 0.15, shell)
    b.box(-6 + d * 0.28, 1, 51.15, 0.125, 1.24, 0.13, steel)
  }
  // Roof vents and louvres follow the wide eastern wing. Colour blocks
  // separate the roof equipment from the planted courtyard below.
  for (const [x, z, angle] of [
    [32, 25, -0.3],
    [44, 17, -0.6],
    [49, 7, -1.22],
    [49, -3, -1.47],
    [-18, 30, 0.05],
    [-28, 29, 0.23],
  ]) {
    b.box(x, 21, z, 5.55, 1.35, 3.72, 0x95b4bb, angle)
    b.box(x, 22.35, z, 5.41, 0.16, 3.58, shell, angle)
    for (const d of sides)
      b.drum(x + 1.3 * d * cos(angle), 22.51, z + 1.3 * d * sin(angle), 1.01, 0.18, steel, 9)
  }
  // Tropical courtyard and shallow circular pool under the axle.
  b.drum(10, -0.05, 0, 8, 0.071, 0xa3b9a5, 24)
  b.drum(10, 0.021, 0, 7.19, 0.014, 0x55c5ce, 24)
  for (let i = 0; i < 25; i++) {
    const t = (i * turn) / 25
    const x = 9 + 20 * cos(t),
      z = 2 + 14 * sin(t),
      h = 4.2 + 2 * sin(t * 7.1)
    b.drum(x, 0, z, 0.34, h, 0x835b37, 5, 0.2)
    b.orb(x, h, z, 2.32, 2.1, 2.43, [0x4d9236, 0x8eb945, 0x407e54][i % 3], 6, 3)
  }
}
function masts(b: Batch, detail: number) {
  for (const sign of sides) {
    const v = sign * f.column
    const [x, z] = terminalPoint(0, v)
    b.drum(x, 0, z, 1.83, f.hub, enamel, detail ? 14 : 6, 1.36)
    b.rod(frame(0, f.hub, v - 1.15), frame(0, f.hub, v + 1.15), 2.54, silver, detail ? 14 : 6)
    if (detail < 2) continue
    b.rod(frame(0, f.hub, v + sign * 1.16), frame(0, f.hub, v + sign * 1.27), 2.04, signal, 16)
    b.orb(x, f.hub, z, 2.35, 2.32, 2.3, shell, 10, 5)
    for (let j = 0; j < 7; j++) b.drum(x, 4 + 12 * j, z, 1.91 - 0.06 * j, 0.24, silver, 12)
    for (const d of sides)
      for (let j = 0; j < 4; j++) {
        const u = d * [14, 22, 36, 42][j]
        b.rod(
          frame(d * 1.3, f.hub + 0.6, v + sign * 0.6),
          frame(u, 0.1, v + sign * (31 - j * 1.3)),
          0.112,
          steel,
          4,
        )
      }
  }
}
// The always-available miniature and the lighter pile copy share the
// wheel's pose, footprint and scale with its live counterpart.
export function flyerReplica(b: Batch, pocket = false) {
  const detail = pocket ? 0 : 1
  terraces(b, detail)
  masts(b, detail)
  const p = (i: number, v: number, r = f.rim): V =>
    frame(r * cos((i * turn) / 28), f.hub + r * sin((i * turn) / 28), v)
  b.rod(frame(0, 90, -14.5), frame(0, 90, 14.5), 2.14, enamel, 10)
  for (let j = 0; j < 28; j++) {
    for (const d of sides) {
      b.rod(p(j, 3 * d), p(j + 1, 3 * d), 0.87, shell, pocket ? 3 : 5)
      if (!pocket || d === 1) b.rod(frame(0, 90, 7 * d), p(j, 3 * d), 0.24, silver, 3)
    }
    b.rod(p(j, -3), p(j + 1, 3), 0.42, silver, 3)
    const [x, y, z] = p(j, 0, f.cabin)
    b.box(x, y - 1.95, z, 3.84, 3.9, 7.32, glass, -flyerYaw)
    b.box(x, y + 1.03, z, 4.03, 0.94, 7.68, enamel, -flyerYaw)
    b.box(x, y - 2, z, 3.98, 0.73, 7.68, signal, -flyerYaw)
    if (detail) b.box(x, y - 1.76, z, 4.04, 3.38, 0.247, enamel, -flyerYaw)
  }
}
export function flyerBase(b: Batch) {
  terraces(b, 2)
  masts(b, 2)
}
export function rimModel(b: Batch) {
  const n = 84,
    h = f.halfWidth
  const p = (a: number, r: number, v: number): V => [r * cos(a), r * sin(a), v]
  // Four longitudinal trusses and the cable ties.
  for (let i = 0; i < n; i++) {
    const a = (i * turn) / n,
      d = ((i + 1) * turn) / n,
      s = i % 2 ? 1 : -1
    for (const side of sides) {
      const v = side * h
      b.rod(p(a, f.rim, v), p(d, f.rim, v), 0.54, shell, 6)
      b.rod(p(a, f.rim - 1.47, v * 0.42), p(d, f.rim - 1.47, v * 0.42), 0.194, silver, 4)
      b.rod(p(a, f.rim - 1.45, v * 0.42), p(a, f.rim, v), 0.14, enamel, 4)
      b.rod(p(a, f.rim - 0.41, v * 1.16), p(d, f.rim - 0.41, v * 1.16), 0.119, turquoise, 4)
    }
    b.rod(p(a, f.rim, -h), p(a, f.rim, h), i % 3 ? 0.16 : 0.35, enamel, 5)
    b.rod(p(a, f.rim, -s * h), p(d, f.rim, s * h), 0.111, silver)
    if (i % 3) continue
    for (const side of sides)
      for (const e of sides) {
        const wire = a + PI / 28
        b.rod(
          p(wire + 0.42 * e, 2, side * 8),
          p(wire + 0.027 * e, f.rim - 0.23, side * 2.66),
          0.086,
          steel,
          3,
        )
        b.rod(
          p(a + e * 0.028, f.rim + 0.33, side * 2.46),
          p(a + e * 0.007, f.rim + 1.91, side * 1.52),
          0.16,
          shell,
          5,
        )
      }
  }
  b.rod([0, 0, -14.5], [0, 0, 14.5], 1.43, enamel, 16)
  for (const side of sides) {
    b.rod([0, 0, side * 7], [0, 0, side * 8.27], 2.87, silver, 22)
    b.rod([0, 0, side * 5.2], [0, 0, side * 7.13], 1.93, shell, 16)
  }
}
// All 28 cabins share a single rounded, level mesh. One longitudinal
// section for the glass per panel, with an opaque roof, seals and belly.
export function podModel(b: Batch) {
  const n = 16
  const loop = (z: number, r: number): V[] =>
    Array.from({ length: n }, (_, i) => [r * cos((i * turn) / n), r * sin((i * turn) / n), z])
  const colours = [
    glass,
    0x318da2,
    sky,
    shell,
    shell,
    sky,
    0x318da2,
    glass,
    0x245070,
    navy,
    signal,
    enamel,
    enamel,
    signal,
    navy,
    0x245070,
  ]
  b.skin(loop(-3.2, 1.97), loop(3.2, 1.97), colours)
  for (let k = -3; k <= 3; k++) {
    const z = (k * 3.2) / 3,
      w = Math.abs(k) === 3 ? 0.1 : 0.042
    b.skin(loop(z - w, 2.063), loop(z + w, 2.063), k === 0 ? silver : shell)
    if (Math.abs(k) !== 3) continue
    const d = Math.sign(k)
    b.skin(loop(z, 1.968), loop(z + 0.383 * d, 1.711), colours)
    const end = loop(z + 0.65 * d, 1.025)
    b.skin(loop(z + 0.383 * d, 1.711), end, [glass, sky, turquoise, glass, sky])
    b.cap(end, navy)
    b.box(0, -0.494, z + 0.673 * d, 1.08, 0.989, 0.082, signal)
    b.box(0, -0.069, z + 0.731 * d, 0.76, 0.138, 0.053, shell)
  }
  b.box(0, 1.898, 0, 0.85, 0.153, 6.48, whiteRoof)
  b.box(0.41, 2.047, 1.2, 0.141, 0.021, 0.64, warm)
}
const whiteRoof = 0xf6ffff
