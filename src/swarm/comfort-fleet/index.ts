// Original blue cabs. Panels are listed anticlockwise as you look at them
// from outside, so the software renderer can skip the far side of the body.
import type { BufferGeometry } from 'three'
import { Body, plate, type Face, type P } from '../../coachwork'
import { axles, cabs, halfWidth, length, radius, type Cab, type Pt } from './cars'
import { blues } from './palette'

const ink = 0x14233a,
  trim = 0x24344b,
  tyre = 0x18273a,
  wall = 0x344057,
  glass = 0x26587b,
  sky = 0x73bbd5,
  shine = 0xafeaf0,
  chrome = 0xd8ebec,
  steel = 0x8ba5b8,
  white = 0xfffdf1,
  warm = 0xfff2a4,
  yellow = 0xffcf24,
  amber = 0xff9b18,
  coral = 0xff7457,
  leaf = 0xa8ec6a,
  rose = 0xf33248,
  wine = 0x9d1737
const free = 0x5dff93,
  busy = 0xff4a50
const { abs, cos, hypot, PI, sin } = Math
const sides = [-1, 1]

function at(line: Pt[], x: number) {
  let i = 1
  while (i < line.length - 1 && line[i][0] < x) i++
  const [a, b] = line[i - 1],
    [c, d] = line[i]
  return b + ((d - b) * (x - a)) / (c - a)
}
// The lower body bends at these heights. Paint folds there as well.
const sill = 0.34,
  crease = 0.58
type Skin = Face & { folds?: number[] }
function fold(points: Pt[], y: number, above: boolean) {
  const kept: Pt[] = []
  const inside = (p: Pt) => (above ? p[1] >= y : p[1] <= y)
  for (let i = 0; i < points.length; i++) {
    const a = points[i],
      b = points[(i + 1) % points.length]
    if (inside(a)) kept.push(a)
    if ((a[1] - y) * (b[1] - y) < 0) kept.push([a[0] + ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]), y])
  }
  return kept
}
const flip = (points: Pt[]) => points.map(([u, y]): Pt => [-u, y]).reverse()

