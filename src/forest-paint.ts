import * as T from 'three'
import { Art } from './art'
import { mulberry, offsetLine, type Pt } from './geo'
import { widths, type TrailSection, type Forest, type ForestData } from './forest'

type Paint = (x: number, z: number, bake: (art: Art) => void) => void
const tan = 0xf0bb78
const wood = [0xaf7548, 0xce894a, 0xdca263, 0xc07d4e]
const shade = [0x56973f, 0x67ae39, 0x2f8555, 0x85b542]
const grass = [0x479e36, 0xa8d843, 0x679e34, 0x4aa750]
const colour = new T.Color()
const chip = new T.OctahedronGeometry(0.5)

// Fold a continuous strip around the bends so the swept edges meet.
function strip(a: Art, p: Pt[], q: Pt[], y: number, tint: number) {
  colour.set(tint)
  for (let i = 0; i < p.length; i++) {
    const start = a.p.length / 3
    a.p.push(p[i][0], y, p[i][1], q[i][0], y, q[i][1])
    for (let k = 0; k < 2; k++) {
      a.n.push(0, 1, 0)
      a.c.push(colour.r, colour.g, colour.b)
    }
    if (i) a.i.push(start - 2, start - 1, start, start, start - 1, start + 1)
  }
}

// Understorey in the pavement mesh, with no individual scene nodes.
// Taller foliage and the trees stay collectable in the item batches.
function fronds(a: Art, x: number, z: number, spread: number, yaw: number) {
  for (let j = 0; j < 6; j++) {
    const spin = yaw + j * 2.39996
    const dx = Math.cos(spin),
      dz = Math.sin(spin)
    const offset = (0.35 + (j % 3) * 0.41) * spread
    const y = (1.15 - 0.118 * j) * spread
    const u = x + dx * offset * 0.69,
      v = z + dz * offset * 0.69
    const i = a.p.length / 3
    a.p.push(
      x,
      -0.106,
      z,
      u - dz * spread * 0.17,
      y * 0.82,
      v + dx * spread * 0.17,
      u + dz * spread * 0.17,
      y * 0.82,
      v - dx * spread * 0.17,
      x + dx * offset,
      y,
      z + dz * offset,
    )
    colour.set(j % 2 === 0 ? grass[j % 4] : shade[j % 4])
    for (let k = 0; k < 4; k++) {
      a.n.push(-dx * 0.54, 0.842, -dz * 0.54)
      const f = k === 0 ? 0.51 : k === 3 ? 1.32 : 1
      a.c.push(colour.r * f, colour.g * f, colour.b * f)
    }
    a.i.push(i, i + 1, i + 2, i + 2, i + 1, i + 3)
  }
}

// Bank points are counterclockwise in x,z. Retain that order to put
// the shallow water to the left and the reeds on the dry verge.
function shore(a: Art, forest: Forest, x: number, z: number, dx: number, dz: number) {
  const l = Math.hypot(dx, dz)
  if (l < 0.15) return
  const c = dx / l,
    s = dz / l,
    h = Math.atan2(-s, c)
  const rand = mulberry(Math.round(x * 738 + z * 9787))
  const along = (t: number, d: number, y: number, len: number, w: number, col: number) => {
    a.ground(col, x + c * t - s * d, y, z + s * t + c * d, len, w, h)
  }
  along(l * 0.5, 0.67, -0.068, l + 0.16, 1.36, 0x48bfae)
  along(l * 0.5, 0.17, -0.066, l + 0.06, 0.42, 0x80d8bd)
  along(l * 0.5, 0, -0.064, l + 0.055, 0.115, 0xc3f4cb)
  for (let t = 0.43; t < l; t += 1.25 + rand() * 2.82) {
    const n = 0.32 + rand() * 0.69
    along(t, n, -0.061, 0.58 + rand() * 1.73, 0.11, 0x99eedb)
    const d = 2.5 + rand() * 18
    const line = 1.12 + rand() * 3.72
    along(t, d, -0.065, line, 0.084, rand() > 0.51 ? 0x8be4ed : 0x32c0ce)
    along(t + line * 0.44, d + 0.43, -0.065, line * 0.36, 0.075, 0xb3edef)
    const offset = 0.28 + rand() * 0.64
    const u = x + c * t + s * offset,
      v = z + s * t - c * offset
    if (forest.onPath(u, v, 0.59)) continue
    fronds(a, u, v, 0.39 + rand() * 0.38, rand() * 6.28)
    if (rand() > 0.46) {
      fronds(a, u - 0.46 * c, v - 0.46 * s, 0.21 + rand() * 0.33, rand() * 6.28)
      a.add(chip, 0x807860, u + 0.57 * c, -0.068, v + 0.57 * s, 0.7, 0.57, 0.49, h)
    }
  }
}

