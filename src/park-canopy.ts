/** Urban park trees. Shape codes 10–14 map to one species at three distances.
 * Keep the same crown, trunk and main forks when the small details drop out.
 * Horizontal units are canopy radii, vertical units are tree heights. */
import * as T from 'three'
import { Art, mat } from './art'
import { rainTree } from './swarm/rain-trees'
import type { Item } from './items'

const stem = new T.CylinderGeometry(0.36, 0.55, 1, 5, 1, true)
const spray = new T.IcosahedronGeometry(0.5)
const bud = new T.OctahedronGeometry(0.5)
const taper = new T.ConeGeometry(0.5, 1, 6)
const petal = new T.CircleGeometry(0.5, 5).rotateX(-Math.PI / 2)

function branch(
  a: Art,
  shade: number,
  angle: number,
  from: number,
  bottom: number,
  to: number,
  top: number,
  thick: number,
) {
  const span = (from + to) * 0.5
  const height = top - bottom,
    run = to - from
  a.add(
    stem,
    shade,
    Math.cos(angle) * span,
    (bottom + top) * 0.5,
    -Math.sin(angle) * span,
    thick,
    Math.hypot(height, run) * 1.065,
    thick,
    angle,
    -Math.atan2(run, height),
  )
}

// The artist's tree is approximately one unit high *and* one unit in
// radius. Fit its actual envelope once per batch. Never widen the survey
// radius or change a pickup threshold to accommodate a different model.
export function rainCanopy(seed: number, detail: 0 | 1 | 2, radius: number, grove: boolean) {
  let g: T.BufferGeometry
  if (detail) g = rainTree(seed, detail === 2 ? 'near' : 'far', grove)
  else {
    // A distant umbrella costs 38 faces even when hundreds share a tile.
    const a = new Art()
    a.add(stem, 0x714736, 0, 0.371, 0, 0.167, 0.742, 0.167)
    a.add(spray, 0x418f41, 0, 0.743, 0, 2.21, 0.399, 2.16)
    a.add(bud, 0x77b93a, 0.069, 0.843, 0.054, 1.7, 0.314, 1.74)
    g = a.geo()
  }
  const pos = g.attributes.position
  let r2 = 0,
    h = 0
  for (let i = 0; i < pos.count; i++) {
    r2 = Math.max(r2, pos.getX(i) ** 2 + pos.getZ(i) ** 2)
    h = Math.max(h, pos.getY(i))
  }
  const w = radius / Math.sqrt(r2)
  return g.scale(w, 1 / h, w)
}

