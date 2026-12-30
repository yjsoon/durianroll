export type Pt = [number, number]
export const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v)
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t
export const smooth = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a), 0, 1)
  return t * t * (3 - 2 * t)
}
export function mulberry(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
export const hash = (s: string) => {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619)
  return h >>> 0
}
export function inPoly(x: number, z: number, p: Pt[]) {
  let c = false
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const a = p[i],
      b = p[j]
    if (a[1] > z !== b[1] > z && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0]) c = !c
  }
  return c
}
export const inRing = (x: number, z: number, s: { poly: Pt[]; holes?: Pt[][] }) =>
  inPoly(x, z, s.poly) && !s.holes?.some((h) => inPoly(x, z, h))
/** Signed area. Positive when the ring runs clockwise seen from above (x right, z down). */
export const area = (p: Pt[]) => {
  let s = 0
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) s += p[j][0] * p[i][1] - p[i][0] * p[j][1]
  return s / 2
}
export function centroid(p: Pt[]): Pt {
  let x = 0,
    z = 0,
    s = 0
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const f = p[j][0] * p[i][1] - p[i][0] * p[j][1]
    x += (p[j][0] + p[i][0]) * f
    z += (p[j][1] + p[i][1]) * f
    s += f
  }
  return Math.abs(s) < 1e-6
    ? [p.reduce((a, q) => a + q[0], 0) / p.length, p.reduce((a, q) => a + q[1], 0) / p.length]
    : [x / (3 * s), z / (3 * s)]
}
export const box = (p: Pt[]) => {
  let x0 = 1e9,
    z0 = 1e9,
    x1 = -1e9,
    z1 = -1e9
  for (const [x, z] of p) {
    x0 = Math.min(x0, x)
    x1 = Math.max(x1, x)
    z0 = Math.min(z0, z)
    z1 = Math.max(z1, z)
  }
  return { x0, z0, x1, z1 }
}
export const dist = (a: Pt, b: Pt) => Math.hypot(a[0] - b[0], a[1] - b[1])
export function segDist(x: number, z: number, a: Pt, b: Pt) {
  const dx = b[0] - a[0],
    dz = b[1] - a[1],
    l = dx * dx + dz * dz,
    t = l ? clamp(((x - a[0]) * dx + (z - a[1]) * dz) / l, 0, 1) : 0
  return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t)
}
export const lineLength = (p: Pt[]) => {
  let s = 0
  for (let i = 1; i < p.length; i++) s += dist(p[i - 1], p[i])
  return s
}
/** Points every `step` metres along a line, with heading (radians, 0 = north, clockwise). */
export function along(p: Pt[], step: number, start = 0) {
  const out: { x: number; z: number; h: number; d: number }[] = []
  let d = 0,
    next = start
  for (let i = 1; i < p.length; i++) {
    const l = dist(p[i - 1], p[i])
    if (!l) continue
    const h = Math.atan2(p[i][0] - p[i - 1][0], -(p[i][1] - p[i - 1][1]))
    while (next <= d + l) {
      const t = (next - d) / l
      out.push({ x: lerp(p[i - 1][0], p[i][0], t), z: lerp(p[i - 1][1], p[i][1], t), h, d: next })
      next += step
    }
    d += l
  }
  return out
}
/** Offset an open line sideways. Positive is to the right of travel. */
export function offsetLine(p: Pt[], o: number): Pt[] {
  return p.map((q, i) => {
    const a = p[Math.max(0, i - 1)],
      b = p[Math.min(p.length - 1, i + 1)]
    let nx = 0,
      nz = 0
    const add = (u: Pt, v: Pt) => {
      const l = dist(u, v) || 1
      nx += -(v[1] - u[1]) / l
      nz += (v[0] - u[0]) / l
    }
    if (i > 0) add(a, q)
    if (i < p.length - 1) add(q, b)
    const l = Math.hypot(nx, nz) || 1
    const m = i > 0 && i < p.length - 1 ? Math.min(2, 2 / l) : 1
    return [q[0] + (nx / l) * o * m, q[1] + (nz / l) * o * m]
  })
}
/** Unit direction for a heading (0 = north, clockwise): [x, z]. */
export const dir = (h: number): Pt => [Math.sin(h), -Math.cos(h)]

/** Which polygons cover a point, looked up through a grid. */
export class PolyIndex<S extends { poly: Pt[]; holes?: Pt[][] }> {
  private cells = new Map<number, S[]>()
  constructor(
    shapes: S[],
    private cell = 32,
  ) {
    for (const s of shapes) {
      const b = box(s.poly)
      for (let i = Math.floor(b.x0 / cell); i <= Math.floor(b.x1 / cell); i++)
        for (let j = Math.floor(b.z0 / cell); j <= Math.floor(b.z1 / cell); j++) {
          const k = i * 100003 + j
          let l = this.cells.get(k)
          if (!l) this.cells.set(k, (l = []))
          l.push(s)
        }
    }
  }
  near(x: number, z: number) {
    return this.cells.get(Math.floor(x / this.cell) * 100003 + Math.floor(z / this.cell)) ?? []
  }
  find(x: number, z: number) {
    for (const s of this.near(x, z)) if (inRing(x, z, s)) return s
    return null
  }
  has(x: number, z: number) {
    return this.find(x, z) !== null
  }
}

// Parameters strictly inside a segment where it crosses the polygon boundary.
export function polygonCuts(a: Pt, c: Pt, poly: Pt[], ts: number[]) {
  const dx = c[0] - a[0],
    dz = c[1] - a[1]
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const p = poly[j],
      q = poly[i],
      sx = q[0] - p[0],
      sz = q[1] - p[1],
      det = dx * sz - dz * sx
    if (Math.abs(det) < 1e-9) continue
    const x = p[0] - a[0],
      z = p[1] - a[1],
      t = (x * sz - z * sx) / det,
      u = (x * dz - z * dx) / det
    if (t > 0 && t < 1 && u >= 0 && u <= 1) ts.push(t)
  }
}

// Clip a horizontal segment against a slightly expanded oriented box,
// including the case where the lens itself is inside a column. The
// upper limit clips the segment at a roof or another vertical boundary.
export function crossesBox(
  x: number,
  z: number,
  cx: number,
  cz: number,
  bx: number,
  bz: number,
  angle: number,
  width: number,
  depth: number,
  margin: number,
  high = 1,
) {
  const c = Math.cos(angle),
    s = Math.sin(angle)
  const ox = (x - bx) * c - (z - bz) * s,
    oz = (x - bx) * s + (z - bz) * c
  const dx = (cx - x) * c - (cz - z) * s,
    dz = (cx - x) * s + (cz - z) * c
  const rx = width * 0.5 + margin,
    rz = depth * 0.5 + margin
  let low = 0
  if (Math.abs(dx) < 1e-8) {
    if (Math.abs(ox) > rx) return false
  } else {
    const first = (-rx - ox) / dx,
      last = (rx - ox) / dx
    low = Math.max(low, Math.min(first, last))
    high = Math.min(high, Math.max(first, last))
  }
  if (Math.abs(dz) < 1e-8) {
    if (Math.abs(oz) > rz) return false
  } else {
    const first = (-rz - oz) / dz,
      last = (rz - oz) / dz
    low = Math.max(low, Math.min(first, last))
    high = Math.min(high, Math.max(first, last))
  }
  return low <= high
}
