import * as T from 'three'
import { Batch } from '../../landmarks'
import { stencil } from '../../stencil'
import { along, dist, inPoly, mulberry, segDist, type Pt } from '../../geo'
import { beach, docks, picnic, walk } from './trip'

const cream = 0xfff8df,
  teal = 0x008783,
  ink = 0x153858,
  coral = 0xff5339,
  gold = 0xffbc16
const sides = [-1, 1]

function sign(b: Batch, x: number, z: number, text: string, facing: number) {
  for (const s of sides) b.drum(x + s * 2, 0.5, z, 0.11, 3.8, ink, 6)
  b.box(x, 3, z, 5.8, 1.56, 0.26, cream)
  b.box(x, 3.09, z, 5.6, 1.37, 0.29, teal)
  stencil(b, text, (u, v) => [x + u * facing, 3.77 + v, z + 0.16 * facing], 5, 0.72, cream)
}

export function launch() {
  const b = new Batch()
  b.box(0, -0.52, 0, 9, 0.47, 12, cream)
  b.box(0, -0.72, 0, 9.08, 0.22, 12.06, coral)
  b.box(0, -0.06, 0, 9, 0.06, 12, 0xe9b66a)
  for (let j = -11; j <= 11; j++) b.box(0, 0, j / 2, 8.95, 0.008, 0.025, 0xc1844e)
  // Two wheelhouses and sheltered bench seats frame the open centre deck.
  for (const s of sides) {
    b.box(s * 3, -1.4, 0, 1.94, 0.76, 11.9, ink)
    b.box(s * 2.77, 0, 0, 0.12, 0.015, 12, cream)
    for (const e of sides) {
      const x = s * 3.96,
        z = e * 4.35
      b.box(x, 0, z, 1.08, 0.91, 3.3, cream)
      b.box(x, 0.23, z, 1.1, 0.27, 3.33, teal)
      b.box(x, 0.83, z, 1.1, 0.12, 3.36, gold)
      if (s === e) {
        b.box(x, 0.95, z, 1.05, 1.11, 3.17, ink)
        for (let j = -1; j <= 1; j++) b.box(x, 0.96, z + j, 1.09, 1.08, 0.09, cream)
        b.box(x, 2.04, z, 1.39, 0.19, 3.51, cream)
        b.box(x, 2.22, z, 1.42, 0.1, 3.54, coral)
        b.drum(x, 2.32, z, 0.049, 1.4, ink, 6)
        b.box(x, 3.56, z, 0.74, 0.1, 0.13, cream)
        b.tri([x, 3.13, z], [x, 3.5, z], [x, 3.27, z - 0.91], gold)
      } else {
        for (const j of sides) b.drum(x, 0.93, z + j * 1.5, 0.055, 0.63, ink, 5)
        b.box(x, 1.52, z, 0.09, 0.1, 3.13, ink)
      }
      // Quartered life rings and black rubber fenders.
      for (let j = 0; j < 12; j++) {
        const a = (j * Math.PI) / 6,
          p = (a: number): [number, number, number] => [
            x - 0.6 * s,
            0.75 + Math.sin(a) * 0.36,
            z + Math.cos(a) * 0.36,
          ]
        b.rod(p(a), p(a + Math.PI / 6), 0.095, j % 3 ? coral : cream, 6)
      }
      for (const j of sides) b.drum(s * 4.55, -0.98, z + j, 0.26, 0.98, ink, 7)
    }
  }
  b.drum(0, 0.01, 0, 2.36, 0.01, cream, 32)
  b.drum(0, 0.02, 0, 2.19, 0.01, teal, 32)
  for (const s of sides) stencil(b, 'SOUTH', (u, v) => [s * u, 0.025, s * (v + 4.18)], 4.1, 0.81, ink)
  return b.build('Island shuttle')
}

export function gangway() {
  const b = new Batch()
  b.box(0, -0.18, 2, 5.6, 0.18, 4, 0x8cb9c2)
  for (let k = 0; k < 10; k++) b.box(0, 0, 0.2 + k * 0.4, 5.5, 0.019, 0.064, cream)
  for (const s of sides) {
    b.box(s * 2.5, 0, 2, 0.35, 0.037, 4, gold)
    for (let j = 0; j <= 4; j++) b.drum(s * 2.8, 0, j, 0.05, 1, ink, 6)
    b.box(s * 2.8, 0.95, 2, 0.13, 0.12, 4, coral)
  }
  return b.build('Gangway')
}