function path(a: Art, section: TrailSection, forest: Forest, nearWater: boolean) {
  const { style, points, seed } = section
  const rand = mulberry(seed ^ 0x5c6caf)
  const half = widths[style] * 0.5
  const border = style === 0 ? 0.38 : 0.09
  const pair = (d: number, y: number, c: number) =>
    strip(a, offsetLine(points, -d), offsetLine(points, d), y, c)
  pair(half + border, 0.002, style === 0 ? 0xa98449 : 0x6f503c)
  pair(half, style === 0 ? 0.012 : 0.013, style === 0 ? 0xdeb06c : style === 2 ? 0xc9ba9b : 0x8e603d)
  if (style === 0) {
    pair(half - 0.32, 0.014, tan)
  }
  if (style === 1) {
    for (const side of [-1, 1]) {
      const low = offsetLine(points, side * (half - 0.18)),
        high = offsetLine(points, side * half)
      strip(a, low, high, 0.022, 0x905739)
    }
  }
  for (let i = 1; i < points.length; i++) {
    const [x, z] = points[i - 1]
    const dx = points[i][0] - x,
      dz = points[i][1] - z,
      l = Math.hypot(dx, dz)
    if (l < 0.02) continue
    const c = dx / l,
      s = dz / l,
      theta = Math.atan2(-s, c)
    if (style === 1 || style === 3) {
      // Inset the seams at tight bends so the wood never projects
      // beyond the supporting base. Steps are shallow flush treads.
      const count = Math.max(1, Math.round(l / (style === 1 ? 0.277 : 0.38)))
      for (let j = 0; j < count; j++) {
        const r = (j + 0.5) / count
        a.ground(
          wood[Math.floor(rand() * 4)],
          x + r * dx,
          0.018,
          z + r * dz,
          Math.max(0.04, l / count - 0.018),
          (half - 0.16) * 2,
          theta,
        )
      }
    }
    for (let t = 0.61; t < l; t += 1.24 + rand() * 0.93) {
      const side = rand() > 0.5 ? 1 : -1
      const u = x + t * c,
        v = z + t * s
      if (style === 0) {
        // Sunlight on the clay, gravel and small leaves at the edge.
        const r = (rand() - 0.5) * 2.32
        a.ground(
          rand() > 0.37 ? 0xefad6b : 0xfcd492,
          u - s * r,
          0.017,
          v + c * r,
          rand() * 0.91 + 0.25,
          0.182,
          theta + rand() * 0.17,
        )
        const edge = side * (1.43 + rand() * 0.58)
        a.add(
          chip,
          rand() > 0.22 ? 0xbb773a : 0xff9222,
          u - s * edge,
          0.063,
          v + c * edge,
          0.19,
          0.103,
          0.24,
          theta,
        )
      }
      if (style === 1 || nearWater) continue
      const away = side * (half + border + rand() * 1.83 + 0.29)
      const x0 = u - s * away,
        z0 = v + c * away
      if (forest.onPath(x0, z0, 0.32)) continue
      const radius = 0.22 + rand() * 0.43
      fronds(a, x0, z0, radius, rand() * 6.28)
      if (radius > 0.45) {
        fronds(a, x0 - s * side * 0.48, z0 + c * side * 0.48, radius * 1.36, rand() * 6.28)
        fronds(a, x0 - c * 0.5, z0 - s * 0.5, radius * 0.72, rand() * 6.28)
      }
    }
  }
}