function roadside(a: Art, kind: number, detail: number) {
  const gold = kind === 11
  const bark = gold ? 0x96573a : 0x7b4737
  const under = gold ? 0x579b37 : 0xc5476b
  const side = gold ? 0x83bf33 : 0xf27797
  const sun = gold ? 0xacd438 : 0xffabbb
  const crownHeight = 0.73
  const depth = 0.444
  const trunk = 0.119
  const fork = 0.329
  const reach = 0.521
  branch(a, bark, 0, 0, 0, 0, detail ? fork + 0.059 : crownHeight, trunk)
  if (!detail) {
    a.add(spray, side, 0, crownHeight, 0, 2.44, depth * 1.33, 2.39)
    a.add(bud, gold ? 0xffbe20 : sun, 0.111, crownHeight + 0.095, 0.054, 1.93, depth * 0.742, 2.02)
    return
  }
  if (detail === 2) {
    for (let i = 0; i < 4; i++) {
      const ang = i * 1.57 + 0.22
      branch(a, bark, ang, 0.15, 0.009, 0.026, 0.111, trunk * 0.72)
    }

    // Keep fallen petals in the same batch as the trunk so they clear together.
    for (let i = 0; i < 11; i++) {
      const theta = i * 2.4
      const r = 0.23 + 0.079 * ((i * 3) % 5)
      const tint = gold ? (i % 2 ? 0xffda22 : 0xffad25) : i % 2 ? 0xfd8bab : 0xffb8c7
      a.add(petal, tint, r * Math.cos(theta), 0.006, r * Math.sin(theta), 0.079, 1, 0.045, theta * 1.7)
    }
  }
  branch(a, bark, 0, 0, fork, 0.09, 0.765, trunk * 0.704)
  a.add(spray, sun, 0.095, 0.826, -0.046, 1.361, 0.353, 1.34, 0.38)
  for (let i = 0; i < 4; i++) {
    const angle = 1.568 * i + 0.31 + 0.122 * (i % 2)
    const x = Math.cos(angle),
      z = -Math.sin(angle)
    const level = crownHeight - 0.071 + ((i * 7) % 5) * 0.017
    const start = fork - 0.052 + (i % 3) * 0.037
    const r = reach - 0.037 * (i % 3)
    if (detail === 2) {
      const joint = start + 0.158
      branch(a, bark, angle, 0, start, 0.238, joint, trunk * 0.675)
      branch(a, bark, angle, 0.214, joint - 0.013, r, level - 0.033, trunk * 0.449)
      branch(a, bark, angle, 0.218, joint - 0.01, 0.31, level, trunk * 0.363)
    } else branch(a, bark, angle, 0, start, r, level, trunk * 0.58)
    a.add(spray, i % 2 ? side : under, x * r, level, z * r, 1.118, depth, 1.56, angle, 0.089)
    if (gold)
      a.add(bud, 0xffbe21, x * r * 1.15, level + 0.123, z * r * 1.15, 0.82, 0.215, 1.048, angle, 0.082)
    if (detail !== 2) continue
    const f = i % 2 ? sun : side
    a.add(
      spray,
      f,
      x * r * 0.99 + z * 0.204,
      level + 0.092,
      z * r * 0.99 - x * 0.204,
      1.015,
      depth * 0.892,
      1.037,
      angle - 0.22,
      0.105,
    )
    a.add(
      spray,
      i % 2 ? under : side,
      x * r * 0.814 - z * 0.416,
      level - 0.019,
      z * r * 0.814 + x * 0.416,
      0.962,
      depth * 0.696,
      0.78,
      angle + 0.052,
      -0.022,
    )
    // Flowers catch the sun on the outside edge of each branch.
    for (let j = 0; j < 5; j++) {
      const off = (j - 2) * 0.2
      const edge = r + (0.424 - 0.064 * Math.abs(j - 2))
      const tint = gold ? (j % 2 ? 0xffd52a : 0xff9725) : j % 2 ? 0xffd2d5 : 0xff86a8
      const y = level + (j % 2 ? 0.142 : -0.017)
      a.add(bud, tint, x * edge + z * off, y, z * edge - x * off, 0.349, 0.139, 0.332, angle - 0.43, 0.17)
      if (j % 2 === 0)
        a.add(
          bud,
          gold ? 0xffe23c : 0xffc4cb,
          x * (edge + 0.058) + z * off,
          y + 0.041,
          z * (edge + 0.058) - x * off,
          0.195,
          0.11,
          0.227,
          angle,
          0.061,
        )
    }
  }
}

function casuarina(a: Art, detail: number) {
  branch(a, 0x815c43, 0, 0, 0, 0, 0.813, 0.127)
  // A tall wind-break, with sloping tiers of fine grey-green foliage.
  for (let i = 0; i < (detail ? 3 : 2); i++) {
    const radius = 1.99 - i * 0.347
    const y = detail ? 0.577 + 0.101 * i : 0.598 + 0.121 * i
    const colour = i === 0 ? 0x327f56 : i === 1 ? 0x479558 : 0x78ad44
    a.add(taper, colour, 0, y, 0, radius, detail ? 0.47 : 0.582, radius * 0.92, i * 0.56)
    if (detail !== 2) continue
    for (let j = 0; j < 5; j++) {
      const angle = 1.257 * j + i * 1.75
      const x = Math.cos(angle),
        z = -Math.sin(angle)
      const r = radius * (j % 2 ? 0.338 : 0.28)
      a.add(
        spray,
        j % 2 ? colour : i === 0 ? 0x31875c : i === 1 ? 0x53a15d : 0x94bc54,
        x * r,
        y - 0.067 + (j % 3) * 0.052,
        z * r,
        radius * 0.45,
        0.277 - i * 0.026,
        radius * 0.662,
        angle,
        j % 2 ? 0.546 : 0.117,
      )
    }
  }
}