class Coach extends Body {
  readonly stations: [x: number, halfWidth: number, lean: number][]
  // How far the sill, crease and shoulder sit inside the widest point.
  private readonly tuck: number[]
  private readonly lean: number[]
  constructor(
    readonly cab: Cab,
    far: boolean,
  ) {
    super()
    // The distant body runs straight from the sill to the crease.
    const straight = far ? (crease - sill) / (crease - 0.19) : 0
    this.tuck = [0.05, 0.05 * straight, 0, 0.03, 0.11]
    this.lean = [0.07, 0.07 * straight, 0, 0.035, 0.12]
    const end = length / 2,
      w = halfWidth
    this.stations = far
      ? [
          [-end, 0.76, 1],
          [-1.95, w, 0],
          [1.95, w, 0],
          [end, 0.74, 1],
        ]
      : [
          [-end, 0.72, 1],
          [-2.12, 0.85, 0.6],
          [-1.86, w, 0],
          ...cab.deck.slice(1, -1).map(([x]): [number, number, number] => [x, w, 0]),
          [1.82, w, 0],
          [2.11, 0.85, 0.6],
          [end, 0.69, 1],
        ]
  }
  // Heights where the lower body changes angle, and its plan at each one.
  levels(i: number) {
    const [x, , lean] = this.stations[i]
    const top = at(this.cab.deck, x)
    return [0.19 + 0.05 * lean, sill, crease, top - 0.07, top]
  }
  skin(i: number, y: number): [number, number] {
    const [x, w, lean] = this.stations[i],
      ys = this.levels(i)
    let j = 1
    while (j < 4 && ys[j] < y) j++
    const t = (y - ys[j - 1]) / (ys[j] - ys[j - 1])
    const mix = (a: number[]) => a[j - 1] + (a[j] - a[j - 1]) * t
    return [
      x - Math.sign(x) * lean * mix(this.lean),
      w - mix(this.tuck),
    ]
  }
  // u runs to the viewer's right on every panel.
  end(s: number): Skin {
    const i = s > 0 ? this.stations.length - 1 : 0
    const f: Face = (u, y, e = 0) => [this.skin(i, y)[0] + s * e, y, -s * u]
    return Object.assign(f, { folds: this.levels(i).slice(1, 4) })
  }
  corner(s: number): Skin {
    const i = s > 0 ? this.stations.length - 1 : 0
    const f: Face = (u, y, e = 0) => {
      const [x, z] = this.skin(i, y),
        [X, Z] = this.skin(i - s, y)
      const l = hypot(X - x, Z - z),
        t = abs(u) / l
      const nx = (s * (Z - z)) / l,
        nz = (s * (x - X)) / l
      return [x + (X - x) * t + nx * e, y, -s * Math.sign(u) * (z + (Z - z) * t + nz * e)]
    }
    return Object.assign(f, { folds: this.levels(i).slice(1, 4) })
  }
  side(s: number): Skin {
    const { tuck } = this
    const f: Face = (u, y, e = 0) => {
      const shoulder = at(this.cab.deck, s * u) - 0.07
      const inset =
        y > shoulder
          ? tuck[3] + ((tuck[4] - tuck[3]) * (y - shoulder)) / 0.07
          : y > crease
            ? (tuck[3] * (y - crease)) / (shoulder - crease)
            : y > sill
              ? (tuck[1] * (crease - y)) / (crease - sill)
              : tuck[1] + ((tuck[0] - tuck[1]) * (sill - y)) / (sill - 0.19)
      return [s * u, y, s * (halfWidth - inset + e)]
    }
    return Object.assign(f, { folds: [sill, crease] })
  }
  // The upright plane through the wheels.
  flat(s: number): Face {
    return (u, y, e = 0) => [s * u, y, s * (halfWidth + e)]
  }
  cabin(s: number): Face {
    return (u, y, e = 0) => [s * u, y, s * (0.8 - (y - 0.93) * 0.36 + e)]
  }
  patch(f: Skin, color: number, e: number, points: Pt[]) {
    let rest = points
    const paint = (part: Pt[]) => this.face(color, ...part.map(([u, y]) => f(u, y, e)))
    for (const y of f.folds ?? []) {
      if (rest.every((p) => p[1] >= y - 1e-6)) continue
      if (rest.every((p) => p[1] <= y + 1e-6)) break
      paint(fold(rest, y, false))
      rest = fold(rest, y, true)
    }
    paint(rest)
  }
  // Both halves of the nose or tail.
  pair(f: Skin, color: number, e: number, points: Pt[]) {
    this.patch(f, color, e, points)
    this.patch(f, color, e, flip(points))
  }
  // Both doors, with points given as distance along the car.
  doors(color: number, e: number, points: Pt[], upper = false) {
    for (const s of sides) this.patch(upper ? this.cabin(s) : this.side(s), color, e, s > 0 ? points : flip(points))
  }
  bar(color: number, e: number, x: number, y: number, w: number, h: number, upper = false) {
    this.doors(color, e, box(x, y, w, h), upper)
  }
  roof(color: number, e: number, x0: number, x1: number, z0: number, z1: number) {
    const p = (x: number, z: number): P => [x, at(this.cab.roof, x) + e, z]
    this.face(color, p(x0, z1), p(x1, z1), p(x1, z0), p(x0, z0))
  }
}
const box = (x: number, y: number, w: number, h: number): Pt[] => [
  [x - w / 2, y - h / 2],
  [x + w / 2, y - h / 2],
  [x + w / 2, y + h / 2],
  [x - w / 2, y + h / 2],
]
const disc = (x: number, y: number, r: number, n: number): Pt[] =>
  Array.from({ length: n }, (_, i): Pt => [x + r * cos((2 * PI * i) / n), y + r * sin((2 * PI * i) / n)])

function hull(b: Coach, [base, light, shade]: number[], far: boolean) {
  const last = b.stations.length - 1
  const rows = far ? [0, 2, 3, 4] : [0, 1, 2, 3, 4]
  const tint = far ? [base, light, light] : [trim, base, light, light]
  const ring = (i: number) =>
    rows.map((j) => {
      const y = b.levels(i)[j]
      return [...b.skin(i, y), y]
    })
  for (let i = 0; i <= last; i++) {
    const a = ring(i),
      c = i < last ? ring(i + 1) : a
    for (let j = 0; j < rows.length - 1; j++) {
      const [x, z, y] = a[j],
        [X, Z, Y] = a[j + 1],
        [u, w, v] = c[j],
        [U, W, V] = c[j + 1]
      if (i < last) {
        b.face(tint[j], [x, y, z], [u, v, w], [U, V, W], [X, Y, Z])
        b.face(tint[j], [u, v, -w], [x, y, -z], [X, Y, -Z], [U, V, -W])
      }
      if (i === 0) b.face(tint[j], [x, y, -z], [x, y, z], [X, Y, Z], [X, Y, -Z])
      if (i === last) b.face(tint[j], [x, y, z], [x, y, -z], [X, Y, -Z], [X, Y, Z])
    }
    if (i === last) break
    const [x, z, y] = a[rows.length - 1],
      [X, Z, Y] = c[rows.length - 1]
    b.face(light, [x, y, z], [X, Y, Z], [X, Y, -Z], [x, y, -z])
    if (!far) {
      const [x, z, y] = a[0],
        [X, Z, Y] = c[0]
      b.face(shade, [x, y, -z], [X, Y, -Z], [X, Y, Z], [x, y, z])
    }
  }
}

