import * as T from 'three'
import { Art, cream, gold, ink, white } from '../../art'
import { finish } from '../../row-palette'
import type { RowHouse } from '../../rows'

export type Fit = 'awning' | 'laundry' | 'blinds' | 'cages'
/** Street-line pose of one shopfront, relative to the origin of its mesh. */
export type Front = { x: number; z: number; w: number; c: number; s: number; yaw: number }
/** A vertex range that moves. Awnings wind towards the hinge, cloth swings. */
export type Moving = { kind: 'awning' | 'cloth'; from: number; to: number; y: number; q: number }

// Local metres: u along the front, y up, q towards the street from the
// building line. The row model puts its shop wall 2.28 m behind that line.
export const wallLine = -2.28
export const headroom = 2.1
const hinge = { y: 3.16, q: 0.24 }
export const awningReach = 1.02

type P3 = [u: number, y: number, q: number]
const rod = new T.CylinderGeometry(0.5, 0.5, 1, 6)
const pot = new T.CylinderGeometry(0.5, 0.34, 1, 7)
const bead = new T.OctahedronGeometry(0.5)
const bamboo = 0xe0ad5c,
  cane = 0xb67a35,
  leaf = 0x3f8b45

/** Small drawing kit. Everything at one front goes through `at`, so a piece
 * can only be placed relative to the surveyed wall it hangs from. */
class Kit {
  private tint = new T.Color()
  constructor(
    readonly a: Art,
    readonly f: Front,
  ) {}
  at([u, y, q]: P3): P3 {
    const { x, z, c, s } = this.f
    return [x + c * u + s * q, y, z - s * u + c * q]
  }
  box(t: number, u: number, y: number, q: number, w: number, h: number, d: number, roll = 0, tilt = 0) {
    this.a.box(t, ...this.at([u, y, q]), w, h, d, this.f.yaw, roll, tilt)
  }
  solid(g: T.BufferGeometry, t: number, u: number, y: number, q: number, w: number, h = w, d = w, roll = 0) {
    this.a.add(g, t, ...this.at([u, y, q]), w, h, d, this.f.yaw, roll)
  }
  /** A flat convex sheet, listed anticlockwise as seen from the street. */
  sheet(t: number, points: P3[]) {
    const { p, n, c, i } = this.a
    const first = p.length / 3
    const v = points.map((k) => new T.Vector3(...this.at(k)))
    const normal = v[1].clone().sub(v[0]).cross(v[2].clone().sub(v[0])).normalize()
    this.tint.setHex(t)
    for (const k of v) {
      p.push(k.x, k.y, k.z)
      n.push(normal.x, normal.y, normal.z)
      c.push(this.tint.r, this.tint.g, this.tint.b)
    }
    for (let k = 2; k < points.length; k++) i.push(first, first + k - 1, first + k)
  }
  rect(t: number, u: number, y: number, q: number, w: number, h: number) {
    this.sheet(t, [
      [u - w / 2, y - h / 2, q],
      [u + w / 2, y - h / 2, q],
      [u + w / 2, y + h / 2, q],
      [u - w / 2, y + h / 2, q],
    ])
  }
  /** A flat bar between two points in the plane of a wall. */
  line(t: number, u0: number, y0: number, u1: number, y1: number, q: number, w: number) {
    const l = Math.hypot(u1 - u0, y1 - y0)
    const a = ((y1 - y0) / l) * w * 0.5,
      b = ((u1 - u0) / l) * w * 0.5
    this.sheet(t, [
      [u0 + a, y0 - b, q],
      [u1 + a, y1 - b, q],
      [u1 - a, y1 + b, q],
      [u0 - a, y0 + b, q],
    ])
  }
}

// The painted fronts have a window either side of an off-centre door.
// Positions are fractions of the panel width, read from rows.webp.
const windows = { left: [-0.231, 0.312], right: [0.276, 0.258] } as const

/** Raised glazed tiles on the panel under each window. */
function dado(k: Kit, glaze: readonly number[]) {
  const q = wallLine + 0.02
  for (const [at, share] of Object.values(windows)) {
    const u = at * k.f.w,
      w = share * k.f.w
    k.rect(cream, u, 0.5, q, w, 0.58)
    k.box(glaze[0], u, 0.8, q, w + 0.04, 0.035, 0.03)
    k.box(glaze[0], u, 0.2, q, w + 0.04, 0.035, 0.03)
    const n = Math.max(3, Math.round(w / 0.27)),
      b = w / n
    for (let i = 0; i < n; i++)
      for (let j = 0; j < 2; j++) tile(k, u - w / 2 + (i + 0.5) * b, 0.365 + j * 0.27, b, 0.27, glaze, i + j)
  }
}

