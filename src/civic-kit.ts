// Architectural details common to the miniature buildings. Coordinates are
// local metres. Windows are flat inlays so hundreds of them stay inexpensive.
import type { Batch } from './landmarks'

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

export function steps(b: Batch, x: number, z: number, w: number, h: number, d: number, n: number) {
  for (let i = 0; i < n; i++)
    b.box(x, 0, z + (d * (i + 0.5)) / n, w, (h * (n - i)) / n, d / n, i % 2 ? marble : porcelain)
}