function cabin(b: Coach, [base, light]: number[], far: boolean) {
  const { roof, far: keep } = b.cab
  const line = far ? keep.map((i) => roof[i]) : roof
  const drop = far ? 0 : 0.045,
    inset = far ? 0 : 0.07
  for (const s of sides) {
    const rim = line.map(([x, y]): Pt => [x, y - drop])
    // The outline runs tail to nose over the roof, so it starts clockwise.
    b.patch(b.cabin(s), base, 0, s > 0 ? rim.reverse() : flip(rim.reverse()))
  }
  for (let i = 1; i < line.length; i++) {
    const [x, y] = line[i - 1],
      [X, Y] = line[i],
      z = b.cabin(1)(0, y - drop)[2],
      Z = b.cabin(1)(0, Y - drop)[2]
    const color = i === 1 || i === line.length - 1 ? glass : light
    b.face(
      color,
      [x, y, z - inset],
      [X, Y, Z - inset],
      [X, Y, inset - Z],
      [x, y, inset - z],
    )
    if (far) continue
    b.face(light, [x, y - drop, z], [X, Y - drop, Z], [X, Y, Z - inset], [x, y, z - inset])
    b.face(light, [X, Y - drop, -Z], [x, y - drop, -z], [x, y, inset - z], [X, Y, inset - Z])
  }
}

// A sloping windscreen or tailgate, facing nose (1) or tail (-1). v runs
// from the visible foot of the glass (0) to its top edge (1).
function pane(b: Coach, s: number): Face {
  const { roof } = b.cab
  const [low, high] = s > 0 ? [roof.at(-1)!, roof.at(-2)!] : [roof[0], roof[1]]
  const slope = hypot(high[0] - low[0], high[1] - low[1]),
    nx = (high[1] - low[1]) / slope,
    ny = abs(high[0] - low[0]) / slope
  const sill = s > 0 ? 0.13 : 0.1
  return (u, v, e = 0) => {
    const t = sill + v * (1 - sill)
    return [
      low[0] + (high[0] - low[0]) * t + s * nx * e,
      low[1] + (high[1] - low[1]) * t + ny * e,
      -s * u,
    ]
  }
}
function glazing(b: Coach, hired: boolean) {
  const { windows, seams } = b.cab
  for (const quad of windows) {
    b.doors(ink, 0.004, grow(quad, 0.028), true)
    b.doors(glass, 0.008, quad, true)
    // One slanted streak per window, always inside its own outline.
    const [a, c, d, f] = quad
    const mix = (p: Pt, q: Pt, t: number): Pt => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]
    b.doors(sky, 0.012, [mix(a, c, 0.3), mix(a, c, 0.66), mix(f, d, 0.56), mix(f, d, 0.1)], true)
    b.doors(shine, 0.016, [mix(a, c, 0.38), mix(a, c, 0.48), mix(f, d, 0.32), mix(f, d, 0.2)], true)
  }
  const wind = pane(b, 1),
    back = pane(b, -1)
  for (const f of [wind, back]) {
    b.patch(f, ink, 0.004, [[-0.68, 0.02], [0.68, 0.02], [0.68, 0.1], [-0.68, 0.1]])
    b.patch(f, sky, 0.009, [[-0.14, 0.1], [0.22, 0.1], [0, 0.95], [-0.36, 0.95]])
    b.patch(f, shine, 0.013, [[0, 0.1], [0.08, 0.1], [-0.14, 0.95], [-0.22, 0.95]])
  }
  // Uncle drives on the right. His passengers get the other headrests.
  const seat = (f: Face, u: number, tint: number) => {
    b.patch(f, tint, 0.006, [[u - 0.16, 0.1], [u + 0.16, 0.1], [u + 0.12, 0.42], [u - 0.12, 0.42]])
    b.patch(f, tint, 0.007, [[u - 0.08, 0.42], [u + 0.08, 0.42], [u + 0.09, 0.74], [u - 0.09, 0.74]])
  }
  seat(wind, -0.37, ink)
  seat(wind, 0.37, trim)
  for (const u of [-0.37, 0.37]) seat(back, u, trim)
  b.patch(wind, hired ? busy : free, 0.017, [[0.4, 0.12], [0.62, 0.12], [0.62, 0.22], [0.4, 0.22]])
  b.patch(wind, ink, 0.018, [[-0.09, 0.86], [0.09, 0.86], [0.07, 0.97], [-0.07, 0.97]])
  for (const u of [-0.44, 0.16]) b.stroke(wind, ink, u, 0.06, u + 0.46, 0.14, 0.022, 0.02)
  for (const x of seams) {
    b.bar(trim, 0.004, x, 0.6, 0.014, 0.52)
  }
  for (const x of seams.slice(0, 2)) {
    b.bar(trim, 0.007, x + 0.14, 0.79, 0.21, 0.052)
    b.bar(chrome, 0.012, x + 0.14, 0.797, 0.17, 0.024)
  }
}
// Move each corner away from the window centre for its rubber surround.
function grow(points: Pt[], d: number): Pt[] {
  const x = points.reduce((n, p) => n + p[0], 0) / points.length,
    y = points.reduce((n, p) => n + p[1], 0) / points.length
  return points.map(([u, v]) => [u + Math.sign(u - x) * d, v + Math.sign(v - y) * d])
}