function palm(b: Batch, x: number, z: number, h: number) {
  b.rod([x, 0.4, z], [x + 0.7, h, z], 0.21, 0x986443, 7)
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4,
      u = Math.cos(a),
      v = Math.sin(a),
      y = h + (i % 3) * 0.34
    const cx = x + 0.7 + 1.8 * u,
      cz = z + 1.8 * v
    for (const s of sides)
      b.quad(
        [x + 0.7, h, z],
        [cx + 0.65 * v * s, y, cz - 0.65 * u * s],
        [cx + 1.9 * u, y - 1.36, cz + 1.9 * v],
        [cx, y + 0.31, cz],
        s < 0 ? 0x23955a : 0x75bd3f,
      )
  }
  b.orb(x + 0.63, h - 0.2, z, 0.49, 0.38, 0.52, 0xb6c231)
}

function skyline(b: Batch) {
  const rand = mulberry(314)
  b.box(25, -1, -302, 410, 1.58, 98, 0x67b778)
  for (let i = 0; i < 45; i++) {
    const x = -127 + 4.8 * i,
      z = -287 - rand() * 44,
      h = 9 + rand() * 53
    const paint = [0x4585ac, 0x659db9, 0x326c93, 0x68b1c2][i % 4]
    b.box(x, 0, z, 6, h, 8, paint)
    for (let j = 4; j < h; j += 4) b.box(x, j, z, 6.06, 0.7, 8.1, 0xc5e2e4)
    b.box(x, h, z, 4, 2, 5, cream)
  }
  for (const x of [21, 38, 55]) {
    b.box(x, 0, -266, 12, 46, 9, 0x347599)
    for (const s of sides) b.box(x + 5.3 * s, 0, -266, 1.6, 46, 10, cream)
    for (let j = 1; j < 46; j += 1.8) b.box(x, j, -261.5, 10, 0.38, 0.21, 0x8ed5e1)
  }
  b.orb(41, 46, -266, 33, 3, 7, cream, 24, 5)
  b.box(41, 48, -266, 54, 1.2, 10, 0x45a469)
  for (let j = 0; j < 32; j++) {
    const a = (j * Math.PI) / 16,
      rim = (a: number): [number, number, number] => [101 + Math.cos(a) * 17, 23 + Math.sin(a) * 17, -286]
    b.rod(rim(a), rim(a + Math.PI / 16), 0.41, cream)
    if (!(j % 2)) b.rod([101, 23, -286], rim(a), 0.11, cream)
    b.box(...rim(a), 1.5, 1, 1.2, teal)
  }
  for (const s of sides) b.rod([101, 23, -286], [101 + s * 6, 0, -286], 0.8, cream)
  for (let i = -3; i <= 3; i++) {
    const x = 65 + i * 5.5
    b.box(x, 0, -260, 5.4, 5.7, 7, 0x43899a)
    b.box(x, 0, -256.4, 0.44, 6, 0.44, cream)
    b.box(x, 5.7, -260, 5.8, 0.65, 10, 0x137a9a)
  }
  b.box(65, 0, -253, 28, 0.55, 7, 0xd9b792)
  sign(b, 65, -255.5, 'MARINA SOUTH', 1)
}

