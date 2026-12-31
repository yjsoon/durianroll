import { keruing, trailMarker, giantTaro } from './forest-art'
import { isRider, isBird, tuxedo, isAnimal } from './neighbours'
import * as T from 'three'
import { Art, cream, white, ink, gold, teal, red, cone } from './art'
// Collectibles that belong to a particular part of the estate. Geometry
// is normalised to one metre and reused for world, badges and turntable.
export const household = [
  ['Tingkat', 0.34, 'Dinner dabao!'],
  ['Pandan plant', 0.92, 'Smells like kaya!'],
  ['Laundry rack', 2.12, 'All dry already!'],
  ['Ice cream cart', 2.24, 'Bread or wafer?'],
  ['Chess table', 1.04, 'Checkmate, uncle!'],
  ['Letter boxes', 1.82, 'Got mail!'],
  ['Birdcage', 0.54, 'Kopi and birdsong!'],
  ['Newspaper stand', 1.65, 'Extra, extra!'],
  ['Stone bench', 1.83, 'Sit a while lah!'],
] as const
// The outline governs eligibility. A rack full of air, a small plant and
// a slab of terrazzo don't contribute the same amount of material.
const density = [0.74, 0.25, 0.105, 0.28, 0.36, 0.17, 0.17, 0.23, 0.34]
const yardFraction = [
  0.46, 0.65, 0.19, 0.23, 0.19, 0.067, 0.109, 0.115, 0.88, 0.4, 0.31, 0.12, 0.8, 0.6, 0.04, 0.014, 0.024,
]
// Packed lunches are heavier than hollow balls and folded umbrellas.
const pavementFraction = [0.46, 0.38, 0.58, 0.24, 0.21, 0.43, 0.64, 0.49, 0.39]
export function fillFraction(k: number) {
  if (k >= 120 && k < 120 + pavementFraction.length) return pavementFraction[k - 120]
  if (isRider(k)) return 0.103
  if (k >= tuxedo && isAnimal(k)) return isBird(k) ? 0.26 : 0.42
  if (k === 91 || k === 92) return 0.195
  if (k === giantTaro) return 0.19
  if (k >= keruing && k <= trailMarker) return [0.28, 0.3, 0.3, 0.245, 0.22][k - keruing]
  if (k >= 70) return yardFraction[k - 70] ?? 1
  if (k === -12) return 0.52
  if (k === -13 || k === -14) return 0.15
  if (k === -15) return 0.38
  if (k === 63 || k === 64) return 0.115
  if (k === 65) return 0.272
  if (k === 66 || k === 67) return 0.57
  if (k === 59 || k === 60) return 0.14
  if (k === 61 || k === 68) return 0.18
  if (k === 62) return 0.26
  return density[k - 45] ?? 1
}
const steel = 0xa3b9bc,
  shadow = 0x516574,
  deep = 0x0d7976,
  rust = 0xbf5a37