function wheels(b: Coach, style: number) {
  const n = 14,
    r = radius
  for (const s of sides)
    for (const x of axles) {
      const point = (a: number, rad: number, e: number): P => [
        x + s * rad * cos(a),
        r + rad * sin(a),
        s * (halfWidth + e),
      ]
      const ring = (rad: number, e: number, count = n) =>
        Array.from({ length: count }, (_, i) => point(-PI / 2 + (2 * PI * i) / count, rad, e))
      // The arch is a dark opening with a rolled body-colour edge.
      for (let i = 0; i < 8; i++) {
        const a = (-0.04 + (1.08 * i) / 8) * PI,
          c = (-0.04 + (1.08 * (i + 1)) / 8) * PI
        b.face(ink, point(a, r * 0.8, 0.003), point(a, r + 0.055, 0.003), point(c, r + 0.055, 0.003), point(c, r * 0.8, 0.003))
        b.face(
          [trim, trim, blues[style][2], trim][style],
          point(a, r + 0.055, 0.005),
          point(a, r + 0.085, 0.005),
          point(c, r + 0.085, 0.005),
          point(c, r + 0.055, 0.005),
        )
      }
      const outer = ring(r, 0.02),
        bead = ring(r * 0.73, 0.03),
        lip = ring(r * 0.64, 0.026)
      b.connect(outer, ring(r, -0.2), tyre)
      b.connect(bead, outer, wall)
      b.connect(lip, bead, chrome)
      b.face(style === 1 || style === 3 ? chrome : ink, ...lip)
      const radial = (color: number, a: number, r0: number, w0: number, r1: number, w1: number, e: number) => {
        const p = (rad: number, w: number): P => [
          x + s * r * (cos(a) * rad - sin(a) * w),
          r + r * (sin(a) * rad + cos(a) * w),
          s * (halfWidth + e),
        ]
        b.face(color, p(r0, -w0), p(r1, -w1), p(r1, w1), p(r0, w0))
      }
      const count = [5, 8, 10, 3][style]
      for (let i = 0; i < count; i++) {
        const a = PI / 2 + (2 * PI * i) / count
        if (style === 0) radial(chrome, a, 0.1, 0.09, 0.64, 0.2, 0.03)
        if (style === 1) radial(trim, a, 0.42, 0.045, 0.56, 0.06, 0.032)
        if (style === 2) radial(chrome, a + (i % 2 ? -0.12 : 0.12), 0.1, 0.04, 0.65, 0.045, 0.03)
        if (style === 3) radial(ink, a, 0.27, 0.05, 0.6, 0.17, 0.032)
      }
      b.face([steel, steel, trim, blues[3][0]][style], ...ring(r * 0.19, 0.036, 6))
      // A dirt flap behind each tyre keeps the arch from looking pasted on.
      b.patch(b.flat(s), trim, 0.004, box(s * (x - 0.4), 0.27, 0.07, 0.14))
    }
}

