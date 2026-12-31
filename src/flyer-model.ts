// Singapore Flyer at Marina Promenade. Wheel axis, capsule layout and
// terminal footprints reference the Fly Around SG site model and OSM
// relations r7227094, r7227093 and r7227092. See /map/MARINA.txt.
import * as T from 'three'
import { flyerPlan as f, terminalPoint, entrance, exit, courtBeds, stays } from './flyer-plan'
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
// Glazed ground walls have one opening at each end of the passage.
// The path includes both jambs. Closing it here would seal the entrance.
function screen(b: Batch, path: Pt[], colors: number[]) {
  for (let i = 0; i < path.length - 1; i++) {
    const [x, z] = path[i],
      [u, v] = path[i + 1]
    b.quad([x, 0, z], [x, f.entry.soffit, z], [u, f.entry.soffit, v], [u, 0, v], colors[i % colors.length])
  }
}

function gardenWalk(b: Batch) {
  const { x, half, soffit: height } = f.entry
  const start = entrance.first[1]
  const ends = [exit.last[1], exit.first[1]]
  const wall = half + 0.105
  const at = (u: number, v: number): V => [x + u, height + 0.071, v]
  const roof = [at(-wall, ends[0]), at(wall, ends[1]), at(wall, start), at(-wall, start)]
  b.quad(roof[0], roof[1], roof[2], roof[3], 0xe8debd)
  b.box(x, -0.095, 40.2, wall * 2, 0.094, 32.6, 0xffedd3)
  // Sheltered passage with amber ceiling lights and tiled thresholds.
  for (const [k, d] of sides.entries()) {
    const end = ends[k],
      length = start - end,
      z = (end + start) * 0.5
    const u = x + d * wall
    b.box(u, 0.001, z, 0.074, height + 0.071, length, 0x4698a2)
    b.box(u, 0.24, z, 0.133, 0.82, length, 0x325e76)
    b.box(u, 1.01, z, 0.156, 0.094, length, warm)
    b.box(u, 4.66, z, 0.167, 0.282, length, enamel)
    for (let i = 0; i <= 6; i++) {
      const v = start - (i * length) / 6
      b.box(u, 0, v, 0.185, height + 0.071, 0.26, silver)
      if (i === 6) continue
      const face = x + d * (wall - 0.072)
      const w = v - length / 12
      b.box(face, 1.21, w, 0.046, 2.91, 3.37, [0x286e83, 0x2d7897, 0x267886][(i + k) % 3])
      b.box(face, 4.15, w, 0.05, 0.412, 3.37, i % 2 === 0 ? 0xd05843 : navy)
      b.box(face, 1.23, w, 0.064, 2.87, 0.127, enamel)
      b.box(x + d * 3.56, height, w, 0.615, 0.072, 2.4, 0xfff1be)
      b.box(x + d * 4.06, 0.001, w, 0.23, 0.012, 4.22, 0xcea377)
    }
    for (let j = 0; j < 14; j++)
      b.box(x + d * 4.79, 0.001, start + 1.56 - j * 1.951, 1.107, 0.014, 0.086, 0xc5885e)
    b.box(x + d * (wall + 0.284), 0, start + 0.038, 0.623, height, 0.52, shell)
    b.box(x + d * (wall + 0.289), 0.158, start + 0.345, 0.384, height - 0.32, 0.065, steel)
  }
  // Keep the canopy and every light above the posted clearance.
  b.box(x, height, start + 0.5, 20.68, 0.233, 2.16, enamel)
  b.box(x, height + 0.013, start + 1.59, 20.78, 0.204, 0.141, signal)
  b.box(x, height + 0.233, start + 0.345, 19.86, 2.03, 0.662, navy)
  stencil(b, 'GARDEN PATH', (u, v) => [x + u, height + 1.26 + v, start + 0.707], 14.1, 1.318, shell)
  for (const d of sides) {
    const o = x + d * 8.11,
      z = start + 0.717
    const y = height + 1.13
    b.quad([o - 0.11, y, z], [o + 0.11, y, z], [o + 0.11, y + 0.75, z], [o - 0.11, y + 0.75, z], warm)
    b.tri([o - 0.46, y + 0.05, z], [o + 0.46, y + 0.05, z], [o, y - 0.42, z], warm)
  }
  // Tiled forecourt where the promenade meets the turf.
  b.box(x, -0.133, 55.3, 20.04, 0.127, 9.36, 0xeedcc4)
  for (const d of sides) b.box(x + d * 9.17, -0.054, 55.33, 0.42, 0.053, 9.31, 0xcf9976)
  for (let j = 0; j < 9; j++) b.box(x, -0.032, 51.2 + j, 18.3, 0.029, 0.046, 0xc8ab90)
}