// Corner leaves join across four tiles into a flower. Two-tone diamonds
// alternate, so a run of tiles never reads as one repeated stamp.
function tile(k: Kit, u: number, y: number, w: number, h: number, glaze: readonly number[], turn: number) {
  const q = wallLine + 0.026
  const a = w * 0.48,
    b = h * 0.48
  for (const [i, j] of [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ]) {
    const corner: P3[] = [
      [u + i * a, y + j * b, q],
      [u + i * a * 0.36, y + j * b, q],
      [u + i * a, y + j * b * 0.36, q],
    ]
    k.sheet(glaze[0], i * j > 0 ? corner.reverse() : corner)
  }
  const diamond = (t: number, r: number, out: number) =>
    k.sheet(t, [
      [u, y - b * r, out],
      [u + a * r, y, out],
      [u, y + b * r, out],
      [u - a * r, y, out],
    ])
  diamond(glaze[1 + (turn % 2)], 0.62, q)
  diamond(turn % 2 ? cream : gold, 0.24, q + 0.004)
}

/** Three tiles laid flush in the floor at the shop door. */
function threshold(k: Kit, glaze: readonly number[]) {
  const y = 0.074,
    q = wallLine + 0.36,
    centre = 0.033 * k.f.w
  const flat = (t: number, u: number, w: number, d: number, lift = 0) =>
    k.a.ground(t, ...k.at([u, y + lift, q]), w, d, k.f.yaw)
  flat(glaze[0], centre, 1.02, 0.4)
  for (const i of [-1, 0, 1]) {
    const u = centre + i * 0.325
    flat(0xe3cfa8, u, 0.3, 0.32, 0.003)
    const [x, , z] = k.at([u, 0, q])
    k.a.ground(i ? glaze[0] : 0xc9573a, x, y + 0.006, z, 0.17, 0.17, k.f.yaw + Math.PI / 4)
  }
}

/** A steel sunrise grille, fitted on whichever window has no counter. */
function grille(k: Kit, side: 'left' | 'right', t: number) {
  const [at, share] = windows[side]
  const u = at * k.f.w,
    w = share * k.f.w - 0.1
  const lo = 0.92,
    hi = 2.42,
    q = wallLine + 0.03
  for (const y of [lo, hi]) k.box(t, u, y, q, w, 0.045, 0.035)
  for (const s of [-1, 1]) k.box(t, u + (s * w) / 2, (lo + hi) / 2, q, 0.045, hi - lo, 0.035)
  // The rays stop on a rectangle, so solve for the nearer of its two sides.
  const half = w / 2,
    sun = Math.min(0.34, half * 0.62)
  for (let i = 1; i < 8; i++) {
    const a = (i * Math.PI) / 8
    const l = Math.min(half / Math.max(0.001, Math.abs(Math.cos(a))), 1.1 / Math.sin(a))
    k.line(t, u + Math.cos(a) * sun, lo + Math.sin(a) * sun, u + Math.cos(a) * l, lo + Math.sin(a) * l, q, 0.026)
  }
  for (const r of [sun, sun * 0.55])
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 8,
        b = a + Math.PI / 8
      k.line(t, u + Math.cos(a) * r, lo + Math.sin(a) * r, u + Math.cos(b) * r, lo + Math.sin(b) * r, q, 0.032)
    }
  // Speed lines over the sun, like the balcony bands along the estate.
  for (const y of [2.04, 2.15, 2.26]) k.line(t, u - half, y, u + half, y, q, 0.03)
}

/** Channels, pull handle and padlock for a shop painted with its gate shut. */
function foldingGate(k: Kit, t: number) {
  const { w } = k.f,
    q = wallLine + 0.026
  for (const f of [-0.392, -0.127, 0.139, 0.392]) k.box(t, f * w, 1.6, q, 0.055, 2.5, 0.03)
  for (const y of [0.35, 2.85]) k.box(t, 0, y, q, w * 0.785, 0.05, 0.03)
  k.box(gold, 0.139 * w, 1.12, q + 0.03, 0.1, 0.11, 0.04)
  k.box(ink, 0.139 * w, 1.2, q + 0.03, 0.06, 0.07, 0.022)
  for (const s of [-1, 1]) k.box(white, 0.139 * w + s * 0.12, 1.12, q + 0.028, 0.035, 0.26, 0.03)
}