// A little thorn, the fleet's own badge. No maker's mark.
const thorn = (y: number, r: number): Pt[] => [
  [-r, y - r * 0.55],
  [r, y - r * 0.55],
  [0, y + r],
]
function nose(b: Coach, style: number) {
  const f = b.end(1),
    c = b.corner(1)
  b.patch(f, trim, 0.004, box(0, 0.3, 1.3, 0.09))
  if (style === 0) {
    // Smooth hybrid mask. A slim band joins two thin, hooked lamps.
    b.patch(f, ink, 0.006, [[-0.64, 0.57], [0.64, 0.57], [0.68, 0.67], [-0.68, 0.67]])
    b.patch(f, steel, 0.01, box(0, 0.655, 0.74, 0.014))
    b.patch(f, ink, 0.008, [[-0.36, 0.28], [0.36, 0.28], [0.5, 0.41], [-0.5, 0.41]])
    for (const y of [0.31, 0.345, 0.38]) b.patch(f, steel, 0.012, box(0, y, 0.72 + (y - 0.31) * 1.8, 0.01))
    b.pair(f, white, 0.012, [[0.4, 0.6], [0.67, 0.6], [0.67, 0.66], [0.36, 0.64]])
    b.pair(c, ink, 0.006, [[0.001, 0.57], [0.17, 0.6], [0.19, 0.7], [0.001, 0.67]])
    b.pair(c, white, 0.012, [[0.001, 0.6], [0.13, 0.62], [0.16, 0.685], [0.001, 0.66]])
    b.pair(f, white, 0.012, [[0.56, 0.42], [0.61, 0.42], [0.67, 0.55], [0.63, 0.55]])
  } else if (style === 1) {
    // Six-sided chrome grille and big almond headlamps.
    const hex = (w: number, h: number): Pt[] => [
      [-w, 0.55],
      [-w * 0.74, 0.55 - h],
      [w * 0.74, 0.55 - h],
      [w, 0.55],
      [w * 0.8, 0.55 + h * 0.75],
      [-w * 0.8, 0.55 + h * 0.75],
    ]
    b.patch(f, chrome, 0.006, hex(0.4, 0.17))
    b.patch(f, ink, 0.01, hex(0.36, 0.145))
    for (const y of [0.6, 0.64]) b.patch(f, chrome, 0.014, box(0, y, 0.58, 0.014))
    b.pair(f, ink, 0.006, [[0.42, 0.55], [0.67, 0.53], [0.67, 0.71], [0.44, 0.66]])
    b.pair(f, white, 0.011, [[0.45, 0.57], [0.67, 0.55], [0.67, 0.695], [0.46, 0.645]])
    b.pair(f, warm, 0.016, disc(0.57, 0.615, 0.047, 7))
    b.pair(c, white, 0.011, [[0.001, 0.55], [0.1, 0.58], [0.15, 0.7], [0.001, 0.695]])
    b.pair(c, amber, 0.015, [[0.1, 0.58], [0.14, 0.6], [0.19, 0.71], [0.15, 0.7]])
    b.pair(f, white, 0.012, disc(0.54, 0.37, 0.04, 6))
  } else if (style === 2) {
    // Wide honeycomb grille between square twin-projector lamps.
    b.patch(f, ink, 0.006, [[-0.38, 0.5], [0.38, 0.5], [0.42, 0.68], [-0.42, 0.68]])
    b.patch(f, chrome, 0.011, box(0, 0.69, 0.84, 0.018))
    for (let j = 0; j < 2; j++)
      for (let i = -3 + j; i <= 3; i++)
        b.patch(f, steel, 0.011, disc(i * 0.1 - j * 0.05, 0.545 + j * 0.075, 0.032, 6))
    b.pair(f, ink, 0.006, [[0.42, 0.54], [0.67, 0.54], [0.67, 0.7], [0.44, 0.7]])
    for (const u of [0.5, 0.605]) b.pair(f, white, 0.012, disc(u, 0.61, 0.043, 7))
    b.pair(c, white, 0.01, [[0.001, 0.55], [0.13, 0.57], [0.15, 0.7], [0.001, 0.7]])
    b.pair(c, amber, 0.014, [[0.03, 0.56], [0.12, 0.575], [0.125, 0.605], [0.03, 0.595]])
    b.patch(f, ink, 0.008, [[-0.52, 0.29], [0.52, 0.29], [0.46, 0.37], [-0.46, 0.37]])
  } else {
    // Electric. A blank body-colour face under a full-width light.
    b.patch(f, white, 0.01, box(0, 0.755, 1.36, 0.022))
    b.pair(c, white, 0.01, [[0.001, 0.744], [0.18, 0.75], [0.18, 0.772], [0.001, 0.766]])
    b.pair(f, ink, 0.006, [[0.48, 0.52], [0.66, 0.52], [0.66, 0.72], [0.48, 0.72]])
    for (const y of [0.575, 0.665]) b.pair(f, white, 0.012, box(0.57, y, 0.12, 0.058))
    b.patch(f, blues[3][2], 0.006, box(-0.3, 0.62, 0.2, 0.17))
    b.patch(f, blues[3][1], 0.01, box(-0.3, 0.62, 0.17, 0.14))
    b.patch(f, ink, 0.008, [[-0.44, 0.29], [0.44, 0.29], [0.36, 0.34], [-0.36, 0.34]])
    b.pair(f, leaf, 0.012, box(0.53, 0.315, 0.13, 0.024))
  }
  b.patch(f, yellow, 0.018, thorn([0.61, 0.6, 0.6, 0.65][style], 0.042))
  plate(b, (u, y, e = 0) => f(u, y, 0.02 + e * 3), b.cab.plate, 0.45, 0.48)
}

