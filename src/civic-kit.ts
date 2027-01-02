// Architectural details common to the miniature buildings. Coordinates are
// local metres. Windows are flat inlays so hundreds of them stay inexpensive.
import { ShapeUtils, Vector2 } from 'three'
import type { Batch } from './landmarks'
import { area, inPoly, type Pt } from './geo'

export type V = [number, number, number]
export const { sin, cos, PI } = Math
export const tau = PI * 2
export const sides = [-1, 1]
export const porcelain = 0xfffcf3,
  limestone = 0xebdfc1,
  ivory = 0xffedc9,
  marble = 0xe6eeeb,
  slate = 0x435473,
  tile = 0xc35639,
  terracotta = 0xdf693c,
  brick = 0xad3d37,
  sea = 0x29728b,
  blue = 0x78bcca,
  teal = 0x188680,
  jade = 0x70b792,
  oxblood = 0x7e3442,
  vermilion = 0xed4936,
  ink = 0x253857,
  gold = 0xffc643

export function run(n: number, middle: number, span: number, fn: (x: number, i: number) => void) {
  for (let i = 0; i < n; i++) fn(middle + ((i + 0.5) / n - 0.5) * span, i)
}

// A facade can face any street bearing. Offsets perpendicular to it are
// positive towards the camera for a front elevation.
export function facade(b: Batch, x: number, z: number, angle = 0) {
  const c = cos(angle),
    s = sin(angle)
  function p(u: number, y: number, v = 0): V {
    return [x + u * c - v * s, y, z + u * s + v * c]
  }
  function panel(u: number, y: number, w: number, h: number, color: number, v = 0) {
    const l = u - w / 2,
      r = u + w / 2
    b.quad(p(l, y, v), p(r, y, v), p(r, y + h, v), p(l, y + h, v), color)
  }
  function slab(u: number, y: number, w: number, h: number, depth: number, color: number, v = 0) {
    b.box(...p(u, y, v), w, h, depth, color, angle)
  }
  function arch(u: number, y: number, w: number, h: number, color: number, v = 0, steps = 7) {
    const r = w / 2,
      y0 = y + h - r
    panel(u, y, w, h - r, color, v)
    for (let i = 0; i < steps; i++) {
      const a = (i * PI) / steps,
        a1 = ((i + 1) * PI) / steps
      b.tri(
        p(u, y0, v),
        p(u + r * cos(a), y0 + r * sin(a), v),
        p(u + r * cos(a1), y0 + r * sin(a1), v),
        color,
      )
    }
  }
  function disc(u: number, y: number, r: number, color: number, v = 0, n = 12) {
    for (let i = 0; i < n; i++) {
      const a = (i * tau) / n,
        a1 = ((i + 1) * tau) / n
      b.tri(p(u, y, v), p(u + r * cos(a), y + r * sin(a), v), p(u + r * cos(a1), y + r * sin(a1), v), color)
    }
  }
  function line(u: number, y: number, x1: number, y1: number, w: number, color: number, v = 0) {
    const angle = Math.atan2(y1 - y, x1 - u)
    const dx = (sin(angle) * w) / 2,
      dy = (cos(angle) * w) / 2
    b.quad(p(u + dx, y - dy, v), p(x1 + dx, y1 - dy, v), p(x1 - dx, y1 + dy, v), p(u - dx, y + dy, v), color)
  }
  function pediment(
    u: number,
    y: number,
    w: number,
    h: number,
    v: number,
    base = limestone,
    trim = porcelain,
  ) {
    b.tri(p(u - w / 2, y, v), p(u + w / 2, y, v), p(u, y + h, v), base)
    slab(u, y - 0.3, w + 0.45, 0.46, 0.55, trim, v)
    for (const d of sides) b.rod(p(u + (d * w) / 2, y, v), p(u, y + h, v), 0.29, trim, 4)
  }
  return { panel, arch, disc, line, p, slab, pediment }
}

// Four-sided tile roof. The ridge runs along the longest dimension.
// Set inset to zero for a gable roof with a light end wall.
export function roof(
  b: Batch,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  color = tile,
  inset = Math.min(w, d) * 0.38,
  end = ivory,
) {
  const i = w >= d ? Math.min(inset, w / 2 - 0.05) : 0,
    j = w >= d ? 0 : Math.min(inset, d / 2 - 0.05)
  const point = (s: number, t: number): V => [x + s * w * 0.5, y, z + t * d * 0.5]
  const dx = w >= d ? w * 0.5 - i : 0,
    dz = w >= d ? 0 : d * 0.5 - j
  const a: V = [x - dx, y + h, z - dz],
    c: V = [x + dx, y + h, z + dz]
  if (w >= d) {
    b.quad(point(-1, 1), point(1, 1), c, a, color)
    b.quad(point(1, -1), point(-1, -1), a, c, color)
    b.tri(point(-1, -1), point(-1, 1), a, inset ? color : end)
    b.tri(point(1, 1), point(1, -1), c, inset ? color : end)
  } else {
    b.quad(point(-1, -1), point(-1, 1), c, a, color)
    b.quad(point(1, 1), point(1, -1), a, c, color)
    b.tri(point(-1, -1), point(1, -1), a, inset ? color : end)
    b.tri(point(1, 1), point(-1, 1), c, inset ? color : end)
  }
  b.rod(a, c, Math.min(0.21, h * 0.12), color, 4)
}

