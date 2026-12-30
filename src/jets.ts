import * as T from 'three'
import { Batch } from './landmarks'
import { stencil } from './stencil'
import { aircraft, airSize, types } from './aviation'
import type { Item } from './items'
import { mat } from './art'

type V = [number, number, number]
const sides = [1, -1]
const ice = 0xf7fcff,
  ink = 0x172c46,
  metal = 0x93aebd,
  lead = 0x526b86,
  gold = 0xf8b722,
  glass = 0x335173,
  pearl = 0xe0ecf0
const liveries = [
  [0x143f72, 0xffbd32],
  [0xd8303d, 0xff704c],
  [0x00838c, 0x45d8ae],
  [0xffbc20, 0x21264b],
]
const hullCache = new Map<number, T.BufferGeometry>()
const { sin, cos, PI } = Math

// A tapered, faceted shell along the X axis. The long axis of every
// vehicle points at its nose, so steering and display angles agree.
function tube(b: Batch, n: number) {
  let last: V[] = []
  return (x: number, h: number, z: number, r: number, height: number, c: number | number[]) => {
    const ring = Array.from(
      { length: n },
      (_, i): V => [x, h + height * sin((i * PI * 2) / n), z + r * cos((i * PI * 2) / n)],
    )
    if (last.length) b.skin(last, ring, c)
    last = ring
  }
}
function jet(b: Batch, idx: number, livery: number, gear: boolean, far: boolean) {
  const { length: l, span: w, radius: r, height, h } = aircraft[idx]
  const [paint, stripe] = liveries[livery]
  const H = idx === 2 ? r * 1.15 : r
  const n = far ? 8 : 16
  const body = tube(b, n)
  const base = [
    ice,
    ice,
    ice,
    ice,
    ice,
    ice,
    ice,
    ice,
    pearl,
    pearl,
    metal,
    metal,
    metal,
    metal,
    pearl,
    pearl,
  ]
  const shape = far ? [ice, ice, ice, ice, pearl, metal, metal, pearl] : base
  for (const [u, v, j] of [
    [-0.5, 0.42, 0.013],
    [-0.439, 0.319, 0.51],
    [-0.31, 0, 1],
    [0.32, 0, 1],
    [0.398, -0.021, 0.91],
    [0.451, -0.199, 0.687],
    [0.479, -0.301, 0.462],
    [0.5, -0.32, 0.04],
  ]) {
    body(l * u, h + v * H, 0, r * j, H * j, shape)
  }
  const y = h + 0.7 * H
  const tip = -l * (idx === 0 ? 0.475 : 0.49)
  for (const s of sides) {
    const face: [V, V, V, V] = [
      [-l * 0.262, y, s * r * 0.21],
      [-l * 0.39, height, s * r * 0.068],
      [tip, height, s * r * 0.068],
      [-l * 0.445, y, s * r * 0.212],
    ]
    b.quad(...face, paint)
    b.quad(
      [-l * 0.31, y + 0.35, s * r * 0.22],
      [-l * 0.362, y + 0.44, s * r * 0.222],
      [tip + 0.9, height - 0.85, s * r * 0.083],
      [tip + 1.5, height - 0.48, s * r * 0.083],
      stripe,
    )
    if (!far) {
      const z = s * r * 0.184,
        c = -l * 0.407
      b.tri(
        [c - l * 0.028, height - 1.6, z],
        [c + l * 0.007, height - 1.82, z],
        [c + l * 0.026, y + (height - y) * 0.47, z],
        ice,
      )
      b.tri(
        [c + l * 0.027, y + (height - y) * 0.47, z],
        [c - l * 0.026, height - 2.16, z],
        [c - l * 0.012, y + (height - y) * 0.47, z],
        stripe,
      )
    }
    // Tapered horizontal stabilisers and the leading edge of the main wing.
    b.quad(
      [-l * 0.321, y, 0],
      [-l * 0.45, y + 0.62, w * 0.156 * s],
      [-l * 0.489, y + 0.62, w * 0.156 * s],
      [-l * 0.442, y, 0],
      pearl,
    )
    const wing = (u: number, v: number, j: number): V => [u * l, h + v * H, w * j * s]
    const tipY = idx === 0 ? 0.387 : 0.625
    const hi = [
      wing(0.14, -0.38, 0.023),
      wing(-0.041, -0.21, 0.247),
      wing(-0.268, tipY, 0.494),
      wing(-0.31, tipY, 0.495),
      wing(-0.179, -0.275, 0.212),
      wing(-0.162, -0.39, 0.021),
    ]
    const lo = hi.map(([x, y, z], i): V => [x, y - (i === 2 || i === 3 ? 0.135 : H * 0.218), z])
    b.cap(hi, pearl)
    b.cap(lo, metal)
    b.skin(hi, lo, [metal, metal, ice, metal, lead, metal])
    b.quad(hi[2], hi[3], wing(-0.341, tipY + 1.05, 0.5), wing(-0.322, tipY + 1.05, 0.5), paint)
    if (idx === 0) b.tri(hi[3], hi[2], wing(-0.33, tipY - 0.57, 0.5), paint)
    if (!far) {
      b.quad(hi[4], hi[3], wing(-0.295, tipY + 0.04, 0.483), wing(-0.148, -0.156, 0.222), metal)
      for (const j of [0.24, 0.302, 0.377])
        b.box(l * (-j * 0.54 - 0.041), h + H * (j * 2 - 0.89), w * s * j, 1.7, 0.33, 0.3, lead)
      b.orb(-l * 0.268, h + H * tipY, s * w * 0.496, 0.31, 0.21, 0.21, s > 0 ? 0x29bc6d : 0xff3124, 6, 3)
    }
    // Turbofans have short nacelles, visible intake lips and a dark core.
    for (const j of idx === 2 ? [0.158, 0.307] : [0.188]) {
      const R = idx === 2 ? 1.685 : idx === 1 ? 1.8 : 1.064
      const z = s * w * j,
        x = (0.211 - j * 0.73) * l,
        yp = h + (j - 0.2) * w * 0.067 - H * 0.27 - R
      const fan = tube(b, far ? 6 : 12)
      const sections = far
        ? [
            [-1.83, 0.53, lead],
            [-1.15, 0.96, paint],
            [0.91, 1, ice],
            [0.93, 0, ink],
          ]
        : [
            [-2.1, 0.04, lead],
            [-1.86, 0.51, ink],
            [-1.55, 0.68, lead],
            [-1.23, 0.98, pearl],
            [0.415, 1.044, livery ? paint : ice],
            [0.76, 1.004, ice],
            [0.934, 0.94, metal],
            [0.95, 0.825, ice],
            [0.81, 0.742, ink],
            [0.813, 0.147, 0x1c2a3d],
            [0.96, 0.02, metal],
          ]
      for (const [p, u, col] of sections) fan(x + R * p, yp, z, R * u, R * u, col)
      const mount = l * (0.125 - j * 0.83)
      const pylon = yp + R * 0.68
      b.box(
        (mount + x) / 2,
        pylon,
        z,
        Math.abs(mount - x) + R * 0.64,
        Math.max(0.55 * R, h + (j - 0.25) * H - pylon),
        0.35 * R,
        lead,
      )
      if (!far) {
        for (let j = 0; j < 10; j++) {
          const a = j * PI * 0.2
          b.tri(
            [x + R * 0.82, yp, z],
            [x + R * 0.82, yp + 0.67 * R * sin(a), z + 0.67 * R * cos(a)],
            [x + R * 0.82, yp + 0.67 * R * sin(a + 0.19), z + 0.67 * R * cos(a + 0.19)],
            lead,
          )
        }
      }
    }
    const z = r * s
    b.box(0, h - H * 0.216, z * 0.994, l * 0.681, H * 0.205, 0.065, paint)
    b.box(0, h - H * 0.346, z * 0.963, l * 0.672, H * 0.073, 0.05, stripe)
    if (!far) {
      const faceH = idx === 2 ? -H * 0.053 : H * 0.047
      const levels = idx === 2 ? [faceH, H * 0.384] : [faceH]
      for (const Y of levels) {
        const Z = s * r * Math.sqrt(1 - (Y / H) ** 2)
        for (let j = 0; j < l * 0.66; j += 0.876) {
          const x = -l * 0.326 + j
          if (Math.abs(x - l * 0.27) < 0.69 || Math.abs(x + l * 0.249) < 0.61 || Math.abs(x) < 0.54) continue
          b.box(x, h + Y - 0.19, Z, 0.47, 0.48, 0.05, ink)
        }
        for (const j of [-0.25, 0, 0.27]) {
          const u = l * j
          b.box(u, h + Y - 0.85, Z * 0.994, 0.97, 1.58, 0.084, metal)
          b.box(u, h + Y - 0.76, Z, 0.72, 1.38, 0.103, ice)
          b.box(u, h + Y + 0.22, Z, 0.27, 0.28, 0.131, ink)
        }
      }
      const labelH = idx === 2 ? 0.62 : 0.431
      stencil(
        b,
        livery === 0 ? 'ISLAND AIR' : livery === 1 ? 'SUNBIRD' : livery === 2 ? 'LAGOON' : 'MANGO',
        (x, y) => [
          x * s + 0.122 * l,
          h + H * labelH + y,
          z * Math.sqrt(1 - Math.pow(labelH + y / H, 2)) + 0.075 * s,
        ],
        l * 0.281,
        H * 0.29,
        livery === 3 ? ink : paint,
      )
    }
    // Black wraparound flight deck glazing and a thin metal mullion.
    const p = (u: number, v: number, j: number): V => [l * u, h + H * v, z * j]
    b.quad(p(0.471, 0.15, 0), p(0.45, 0.512, 0), p(0.406, 0.424, 0.837), p(0.416, 0.098, 0.883), ink)
    if (!far) {
      b.rod(p(0.47, 0.14, 0.11), p(0.447, 0.516, 0.17), 0.043, metal, 4)
      b.rod(p(0.446, 0.105, 0.65), p(0.428, 0.455, 0.61), 0.047, metal, 4)
    }
  }
  b.quad(
    [-l * 0.262, y, -r * 0.21],
    [-l * 0.39, height, -r * 0.068],
    [-l * 0.39, height, r * 0.068],
    [-l * 0.262, y, r * 0.21],
    paint,
  )
  b.quad(
    [tip, height, -r * 0.068],
    [-l * 0.39, height, -r * 0.068],
    [-l * 0.39, height, r * 0.068],
    [tip, height, r * 0.068],
    stripe,
  )
  if (gear) {
    const wheels = (x: number, z: number, q: number, sets: number) => {
      b.drum(x, q, z, q * 0.32, h - q, lead, 5)
      for (let j = 0; j < sets; j++)
        for (const s of sides) {
          const u = x + (j - (sets - 1) / 2) * q * 2.18
          b.rod([u, q, z + s * q * 0.18], [u, q, z + s * q * 0.9], q, ink, far ? 5 : 8)
        }
    }
    wheels(l * 0.366, 0, l * 0.008, 1)
    for (const s of sides) wheels(-l * 0.061, w * s * 0.064, l * 0.0098, idx + 1)
  }
}

