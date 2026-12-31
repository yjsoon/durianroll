import * as T from 'three'
import { Batch } from '../../landmarks'
import { stencil } from '../../stencil'
import { mat } from '../../art'
import { portGeometry } from '../../ships'
import { mulberry } from '../../geo'
import { columns, rails, lanes, labels, height, width, short } from './yard'

const ink = 0x18344b,
  navy = 0x214d65,
  white = 0xfff8dc,
  mint = 0x37c7ae,
  teal = 0x07867d
const gold = 0xffb51c,
  red = 0xda4336
const paint = [gold, red, 0x2872bc, mint, 0xd56641, 0x787ac4]
const both = [-1, 1]
export function mesh(b: Batch) {
  return b.build('').children[0] as T.Mesh
}

export function container(length: number, index: number) {
  const b = new Batch(),
    tint = paint[index % paint.length],
    detail = length === short
  b.box(0, 0, 0, length, height, width - 0.06, tint)
  for (const s of both) {
    const x = s * (length / 2 - 0.06),
      z = s * (width / 2 - 0.03)
    for (const v of both) b.box(x, 0, z * v, 0.12, height, 0.07, ink)
    for (const y of [0, height - 0.09]) b.box(0, y, z, length, 0.09, 0.06, navy)
    for (let i = 0; i < 2; i++) b.box(x + s * 0.06, 0.1, (i - 0.5) * 1.1, 0.04, 2.36, 0.067, white)
    if (!detail) continue
    for (let i = -9; i <= 9; i++) b.box(i * 0.29, 0.14, z, 0.103, 2.31, 0.059, tint)
    b.box(0, 0.8, z + s * 0.03, 3.32, 1.04, 0.04, ink)
    stencil(b, ['1 GOLD', '2 RED', '3 BLUE'][index], (u, v) => [s * u, 1.33 + v, s * 1.25], 2.95, 0.59, white)
    for (const v of both) b.box(v * 2.57, 0.32, s * 1.224, 0.38, 0.34, 0.016, white)
  }
  if (detail) stencil(b, String(index + 1), (u, v) => [u, height + 0.01, -v], 1.33, 1.58, white)
  return mesh(b)
}

export function gantry() {
  const b = new Batch()
  for (const x of columns) {
    for (const z of rails) {
      for (const dz of [-0.74, 0.74]) {
        b.rod([x - 0.62, 0.71, z + dz], [x + 0.62, 0.71, z + dz], 0.71, ink, 14)
        b.rod([x - 0.68, 0.71, z + dz], [x + 0.68, 0.71, z + dz], 0.34, gold, 10)
      }
      b.box(x, 1.26, z, 1.4, 0.62, 3, teal)
      b.box(x, 1.88, z, 0.99, 13.5, 1, mint)
      for (let j = 0; j < 4; j++) b.box(x, 1.9 + j * 0.35, z, 1.02, 0.35, 1.02, j % 2 ? ink : gold)
      b.rod([x, 4, z], [x, 15, 9.5], 0.19, teal)
    }
    b.box(x, 14.9, 5.5, 0.85, 1.16, 27, teal)
    b.box(x, 16.06, 5.5, 0.94, 0.18, 27, white)
    b.rod([x, 16, -7.9], [x, 19, 2], 0.09, ink)
    b.rod([x, 19, 2], [x, 16, 14], 0.09, ink)
    b.box(x, 16, 2, 0.6, 3, 0.6, mint)
    b.drum(x, 19, 2, 0.2, 0.39, red)
  }
  for (const z of rails) {
    for (const x of columns) b.box(x, 16, z, 0.64, 4.3, 0.77, mint)
    b.box(0, 19.5, z, 10, 1.52, 1, teal)
  }
  b.box(0, 18, 17, 9, 1.7, 0.55, ink)
  stencil(b, 'PASIR PANJANG', (u, v) => [u, 18.82 + v, 17.3], 8.1, 0.84, white)
  return mesh(b)
}

export function spreader() {
  const b = new Batch()
  b.box(0, -0.22, 0, short, 0.22, width, gold)
  b.box(0, -0.06, 0, 5.41, 0.067, 1.87, teal)
  for (const s of both) {
    for (let j = -9; j <= 9; j++) b.box(j * 0.3, -0.2, s * 1.22, 0.15, 0.18, 0.022, ink)
    b.box(0, 0.002, s * 1.06, 5.94, 0.01, 0.06, white)
    for (const v of both) {
      b.drum(2.81 * v, 0, 0.96 * s, 0.106, 0.3, ink, 8)
      b.drum(2.81 * v, 0.3, 0.96 * s, 0.1, 0.15, red, 8)
    }
  }
  stencil(b, 'RIDE', (u, v) => [u, 0.014, -v], 2.93, 0.88, white)
  return mesh(b)
}