function crownSign(b: Batch) {
  // Fit the slight curve of the southern terrace. Text reads left to
  // right from the promenade. Its normal points out towards the bay.
  const { x, z, yaw: a } = f.sign
  const c = cos(a),
    s = sin(a)
  const on = (u: number, h: number, v: number): V => [x + u * c - v * s, h, z + u * s + v * c]
  for (const u of [-14, -7, 0, 7, 14]) {
    const [tx, , tz] = on(u, 0, -2.45)
    b.box(tx, 21, tz, 1.06, 0.448, 0.841, steel, a)
    b.rod([tx, 21.175, tz], on(u, 23.33, -0.176), 0.11, steel, 4)
    b.rod([tx, 21.175, tz], on(u, 21.12, -0.057), 0.138, steel, 4)
  }
  b.box(x, 20.73, z, 31.6, 3.55, 0.502, navy, a)
  b.box(x, 24.28, z, 31.98, 0.155, 0.618, enamel, a)
  b.box(x, 20.72, z, 32.04, 0.228, 0.688, signal, a)
  stencil(b, 'SINGAPORE FLYER', (u, y) => on(u, 22.6 + y, 0.295), 29.92, 2.095, shell, 0.156)
}

function court(b: Batch) {
  const { x, z, r, sides: n } = f.pond
  const ring = (i: number, radius: number, y: number): V => [
    x + radius * cos((i * turn) / n),
    y,
    z + radius * sin((i * turn) / n),
  ]
  b.drum(x, -0.025, z, r, 0.016, 0x44c6ce, n)
  for (let j = 0; j < n; j++) {
    const inner = ring(j, r, 0.056),
      outer = ring(j, 8, 0.062)
    const nextI = ring(j + 1, r, 0.056),
      nextO = ring(j + 1, 8, 0.062)
    b.quad(inner, outer, nextO, nextI, j % 3 ? 0xe9d9ac : 0xf1e8cf)
    b.quad(ring(j, r, -0.025), inner, nextI, ring(j + 1, r, -0.025), 0x4f9ba5)
    b.quad(ring(j, 8, -0.06), outer, nextO, ring(j + 1, 8, -0.06), 0xae9971)
    if (j % 3 === 0)
      b.quad(
        ring(j, r * 0.78, -0.006),
        ring(j, r * 0.82, -0.006),
        ring(j + 1, r * 0.822, -0.006),
        ring(j + 1, r * 0.787, -0.006),
        0x9bf1db,
      )
  }
  // Palm leaves are folded blades, grouped with the stone planter to
  // leave a broad rolling space between the trunks and the water.
  for (const [i, [u, v, w]] of courtBeds.entries()) {
    const y = 5.21 + ((i * 31) % 7) * 0.141
    b.drum(u, -0.09, v, w * 0.92, 0.48, 0xb9997b, 10, w)
    b.drum(u, 0.39, v, w, 0.1, 0xe9cfab, 10)
    b.drum(u, 0.49, v, w * 0.863, 0.023, 0x517641, 10)
    b.drum(u, 0.5, v, 0.37, y - 0.5, 0x82543e, 6, 0.184)
    for (let j = 0; j < 6; j++) b.drum(u, 0.79 + j * 0.69, v, 0.37 - j * 0.017, 0.114, 0xad7c46, 6)
    for (let j = 0; j < 10; j++) {
      const h = j * 2.399 + i * 0.57,
        c = cos(h),
        s = sin(h)
      const blade = (l: number, k: number, side = 0): V => [u + l * c - side * s, k, v + l * s + side * c]
      const top = j % 2 ? y + 1.03 : y + 0.28
      const end = j % 2 ? 2.52 : 2.96
      const base = blade(0, y),
        ridge = blade(1.21, top)
      for (const d of sides) {
        const tip = blade(end, top - (j % 2 ? 0.64 : 1.21)),
          edge = blade(1.34, top - 0.35, 0.589 * d)
        const col = j % 2 ? (d === 1 ? 0x82c636 : 0x9bd93c) : d === 1 ? 0x358835 : 0x5fa936
        b.tri(base, ridge, edge, col)
        b.tri(ridge, tip, edge, col)
      }
      const leaf = blade(w * 0.572, 0.746)
      b.orb(...leaf, w * 0.33, 0.331, w * 0.383, j % 2 ? 0x318858 : 0x73ad36, 5, 2)
      if (j % 3 === 0) b.orb(leaf[0], 1.073, leaf[2], 0.214, 0.169, 0.217, i % 2 ? warm : 0xed6b53, 5, 2)
    }
  }
}