// Bright clusters of tiny red-orange florets above paired waxy leaves.
function ixora(a: Art, x: number, z: number, palette: number) {
  const rand = mulberry(Math.round(x * 95 + z * 138))
  const spin = 6.28 * rand()
  fronds(a, x, z, 0.79, spin)
  for (let j = 0; j < 4; j++) {
    const h = spin + j * 2.4
    const r = j === 0 ? 0 : 0.42 + 0.146 * rand()
    const u = x + Math.cos(h) * r,
      v = z - Math.sin(h) * r
    const base = j === 0 ? 0.64 : 0.26 + 0.22 * rand()
    const color = [0xee312a, 0xf64919, 0xff6e18][palette]
    a.add(chip, 0x22773a, u, base * 0.38, v, 0.41, base * 1.56, 0.43, h)
    for (let k = 0; k < 2; k++) {
      const angle = h + k * 2.64
      a.add(
        chip,
        k === 0 ? 0x00874f : 0x6eb331,
        u + 0.1 * Math.cos(angle),
        base - 0.104,
        v - 0.1 * Math.sin(angle),
        0.48,
        0.16,
        0.27,
        angle,
        0.27,
      )
    }
    a.add(chip, color, u, base + 0.024, v, 0.37, 0.224, 0.38, h)
    for (let k = 0; k < 3; k++) {
      const q = h + k * 2.094
      a.add(
        chip,
        k === palette ? 0xffb21d : 0xff6021,
        u + 0.087 * Math.cos(q),
        base + 0.096,
        v - 0.087 * Math.sin(q),
        0.123,
        0.086,
        0.13,
        q,
      )
    }
  }
}

// The common pickup floor sits above the grass. Nest upright
// markers and taro in a low patch of moss so their roots meet it.
function moss(a: Art, x: number, z: number, marker = false) {
  const h = (x + z) % 6.28
  a.add(chip, 0x55963b, x, -0.087, z, marker ? 0.91 : 1.18, 0.32, 0.83, h)
  fronds(a, x + 0.18, z - 0.1, 0.24, h + 0.71)
  if (!marker) fronds(a, x - 0.22, z + 0.051, 0.21, h + 2)
}

export function forestPaint(forest: Forest, key: string, data: ForestData, group: Paint) {
  const trails = forest.paths.get(key) ?? []
  const near = new Set(data.shore)
  for (const [i, trail] of trails.entries())
    group(trail.x, trail.z, (art) => path(art, trail, forest, near.has(i)))
  const [west, north] = key.split('_').map((x) => Number(x) * 2048)
  for (const [u, v, tint] of data.blooms ?? []) {
    const x = west + u * 0.1,
      z = north + v * 0.1
    group(x, z, (a) => ixora(a, x, z, tint))
  }
  for (const [u, v] of data.taro ?? []) {
    const x = west + u * 0.1,
      z = north + v * 0.1
    group(x, z, (a) => moss(a, x, z))
  }
  for (const [u, v] of data.signs ?? []) {
    const x = west + u * 0.1,
      z = north + v * 0.1
    group(x, z, (a) => moss(a, x, z, true))
  }
  for (const [a, b, u, v] of data.banks ?? []) {
    const x = west + a * 0.1,
      z = north + b * 0.1,
      dx = (u - a) * 0.1,
      dz = (v - b) * 0.1
    group(x + dx * 0.5, z + dz * 0.5, (art) => shore(art, forest, x, z, dx, dz))
  }
}