const rim = new T.TorusGeometry(0.3, 0.023, 4, 16)
const pot = new T.CylinderGeometry(0.234, 0.175, 0.389, 11)
const leaf = new T.SphereGeometry(0.5, 6, 4)
const hook = new T.TorusGeometry(0.105, 0.014, 4, 14, Math.PI * 1.64)
const bar = new T.CylinderGeometry(0.5, 0.5, 1, 6)
export function householdModel(k: number) {
  const a = new Art()
  if (k === 45) {
    a.cyl(shadow, 0, 0.047, 0, 0.62, 0.066)
    for (let i = 0; i < 3; i++) {
      const y = 0.147 + i * 0.198
      a.cyl(i === 1 ? cream : 0x58c5b0, 0, y, 0, 0.607, 0.158)
      a.cyl(white, 0, y + 0.066, 0, 0.63, 0.026)
      a.cyl(steel, 0, y + 0.094, 0, 0.653, 0.035)
      for (let j = 0; j < 8; j++) {
        const b = (j * Math.PI) / 4
        a.box(
          i === 1 ? red : 0xfff5cb,
          0.302 * Math.sin(b),
          y - 0.006,
          0.302 * Math.cos(b),
          0.061,
          0.054,
          0.014,
          b,
          0.785,
        )
      }
    }
    a.cyl(0x54c4b2, 0, 0.654, 0, 0.628, 0.046)
    a.cyl(teal, 0, 0.686, 0, 0.237, 0.04)
    for (const d of [-1, 1]) {
      a.box(steel, d * 0.333, 0.478, 0, 0.026, 0.857, 0.062)
      a.box(shadow, d * 0.343, 0.32, 0, 0.03, 0.17, 0.098)
      a.box(white, d * 0.345, 0.586, 0, 0.028, 0.14, 0.104)
    }
    a.box(steel, 0, 0.903, 0, 0.682, 0.043, 0.06)
    a.box(rust, 0, 0.909, 0, 0.367, 0.072, 0.087)
  } else if (k === 46) {
    a.add(pot, 0xcf633b, 0, 0.207, 0)
    a.cyl(0xfa9a5c, 0, 0.363, 0, 0.51, 0.087)
    a.cyl(0x602d1d, 0, 0.413, 0, 0.44, 0.019)
    for (let i = 0; i < 18; i++) {
      const angle = i * 2.39996
      const tilt = 0.29 + (i % 6) * 0.24,
        r = 0.252 * Math.sin(tilt),
        h = 0.29 * Math.cos(tilt)
      a.add(
        leaf,
        [0x197854, 0x45a344, 0x84bb37, 0x309c53][i % 4],
        Math.cos(angle) * r,
        0.416 + h,
        Math.sin(angle) * r,
        0.087,
        0.61,
        0.025,
        -angle,
        -tilt,
      )
    }
  } else if (k === 47) {
    for (let i = 0; i < 3; i++) {
      const d = (i - 1) * 0.126
      a.box(i === 1 ? gold : 0xd6ad6b, 0, 0.709, d, 0.972, 0.022, 0.021)
      for (let j = 0; j < 4; j++) {
        const x = j * 0.221 - 0.321,
          h = [0.286, 0.243, 0.391, 0.31][(i + j) % 4]
        const c = [0x1688bc, 0xfffacc, 0xde4745, 0xffb02f, 0x2ab595][(i + j) % 5]
        a.box(c, x, 0.712 - h * 0.5, d, 0.19, h, 0.021, 0, Math.cos(i + j) * 0.03)
        a.box(cream, x, 0.738 - h, d, 0.19, 0.024, 0.024)
        if (i % 2 === 0) a.box(c, x, 0.636, d, 0.212, 0.119, 0.024)
        for (const s of [-1, 1]) a.box(s > 0 ? 0x169ac9 : red, x + 0.063 * s, 0.72, d, 0.022, 0.042, 0.028)
      }
    }
    for (const x of [-0.411, 0.411]) {
      for (const s of [-1, 1]) a.box(steel, x, 0.372, 0, 0.024, 0.81, 0.022, 0, 0, s * 0.455)
      a.box(teal, x, 0.716, 0, 0.054, 0.04, 0.372)
      a.box(teal, x, 0.021, 0, 0.066, 0.04, 0.418)
    }
  } else if (k === 48) {
    // The familiar rainbow loaf and pink ice cream stick up from the lid.
    a.box(ink, 0, 0.16, 0, 0.734, 0.057, 0.32)
    a.box(0xec403b, 0, 0.306, 0, 0.758, 0.244, 0.35)
    a.box(white, 0, 0.432, 0, 0.774, 0.03, 0.36)
    a.box(steel, -0.186, 0.456, 0, 0.36, 0.016, 0.343)
    a.box(0x73caef, 0.19, 0.456, 0, 0.347, 0.016, 0.343)
    a.box(cream, 0.032, 0.307, 0.18, 0.571, 0.161, 0.012)
    for (let j = 0; j < 6; j++) {
      const x = -0.189 + 0.088 * j
      a.add(cone, 0xd78131, x, 0.285, 0.195, 0.061, 0.085, 0.025, 0, Math.PI)
      a.sphere(
        [red, 0xb2ce5b, 0x8b4326, 0xf6b6bf, 0xffb439, 0xde4d7c][j],
        x,
        0.342,
        0.192,
        0.073,
        0.071,
        0.023,
      )
    }
    for (const d of [-1, 1]) {
      a.cyl(ink, -0.193, 0.129, d * 0.195, 0.248, 0.042, 0.248, Math.PI / 2)
      a.cyl(cream, -0.193, 0.129, d * 0.218, 0.181, 0.023, 0.181, Math.PI / 2)
      a.cyl(teal, -0.193, 0.129, d * 0.236, 0.071, 0.026, 0.071, Math.PI / 2)
      a.cyl(shadow, 0.251, 0.075, d * 0.125, 0.149, 0.032, 0.149, Math.PI / 2)
      a.box(steel, 0.394, 0.341, d * 0.127, 0.036, 0.33, 0.019, 0, 0.33)
    }
    a.box(ink, 0.444, 0.481, 0, 0.032, 0.027, 0.314)
    a.cyl(steel, -0.037, 0.698, -0.12, 0.022, 0.523)
    for (let j = 0; j < 12; j++) {
      const t = (Math.PI * j) / 6
      const hue = [red, white, 0xffc650, teal][j % 4]
      a.add(new T.CylinderGeometry(0.008, 0.438, 0.176, 2, 1, true, t, Math.PI / 6), hue, -0.037, 0.88, -0.12)
      a.add(new T.CylinderGeometry(0.438, 0.438, 0.05, 2, 1, true, t, Math.PI / 6), hue, -0.037, 0.766, -0.12)
    }
    a.sphere(cream, -0.037, 0.97, -0.12, 0.043)
    for (let i = 0; i < 5; i++) {
      const hue = [0xfaa3bc, cream, 0xccf18d][i % 3]
      a.box(hue, -0.29 + i * 0.029, 0.503, 0.05, 0.028, 0.093, 0.118)
      a.box(0xd37f48, -0.29 + i * 0.029, 0.55, 0.05, 0.029, 0.011, 0.118)
    }
    a.box(0xff7d9f, 0.072, 0.498, 0.039, 0.145, 0.066, 0.117)
  } else if (k === 49) {
    a.cyl(0xafaaa5, 0, 0.061, 0, 0.42, 0.112)
    a.cyl(0xc3beb3, 0, 0.347, 0, 0.275, 0.532)
    a.cyl(0x527484, 0, 0.617, 0, 0.94, 0.117)
    a.cyl(0xe5e2cf, 0, 0.686, 0, 0.951, 0.062)
    a.box(0xc88243, 0, 0.732, 0, 0.552, 0.032, 0.62)
    for (let i = 0; i < 10; i++) a.box(ink, 0, 0.752, (i - 4.5) * 0.063, 0.509, 0.006, 0.006)
    for (let i = 0; i < 9; i++)
      for (const s of [-1, 1]) a.box(ink, (i - 4) * 0.063, 0.753, 0.1575 * s, 0.006, 0.007, 0.252)
    for (let i = 0; i < 16; i++) {
      const x = (((i * 5) % 9) - 4) * 0.063,
        z = (i < 8 ? -1 : 1) * (4.5 - Math.floor((i % 8) / 3)) * 0.063
      a.cyl(cream, x, 0.775, z, 0.051, 0.038)
      a.cyl(i < 8 ? red : ink, x, 0.795, z, 0.033, 0.005)
    }
  } else if (k === 50) {
    a.box(deep, 0, 0.61, 0, 0.989, 0.641, 0.18)
    a.box(0x1caea3, 0, 0.936, 0, 1, 0.064, 0.207)
    a.box(cream, 0, 0.94, 0.106, 0.225, 0.043, 0.007)
    for (const d of [-1, 1]) a.box(shadow, d * 0.36, 0.159, 0, 0.085, 0.318, 0.154)
    for (let i = 0; i < 8; i++)
      for (let j = 0; j < 5; j++) {
        const x = (i - 3.5) * 0.119,
          y = 0.36 + j * 0.119
        a.box((i + j) % 4 === 0 ? 0xfeeec1 : 0xe7e6df, x, y, 0.095, 0.111, 0.107, 0.025)
        a.box(shadow, x, y + 0.023, 0.11, 0.086, 0.014, 0.008)
        a.box(0x6f8384, x + 0.023, y - 0.027, 0.108, 0.025, 0.024, 0.008)
        if ((i * 4 + j) % 13 === 1) a.box(gold, x, y + 0.037, 0.133, 0.069, 0.051, 0.008, 0.03, 0, 0.71)
      }
  } else if (k === 51) {
    a.cyl(rust, 0, 0.065, 0, 0.631, 0.119)
    a.cyl(0xffc154, 0, 0.141, 0, 0.644, 0.034)
    a.cyl(rust, 0, 0.713, 0, 0.632, 0.035)
    for (let j = 0; j < 19; j++) {
      const theta = (j * Math.PI * 2) / 19
      a.add(bar, 0xe9a94b, 0.293 * Math.sin(theta), 0.426, 0.293 * Math.cos(theta), 0.013, 0.54, 0.013)
    }
    a.add(cone, 0xab662f, 0, 0.789, 0, 0.633, 0.131)
    a.box(0x894e24, 0, 0.28, 0, 0.58, 0.035, 0.03)
    a.cyl(0x2672aa, 0.182, 0.231, 0.125, 0.12, 0.061)
    a.add(hook, ink, 0, 0.911, 0, 0.76)
    a.add(rim, 0xad7342, 0, 0.481, 0, 1, 1, 1, 0, 0, Math.PI * 0.5)
  } else if (k === 52) {
    for (const d of [-1, 1]) a.box(teal, d * 0.29, 0.452, 0, 0.022, 0.905, 0.022)
    a.box(teal, 0, 0.025, 0, 0.767, 0.045, 0.42)
    a.box(red, 0, 0.938, 0, 0.753, 0.111, 0.154)
    a.box(white, 0, 0.938, 0.08, 0.43, 0.043, 0.007)
    for (let j = 0; j < 3; j++) {
      const y = 0.144 + j * 0.243,
        z = 0.121 - j * 0.102
      a.box(steel, 0, y - 0.093, z, 0.724, 0.027, 0.176)
      for (let i = 0; i < 4; i++) {
        const x = (i - 1.5) * 0.174
        a.box(cream, x, y, z, 0.167, 0.221, 0.062, 0, 0, -0.14)
        a.box([ink, red, 0x206c98, 0x1b9996][(j + i) % 4], x, y + 0.079, z + 0.03, 0.147, 0.03, 0.014)
        a.box(0x709cbb, x - 0.028, y + 0.002, z + 0.037, 0.089, 0.077, 0.017)
        for (let a1 = 0; a1 < 3; a1++) a.box(shadow, x, y - 0.062 - 0.016 * a1, z + 0.051, 0.14, 0.006, 0.006)
      }
    }
  } else if (k === 53) {
    for (const d of [-1, 1]) {
      a.box(0xbebcb1, d * 0.358, 0.109, 0.008, 0.088, 0.218, 0.203)
      a.box(0x637778, d * 0.358, 0.273, -0.103, 0.065, 0.375, 0.045)
    }
    a.box(0x428888, 0, 0.237, 0, 0.987, 0.073, 0.274)
    a.box(0x90c6b0, 0, 0.281, 0, 0.996, 0.032, 0.282)
    a.box(0x458580, 0, 0.43, -0.116, 0.978, 0.129, 0.044)
    a.box(0x91c8ad, 0, 0.501, -0.116, 0.982, 0.033, 0.044)
    for (let j = 0; j < 7; j++) a.box(cream, (j - 3) * 0.127, 0.43, -0.092, 0.091, 0.044, 0.005)
  }
  return a.geo()
}