// A freight lift at the east end provides a way out for a player
// who's grown too big to fit through the covered path. Its deck is
// part of the static floor, duplicated only during an actual ascent.
export function freightDeck(b: Batch) {
  const { x, z, width, depth } = f.pad
  b.box(x, -0.238, z, width, 0.211, depth, navy)
  b.box(x, -0.028, z, width - 0.28, 0.025, depth - 0.28, 0x417e8b)
  for (const d of sides) {
    for (let i = 0; i < 9; i++)
      b.box(x + d * (width * 0.5 - 0.38), -0.007, z + (i - 4) * 0.859, 0.34, 0.013, 0.511, warm, -0.29 * d)
    for (let i = 0; i < 3; i++)
      b.box(
        x + d * 1.06,
        -0.006,
        z - 1.95 + i * 1.37,
        2.601,
        0.017,
        0.51,
        i === 2 ? warm : enamel,
        -0.537 * d,
      )
  }
}
function freightBay(b: Batch) {
  const { x, width } = f.pad
  freightDeck(b)
  // The southern glass wall recedes towards the east. Keep the top
  // landing and both guides flush with it, clear of the wheel's stays.
  const alpha = -0.157
  const on = (u: number, y: number, inset = 0): V => [x - u * cos(alpha), y, 21.21 - u * sin(alpha) - inset]
  const box = (u: number, y: number, inset: number, w: number, h: number, d: number, col: number) => {
    const [a, , c] = on(u, y, inset)
    b.box(a, y, c, w, h, d, col, alpha)
  }
  for (const d of sides) {
    box(d * 4.73, 0, 0.41, 0.378, 21.01, 0.475, steel)
    box(d * 4.73, 0, 0.635, 0.126, 21.04, 0.087, shell)
    for (let j = 0; j < 3; j++) box(d * 4.72, j * 7 + 6.17, 0.675, 0.277, 0.66, 0.094, warm)
  }
  for (const [height, label] of [
    [3.6, 'LIFT'],
    [10.6, 'UP'],
  ] as const) {
    box(0, height, 0.512, width - 0.48, 2.583, 0.286, navy)
    stencil(b, label, (u, v) => on(u, height + 1.24 + v, 0.706), label.length * 1.327, 1.53, shell, 0.162)
    for (const side of sides) {
      const u = side * 3.63
      b.tri(
        on(u - 0.58, height + 1.28, 0.696),
        on(u + 0.58, height + 1.28, 0.696),
        on(u, height + 2.23, 0.696),
        warm,
      )
      box(u, height + 0.502, 0.74, 0.362, 0.817, 0.079, warm)
    }
  }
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
    if (i === 0 && detail === 2) {
      screen(b, entrance.path, panels)
      screen(b, exit.path, [glass, 0x395c72, 0x376877, 0x3d8091])
    } else {
      b.skin(level(points, floor), level(points, h - 1), panels)
      b.skin(level(inner, floor), level(inner, h - 1), [glass, navy, shadow])
    }
    b.skin(level(points, h - 1), level(points, h), shell)
    b.skin(level(inner, h - 1), level(inner, h), enamel)
    lid(b, points, next, h, i === 2 ? 0xc9dadd : 0xe6dfce)
    if (!i && detail === 1) lid(b, points, f.inner, 0, navy, true)
    if (detail === 1) continue
    // Carry the silver brise-soleil and golden shop louvres around the
    // interior. Keep all of the unglazed opening free at street level.
    for (let j = 0; j < f.inner.length; j++) {
      if (i === 0 && j === exit.index) continue
      const [x, z] = f.inner[j],
        [u, v] = f.inner[(j + 1) % f.inner.length]
      const l = Math.hypot(u - x, v - z)
      const count = Math.max(1, Math.round(l / 3.47))
      const point = (k: number, y: number, offset: number): V => [
        x + ((u - x) * k) / count - ((v - z) * offset) / l,
        y,
        z + ((v - z) * k) / count + ((u - x) * offset) / l,
      ]
      for (let k = 0; k < count; k++) {
        b.rod(point(k, floor, 0.127), point(k, h, 0.127), 0.094, silver, 4)
        b.quad(
          point(k + 0.047, h - 1.12, 0.031),
          point(k + 0.047, h - 2.12, 0.031),
          point(k + 0.967, h - 2.95, 0.031),
          point(k + 0.967, h - 1.12, 0.031),
          i === 0 ? 0x5093a5 : 0x61a9b8,
        )
        if (i === 0) {
          const colour = [0xd35e48, 0xedbc5b, 0x125d66, 0x303c5b][(k + j) % 4]
          b.quad(
            point(k, 3.85, 0.037),
            point(k, 4.88, 0.037),
            point(k + 1, 4.88, 0.037),
            point(k + 1, 3.85, 0.037),
            colour,
          )
          b.quad(
            point(k, 3.76, 0.66),
            point(k, 3.92, 0.016),
            point(k + 1, 3.92, 0.016),
            point(k + 1, 3.76, 0.66),
            enamel,
          )
          b.quad(
            point(k + 0.115, 0.158, 0.031),
            point(k + 0.115, 3.4, 0.031),
            point(k + 0.89, 3.4, 0.031),
            point(k + 0.89, 0.158, 0.031),
            [0x496976, 0x346372, 0x71afba][j % 3],
          )
          b.rod(point(k + 0.5, 0.156, 0.045), point(k + 0.5, 3.4, 0.045), 0.034, silver, 3)
        }
      }
      b.rod(point(0, h - 1, 0.22), point(count, h - 1, 0.22), 0.124, silver, 4)
    }
    // Recessed panels, slim silver mullions, a sunshade and a handrail
    // at each level. Walk the outside in the direction of the survey.
    for (let j = 0; j < points.length; j++) {
      if (i === 0 && j === entrance.index) continue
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
  gardenWalk(b)
  freightBay(b)
  crownSign(b)
  // Roof vents and louvres follow the wide eastern wing. Colour blocks
  // separate the roof equipment from the planted courtyard below.
  for (const [x, z, angle] of f.vents) {
    b.box(x, 21, z, 5.55, 1.35, 3.72, 0x95b4bb, angle)
    b.box(x, 22.35, z, 5.41, 0.16, 3.58, shell, angle)
    for (const d of sides)
      b.drum(x + 1.3 * d * cos(angle), 22.51, z + 1.3 * d * sin(angle), 1.01, 0.18, steel, 9)
  }
  court(b)
}
function masts(b: Batch, detail: number) {
  for (const sign of sides) {
    const v = sign * f.column
    const [x, z] = terminalPoint(0, v)
    b.drum(x, 0, z, detail === 2 ? f.post - 0.06 : f.post, f.hub, enamel, detail ? 14 : 6, 1.36)
    b.rod(frame(0, f.hub, v - 1.15), frame(0, f.hub, v + 1.15), 2.54, silver, detail ? 14 : 6)
    if (detail < 2) continue
    b.rod(frame(0, f.hub, v + sign * 1.16), frame(0, f.hub, v + sign * 1.27), 2.04, signal, 16)
    b.orb(x, f.hub, z, 2.35, 2.32, 2.3, shell, 10, 5)
    for (let j = 0; j < 7; j++) b.drum(x, 4 + 12 * j, z, 1.91 - 0.06 * j, 0.24, silver, 12)
    b.drum(x, 0, z, f.post, 0.93, silver, 16)
    b.drum(x, 0.93, z, f.post, 0.157, signal, 16)
    b.drum(x, 1.087, z, f.post, 0.117, shell, 16)
  }
  if (detail !== 2) return
  for (const [u, v] of stays) {
    const [x, z] = terminalPoint(u, v)
    const socket: V = [x, 21.84, z]
    b.drum(x, 21, z, 0.875, 0.43, steel, 8)
    b.drum(x, 21.43, z, 0.593, 0.579, enamel, 8, 0.31)
    b.rod(frame(Math.sign(u) * 1.33, f.hub + 0.41, Math.sign(v) * (f.column + 0.54)), socket, 0.113, steel, 4)
  }
}
// One coherent shape per drum, including on the rolling pile. At gallery
// scale, stronger line weights keep the truss and stays readable.
function smallPod(b: Batch, u: number, y: number, pocket: boolean) {
  const n = pocket ? 8 : 12
  const panel = (v: number, r: number): V[] =>
    Array.from({ length: n }, (_, i) => frame(u + r * cos((i * turn) / n), y + r * sin((i * turn) / n), v))
  const face = pocket ? 3.82 : 3.18
  const tint = pocket
    ? [glass, shell, shell, glass, navy, signal, signal, navy]
    : [glass, sky, shell, shell, sky, glass, 0x18406a, signal, enamel, enamel, signal, 0x18406a]
  const radius = pocket ? 2.07 : 2.029
  b.skin(panel(-face, radius), panel(face, radius), tint)
  for (const d of sides) {
    const end = panel(d * 3.82, pocket ? 2.07 : 1.43)
    if (!pocket) b.skin(panel(d * face, radius), end, [turquoise, shell, sky, glass, glass, sky])
    b.cap(d < 0 ? end : end.reverse(), navy)
    const on = (a: number, h: number) => frame(u + a, y + h, 3.84 * d)
    b.quad(on(-0.77, 0.61), on(0.77, 0.61), on(0.77, -0.61), on(-0.77, -0.61), signal)
  }
  if (!pocket) b.skin(panel(-0.132, 2.07), panel(0.132, 2.07), enamel)
}

// The always-available miniature and the lighter pile copy share the
// wheel's pose, footprint and scale with its live counterpart.
export function flyerReplica(b: Batch, pocket = false) {
  const detail = pocket ? 0 : 1
  terraces(b, detail)
  masts(b, detail)
  const p = (i: number, v: number, r = f.rim): V =>
    frame(r * cos((i * turn) / f.capsules), f.hub + r * sin((i * turn) / f.capsules), v)
  b.rod(frame(0, f.hub, -f.column), frame(0, f.hub, f.column), 2.14, enamel, 10)
  for (let j = 0; j < f.capsules; j++) {
    for (const d of sides) {
      b.rod(p(j, 3 * d), p(j + 1, 3 * d), 0.87, shell, pocket ? 3 : 5)
      if (!pocket || d === 1) b.rod(frame(0, f.hub, 7 * d), p(j, 3 * d), pocket ? 0.24 : 0.31, silver, 3)
    }
    b.rod(p(j, -3), p(j + 1, 3), 0.42, steel, 3)
    const a = (j * turn) / f.capsules
    smallPod(b, f.cabin * cos(a), f.hub + f.cabin * sin(a), pocket)
  }
  if (pocket) return
  crownSign(b)
  for (const [u, v] of stays)
    b.rod(frame(0, f.hub, Math.sign(v) * f.column), frame(u, 21, v), 0.193, steel, 3)
  const { x, z, r } = f.pond
  b.drum(x, 0, z, r, 0.32, turquoise, 10)
  for (const [x, z, r] of courtBeds) {
    b.drum(x, 0, z, 0.35, 5.4, shadow, 4)
    b.orb(x, 5.4, z, r, 1.43, r, 0x8ab939, 5, 2)
  }
}

export function flyerBase(b: Batch) {
  terraces(b, 2)
  masts(b, 2)
}
export function rimModel(b: Batch) {
  const n = f.capsules * 3,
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
        const wire = a + PI / f.capsules
        b.rod(
          p(wire + 0.42 * e, 2, side * 8),
          p(wire + 0.027 * e, f.rim - 0.23, side * 2.66),
          0.086,
          steel,
          3,
        )
        b.rod(
          p(a + e * 0.028, f.rim + 0.33, side * 2.46),
          p(a + e * 0.006, f.cabin - 2.09, side * 1.52),
          0.16,
          shell,
          5,
        )
      }
  }
  b.rod([0, 0, -f.column], [0, 0, f.column], 1.43, enamel, 16)
  for (const side of sides) {
    b.rod([0, 0, side * 7], [0, 0, side * 8.27], 2.87, silver, 22)
    b.rod([0, 0, side * 5.2], [0, 0, side * 7.13], 1.93, shell, 16)
  }
}
// All 28 capsules share one drum with level windows, white hoops and
// a warm signal at either end. Consecutive sections share their edges
// so the aluminium seals stay attached even when viewed end-on.
export function podModel(b: Batch) {
  const n = 16
  const ring = (z: number, r: number): V[] =>
    Array.from({ length: n }, (_, i) => [r * cos((i * turn) / n), r * sin((i * turn) / n), z])
  const colours = [
    0x256889,
    0x3599b0,
    sky,
    shell,
    shell,
    sky,
    0x3599b0,
    0x256889,
    0x225071,
    navy,
    signal,
    enamel,
    enamel,
    signal,
    navy,
    0x225071,
  ]
  let last = ring(-3.27, 2.07)
  for (let k = -3; k <= 3; k++) {
    const z = (k * 3.2) / 3,
      w = Math.abs(k) === 3 ? 0.07 : k === 0 ? 0.077 : 0.043
    if (k > -3) {
      const pane = ring(z - w, 2.07)
      b.skin(last, pane, colours)
      last = pane
    }
    const next = ring(z + w, 2.07)
    b.skin(last, next, k === 0 ? silver : shell)
    last = next
  }
  for (const d of sides) {
    const face = (z: number, r: number) => ring(z * d, r)
    b.skin(face(3.27, 2.07), face(3.623, 1.71), colours)
    const end = face(3.84, 0.95)
    b.skin(face(3.623, 1.71), end, [glass, sky, turquoise, glass, sky])
    b.cap(d < 0 ? end : end.reverse(), navy)
    // The painted disc and a tiny wing motif sit inside the end pane.
    const point = (x: number, y: number, z: number): V => [x, y, z * d]
    const badge = Array.from({ length: 10 }, (_, i) =>
      point(0.708 * cos((i * turn) / 10), 0.708 * sin((i * turn) / 10), 3.865),
    )
    b.cap(badge, signal)
    for (let i = 0; i < 3; i++) {
      const x = i * 0.136 - 0.182,
        y = i * 0.162 - 0.193
      b.quad(
        point(x - 0.212, y, 3.904),
        point(x + 0.283, y, 3.904),
        point(x + 0.192, y + 0.093, 3.904),
        point(x - 0.325, y + 0.093, 3.904),
        shell,
      )
    }
    // Highlights and a waist rail along the dark band at seat height.
    const side = (a: number, z: number): V => [
      d * 2.077 * (1 - Math.abs(sin(a)) * Math.tan(PI / n)),
      2.077 * sin(a),
      z,
    ]
    b.quad(side(-0.32, -3.212), side(-0.273, -3.212), side(-0.273, 3.212), side(-0.32, 3.212), warm)
    for (let j = -3; j < 3; j++) {
      const u = (j * 3.2) / 3
      b.quad(
        side(0.356, u + 0.133),
        side(0.356, u + 0.919),
        side(0.293, u + 0.919),
        side(0.236, u + 0.133),
        0x70cbda,
      )
    }
  }
  b.box(0, 1.97, 0, 0.436, 0.087, 5.89, shell)
}
