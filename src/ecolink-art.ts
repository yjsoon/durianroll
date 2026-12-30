/** Original planted bridge models. The non-convex outline, including
 * Eco-Link's two concave flanks, is the very same polygon as the collider.
 * Bake trees, edge planting, ribs and facing signs into one draw per deck. */
import * as T from 'three'
import { Batch } from './landmarks'
import { stencil } from './stencil'
import { area, box, inPoly, mulberry, segDist, type Pt } from './geo'
import type { Overpass } from './footbridges'

type V = [number, number, number]
const leaf = [0x377645, 0x569940, 0x73af41, 0x308254, 0x42894e, 0x84af35, 0x17664a, 0x85b93c]
const stone = 0xc1c8bb
function plaque(b: Batch, line: Pt[], at: number, sign: string, height: number) {
  // Read the face left to right from the road. Follow curves even when
  // one character straddles a seam between two concrete panels.
  const lengths = [0]
  for (let i = 1; i < line.length; i++)
    lengths.push(lengths.at(-1)! + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]))
  const d = lengths.at(-1)! * at
  const face = (u: number, v: number, recess = 0.09): V => {
    const s = d + u
    let j = 1
    while (j < lengths.length - 1 && lengths[j] < s) j++
    const [x, z] = line[j - 1],
      [q, r] = line[j]
    const l = lengths[j] - lengths[j - 1]
    const dx = (q - x) / l,
      dz = (r - z) / l
    return [
      x + dx * (s - lengths[j - 1]) - dz * recess,
      v + height,
      z + dz * (s - lengths[j - 1]) + dx * recess,
    ]
  }
  const width = sign.length * 0.78
  stencil(b, sign, (u, v) => face(u, v), width, 1.07, 0x163e3a, 0.156)
  // A small sprouting leaf on either side of the portal.
  const root = -width / 2 - 1.02
  for (const side of [-1, 1]) {
    const mid = face(root + side * 0.55, 0.13)
    b.quad(
      face(root, -0.32),
      face(root + side * 0.12, 0.32),
      face(root + side * 0.86, 0.64),
      face(root + side * 0.71, -0.02),
      side < 0 ? 0x12886d : 0x59a429,
    )
    b.rod(face(root, -0.65), mid, 0.044, 0x294b36, 4)
  }
}
export function greenDeck(o: Overpass) {
  const b = new Batch(),
    h = o.clearance
  const shape = o.points.map(([x, z]): Pt => [x - o.x, z - o.z])
  const design = o.design!,
    id = design.way
  const bke = id === 502258427,
    mandai = id === 937011211
  const tint = bke ? 0xe5e3d7 : mandai ? 0xdcc9a5 : 0xe0dcc7
  const border = bke ? 3.62 : mandai ? 3.25 : 3.04
  const random = mulberry(id)
  const foliage = () => leaf[Math.floor(random() * leaf.length)]
  const signs = bke ? 'ECO-LINK BKE' : mandai ? 'MANDAI WILDLIFE BRIDGE' : 'ECO-LINK BIDADARI'
  const ring = shape.map(([x, z]) => new T.Vector2(x, z))
  const vertices = (i: number, y: number): V => [shape[i][0], h + y, shape[i][1]]
  for (const [i, j, k] of T.ShapeUtils.triangulateShape(ring, [])) {
    b.tri(vertices(i, 0), vertices(j, 0), vertices(k, 0), 0x65746b)
    b.tri(vertices(i, 2.67), vertices(k, 2.67), vertices(j, 2.67), 0x527a36)
  }
  const sign = Math.sign(area(shape))
  const runs = bke
    ? [
        [0, 13],
        [16, 31],
      ]
    : mandai
      ? [
          [0, 4],
          [5, 11],
        ]
      : [
          [0, 5],
          [6, 11],
        ]
  for (let i = 0; i < shape.length; i++) {
    const k = (i + 1) % shape.length
    const [x, z] = shape[i],
      [u, v] = shape[k],
      l = Math.hypot(u - x, v - z)
    const dx = (u - x) / l,
      dz = (v - z) / l
    const at = (s: number, y: number, out = 0): V => [
      x + dx * s + sign * dz * out,
      h + y,
      z + dz * s - sign * dx * out,
    ]
    const w = Math.ceil(l / 2.65)
    b.quad(at(0, 0), at(l, 0), at(l, 0.38), at(0, 0.38), 0x85938d)
    b.quad(at(0, 0.38), at(l, 0.38), at(l, border), at(0, border), tint)
    b.rod(at(0, border), at(l, border), 0.115, 0xf4efde)
    b.rod(at(0, 0.38), at(l, 0.38), 0.072, 0x979d90)
    for (let j = 0; j < w; j++) {
      const t = (l * j) / w
      b.rod(at(t, 0.41, 0.01), at(t, border - 0.04, 0.01), 0.034, 0xb2b8ab, 4)
      const [px, py, pz] = at(t + 0.33, border - 0.01, -0.81)
      b.orb(px, py, pz, 1.55, 0.54 + random() * 0.83, 1.45, foliage(), 5, 3)
      if (!bke && random() < 0.48) {
        const [a, c, d] = at(t + 0.61, border, 0.02)
        b.orb(a, c, d, 0.67, 0.48, 0.72, random() < 0.24 ? 0xe07a90 : 0x79ae46, 5, 3)
      }
    }
  }
  for (const [i, j] of runs) {
    const line = shape.slice(i, j + 1)
    if (sign > 0) line.reverse()
    plaque(b, line, bke ? 0.39 : 0.49, signs, h + border * 0.54)
  }
  for (const [x, z] of o.piers) {
    const a = x - o.x,
      c = z - o.z
    b.box(a, 0, c, 1.17, h, 1.17, stone)
    b.box(a, h - 1.12, c, 1.99, 1.18, 1.99, 0xd2d3c1)
    b.drum(a, 0, c, 0.86, 0.6, 0x858e7f)
    for (let i = 0; i < 3; i++)
      b.orb(a + random() - 0.5, 0.91, c + random() - 0.5, 0.9, 0.94, 0.98, foliage(), 6, 3)
  }
  // Under-deck ribs connect the banks. Ceiling lamps sit flush with
  // the underside and leave the whole published clearance available.
  const line = design.line,
    [a, c] = line[0],
    [u, v] = line[1]
  const length = Math.hypot(a - u, c - v),
    dx = (u - a) / length,
    dz = (v - c) / length
  const pt = (s: number, q: number, y: number): V => [
    a - o.x + dx * s - dz * q,
    h + y,
    c - o.z + dz * s + dx * q,
  ]
  for (let q = -design.width * 0.4; q < design.width * 0.43; q += 3.12) {
    const p = pt(2.6, q, -0.024),
      r = pt(length - 2.6, q, -0.024)
    if (!inPoly(p[0], p[2], shape) || !inPoly(r[0], r[2], shape)) continue
    b.rod(p, r, 0.034, 0x495c59)
    for (let s = length * 0.31; s < length * 0.71; s += 12.5)
      b.rod(pt(s, q, -0.045), pt(s + 1.6, q, -0.045), 0.058, 0xffdda6)
  }
  const { x0, x1, z0, z1 } = box(shape)
  function tree(x: number, z: number, peak: number) {
    const top = h + peak
    const r = 1.75 + peak * 0.169
    const y = top - r * 0.79
    const fork: V = [x, h + 2.37 + (peak - 2.37) * 0.37, z]
    b.drum(x, h + 2.59, z, 0.19, y - h - 2.58, 0x77543b, 6, 0.115)
    b.orb(x, y, z, r, 0.79 * r, r * 0.97, foliage(), 7, 4)
    for (let side = 0; side < 3; side++) {
      const angle = side * 2.094 + random() * 0.77
      const p: V = [
        x + r * 0.65 * Math.cos(angle),
        y - r * (0.22 + random() * 0.4),
        z + r * 0.65 * Math.sin(angle),
      ]
      b.rod(fork, p, 0.11, 0x816144, 4)
      b.orb(...p, r * 0.74, r * 0.65, r * 0.79, foliage(), 6, 3)
    }
    b.orb(x, h + 3.23, z, 2.54, 1.31, 2.23, foliage(), 6, 3)
  }
  tree(0, 0, o.height - h)
  for (let i = x0; i < x1; i += 5.75)
    for (let j = z0; j < z1; j += 5.75) {
      const x = i + random() * 3.8,
        z = j + random() * 3.8
      if (!inPoly(x, z, shape) || Math.hypot(x, z) < 4.7) continue
      if (shape.some((a, k) => segDist(x, z, a, shape[(k + 1) % shape.length]) < 2.1)) continue
      tree(x, z, 7.25 + random() * (bke ? 6.8 : 6.27))
    }
  // Bring the planted surface down into the forest using the same
  // trapezoids that exclude traffic, trees and the player's collider.
  for (const bank of o.banks ?? []) {
    const [a, c, d, e] = bank
    const width = Math.hypot(a[0] - c[0], a[1] - c[1])
    const row = (t: number, u: number): V => {
      const s = t < 0.23 ? 0 : (t - 0.23) / 0.77
      const mix = (i: 0 | 1) => (a[i] * (1 - u) + c[i] * u) * (1 - t) + (e[i] * (1 - u) + d[i] * u) * t
      return [mix(0) - o.x, (h + 2.67) * (1 - s) - s * 0.112, mix(1) - o.z]
    }
    const base = (p: V): V => [p[0], -0.112, p[2]]
    // Retaining wall with planting pockets. Individual strips follow
    // the slope in height at the two returns beside the approach.
    function wall(a: V, c: V, bands: boolean) {
      const length = Math.hypot(a[0] - c[0], a[2] - c[2])
      const at = (t: number, y: number): V => [a[0] + (c[0] - a[0]) * t, y, a[2] + (c[2] - a[2]) * t]
      const top = (t: number) => Math.max(0, a[1] + (c[1] - a[1]) * t)
      const layers = bands ? 4 : 2
      for (let i = 0; i < layers; i++) {
        const y = i / layers,
          v = (i + 1) / layers
        b.quad(
          at(0, top(0) * y - 0.095),
          at(1, top(1) * y - 0.095),
          at(1, top(1) * v),
          at(0, top(0) * v),
          i === 0 ? 0x889480 : i % 2 ? 0xabb19a : 0xc3c4ae,
        )
      }
      b.rod(at(0, top(0)), at(1, top(1)), 0.159, 0xe1ded3, 5)
      if (top(0) > 0.02) b.rod(base(a), a, 0.166, 0x727e78, 5)
      const count = Math.ceil(length / 1.29)
      for (let j = 0; j < count; j++) {
        const t = (j + 0.5) / count,
          y = top(t)
        const drop = 0.48 + random() * 1.82
        if (y > 1.86) {
          b.orb(...at(t, y - 0.18), 1.24, Math.min(y - 0.08, drop), 1.09, foliage(), 5, 3)
          if (random() < 0.34)
            b.orb(...at(t, y - drop * 0.6), 0.74, Math.min(y - drop * 0.6, 0.85), 0.76, 0x69ab43, 5, 3)
        }
        const size = 0.76 + random() * 0.77
        b.orb(...at(t, size * 0.828), 1.19, size * 0.891, 1.12, foliage(), 5, 3)
      }
    }
    const n = Math.ceil(width / 4)
    for (const [t, s] of [
      [0, 0.23],
      [0.23, 0.47],
      [0.47, 0.74],
      [0.74, 1],
    ]) {
      for (let i = 0; i < n; i++) {
        const f = i / n,
          g = (i + 1) / n
        const aa = row(t, f),
          bb = row(t, g),
          cc = row(s, g),
          dd = row(s, f)
        b.tri(aa, bb, cc, 0x57933c)
        b.tri(aa, cc, dd, 0x639d39)
        if (!t) wall(aa, bb, true)
        if (!i) wall(aa, dd, false)
        if (i === n - 1) wall(bb, cc, false)
        const [x, y, z] = row(t + (s - t) * 0.37, (i + 0.44) / n)
        b.orb(x, y + 0.65, z, 2.54, 1.48 + random() * 0.5, 2.28, foliage(), 6, 3)
        if (t > 0 && random() < 0.465) {
          const ht = 4.36 + random() * 3.25
          b.drum(x, y, z, 0.21, ht, 0x7a5031, 5, 0.134)
          b.orb(x, y + ht, z, 3.33, 2.35, 3.47, foliage(), 6, 4)
          b.orb(x + 1.85, y + ht - 1.23, z, 2.78, 1.74, 2.62, foliage(), 5, 4)
        }
      }
    }
  }
  return (b.build(o.name).children[0] as T.Mesh).geometry
}