export function columns(
  b: Batch,
  x: number,
  z: number,
  y: number,
  count: number,
  spread: number,
  h: number,
  r: number,
  color = porcelain,
) {
  run(count, x, spread, (u) => {
    b.drum(u, y, z, r, h, color, 8, r * 0.86)
    b.box(u, y, z, r * 2.6, h * 0.064, r * 2.6, limestone)
    b.box(u, y + h * 0.945, z, r * 2.7, h * 0.055, r * 2.7, color)
  })
}

// Ribbed, oxidised copper dome with an ornamental cupola.
export function dome(
  b: Batch,
  x: number,
  y: number,
  z: number,
  r: number,
  h: number,
  count: number,
  color = 0x75b4a4,
  rib = 0xa8ddbf,
) {
  function point(i: number, k: number): V {
    const a = (tau * i) / count,
      theta = (k * PI) / 10
    return [x + r * cos(theta) * cos(a), y + h * sin(theta), z + r * cos(theta) * sin(a)]
  }
  for (let i = 0; i < count; i++) {
    for (let k = 0; k < 4; k++) {
      b.quad(point(i, k), point(i, k + 1), point(i + 1, k + 1), point(i + 1, k), color)
      if (i % 2 === 0) b.rod(point(i, k), point(i, k + 1), r * 0.021, rib, 3)
    }
    b.tri(point(i, 4), [x, y + h, z], point(i + 1, 4), color)
  }
}

export function steps(b: Batch, x: number, z: number, w: number, h: number, d: number, n: number) {
  for (let i = 0; i < n; i++)
    b.box(x, 0, z + (d * (i + 0.5)) / n, w, (h * (n - i)) / n, d / n, i % 2 ? marble : porcelain)
}

// Surveyed outlines. The plan of a site runs clockwise seen from above, the
// winding the collision test expects. Walking it backwards puts the outside
// of every wall on the facade's positive side.
export function outside(plan: Pt[]) {
  return area(plan) > 0 ? [...plan].reverse() : plan
}

export function walls(b: Batch, plan: Pt[], y0: number, y1: number, color: number) {
  const ring = outside(plan)
  ring.forEach(([u, v], i) => {
    const [s, t] = ring[(i + 1) % ring.length]
    b.quad([u, y0, v], [s, y0, t], [s, y1, t], [u, y1, v], color)
  })
}

// A flat top, optionally with an opening such as a courtyard.
export function deck(b: Batch, plan: Pt[], y: number, color: number, hole: Pt[] = []) {
  const faces = ShapeUtils.triangulateShape(
    plan.map(([u, v]) => new Vector2(u, v)),
    hole.length ? [hole.map(([u, v]) => new Vector2(u, v))] : [],
  )
  const all = [...plan, ...hole]
  for (const [i, j, k] of faces) {
    const [a, c, d] = [all[i], all[j], all[k]]
    const up = (c[1] - a[1]) * (d[0] - a[0]) - (c[0] - a[0]) * (d[1] - a[1]) > 0
    const p = ([u, v]: Pt): V => [u, y, v]
    if (up) b.tri(p(a), p(c), p(d), color)
    else b.tri(p(a), p(d), p(c), color)
  }
}

export function prism(b: Batch, plan: Pt[], y0: number, y1: number, color: number, top = color) {
  walls(b, plan, y0, y1, color)
  deck(b, plan, y1, top)
}

// Calls back with a facade on every wall at least `min` metres long.
export function edges(
  plan: Pt[],
  fn: (f: ReturnType<typeof facade>, width: number, i: number) => void,
  min = 0,
  b?: Batch,
) {
  const ring = outside(plan)
  ring.forEach(([u, v], i) => {
    const [s, t] = ring[(i + 1) % ring.length]
    const width = Math.hypot(s - u, t - v)
    if (width >= min) fn(facade(b!, (u + s) / 2, (v + t) / 2, Math.atan2(t - v, s - u)), width, i)
  })
}

// Rows of windows spaced along every long enough wall.
export function bays(
  b: Batch,
  plan: Pt[],
  levels: number[],
  w: number,
  h: number,
  spacing: number,
  color: number,
  min = spacing,
) {
  edges(
    plan,
    (f, width) => {
      const n = Math.floor((width - w) / spacing) + 1
      if (n < 1) return
      run(n, 0, n * spacing, (u) => {
        for (const y of levels) f.panel(u, y, w, h, color, 0.06)
      })
    },
    min,
    b,
  )
}

// A moulding that runs round the whole outline.
export function band(b: Batch, plan: Pt[], y: number, h: number, depth: number, color: number) {
  edges(plan, (f, width) => f.slab(0, y, width + depth, h, depth, color), 0.5, b)
}

// The facade on one surveyed wall, facing out of the plan.
export function frontage(b: Batch, plan: Pt[], [u, v]: Pt, [s, t]: Pt) {
  let a = Math.atan2(t - v, s - u)
  const x = (u + s) / 2,
    z = (v + t) / 2
  if (inPoly(x - sin(a) * 0.2, z + cos(a) * 0.2, plan)) a += PI
  return facade(b, x, z, a)
}