export function landscape(rings: Pt[][]) {
  const b = new Batch(),
    rand = mulberry(18)
  b.box(0, -1, -115, 1100, 1, 1100, 0x1eb6cf)
  for (let i = 0; i < 1300; i++) {
    const x = rand() * 300 - 150,
      z = rand() * 345 - 255
    b.quad(
      [x, 0.013, z],
      [x - 0.8, 0.013, z + 0.16],
      [x + rand() * 3, 0.013, z + 0.15],
      [x + 1.4, 0.013, z - 0.04],
      i % 2 ? 0x72e3df : 0x13a2c6,
    )
  }
  skyline(b)
  for (const [i, p] of rings.entries()) {
    const top = p.map(([x, z]): [number, number, number] => [x, 0.5, z])
    for (const [a, c, d] of T.ShapeUtils.triangulateShape(
      p.map((q) => new T.Vector2(...q)),
      [],
    ))
      b.tri(top[a], top[d], top[c], i === 1 ? 0x91cb62 : 0x83c762)
    b.skin(
      top.map(([x, , z]) => [x, -0.1, z]),
      top,
      0xeac67d,
    )
    for (const [x, z] of p) {
      const u = x + rand() * 8 - 4,
        v = z + rand() * 8 - 4
      if (
        !inPoly(u, v, p) ||
        (Math.abs(u) < 6 && v < 24) ||
        (u > 38 && v < -13) ||
        walk.some((q, j) => j && segDist(u, v, walk[j - 1], q) < 10)
      )
        continue
      const h = 3 + rand() * 6
      if (rand() < 0.22) palm(b, u, v, h)
      else {
        b.drum(u, 0.4, v, 0.36, h, 0x855a33, 5)
        b.orb(u, h * 0.81, v, 3.3, h * 0.41, 3.3, rand() < 0.5 ? 0x138260 : 0x4aac4b, 7, 3)
        b.orb(u + 1, h, v, 2.45, h * 0.26, 2.33, 0x76bd39, 6, 3)
      }
    }
  }
  // Wider sandy verge on the inside of the bay and a dry ribbon above it.
  for (const path of [walk.slice(1), beach]) {
    const sand = path === beach
    for (let i = 1; i < path.length; i++) {
      const a = path[i - 1],
        d = path[i],
        x = (a[0] + d[0]) / 2,
        z = (a[1] + d[1]) / 2
      const yaw = Math.atan2(d[1] - a[1], d[0] - a[0]),
        length = dist(a, d)
      if (sand) {
        b.box(x, 0.03, z, length + 1, 0.49, 9, 0xffe1a1, yaw)
        b.drum(a[0], 0.03, a[1], 4.5, 0.49, 0xffe1a1)
      }
      b.box(x, 0.12, z, length, 0.43, 5.2, sand ? 0xffde93 : 0xe8cd9c, yaw)
      b.drum(d[0], 0.12, d[1], 2.6, 0.43, sand ? 0xffde93 : 0xe8cd9c)
      if (!sand && i >= 4 && i <= 6) {
        b.box(x, -0.1, z, length, 0.66, 5, 0xc1c8bd, yaw)
        for (const s of sides)
          b.box(
            x - 2.4 * s * Math.sin(yaw),
            0.56,
            z + 2.4 * s * Math.cos(yaw),
            length,
            0.21,
            0.27,
            cream,
            yaw,
          )
      }
    }
    for (const { x, z, h } of along(path, 3)) {
      b.box(x, 0.566, z, 0.16, 0.024, 1.23, sand ? 0xf1a654 : cream, h)
      if (sand) b.box(x - 1.6, 0.558, z, 0.32, 0.018, 0.14, 0xeba863, h)
    }
  }
  for (const [x, z] of [
    [44, -28],
    [44, -37],
    [43, -53],
    [51, -70],
    [68, -90],
    [84, -10],
    [14, 39],
    [28, 38],
    [-8, 18],
  ])
    palm(b, x, z, 7 + rand() * 3)
  for (const [i, [x, z]] of docks.entries()) {
    const dir = i ? 1 : -1,
      w = i ? 8 : 16,
      l = i ? 10 : 20
    b.box(x, -0.3, z + dir * (10 + l / 2), w, 0.85, l, 0xc88d5e)
    for (let j = 0; j < l; j++)
      b.box(x, 0.55, z + dir * (10.5 + j), w, 0.008, 0.94, j % 2 ? 0xe9b983 : 0xdda571)
    for (const s of sides) {
      b.drum(x + 3.1 * s, 0.55, z + dir * 10.6, 0.26, 0.84, ink)
      b.drum(x + 3.1 * s, 1.39, z + dir * 10.6, 0.31, 0.14, gold)
      b.box(x + s * 2.4, 0.56, z + dir * (10 + l / 2), 0.15, 0.025, l, cream)
      for (let j = 0; j < l; j += 3)
        b.drum(x + s * (w / 2 - 0.34), -0.28, z + dir * (11 + j), 0.17, 1.8, ink, 6)
    }
  }
  sign(b, 59.7, -233, 'ST JOHNS', -1)
  sign(b, -5.6, 16, 'ST JOHNS', -1)
  sign(b, 50, 10, 'LAZARUS', 1)
  for (let i = 0; i < 9; i++) {
    const x = 75.4,
      z = -22 - i * 5.14
    b.drum(x, 0, z, 0.23, 0.48, coral, 8, 0.12)
    b.drum(x, 0.48, z, 0.12, 0.13, cream, 8)
  }
  // The checked blanket is visible on the outward leg too.
  for (let i = 0; i < 10; i++)
    for (let j = 0; j < 6; j++)
      b.box(
        picnic[0] + i - 3.5,
        0.57,
        picnic[1] + j - 2.5,
        1,
        0.025,
        1,
        [cream, 0xff9982, coral][(i % 2) + (j % 2)],
      )
  return b.build('Southern Islands')
}

export function spread() {
  const b = new Batch()
  b.drum(0, 0, 0, 0.074, 4.9, cream)
  for (let i = 0; i < 12; i++) {
    const p = (j: number): [number, number, number] => [
      2.7 * Math.cos((j * Math.PI) / 6),
      4.15,
      2.7 * Math.sin((j * Math.PI) / 6),
    ]
    b.tri([0, 5.4, 0], p(i + 1), p(i), i % 2 ? coral : cream)
    b.rod(p(i), p(i + 1), 0.11, i % 2 ? coral : cream, 6)
  }
  b.orb(0, 5.4, 0, 0.2, 0.24, 0.2, gold)
  return b.build('Picnic shade')
}
