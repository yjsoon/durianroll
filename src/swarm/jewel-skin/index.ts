/**
 * Original miniatures of Jewel and the control tower, in metres, +x east,
 * +z south. Dimensions and sources are in tools/swarm/jewel-skin/README.md.
 */
import { airportAngle } from '../../changi'
import type { Pt } from '../../geo'
import type { Batch } from '../../landmarks'

type V = [number, number, number]
const { cos, sin, PI, hypot, abs, max, min, atan2 } = Math
const TAU = PI * 2
const white = 0xfffdf3,
  pearl = 0xdcebea,
  steel = 0xb9cfd6,
  slate = 0x39516a,
  navy = 0x234566
const c = cos(airportAngle),
  s = sin(airportAngle)

// Plan of the shell on the airport grid. The ellipse shrinks towards the
// Rain Vortex, which stays at the landmark's origin beside the Skytrain.
const centre: Pt = [-10, 9],
  semi: Pt = [105, 78],
  oculus = 6
const turn = (u: number, v: number): Pt => [c * u - s * v, s * u + c * v]
function at(a: number, q: number, y: number, out = 0): V {
  const [x, z] = turn(
    centre[0] * q + (oculus + (semi[0] - oculus) * q + out) * cos(a),
    centre[1] * q + (oculus + (semi[1] - oculus) * q + out) * sin(a),
  )
  return [x, y, z]
}
/** Ground contact, relative to the landmark. Shared by physics and paths. */
export const jewelBase: Pt[] = Array.from({ length: 32 }, (_, i) => {
  const [x, , z] = at((TAU * i) / 32, 1, 0, 0.6)
  return [x, z]
})
export const towerPlan = { shaft: 3.55, deck: 12.6, soffit: 56, top: 81 }

// Rim to oculus: plan fraction, height, panels round, member width. Halving
// the panels keeps them a similar size as the rings close in on the water.
const rows: [number, number, number, number][] = [
  [0.985, 0, 64, 0.5],
  [0.996, 5.5, 64, 0.5],
  [1, 11, 64, 0.5],
  [0.992, 16.5, 64, 0.5],
  [0.955, 22, 64, 0.54],
  [0.885, 27.4, 64, 0.52],
  [0.785, 32, 64, 0.48],
  [0.665, 35.3, 64, 0.44],
  [0.535, 36.9, 64, 0.4],
  [0.415, 36.7, 32, 0.38],
  [0.305, 34.8, 32, 0.34],
  [0.205, 31.7, 32, 0.3],
  [0.12, 28.4, 16, 0.26],
  [0.05, 26.2, 16, 0.22],
  [0, 25, 16, 0.2],
]
// The outer face only, where each height has one plan fraction.
function rim(y: number) {
  let j = 1
  while (j < 6 && rows[j][1] < y) j++
  const [q, h] = rows[j - 1],
    [r, k] = rows[j]
  return q + ((r - q) * (y - h)) / (k - h)
}
const face = (a: number, y: number, out = 0) => at(a, rim(y), y, out)

// Four gateway gardens, one on each axis. 1 at the middle, 0 at the jamb.
const reach = 17
function gateway(a: number) {
  const n = Math.round(a / (PI / 2)),
    span = reach / semi[(n + 1) & 1]
  return max(0, 1 - ((a - (n * PI) / 2) / span) ** 2)
}
const beam = (a: number) => 22 + 6.5 * gateway(a)

const roof = [0x3fa9cf, 0x5cc3de, 0x84dce8, 0xc4f8f6],
  lower = [0x2b8fc0, 0x45a8d0, 0x68c2dd, 0x98e0ea],
  clear = 0x86dcd8,
  shop = 0xffedbd
const sun: V = [-0.42, 0.88, -0.22]

/** One solid batch and one glass batch. A reduced version rides on the pile. */
export function jewelSkin(b: Batch, glass = b, pocket = false) {
  shell(b, glass, pocket)
  water(b, pocket)
  if (pocket) {
    b.skin(ellipse(24, 0.94, 0), ellipse(24, 0.94, 20), [slate, 0x2f7f76])
    b.skin(ellipse(24, 0.94, 20), ellipse(24, 0.3, 21), 0x4fae57)
    return
  }
  frontage(b)
  garden(b)
}

function ellipse(n: number, q: number, y: number, out = 0) {
  return Array.from({ length: n }, (_, i) => at((TAU * i) / n, q, y, out))
}

