import * as T from 'three'
import { Batch } from '../../landmarks'
import { stencil } from '../../stencil'
import { mat } from '../../art'
import { portGeometry } from '../../ships'
import { mulberry } from '../../geo'
import { columns, rails, lanes, labels, height, width, short, giantGate, neighbours } from './yard'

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

export function container(length: number, index: number, distant = false) {
  const b = new Batch(),
    tint = paint[index % paint.length],
    rib = new T.Color(tint).multiplyScalar(0.69).getHex(),
    detail = length === short
  b.box(0, 0, 0, length, height, width - 0.06, tint)
  if (distant && !detail) {
    b.box(0, height - 0.13, 0, length, 0.13, width, navy)
    b.box(2, height, 0, 2.7, 0.03, 1.55, white)
    return mesh(b)
  }
  for (const s of both) {
    const x = s * (length / 2 - 0.06),
      z = s * (width / 2 - 0.03)
    for (const v of both) b.box(x, 0, z * v, 0.12, height, 0.07, ink)
    for (const y of [0, height - 0.09]) b.box(0, y, z, length, 0.09, 0.06, navy)
    for (let i = 0; i < 2; i++) b.box(x + s * 0.06, 0.1, (i - 0.5) * 1.1, 0.04, 2.36, 0.067, white)
    if (!detail) {
      // Corrugation, contrasting corner locks and a pair of cargo stamps.
      // Thin surface strips keep the distant model inexpensive.
      for (let j = -14; j <= 14; j++) {
        const u = j * 0.4,
          t = s * (width / 2 - 0.024)
        b.quad([u, 0.12, t], [u + s * 0.093, 0.12, t], [u + s * 0.093, 2.47, t], [u, 2.47, t], rib)
      }
      b.box(3.95, 1.72, z, 1.58, 0.48, 0.064, white)
      b.box(-4.91, 1.94, z, 0.53, 0.23, 0.063, gold)
      b.box(x + s * 0.051, 1.58, 0, 0.046, 0.29, 1.08, white)
      b.box(x + s * 0.053, 0.55, 0, 0.047, 0.16, 1.84, navy)
      for (const dir of both) b.box(x + s * 0.05, 0.1, dir * 1.07, 0.04, 2.34, 0.092, navy)
      continue
    }
    for (let i = -9; i <= 9; i++) {
      const u = i * 0.29,
        r = 1.199 * s
      b.quad([u, 0.105, r], [u + s * 0.105, 0.105, r], [u + s * 0.105, 2.46, r], [u, 2.46, r], rib)
    }
    b.box(0, 0.8, z + s * 0.03, 3.32, 1.04, 0.04, ink)
    stencil(b, ['1 GOLD', '2 RED', '3 BLUE'][index], (u, v) => [s * u, 1.33 + v, s * 1.25], 2.95, 0.59, white)
    for (const v of both) b.box(v * 2.57, 0.32, s * 1.224, 0.38, 0.34, 0.016, white)
  }
  if (detail) stencil(b, String(index + 1), (u, v) => [u, height + 0.01, -v], 1.33, 1.58, white)
  return mesh(b)
}