function letterbox(k: Kit, id: number, t: number) {
  // Opposite the little offering shelf in the row model.
  const u = (id % 2 ? -0.447 : 0.447) * k.f.w,
    q = wallLine + 0.045
  k.box(t, u, 1.29, q, 0.25, 0.32, 0.09)
  k.box(cream, u, 1.46, q + 0.004, 0.28, 0.035, 0.1)
  k.rect(ink, u, 1.36, q + 0.047, 0.18, 0.026)
  k.rect(white, u + 0.03, 1.385, q + 0.05, 0.11, 0.06)
  k.rect(gold, u, 1.22, q + 0.047, 0.045, 0.06)
}

function awning(k: Kit, tones: readonly number[]): Moving {
  const w = k.f.w - 0.34
  // The box that holds the roller stays put when the cloth winds in.
  k.box(cream, 0, 3.22, 0.2, w + 0.12, 0.13, 0.15)
  const from = k.a.p.length / 3
  const n = 2 * Math.round(w / 0.9) + 1,
    b = w / n,
    lip = 2.74
  for (let i = 0; i < n; i++) {
    const l = -w / 2 + i * b,
      r = l + b,
      t = tones[i % 2]
    k.sheet(t, [
      [l, lip, awningReach],
      [r, lip, awningReach],
      [r, hinge.y, hinge.q],
      [l, hinge.y, hinge.q],
    ])
    k.sheet(t, [
      [l, lip - 0.13, awningReach],
      [l + b * 0.5, lip - 0.23, awningReach],
      [r, lip - 0.13, awningReach],
      [r, lip, awningReach],
      [l, lip, awningReach],
    ])
  }
  k.box(cream, 0, lip + 0.005, awningReach - 0.02, w, 0.035, 0.035)
  const run = awningReach - hinge.q - 0.05
  for (const s of [-1, 1])
    k.box(
      0x6e7f85,
      s * (w / 2 - 0.12),
      (hinge.y + lip) / 2 - 0.05,
      (hinge.q + awningReach) / 2,
      0.03,
      0.03,
      Math.hypot(run, hinge.y - lip),
      0,
      Math.atan2(hinge.y - lip, run),
    )
  return { kind: 'awning', from, to: k.a.p.length / 3, ...hinge }
}

/** A basket fern under the front beam. */
function fern(k: Kit, u: number, seed: number) {
  const q = -0.62
  for (const s of [-1, 1]) k.line(cane, u + s * 0.11, 2.66, u, 3.12, q, 0.014)
  k.solid(pot, 0xc4633a, u, 2.58, q, 0.25, 0.17, 0.25)
  k.solid(rod, 0xe98a56, u, 2.67, q, 0.28, 0.035, 0.28)
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4 + seed,
      r = 0.21 + 0.05 * (i % 3)
    const du = Math.cos(a),
      dq = Math.sin(a)
    const drop = 2.66 - 0.13 * (i % 4)
    k.sheet([leaf, 0x7fbc45, 0x2f7348][i % 3], [
      [u + du * 0.06 - dq * 0.05, 2.7, q + dq * 0.06 + du * 0.05],
      [u + du * r * 0.8 - dq * 0.02, 2.77, q + dq * r * 0.8],
      [u + du * (r + 0.05), drop, q + dq * (r + 0.05)],
      [u + du * 0.09 + dq * 0.06, 2.7, q + dq * 0.09 - du * 0.06],
    ])
  }
}