function shell(b: Batch, glass: Batch, pocket: boolean) {
  const plan = pocket ? rows.filter((_, j) => j % 2 === 0) : rows
  const count = (j: number) => plan[j][2] / (pocket ? 2 : 1)
  // Members sit proud of the glass, measured from the middle of the tube.
  const member = (p: V, q: V, a: number, w: number, ridge: boolean) => {
    const core = at(a, 0.54, 13)
    const n = p.map((v, i) => (v + q[i]) / 2 - core[i])
    const d = q.map((v, i) => v - p[i])
    const k = 1 / hypot(...n)
    const t = [d[1] * n[2] - d[2] * n[1], d[2] * n[0] - d[0] * n[2], d[0] * n[1] - d[1] * n[0]]
    const l = w / 2 / hypot(...t)
    const move = (o: V, side: number, up: number) =>
      o.map((v, i) => v + t[i] * l * side + n[i] * k * up) as V
    if (!ridge) return b.quad(move(p, -1, 0.12), move(q, -1, 0.12), move(q, 1, 0.12), move(p, 1, 0.12), pearl)
    const e = move(p, 0, w * 0.7),
      f = move(q, 0, w * 0.7)
    b.quad(move(p, -1, 0.04), move(q, -1, 0.04), f, e, white)
    b.quad(e, f, move(q, 1, 0.04), move(p, 1, 0.04), white)
  }
  let start = 0
  for (let j = 0; j < plan.length; j++) {
    const n = count(j),
      [q, y, , width] = plan[j],
      w = pocket ? 1.7 : width
    const first = start
    const p = (k: number) => at(first + (TAU * k) / n, q, y)
    if (!pocket && j) for (let k = 0; k < n; k++) member(p(k), p(k + 1), first + (TAU * (k + 0.5)) / n, w * 0.8, false)
    if (j === plan.length - 1) break
    // Triangular panes. A ring with half the panels drops every other bias
    // line, so the pattern tapers instead of bunching up at the oculus.
    const m = count(j + 1),
      step = n / m,
      [r, h] = plan[j + 1]
    start += (TAU / n) * (step === 1 ? 0.5 : 1)
    const inner = start
    const o = (k: number) => at(inner + (TAU * k) / m, r, h)
    const pane = (d: V, e: V, f: V, a: number, tone: number) => {
      const x = [e[0] - d[0], e[1] - d[1], e[2] - d[2]],
        z = [f[0] - d[0], f[1] - d[1], f[2] - d[2]]
      const v = [x[1] * z[2] - x[2] * z[1], x[2] * z[0] - x[0] * z[2], x[0] * z[1] - x[1] * z[0]]
      const lit = (v[0] * sun[0] + v[1] * sun[1] + v[2] * sun[2]) / hypot(...v)
      const middle = (d[1] + e[1] + f[1]) / 3
      const outer = plan[j][0] > 0.8
      const wall = outer && middle < beam(a)
      const shade = min(3, max(0, Math.floor((wall ? 0.7 : 0.1) + lit * 1.9 + tone)))
      // Warm glass at street level, or the lit shops behind it turn olive.
      glass.tri(d, e, f, !wall ? roof[shade] : gateway(a) ? clear : j ? lower[shade] : shop)
    }
    for (let k = 0; k < m; k++) {
      const a = inner + (TAU * k) / m,
        tone = ((k * 7 + j * 5) % 5) * 0.32
      for (let i = 0; i < step; i++) pane(p(k * step + i), o(k), p(k * step + i + 1), a, tone)
      pane(p((k + 1) * step), o(k), o(k + 1), a + PI / m, 1.28 - tone)
      for (let i = 0; i <= step; i++) {
        // Every other line in each direction still makes diamonds when small.
        if (pocket && (k + (i ? j : 0)) % 2) continue
        member(p(k * step + i), o(k), a, w, true)
      }
    }
  }
}