function tail(b: Coach, style: number) {
  const f = b.end(-1),
    c = b.corner(-1)
  b.patch(f, trim, 0.004, box(0, 0.31, 1.36, 0.1))
  b.pair(f, rose, 0.01, box(0.56, 0.345, 0.16, 0.03))
  b.patch(f, ink, 0.007, box(0, 0.635, 0.62, 0.03))
  if (style === 0) {
    // A single red line with two falling hooks.
    b.patch(f, rose, 0.01, box(0, 0.86, 1.42, 0.04))
    b.pair(f, rose, 0.01, [[0.63, 0.62], [0.69, 0.62], [0.7, 0.85], [0.62, 0.85]])
    b.pair(c, rose, 0.01, [[0.001, 0.78], [0.18, 0.8], [0.18, 0.88], [0.001, 0.88]])
    b.pair(f, white, 0.012, box(0.55, 0.8, 0.1, 0.035))
  } else if (style === 1) {
    b.pair(f, wine, 0.008, [[0.38, 0.64], [0.7, 0.62], [0.7, 0.83], [0.44, 0.81]])
    b.pair(f, rose, 0.013, [[0.46, 0.74], [0.69, 0.73], [0.69, 0.81], [0.48, 0.79]])
    b.pair(f, amber, 0.013, box(0.62, 0.685, 0.13, 0.05))
    b.pair(f, white, 0.013, box(0.48, 0.685, 0.1, 0.05))
    b.pair(c, rose, 0.01, [[0.001, 0.63], [0.14, 0.66], [0.2, 0.82], [0.001, 0.83]])
    b.patch(f, chrome, 0.012, box(0, 0.82, 0.78, 0.022))
  } else if (style === 2) {
    // Upright lamps leave the estate's loading hatch clear.
    b.pair(f, wine, 0.008, [[0.55, 0.52], [0.7, 0.52], [0.7, 0.88], [0.58, 0.88]])
    b.pair(f, rose, 0.013, [[0.585, 0.72], [0.69, 0.72], [0.69, 0.865], [0.595, 0.865]])
    b.pair(f, amber, 0.013, box(0.635, 0.66, 0.1, 0.06))
    b.pair(f, white, 0.013, box(0.635, 0.57, 0.1, 0.06))
    b.pair(c, rose, 0.01, [[0.001, 0.54], [0.1, 0.56], [0.12, 0.86], [0.001, 0.88]])
  } else {
    b.patch(f, ink, 0.007, box(0, 0.84, 1.42, 0.1))
    b.patch(f, rose, 0.012, box(0, 0.855, 1.36, 0.026))
    for (const u of [0.42, 0.52, 0.62]) b.pair(f, rose, 0.012, box(u, 0.82, 0.06, 0.03))
    b.pair(c, rose, 0.01, [[0.001, 0.8], [0.16, 0.82], [0.18, 0.88], [0.001, 0.88]])
  }
  b.patch(f, yellow, 0.016, thorn(style === 3 ? 0.73 : 0.755, 0.036))
  plate(b, (u, y, e = 0) => f(u, y, 0.012 + e * 3), b.cab.plate, 0.5, 0.48, true)
}