type Point = [number, number, number]
function triangle(a: Art, colour: number, p: Point, q: Point, r: Point) {
  const idx = a.p.length / 3
  const n = new T.Triangle(new T.Vector3(...p), new T.Vector3(...q), new T.Vector3(...r)).getNormal(
    new T.Vector3(),
  )
  const c = new T.Color(colour)
  a.p.push(...p, ...q, ...r)
  a.i.push(idx, idx + 1, idx + 2)
  for (let j = 0; j < 3; j++) {
    a.n.push(n.x, n.y, n.z)
    a.c.push(c.r, c.g, c.b)
  }
}

function palm(a: Art, detail: number) {
  const bark = 0x997657
  if (detail === 2) {
    branch(a, bark, 0, 0, 0, 0.042, 0.34, 0.144)
    branch(a, 0x936648, 0, 0.042, 0.331, 0.141, 0.619, 0.118)
    branch(a, bark, 0, 0.141, 0.601, 0.153, 0.814, 0.106)
    for (let i = 0; i < 7; i++) {
      const h = 0.09 + i * 0.094
      const x = h < 0.34 ? h * 0.124 : h < 0.612 ? 0.042 + (h - 0.34) * 0.35 : 0.151
      const w = 0.151 - h * 0.046
      a.add(stem, 0xb79262, x, h, 0, w, 0.017, w)
    }
  } else branch(a, bark, 0, 0, 0, 0.153, 0.81, 0.123)
  const count = detail === 2 ? 12 : detail === 1 ? 10 : 8
  for (let i = 0; i < count; i++) {
    const angle = 2.4 * i
    const f = Math.cos(angle),
      s = Math.sin(angle)
    const pt = (u: number, y: number, side: number): Point => [0.153 + f * u - s * side, y, -s * u - f * side]
    const low = i % 2 === 0
    const length = low ? 1.124 : 0.911
    const y = low ? 0.829 : 0.95
    const drop = low ? 0.215 : 0.158
    const colour = low ? 0x289442 : 0x70b431,
      light = low ? 0x57af40 : 0xa5d835
    // Folded ribbons make the crowns legible at mid distance.
    const base = pt(-0.025, 0.799, 0)
    const top = pt(length * 0.443, y + 0.028, 0)
    const end = pt(length, y - drop, 0)
    for (const sign of [-1, 1]) {
      const elbow = pt(length * 0.454, y - 0.038, 0.206 * sign)
      const tint = sign === 1 ? light : colour
      if (!detail) {
        triangle(a, tint, base, end, elbow)
        continue
      }
      triangle(a, tint, base, top, elbow)
      triangle(a, tint, top, end, elbow)
      if (detail !== 2) continue
      for (let j = 0; j < 4; j++) {
        const u = 0.443 + j * 0.115
        const v = y + 0.026 - ((u - 0.442) * (drop + 0.026)) / 0.557
        const point = pt(length * (u + 0.188), v - 0.121, (0.262 - j * 0.035) * sign)
        triangle(
          a,
          tint,
          pt(length * u, v, 0),
          pt(length * (u + 0.135), v - (0.135 * (drop + 0.026)) / 0.557, 0),
          point,
        )
      }
    }
  }
  if (detail === 2)
    for (let j = 0; j < 5; j++) {
      const t = 1.257 * j
      a.add(
        spray,
        j % 2 ? 0xdd8e38 : 0xafa428,
        0.154 + 0.125 * Math.cos(t),
        0.766 - (j % 2) * 0.022,
        0.125 * Math.sin(t),
        0.167,
        0.058,
        0.155,
      )
    }
}