export function shipDeck() {
  const b = new Batch()
  b.box(0, -0.71, 0, 18, 0.53, 6, ink)
  b.box(0, -0.18, 0, 18, 0.18, 6, 0xd96c47)
  b.box(-6, 0, 0, 3, 2.4, 4, white)
  b.box(-6, 1.47, 0, 3.04, 0.62, 4.04, navy)
  b.box(-6, 2.4, 0, 3.25, 0.17, 4.19, gold)
  b.drum(-6, 2.57, 0, 0.41, 0.5, ink)
  for (const s of both) {
    b.box(0, 0, s * 1.38, 6.54, 0.02, 0.14, gold)
    for (let j = -2; j <= 2; j++) b.box(-6 + j * 0.53, 1.47, s * 2.04, 0.051, 0.62, 0.05, white)
    for (let x = -8; x < 9; x += 2) b.drum(x, -0.42, 3 * s, 0.32, 0.24, ink, 9)
  }
  stencil(b, 'PPT 07', (u, v) => [u - 6, 0.89 + v, 2.02], 2.59, 0.55, ink)
  return mesh(b)
}

export function harbour(scene: T.Scene, spacing: number[], giant: boolean) {
  const b = new Batch(),
    rnd = mulberry(3174)
  for (let i = -16; i < 16; i++)
    for (let j = -18; j < 10; j++) {
      const step = giant ? 68 : 30,
        x = i * step,
        z = j * step
      b.quad(
        [x, 0, z],
        [x, 0, z + step],
        [x + step, 0, z + step],
        [x + step, 0, z],
        j < 0 ? 0x20b5c9 : 0xb0b5b4,
      )
    }
  for (let i = -12; i <= 12; i++)
    for (let j = 0; j < 20; j++) {
      if (Math.abs(i) < (giant ? 5 : 2)) continue
      b.box(i * 25, 0, 42 + j * 7, 21, 4 + 2.6 * Math.floor(4 * rnd()), 6, paint[Math.floor(6 * rnd())])
    }
  for (let i = 0; i < 550; i++) {
    const x = rnd() * 210 - 105,
      z = -1 - 110 * rnd()
    b.quad(
      [x, 0.011, z],
      [x, 0.011, z + 0.12],
      [x + 1, 0.011, z + 0.12],
      [x + 0.5 + rnd() * 2, 0.011, z],
      i % 3 ? 0x52d1d4 : 0xb3ece0,
    )
  }
  for (const z of rails) {
    b.box(0, 0, z, 180, 0.012, 0.24, navy)
    b.box(0, 0.012, z, 180, 0.008, 0.11, 0xd9dad2)
  }
  for (let i = -26; i <= 26; i++) {
    b.box(i * 2, 0, 0.22, 1.98, 0.026, 0.43, i % 2 ? ink : gold)
    b.box(i * 4, 0, 18, 0.026, 0.005, 36, 0x829191)
  }
  for (let i = 0; i < 10; i++) b.box(0, 0, i * 4, 110, 0.005, 0.027, 0x829191)
  for (const s of both) {
    b.box(8 * s, 0.006, 12, 3.76, 0.005, 24, 0x768790)
    for (let i = 0; i < 12; i++) b.box(8 * s, 0.011, 1 + i * 2, 0.089, 0.008, 1.2, white)
    b.box(s * 1.3, 0.01, 21, 0.12, 0.01, 5, white)
    b.box(s * 2.1, 0.012, 19.48, 1.25, 0.012, 1.8, teal)
    stencil(b, 'WAIT', (u, v) => [s * 2.1 + u, 0.027, 19.48 - v], 1.11, 0.34, white)
    for (let j = 3; j < 9; j++)
      for (const v of both) b.box(s * j, 0.02, 20.6 + v * 0.28, 0.15, 0.009, 0.71, gold, s * v * 0.54)
    for (const z of [20.8, 19.8, 18.8]) b.box(0.34 * s, 0.021, z, 0.72, 0.01, 0.15, white, s * 0.45)
  }
  for (const [i, z] of lanes.slice(0, 3).entries()) {
    b.box(0, 0.01, z, 6.56, 0.015, 2.87, navy)
    for (const s of both) b.box(0, 0.025, z + s * 1.33, 6.4, 0.012, 0.12, gold)
    stencil(b, labels[i], (u, v) => [u, 0.031, z - v], 1.8, 1.65, white)
  }
  for (const s of both) {
    b.drum(3 * s, -0.2, -24, 0.55, 0.71, gold, 8, 0.28)
    b.drum(3 * s, 0.5, -24, 0.066, 2, white, 6)
  }
  b.box(0, 2.35, -24, 6.26, 0.9, 0.23, navy)
  stencil(b, 'HOME', (u, v) => [u, 2.81 + v, -23.87], 2.6, 0.5, white)
  scene.add(mesh(b))
  // Only the middle crane needs a trolley simulation. Its neighbours use
  // the harbour's actual along-quay offsets and shared distant silhouette.
  const xs = spacing.filter((x) => x && (giant || Math.abs(x) < 170))
  const cranes = new T.InstancedMesh(portGeometry(12, 2), mat, xs.length)
  const m = new T.Matrix4().makeRotationY(Math.PI / 2)
  xs.forEach((x, i) => cranes.setMatrixAt(i, m.setPosition(x, 0, 19)))
  scene.add(cranes)
  const ships = new T.InstancedMesh(portGeometry(1, 2), mat, 5)
  for (let i = 0; i < 5; i++)
    ships.setMatrixAt(
      i,
      new T.Matrix4().makeScale(0.42, 0.52, 0.42).setPosition(105 * (i - 2) + 22, 0, -105 - 19 * (i % 2)),
    )
  scene.add(ships)
}