// Invented markings. A yellow waistline ties the four together and each
// body has a second mark on its doors, repeated where you see its roof.
function livery(b: Coach, style: number, far: boolean) {
  const e = far ? 0.02 : 0.009
  if (style === 0) {
    // One wave rising from the front wheel to the tail.
    b.doors(yellow, e, [[-0.86, 0.5], [0.9, 0.4], [0.9, 0.42], [-0.86, 0.61]])
    b.doors(yellow, e, [[-1.2, 0.74], [-0.86, 0.5], [-0.86, 0.61], [-1.2, 0.83]])
    b.doors(yellow, e, [[-1.88, 0.77], [-1.2, 0.74], [-1.2, 0.83], [-1.88, 0.9]])
    if (!far) b.doors(white, 0.012, [[-0.86, 0.64], [0.3, 0.5], [0.3, 0.515], [-0.86, 0.67]])
    for (const z of [-0.24, 0.24]) {
      b.roof(yellow, e, -1.26, -0.55, z - 0.06, z + 0.06)
      if (!far) b.roof(yellow, e, -0.55, 0.2, z - 0.06, z + 0.06)
    }
  } else if (style === 1) {
    // Chequers along the doors and the back of the roof.
    if (far) b.bar(yellow, e, 0, 0.665, 1.94, 0.12)
    else
      for (let i = 0; i < 16; i++)
        for (let j = 0; j < 2; j++)
          b.bar((i + j) % 2 ? white : yellow, e, -0.915 + i * 0.122, 0.635 + j * 0.06, 0.122, 0.06)
    const n = far ? 4 : 8,
      w = 1.04 / n
    for (let i = 0; i < n; i++)
      b.roof(i % 2 ? white : yellow, e, -0.7, -0.54, -0.52 + i * w, -0.52 + (i + 1) * w)
  } else if (style === 2) {
    // Kueh lapis layers leaning over the back wheel.
    const tint = [yellow, white, coral, yellow]
    for (let i = 0; i < (far ? 2 : 4); i++) {
      const w = far ? 0.2 : 0.1,
        x = -0.98 + i * w
      b.doors(tint[i], e, [[x, 0.37], [x + w, 0.37], [x + w + 0.2, 0.86], [x + 0.2, 0.86]])
    }
    if (!far) b.bar(yellow, e, 0.32, 0.4, 1.02, 0.045)
    for (let i = 0; i < (far ? 1 : 3); i++) b.roof(tint[i], e, -1.7 + i * 0.13, -1.57 + i * 0.13, -0.5, 0.5)
  } else {
    // A leaf with a lightning bolt for its vein.
    b.doors(leaf, e, [[-0.86, 0.42], [-0.45, 0.4], [-0.2, 0.55], [-0.13, 0.78], [-0.5, 0.76], [-0.79, 0.62]])
    if (!far) {
      b.doors(blues[3][2], 0.013, [[-0.72, 0.46], [-0.42, 0.55], [-0.5, 0.61]])
      b.doors(blues[3][2], 0.013, [[-0.52, 0.55], [-0.24, 0.72], [-0.44, 0.63]])
    }
    b.bar(yellow, e, 0, 0.365, 1.9, 0.045)
    // Dark sunroof with a bright edge, unlike the painted roofs.
    b.roof(leaf, e, -1.78, 0.3, -0.52, 0.52)
    b.roof(ink, e + (far ? 0.02 : 0.004), -1.7, 0.22, -0.46, 0.46)
  }
}
function lettering(b: Coach, style: number) {
  for (const s of sides)
    if (style === 3) b.text(b.side(s), white, 'EV TAXI', 0.67 * s, 0.62, 0.8, 0.13, 0.012)
    else b.text(b.side(s), white, 'TAXI', [0.6, 0.6, 0.55][style] * s, [0.63, 0.49, 0.62][style], 0.62, 0.14, 0.012)
}

function lamp(b: Coach, hired: boolean, height: number, far: boolean) {
  const [x0, x1, h] = b.cab.sign
  const low = at(b.cab.roof, (x0 + x1) / 2)
  const top = Math.max(low + h, height),
    lit = hired ? busy : free
  const w = 0.5,
    foot = low + (far ? 0 : 0.03),
    slope = 0.03
  if (!far) b.box(trim, (x0 + x1) / 2, low + 0.015, 0, x1 - x0 + 0.06, 0.03, 0.86)
  const ring = (y: number, d: number, z: number): P[] => [
    [x1 - d, y, z],
    [x1 - d, y, -z],
    [x0 + d, y, -z],
    [x0 + d, y, z],
  ]
  const lower = ring(foot, 0, w),
    upper = ring(top, slope, w - 0.02)
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4
    b.face(i % 2 ? yellow : ink, lower[i], lower[j], upper[j], upper[i])
  }
  // Lit from above as well, where a larger player looks for a free cab.
  b.face(lit, ...upper)
  const middle = (foot + top) / 2,
    size = top - foot
  for (const s of sides) {
    const f: Face = (u, y, e = 0) => {
      const x = (s > 0 ? x1 : x0) - (s * slope * (y - foot)) / size
      return [x + s * e, y, -s * u]
    }
    if (far) b.patch(f, lit, 0.02, box(0, middle, 0.86, size * 0.6))
    else b.text(f, lit, hired ? 'HIRED' : 'TAXI', 0, middle, 0.9, size * 0.68, 0.006)
  }
}