// The terminal side: opaque floor bands, a ring beam that arches over the
// gateways, doors, and the two openings for the Skytrain.
function frontage(b: Batch) {
  const strip = (from: number, to: number, n: number, y: (a: number) => number, high: number, out: number, color: number) => {
    for (let k = 0; k < n; k++) {
      const a = from + ((to - from) * k) / n,
        d = from + ((to - from) * (k + 1)) / n
      const p = face(a, y(a), out),
        q = face(d, y(d), out),
        e = face(a, y(a) + high, out),
        f = face(d, y(d) + high, out)
      b.quad(p, e, f, q, color)
      b.quad(e, face(a, y(a) + high), face(d, y(d) + high), f, white)
    }
  }
  const kerb = ellipse(64, 0.985, 0.55, 0.9)
  b.skin(ellipse(64, 0.985, -1.5, 0.9), kerb, steel)
  b.skin(kerb, ellipse(64, 0.97, 0.55), pearl)
  strip(0, TAU, 96, (a) => beam(a) - 0.7, 1.4, 0.62, white)
  for (let i = 0; i < 4; i++) {
    const a = (i * PI) / 2,
      jamb = reach / semi[(i + 1) & 1],
      next = reach / semi[i & 1]
    for (const [y, high, color] of [
      [5, 0.8, pearl],
      [10.6, 0.8, pearl],
      [16.1, 0.8, pearl],
    ])
      strip(a + jamb, a + PI / 2 - next, 12, () => y, high, 0.3, color)
    // Jambs carry the arch to the pavement.
    for (const sign of [-1, 1]) {
      const g = a + sign * jamb
      for (let k = 0; k < 4; k++) b.rod(face(g, k * 5.4, 0.35), face(g, (k + 1) * 5.4, 0.35), 0.62, white, 4)
    }
    const [x, , z] = face(a, 0, -1.7),
      yaw = airportAngle + a + PI / 2
    const [ox, , oz] = face(a, 0, 1.3)
    b.box(x, 0, z, 23, 4.9, 0.5, navy, yaw)
    b.box(ox, 4.9, oz, 27, 0.6, 5.2, white, yaw)
    const tx = cos(yaw),
      tz = sin(yaw)
    const [fx, , fz] = face(a, 0, 0)
    for (let k = -3; k <= 3; k++) b.box(fx + tx * k * 3.8, 0, fz + tz * k * 3.8, 0.42, 4.9, 0.5, k ? pearl : 0xffbb37, yaw)
  }
  // Skytrain portals. The guideway follows v = −14 on the airport grid.
  for (const side of [-1, 1]) {
    const v = -14,
      u = centre[0] + side * (semi[0] * Math.sqrt(1 - ((v - centre[1]) / semi[1]) ** 2) - 0.6)
    const block = (dv: number, y: number, h: number, w: number, color = white, deep = 3.6) => {
      const [x, z] = turn(u, v + dv)
      b.box(x, y, z, deep, h, w, color, airportAngle)
    }
    // A dark mouth hides the lattice where the cars pass through it.
    block(0, 8.3, 7.2, 5.4, navy, 3)
    block(-3.1, 7.9, 7.6, 0.8)
    block(3.1, 7.9, 7.6, 0.8)
    block(0, 15.5, 0.9, 7)
    block(0, 7.4, 0.9, 7)
  }
}

// What shows through the glass: lit shopfronts, the canopy park on level 5,
// and planted terraces stepping down to the pool.
function garden(b: Batch) {
  const n = 48
  for (let k = 0; k < n; k++) {
    const a = (TAU * k) / n,
      d = (TAU * (k + 1)) / n
    if (gateway((a + d) / 2)) continue
    for (let y = 0; y < 4; y++) {
      const h = y * 5.5
      b.quad(at(a, 0.92, h), at(a, 0.92, h + 3.8), at(d, 0.92, h + 3.8), at(d, 0.92, h), y ? 0x86cbd6 : 0xffdf8f)
      b.quad(at(a, 0.92, h + 3.8), at(a, 0.92, h + 5.5), at(d, 0.92, h + 5.5), at(d, 0.92, h + 3.8), 0x4d9db8)
    }
  }
  const steps: [number, number][] = [
    [0.92, 22],
    [0.52, 21.4],
    [0.52, 16.5],
    [0.44, 16.5],
    [0.44, 11],
    [0.36, 11],
    [0.36, 5.5],
    [0.28, 5.5],
    [0.28, 0.4],
    [0.05, 0.3],
  ]
  for (let i = 1; i < steps.length; i++)
    b.skin(ellipse(32, ...steps[i - 1]), ellipse(32, ...steps[i]), i % 2 ? (i % 4 === 1 ? 0x3fa546 : 0x319440) : 0x176b4c)
  const greens = [0x23823c, 0x5fbf35, 0x12735a, 0xb4dd32]
  const tree = (a: number, q: number, y: number, r: number, k: number) => {
    const [x, , z] = at(a, q, y)
    // Leave the Skytrain a clear run through the building.
    if (y < 17 && abs(c * z - s * x + 14) < r + 3) return
    b.orb(x, y + r * 0.55, z, r, r * 0.72, r, greens[k % 4], 6, 3)
  }
  for (let k = 0; k < 24; k++) tree((TAU * (k + 0.3)) / 24, k % 2 ? 0.75 : 0.62, 22, k % 2 ? 5.2 : 6.6, (k * 3) >> 1)
  for (let k = 0; k < 18; k++) tree((TAU * k) / 18, 0.32 + 0.08 * (k % 3), 5.5 + 5.5 * (k % 3), 5 + (k % 2), k + 1)
  for (let i = 0; i < 4; i++)
    for (const k of [-1, 0, 1]) tree((i * PI) / 2 + (k * 10) / semi[(i + 1) & 1], 0.93, 5 + (k ? 0 : 5), k ? 4.4 : 5.6, i + k + 1)
  // Fourteen branching columns hold up the shell above the canopy park.
  for (let k = 0; k < 14; k++) {
    const a = (TAU * (k + 0.5)) / 14
    for (const [da, q] of [
      [-0.07, 0.62],
      [0.07, 0.62],
      [-0.07, 0.5],
      [0.07, 0.5],
    ])
      b.rod(at(a, 0.56, 21.4), at(a + da, q, 35.4), 0.42, white, 3)
  }
}