// A painted turf wash and a few folded blades. Only the sunlit patches
// carry a small yellow-orange pea flower inspired by Townsville stylo.
export function parkGrass(flowers: boolean) {
  const a = new Art()
  const patch = new T.CircleGeometry(1, 7).rotateX(-Math.PI / 2)
  const grass = [0x59ab3d, 0x99d23a, 0x3b9c45, 0x79bd3a]
  const spots = flowers
    ? [
        [0, 0],
        [1.04, -0.19],
        [-0.85, 0.37],
        [0.52, 0.24],
        [-0.33, -0.19],
        [-1.42, 0.08],
      ]
    : [
        [0.14, 0.32],
        [0.88, 0.32],
        [-0.65, 0.18],
        [-0.34, -0.13],
        [-1.24, -0.39],
        [1.37, -0.05],
        [0.14, -0.33],
      ]
  for (const [k, [x, z]] of spots.entries()) {
    const theta = k * 2.4
    const size = 1 - k * 0.084
    a.add(
      patch,
      k === 0 ? 0x87cf60 : k % 2 ? 0x5dba57 : 0x80ca51,
      x,
      -k * 0.0018,
      z,
      k ? size * 0.67 : 1.518,
      1,
      k ? size * 0.36 : 0.615,
      theta,
    )
    for (let j = 0; j < 5; j++) {
      const h = j * 2.4 + theta
      const c = Math.cos(h),
        s = Math.sin(h)
      const y = ((flowers ? 0.524 : 0.446) - 0.033 * j) * size
      const len = (0.419 - 0.038 * j) * size
      const width = len * 0.28
      triangle(
        a,
        grass[(k + j) % 4],
        [x - width * s, -0.046, z - width * c],
        [x + len * c, y, z - len * s],
        [x + width * s, -0.046, z + width * c],
      )
    }
    if (flowers && k < 4) {
      const y = 0.398 * size
      for (let j = 0; j < 3; j++) {
        const angle = j * 2.094 + theta
        const c = Math.cos(angle),
          s = Math.sin(angle)
        a.add(
          bud,
          grass[j],
          x + 0.161 * c * size,
          y * 0.43,
          z - 0.161 * s * size,
          0.394 * size,
          0.092 * size,
          0.161 * size,
          angle,
          0.268,
        )
      }
      a.add(stem, 0x418a2f, x, y * 0.451, z, 0.032, 1.13 * y, 0.032)
      a.add(bud, 0xffab0e, x, y, z, 0.243 * size, 0.123 * size, 0.218 * size, theta, 0.072)
      a.add(bud, 0xffeb33, x + 0.052, y + 0.065, z, 0.207 * size, 0.117 * size, 0.128 * size, theta, 0.41)
    }
  }
  patch.dispose()
  return a.geo()
}

const cache = new Map<number, T.BufferGeometry>()
export function parkCanopy(form: number) {
  const saved = cache.get(form)
  if (saved) return saved
  const kind = (form % 10) + 10
  const detail = form >= 30 ? 0 : form >= 20 ? 1 : 2
  if (kind === 10) {
    const geo = rainCanopy(844, detail, 1, true)
    cache.set(form, geo)
    return geo
  }
  const a = new Art()
  if (kind === 14) casuarina(a, detail)
  else if (kind === 13) palm(a, detail)
  else roadside(a, kind, detail)
  const geo = a.geo()
  cache.set(form, geo)
  return geo
}

export function parkForm(kind: number, distance: number, d: number, seed: number) {
  if (distance > 119 + (seed % 33) + d * 0.5 || d > 63) return kind + 20
  // The ferns and extra leaf sprays only resolve within a few tree heights.
  const close = kind === 10 ? 24 + (seed % 10) : 38 + (seed % 18)
  if (distance > close || d > 16) return kind + 10
  return kind
}

// Showcase the detailed version in the field guide, using typical
// crown proportions. Keep the real size ratio on the rolling body.
export function parkSpecimen(kind: number) {
  const mesh = new T.Mesh(parkCanopy(kind), mat)
  const r = kind === 14 ? 0.31 : kind === 13 ? 0.337 : 0.457
  mesh.scale.set(r, 1, r)
  return mesh
}

export function parkSticker(t: Item) {
  const [r, kind] = t.crown!
  const mesh = new T.Mesh(parkCanopy(kind === 0 ? 20 : kind + 10), mat)
  mesh.scale.set(r / t.s, 1, r / t.s)
  return mesh
}