const cotton = [0xf25f4b, 0xffc845, 0x3fa7c4, 0xf6f1e2, 0x74b77c, 0xe884a2] as const
function laundry(k: Kit, seed: number): Moving {
  const w = Math.min(k.f.w - 1.1, 4.7),
    y = 2.97,
    q = -0.6
  k.solid(rod, bamboo, 0, y, q, 0.05, w + 0.36, 0.05, Math.PI / 2)
  for (const s of [-1, 1]) k.box(cane, s * (w / 2 - 0.05), 3.05, q, 0.022, 0.2, 0.07)
  const from = k.a.p.length / 3
  const n = Math.max(3, Math.floor(w / 0.72)),
    b = w / n,
    top = y - 0.015
  for (let i = 0; i < n; i++) {
    const u = -w / 2 + (i + 0.5) * b,
      t = cotton[(seed + i * 5) % cotton.length],
      trim = cotton[(seed + i * 5 + 3) % cotton.length]
    // Both sides are visible, from the pavement and from the shop wall.
    const patch = (tone: number, at: number, y0: number, wide: number, tall: number) => {
      k.rect(tone, at, y0, q + 0.006, wide, tall)
      k.rect(tone, at, y0, q - 0.006, wide, tall)
    }
    const type = (seed + i) % 4
    if (type === 0) {
      // A short-sleeved shirt, pegged at the shoulders.
      k.sheet(t, [
        [u - 0.2, top - 0.7, q],
        [u + 0.2, top - 0.7, q],
        [u + 0.2, top, q],
        [u - 0.2, top, q],
      ])
      for (const s of [-1, 1]) {
        const sleeve: P3[] = [
          [u + s * 0.2, top - 0.27, q],
          [u + s * 0.33, top - 0.3, q],
          [u + s * 0.36, top - 0.12, q],
          [u + s * 0.2, top, q],
        ]
        k.sheet(t, s > 0 ? sleeve : sleeve.reverse())
      }
      patch(trim, u, top - 0.045, 0.17, 0.08)
      patch(white, u, top - 0.38, 0.022, 0.6)
    } else if (type === 1) {
      k.rect(t, u, top - 0.4, q, 0.52, 0.8)
      for (const y0 of [0.12, 0.19, 0.66]) patch(trim, u, top - y0, 0.52, 0.04)
    } else if (type === 2) {
      // Shorts: a waistband with two legs.
      k.rect(t, u, top - 0.13, q, 0.42, 0.26)
      for (const s of [-1, 1])
        k.sheet(t, [
          [u + s * 0.13 - 0.105, top - 0.52, q],
          [u + s * 0.13 + 0.105, top - 0.52, q],
          [u + s * 0.105 + 0.105, top - 0.26, q],
          [u + s * 0.105 - 0.105, top - 0.26, q],
        ])
      patch(trim, u, top - 0.03, 0.42, 0.05)
    } else {
      // A checked sarong, the longest piece on the pole.
      k.rect(t, u, top - 0.42, q, 0.58, 0.84)
      for (const du of [-0.19, 0, 0.19]) patch(trim, u + du, top - 0.42, 0.045, 0.84)
      for (const dy of [0.17, 0.42, 0.67]) patch(white, u, top - dy, 0.58, 0.035)
    }
  }
  return { kind: 'cloth', from, to: k.a.p.length / 3, y, q }
}
function pegs(k: Kit) {
  const w = Math.min(k.f.w - 1.1, 4.7),
    n = Math.max(3, Math.floor(w / 0.72))
  for (let i = 0; i < n; i++)
    for (const s of [-1, 1])
      k.box([gold, 0xef6a5a][i % 2], -w / 2 + ((i + 0.5) * w) / n + s * 0.16, 2.965, -0.6, 0.025, 0.085, 0.07)
}

const blindTones = [
  [0xd9b06a, 0xb98743],
  [0x6fa06a, 0x47774f],
] as const
// Three blinds to a front, each let down to a different height.
const lengths = [0.36, 0.78, 0.56]
const drops = (seed: number) => lengths.map((_, i) => lengths[(i + seed) % 3])
function blinds(k: Kit, seed: number) {
  const w = k.f.w - 0.92,
    b = w / 3,
    [light, dark] = blindTones[seed % 2]
  drops(seed).forEach((drop, i) => {
    const u = (i - 1) * b,
      wide = b - 0.08
    k.box(dark, u, 3.07, -0.2, wide, 0.05, 0.07)
    k.rect(light, u, 3.05 - drop / 2, -0.2, wide, drop)
    // The less it is let down, the fatter the roll at the bottom.
    k.solid(rod, dark, u, 3.05 - drop, -0.2, 0.17 - drop * 0.12, wide + 0.03, 0.17 - drop * 0.12, Math.PI / 2)
  })
}
function slats(k: Kit, seed: number) {
  const b = (k.f.w - 0.92) / 3,
    [, dark] = blindTones[seed % 2]
  drops(seed).forEach((drop, i) => {
    const u = (i - 1) * b,
      wide = b - 0.08
    for (const q of [-0.194, -0.206]) {
      for (let y = 3; y > 3.09 - drop; y -= 0.068) k.rect(dark, u, y, q, wide, 0.017)
      for (const s of [-1, 1]) k.rect(cream, u + s * wide * 0.32, 3.05 - drop / 2, q * 1.02, 0.03, drop)
    }
    k.line(cream, u + wide * 0.4, 3.05 - drop, u + wide * 0.4, Math.max(headroom + 0.05, 2.9 - drop), -0.2, 0.016)
  })
}