// Rain Vortex: a pale foam ring where it lands, then two depths of pool.
// The falling drops in Aerodrome expect a sleeve from 5.6 m to 8 m wide.
function water(b: Batch, pocket: boolean) {
  if (pocket) return b.drum(0, 0, 0, 7.6, 25, 0x7fe9f7, 10, 6)
  b.drum(0, 0, 0, 25, 0.6, 0x0796cf, 28)
  b.drum(0, 0.6, 0, 18, 0.14, 0x22cdf2, 24)
  b.drum(0, 0.74, 0, 10.6, 0.16, 0xf0ffff, 20)
  const ring = (r: number, y: number) =>
    Array.from({ length: 18 }, (_, i): V => [r * cos((TAU * i) / 18), y, r * sin((TAU * i) / 18)])
  const falls = [0x35c3ee, 0x8cecfb, 0x5ad8f5]
  b.skin(ring(7.9, 0.9), ring(6.1, 10), falls)
  b.skin(ring(6.1, 10), ring(5.6, 25), falls)
  b.skin(ring(5.6, 25), ring(6.2, 25.6), white)
}

/** The deck is 25.2 m across on a 7.1 m shaft, both from published figures. */
export function controlTowerSkin(b: Batch) {
  const { shaft, deck } = towerPlan
  const n = 16,
    flat = PI / n
  b.drum(0, -1, 0, 5.2, 1.6, steel, 8, 5.2, PI / 8)
  b.drum(0, 0.6, 0, 4.7, 4.4, slate, 8, 4.7, PI / 8)
  b.drum(0, 5, 0, 5, 0.6, white, 8, 5, PI / 8)
  b.drum(0, 0, 0, shaft, 53.6, white, 8, shaft, PI / 8)
  // One narrow recess on alternate faces keeps the shaft white at a distance.
  for (let i = 0; i < 4; i++) {
    const a = (i * PI) / 2,
      r = shaft * cos(PI / 8)
    b.box(cos(a) * r, 6.2, sin(a) * r, 0.12, 46.4, 0.62, 0x7fa3b8, a)
  }
  const levels: [number, number, number, number, number][] = [
    // y, lower radius, upper radius, height, colour
    [53.6, 3.55, 5.3, 2.8, pearl],
    [56.4, 5.3, 10.8, 3.2, pearl],
    [59.6, deck, deck, 1.3, white],
    [60.9, 10.9, 11.4, 2.7, navy],
    [63.6, 12.1, 12.1, 0.9, white],
    [64.5, 7.4, 7.4, 1.1, pearl],
    [65.6, 7.5, 8.7, 3.6, 0x2f7f9f],
    [69.2, 9.5, 9.2, 0.9, white],
    [70.1, 4.2, 4.2, 1.3, slate],
  ]
  for (const [y, r, t, h, color] of levels) b.drum(0, y, 0, r, h, color, n, t, flat)
  for (let i = 0; i < n; i++) {
    const a = flat + (i * TAU) / n
    const p = (r: number, y: number): V => [cos(a) * r, y, sin(a) * r]
    b.rod(p(3.6, 53.4), p(10.9, 59.7), 0.26, white, 3)
    b.rod(p(11, 60.9), p(11.5, 63.6), 0.17, pearl, 3)
    b.rod(p(7.6, 65.6), p(8.8, 69.2), 0.16, white, 3)
    const e = a + TAU / n
    b.rod(p(12.3, 62), [cos(e) * 12.3, 62, sin(e) * 12.3], 0.1, steel, 3)
    if (i % 2 === 0) b.rod(p(12.3, 60.9), p(12.3, 62), 0.1, steel, 3)
    if (i % 4 === 0) b.orb(...p(9, 70.4), 0.42, 0.5, 0.42, 0xff5143, 5, 3)
  }
  b.orb(0, 74.6, 0, 3.4, 3.4, 3.4, white, 14, 8)
  // Lightning rod and a whip aerial stand beside the radome.
  b.rod([5.6, 70, 0], [5.6, towerPlan.top, 0], 0.13, steel, 4)
  b.rod([-5.4, 70, 1.6], [-5.4, 77, 1.6], 0.1, steel, 4)
}