function shuttle(b: Batch) {
  b.box(0, 0, 0, 10.9, 0.69, 2.3, lead)
  b.box(0, 0.58, 0, 11.78, 2.66, 2.64, pearl)
  b.box(0, 0.91, 0, 11.83, 0.48, 2.68, 0x974b91)
  b.box(0, 3.11, 0, 11.34, 0.41, 2.67, ice)
  for (const s of sides) {
    b.box(5.918 * s, 1.44, 0, 0.05, 1.58, 2.41, ink)
    b.box(5.957 * s, 1.61, 0, 0.05, 0.96, 2.15, glass)
    for (const u of sides) b.box(5.94 * s, 0.76, u * 0.881, 0.06, 0.27, 0.32, gold)
    for (let j = -5; j <= 5; j++) b.box(j, 1.49, 1.327 * s, 0.895, 1.18, 0.03, glass)
    for (const u of [-2.5, 2.5]) {
      b.box(u, 0.61, 1.34 * s, 1.7, 2.15, 0.02, ink)
      for (const k of sides) b.box(u + 0.391 * k, 0.69, 1.36 * s, 0.712, 1.98, 0.03, metal)
    }
  }
}
function tug(b: Batch) {
  b.box(0, 0.25, 0, 3.12, 0.73, 1.5, gold)
  b.box(-0.63, 0.98, 0, 1.51, 0.15, 1.48, ice)
  b.box(0.46, 0.99, 0, 1.04, 1.06, 1.34, glass)
  b.box(0.46, 2.01, 0, 1.23, 0.13, 1.52, ice)
  for (const s of sides) {
    b.box(1.56, 0.64, s * 0.53, 0.052, 0.19, 0.23, ice)
    for (const q of sides) {
      b.rod([q * 1, 0.328, s * 0.57], [q * 1, 0.328, s * 0.785], 0.328, ink, 9)
      b.box(0.46 + 0.5 * q, 0.933, 0.65 * s, 0.061, 1.1, 0.071, ice)
    }
  }
  b.drum(0.53, 2.14, 0, 0.11, 0.16, 0xff8825, 7)
}
export function airGeo(idx: number, livery = 0, gear = true, far = false) {
  const key = idx * 100 + livery * 10 + (gear ? 2 : 0) + (far ? 1 : 0)
  let geo = hullCache.get(key)
  if (!geo) {
    const b = new Batch()
    if (idx < 3) jet(b, idx, livery, gear, far)
    else if (idx === 3) shuttle(b)
    else tug(b)
    geo = (b.build(types[idx].name).children[0] as T.Mesh).geometry
    hullCache.set(key, geo)
  }
  return geo
}
export function airModel(t: Pick<Item, 'idx'>, sticker = false, livery = 0) {
  const i = t.idx!,
    m = new T.Mesh(airGeo(i, livery, true, sticker), mat)
  if (sticker) m.scale.setScalar(1 / airSize(i))
  return m
}