export function gantry(distant = false) {
  const b = new Batch()
  for (const x of columns) {
    for (const z of rails) {
      // Compact pads read as the contact shadow under the bogie.
      b.box(x, 0.018, z, 1.54, 0.008, 3.21, 0x647480)
      for (const dz of [-0.74, 0.74]) {
        b.rod([x - 0.62, 0.71, z + dz], [x + 0.62, 0.71, z + dz], 0.71, ink, 14)
        if (distant) continue
        // Batch.rod is open at both ends. Cap the tyres and hubs explicitly.
        for (const side of both) {
          const end = x + side * 0.62
          for (let k = 0; k < 14; k++) {
            const a = (k * Math.PI) / 7,
              n = a + Math.PI / 7
            b.tri(
              [end, 0.71, z + dz],
              [end, 0.71 + 0.71 * Math.cos(a), z + dz + side * 0.71 * Math.sin(a)],
              [end, 0.71 + 0.71 * Math.cos(n), z + dz + side * 0.71 * Math.sin(n)],
              navy,
            )
          }
          b.box(end, 0.53, z + dz, 0.1, 0.36, 0.41, gold)
          b.box(end, 0.61, z + dz, 0.14, 0.2, 0.18, ink)
        }
      }
      b.box(x, 1.26, z, 1.4, 0.62, 3, teal)
      b.box(x, 1.29, z, 1.44, 0.095, 3.04, ink)
      for (const side of both) {
        b.box(x + side * 0.47, 1.55, z, 0.26, 0.19, 3.036, gold)
        b.box(x + side * 0.47, 1.59, z, 0.21, 0.1, 3.061, white)
        b.box(x + side * 0.51, 3.39, z, 0.056, 10.62, 0.069, white)
      }
      b.box(x, 1.88, z, 0.99, 13.5, 1, mint)
      for (let j = 0; j < 4; j++) b.box(x, 1.9 + j * 0.35, z, 1.02, 0.35, 1.02, j % 2 ? ink : gold)
      b.rod([x, 4, z], [x, 15, 9.5], 0.19, teal)
    }
    b.box(x, 14.9, 5.5, 0.85, 1.16, 27, teal)
    b.box(x, 15.82, 5.5, 0.88, 0.073, 27, ink)
    for (let k = 0; k < 13; k++) {
      b.box(x + 0.39, 16.23, -7 + k * 2, 0.054, 0.82, 0.049, gold)
      b.box(x - 0.39, 16.23, -7 + k * 2, 0.054, 0.82, 0.049, gold)
    }
    for (const s of both) b.box(x + s * 0.39, 17.04, 5.5, 0.061, 0.062, 25.8, gold)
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
  if (!distant) stencil(b, 'PASIR PANJANG', (u, v) => [u, 18.82 + v, 17.3], 8.1, 0.84, white)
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
  b.box(0, -0.71, 0, 18, 0.56, 6, ink)
  for (const s of both) {
    b.box(0, -0.15, 3 * s, 17.96, 0.05, 0.034, white)
    b.box(0, 0.002, s * 2.78, 17.41, 0.007, 0.079, white)
    for (const x of [-8.4, -3.84, 3.84, 8.4]) b.box(x, 0.004, s * 2.74, 0.42, 0.013, 0.27, ink)
    for (const x of [-8.67, 8.67]) b.box(x, 0.002, 0, 0.083, 0.008, 5.49, white)
    b.box(-6, 2.26, 0, 3.087, 0.052, 4.06, teal)
    b.box(-6 + s * 1.098, 2.58, 0, 0.28, 0.2, 0.37, s > 0 ? teal : red)
  }
  b.box(-6, 2.57, 0, 0.11, 1.62, 0.11, white)
  b.box(-6, 3.85, 0, 0.08, 0.126, 1.39, ink)
  b.box(-6, 4.18, 0, 0.19, 0.24, 0.16, gold)
  for (let i = -1; i <= 1; i++) b.box(-6, 1.46, i * 0.947, 3.07, 0.65, 0.06, white)
  for (let i = -9; i <= 9; i++) b.box(0, 0.001, i * 0.277, 17.59, 0.003, 0.012, 0x9b5846)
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
  for (let i = -12; i < 12; i++)
    for (let j = 0; j < 10; j++) {
      const step = giant ? 68 : 30,
        x = i * step,
        z = j * step
      b.quad(
        [x, 0, z],
        [x, 0, z + step],
        [x + step, 0, z + step],
        [x + step, 0, z],
        (i + j) % 2 ? 0xa8b4b6 : 0xaab8ba,
      )
    }
  for (let i = -12; i <= 12; i++)
    for (let j = 0; j < (giant ? 20 : 11); j++) {
      if (Math.abs(i) < (giant ? 5 : 2) || (!giant && Math.abs(i) > 7)) continue
      b.box(i * 25, 0, 42 + j * 7, 21, 4 + 2.6 * Math.floor(4 * rnd()), 6, paint[Math.floor(6 * rnd())])
    }
  // Container lanes, embedded guard strips and arrowheads along both
  // edges help show the way home when looking back from the tug.
  for (const sign of both) {
    for (const dx of [-1.8, 1.8]) b.box(sign * 8 + dx, 0.014, 12, 0.1, 0.008, 24, gold)
    for (const z of [3.7, 9.6, 14.6, 22.2])
      for (const dx of both) b.box(sign * 8 + dx * 0.48, 0.023, z, 1.26, 0.008, 0.197, gold, dx * 0.65)
    for (const z of [6, 10, 14, 18, 22, 26, 30, 34]) {
      b.box(10.49 * sign, 0.022, z, 0.35, 0.008, 0.35, ink)
      b.box(10.49 * sign, 0.032, z, 0.19, 0.008, 0.19, gold)
    }
    // Painted loading lanes and dashed centre markings at giant scale.
    for (const x of giant ? [27, 58, 89] : [27]) {
      b.box(sign * x, 0.015, 119, 9, 0.016, 172, 0x788895)
      for (const side of both) b.box(sign * x + side * 4.21, 0.032, 119, 0.26, 0.014, 172, gold)
      for (let j = 0; j < 14; j++) b.box(sign * x, 0.035, 40 + j * 12, 0.34, 0.014, 6.42, white)
    }
    if (sign > 0) b.box(0, 0.019, 54, 116, 0.016, 6.19, 0x7a8990)
    b.box(0, 0.036, 54 + sign * 2.97, 116, 0.01, 0.23, white)
    if (giant) {
      b.box(sign * 20, 0.028, 108, 0.84, 0.013, 126, white)
      for (let k = 0; k < 4; k++) b.box(sign * 5, 0.055, 47 + 29 * k, 12.7, 0.016, 3.1, gold, sign * 0.71)
    }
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
    // Narrow bollard markings and diagonal hazard striping on the
    // approach. Full-scale gantries beyond the playable lanes are scenery.
    for (const z of rails) {
      for (let k = -3; k <= 3; k++) {
        b.box(s * 3.72, 0.02, z + k * 0.5, 0.18, 0.01, 0.29, k % 2 ? gold : ink)
        b.box(s * 5.7, 0.02, z + k * 0.5, 0.18, 0.01, 0.29, k % 2 ? gold : ink)
      }
    }
    b.box(s * 2.1, 0.012, 19.48, 1.25, 0.012, 1.8, teal)
    stencil(b, 'WAIT', (u, v) => [s * 2.1 + u, 0.027, 19.48 - v], 1.11, 0.34, white)
    for (let j = 3; j < 9; j++)
      for (const v of both) b.box(s * j, 0.02, 20.6 + v * 0.28, 0.15, 0.009, 0.71, gold, s * v * 0.54)
    for (const z of [20.8, 19.8, 18.8]) b.box(0.34 * s, 0.021, z, 0.72, 0.01, 0.15, white, s * 0.45)
  }
  // Mark each long bay independently. These guides remain behind when
  // the giant lifts a row, so the gaps in the yard are easy to read.
  for (const sign of both)
    for (let i = 0; i < 12; i++) {
      const x = 17 * sign,
        z = 4 + 4 * i
      b.quad(
        [x - 6.28, 0.018, z - 1.4],
        [x - 6.28, 0.018, z + 1.4],
        [x + 6.28, 0.018, z + 1.4],
        [x + 6.28, 0.018, z - 1.4],
        0x778797,
      )
      if (giant) {
        const m = 9 * sign,
          w = 59 + 3 * i
        b.quad(
          [m - 6.28, 0.022, w - 1.32],
          [m - 6.28, 0.022, w + 1.32],
          [m + 6.28, 0.022, w + 1.32],
          [m + 6.28, 0.022, w - 1.32],
          0x82969a,
        )
      }
    }
  for (const [i, z] of lanes.slice(0, 3).entries()) {
    b.box(0, 0.01, z, 6.56, 0.015, 2.87, navy)
    for (const s of both) b.box(0, 0.025, z + s * 1.33, 6.4, 0.012, 0.12, gold)
    stencil(b, labels[i], (u, v) => [u, 0.031, z - v], 1.8, 1.65, white)
  }
  if (giant) {
    for (const sign of both) {
      b.drum(sign * 64, -1, giantGate, 4.4, 6, red, 12, 2.7)
      b.drum(sign * 64, 5, giantGate, 2, 10, white, 8, 1)
      b.orb(sign * 64, 15, giantGate, 2, 2, 2, gold)
      for (let j = 0; j < 4; j++) b.box(sign * (28 + j * 10), 0.15, giantGate, 6, 0.12, 2.2, white)
    }
    stencil(b, 'HOME', (u, v) => [u, 0.22, giantGate - v], 44, 14, white)
  } else {
    for (const s of both) {
      b.drum(3 * s, -0.2, -24, 0.55, 0.71, gold, 8, 0.28)
      b.drum(3 * s, 0.5, -24, 0.066, 2, white, 6)
    }
    b.box(0, 2.35, -24, 6.26, 0.9, 0.23, navy)
    for (const s of both) {
      b.drum(3 * s, 0.58, -24, 0.082, 0.17, red)
      b.drum(3 * s, 1.23, -24, 0.082, 0.17, red)
      b.drum(3 * s, 2.24, -24, 0.15, 0.09, navy)
      b.orb(3 * s, 3.4, -24, 0.15, 0.17, 0.15, gold)
      b.box(1.15 * s, 3.05, -24, 1.25, 0.1, 0.11, mint)
    }
    stencil(b, 'HOME', (u, v) => [u, 2.81 + v, -23.87], 2.6, 0.5, white)
  }
  scene.add(mesh(b))
  // Only the middle crane needs a trolley simulation. Its neighbours use
  // the harbour's actual along-quay offsets and shared distant silhouette.
  const xs = spacing.filter((x) => x && (giant ? !neighbours.includes(x) : Math.abs(x) < 170))
  const cranes = new T.InstancedMesh(portGeometry(12, 2), mat, xs.length)
  const m = new T.Matrix4().makeRotationY(Math.PI / 2)
  xs.forEach((x, i) => cranes.setMatrixAt(i, m.setPosition(x, 0, 19)))
  scene.add(cranes)
  const ships = new T.InstancedMesh(portGeometry(1, 1), mat, 5)
  for (let i = 0; i < 5; i++)
    ships.setMatrixAt(
      i,
      new T.Matrix4()
        .makeScale(0.42, 0.52, 0.42)
        .setPosition(105 * (i - 2) + 22, 0, (giant ? -264 : -105) - 19 * (i % 2)),
    )
  scene.add(ships)
  return ships
}