function fittings(b: Coach, [base]: number[], style: number) {
  const x = style === 3 ? 1.18 : 0.86,
    y = style === 3 ? 1.06 : 1.01
  for (const s of sides) {
    b.box(ink, x, y - 0.045, s * 0.86, 0.06, 0.035, 0.16)
    b.box(style % 2 ? ink : base, x, y + 0.01, s * 0.95, 0.12, 0.12, 0.15)
    b.patch((u, v, e = 0) => [x - 0.06 - e, v, u + s * 0.95], chrome, 0.004, box(0, y + 0.01, 0.12, 0.085))
  }
  if (style === 2)
    for (const s of sides) {
      b.box(chrome, -0.8, 1.462, s * 0.55, 1.72, 0.022, 0.035)
      for (const u of [-1.6, 0]) b.box(chrome, u, 1.435, s * 0.55, 0.07, 0.05, 0.035)
    }
  if (style === 1) {
    // Boot shut line and a stubby aerial.
    b.stroke((u, v, e = 0) => [v, at(b.cab.deck, v) + e, -u], trim, -0.64, -2.02, 0.64, -2.02, 0.016, 0.004)
    b.tube([-1, 1.35, 0], [-1.16, 1.5, 0], 0.012, ink, 4)
  }
}

// Follows the shoulder and stops where the bonnet starts to fall.
function waistline(b: Coach) {
  const [, rear, cowl] = b.cab.deck
  const points: Pt[] = [[-1.86, at(b.cab.deck, -1.86)], rear, cowl]
  for (let i = 1; i < 3; i++) {
    const [x, y] = points[i - 1],
      [X, Y] = points[i]
    b.doors(yellow, 0.007, [[x, y - 0.06], [X, Y - 0.06], [X, Y - 0.03], [x, y - 0.03]])
  }
}

// Rank codes 10–21 belong to taxi-ranks. Every third is a blue cab and 16
// upwards is hired. The other two rank bodies stay with that feature.
const rankPlates = ['SHD3826K', 'SHD4928T']
export const isBlueCab = (trim: number) => trim < 10 || (trim - 10) % 3 === 0
export function blueCab(trim: number, far = false): BufferGeometry {
  const ranked = trim >= 10
  const bank = ((trim - 10) / 3) % 2
  const style = ranked ? bank * 3 : trim % cabs.length
  const hired = trim >= 16
  const b = new Coach(ranked ? { ...cabs[style], plate: rankPlates[bank] } : cabs[style], far)
  const paint = blues[style]
  hull(b, paint, far)
  cabin(b, paint, far)
  livery(b, style, far)
  // A waiting cab's display stands taller, to the height its rank declares.
  lamp(b, hired, ranked ? 1.76 : 0, far)
  if (far) distant(b, style)
  else {
    waistline(b)
    glazing(b, hired)
    wheels(b, style)
    nose(b, style)
    tail(b, style)
    lettering(b, style)
    fittings(b, paint, style)
  }
  const mesh = b.geo().scale(1 / length, 1 / length, 1 / length)
  mesh.userData.closed = true
  return mesh
}

// Everything still visible beyond 45 m, on the same outline: one dark
// window band, round tyres, lamps, the door mark and the lit display.
function distant(b: Coach, style: number) {
  const { windows } = b.cab
  const [front] = windows,
    rear = windows[2]
  b.doors(glass, 0.02, [rear[0], front[1], front[2], rear[3]], true)
  for (const s of sides)
    for (const x of axles) {
      b.patch(b.flat(s), tyre, 0.02, disc(s * x, radius, radius, 6))
      b.patch(b.flat(s), chrome, 0.04, box(s * x, radius, 0.3, 0.3))
    }
  const lamps = [
    [0.6, 0.64, 0.16, 0.07],
    [0.55, 0.62, 0.26, 0.14],
    [0.55, 0.62, 0.24, 0.13],
    [0.57, 0.62, 0.16, 0.2],
  ][style]
  if (style === 0) b.patch(b.end(1), ink, 0.02, box(0, 0.62, 1.34, 0.1))
  b.pair(b.end(1), white, 0.04, box(lamps[0], lamps[1], lamps[2], lamps[3]))
  if (style === 1 || style === 2) b.patch(b.end(1), ink, 0.02, box(0, 0.58, 0.66, 0.2))
  if (style % 3 === 0) b.patch(b.end(-1), rose, 0.02, box(0, 0.86, 1.42, 0.06))
  else b.pair(b.end(-1), rose, 0.02, box(0.6, 0.73, 0.2, style === 1 ? 0.16 : 0.32))
}