const cage = { q: -0.62, floor: 2.24, r: 0.18, wall: 0.3, top: 0.47 }
const cages = (w: number) => [-0.19 * w, 0.14 * w]
function hoop(k: Kit, t: number, u: number, y: number, r: number, h: number, sides = 8) {
  for (let i = 0; i < sides; i++) {
    const a = (i / sides) * Math.PI * 2,
      b = ((i + 1) / sides) * Math.PI * 2
    const [u0, q0, u1, q1] = [Math.cos(a) * r, -Math.sin(a) * r, Math.cos(b) * r, -Math.sin(b) * r]
    k.sheet(t, [
      [u + u1, y, cage.q + q1],
      [u + u0, y, cage.q + q0],
      [u + u0, y + h, cage.q + q0],
      [u + u1, y + h, cage.q + q1],
    ])
  }
}
/** Singing-bird cages. The birds are original toys, not a real collection. */
function birdcages(k: Kit, seed: number) {
  cages(k.f.w).forEach((u, i) => {
    const { q, floor, r, wall, top } = cage
    k.solid(rod, cane, u, floor + 0.015, q, r * 2.1, 0.03, r * 2.1)
    hoop(k, cane, u, floor + wall - 0.01, r, 0.025)
    k.solid(bead, cane, u, floor + top, q, 0.06)
    k.box(0x596a70, u, (floor + top + 3.13) / 2, q, 0.015, 3.13 - floor - top, 0.015)
    k.box(bamboo, u, floor + 0.12, q, 0.27, 0.015, 0.015)
    const feather = [0x8fc447, 0xffb638][(seed + i) % 2],
      s = i ? -1 : 1
    k.solid(bead, feather, u, floor + 0.18, q, 0.14, 0.11, 0.09, s * 0.4)
    k.solid(bead, feather, u + s * 0.055, floor + 0.245, q, 0.08)
    k.solid(bead, 0xf26b35, u + s * 0.1, floor + 0.243, q, 0.05, 0.02, 0.02)
  })
}
function cageBars(k: Kit) {
  for (const u of cages(k.f.w)) {
    const { q, floor, r, wall, top } = cage
    hoop(k, bamboo, u, floor + wall * 0.45, r, 0.013)
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2
      const at = (f: number, y: number, side: number): P3 => [
        u + Math.cos(a + side) * r * f,
        floor + y,
        q + Math.sin(a + side) * r * f,
      ]
      for (const [f0, y0, f1, y1] of [
        [1, 0.02, 1, wall],
        [1, wall, 0.62, top - 0.05],
        [0.62, top - 0.05, 0.06, top],
      ])
        k.sheet(bamboo, [at(f0, y0, -0.03), at(f0, y0, 0.03), at(f1, y1, 0.03), at(f1, y1, -0.03)])
    }
  }
}

/** Draw one shop. `base` carries the silhouettes seen across the street and
 * all moving cloth, `fine` the pieces only legible from the five-foot way. */
export function fitShop(base: Art, fine: Art, home: RowHouse, f: Front, fit: Fit): Moving | undefined {
  const b = new Kit(base, f),
    k = new Kit(fine, f)
  const { scheme, frame, louvre, tile: glaze, wall } = finish(home)
  const seed = (Math.imul(home.id, 2654435761) >>> 0) >>> 9
  const glazes = [glaze, louvre, wall]
  threshold(k, glazes)
  letterbox(k, home.id, scheme % 2 ? 0xd8483a : 0x23877c)
  if (home.id % 4 === 2) foldingGate(k, 0xa9c9c3)
  else {
    dado(k, glazes)
    grille(k, (Math.imul(home.id, 2654435761) >>> 0) & 8 ? 'left' : 'right', scheme % 3 ? cream : 0x9fd3c2)
  }
  if (fit === 'awning') {
    for (const [i, u] of [-0.27, 0.27].entries()) fern(k, u * f.w, seed + i)
    return awning(b, [[0x1f8f82, 0xdf4b37, 0x2e6fa8, 0xe58a24][seed % 4], 0xfff3d9])
  }
  if (fit === 'laundry') {
    pegs(k)
    return laundry(b, seed)
  }
  if (fit === 'blinds') {
    slats(k, seed)
    blinds(b, seed)
  } else {
    cageBars(k)
    birdcages(b, seed)
  }
  // A cleat on the inner face of the first column ties the cords off.
  k.box(frame, -f.w / 2 + 0.53, headroom + 0.12, -0.25, 0.05, 0.12, 0.05)
}
