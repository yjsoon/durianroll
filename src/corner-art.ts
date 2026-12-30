import * as T from 'three'
import { Art, gem, pipe, ink, white, cream, gold } from './art'
import { Batch } from './landmarks'
import { stencil } from './stencil'
import { mulberry } from './geo'

export const cornerSpecs = [
  ['Street name sign', 3.16, 'This road also can take!'],
  ['Taxi sign', 2.94, 'Uncle, got space?'],
  ['Trumpet tree', 7.4, 'Singapore sakura!'],
  ['Fire hydrant', 0.91, 'Water pressure, steady!'],
  ['Litter bin', 1.08, 'Whole bin also can!'],
] as const

const cache = new Map<string, T.BufferGeometry>()
export function cornerArt(k: number, simple = false, display = false) {
  const tag = [k, simple, display].join('/')
  let result = cache.get(tag)
  if (result) return result
  const a = new Art(),
    steel = 0xaabcc1,
    slate = 0x586c73
  if (k === 63 || k === 64) {
    const cab = k === 64
    a.cyl(slate, 0, 0.45, 0, 0.025, 0.9)
    if (!simple) {
      a.cyl(steel, 0, 0.462, 0, 0.029, 0.924)
      a.cyl(ink, 0, 0.063, 0, 0.044, 0.126)
      a.cyl(steel, 0, 0.017, 0, 0.065, 0.034)
      a.cyl(cream, 0, 0.131, 0, 0.045, 0.02)
      for (const height of [0.32, 0.39]) a.cyl(gold, 0, height, 0, 0.033, 0.024)
    }
    if (cab) {
      const blue = 0x0050a1
      a.box(white, 0, 0.859, 0, 0.295, 0.282, 0.032)
      a.box(blue, 0, 0.859, 0, 0.275, 0.26, 0.034)
      for (const s of [-1, 1]) {
        a.box(white, 0, 0.858, s * 0.019, 0.204, 0.042, 0.006)
        a.box(white, 0, 0.891, s * 0.019, 0.124, 0.029, 0.006)
        a.box(blue, 0, 0.891, s * 0.023, 0.091, 0.021, 0.004)
        a.box(white, 0, 0.911, s * 0.019, 0.037, 0.019, 0.005)
        for (const j of [-1, 1]) a.box(ink, j * 0.066, 0.839, s * 0.019, 0.034, 0.032, 0.008)
      }
      if (!simple) {
        const b = new Batch()
        for (const s of [-1, 1])
          stencil(b, 'TAXI', (u, v) => [s * u, 0.779 + v, s * 0.0185], 0.219, 0.056, 0xfff7ce, 0.175)
        a.add((b.build('Taxi').children[0] as T.Mesh).geometry, 0xffffff, 0, 0, 0, 1)
      }
    } else {
      // The survey supplies the two-sided lettering. The turntable and
      // rolling model have their own enamel plate, independent of the atlas.
      a.box(cream, 0, 0.935, 0, 0.974, 0.13, 0.039)
      a.box(0x04764c, 0, 0.935, 0, 0.959, 0.117, 0.04)
      if (display) {
        const b = new Batch()
        for (const s of [-1, 1])
          stencil(b, 'SHENTON WAY', (u, v) => [s * u, 0.935 + v, s * 0.0215], 0.834, 0.062, 0xfff6d8, 0.162)
        a.add((b.build('Street').children[0] as T.Mesh).geometry, 0xffffff, 0, 0, 0, 1)
      }
    }
  } else if (k === 65) {
    const rng = mulberry(5185)
    a.add(new T.CylinderGeometry(0.015, 0.03, 0.5, 8), 0x775036, 0, 0.25, 0)
    for (let n = 0; n < (simple ? 5 : 10); n++) {
      const t = n * 2.4,
        radius = 0.19 + rng() * 0.11
      const h = 0.249 + rng() * 0.136
      const x = Math.sin(t) * radius,
        z = Math.cos(t) * radius
      if (!simple)
        a.add(
          pipe,
          0x845c40,
          x / 2,
          0.319 + h / 2,
          z / 2,
          0.021,
          Math.hypot(h, radius),
          0.021,
          t,
          0,
          Math.atan2(radius, h),
        )
      a.add(gem, [0xf9accd, 0xf986b0, 0xffdee0, 0xe072a1][n % 4], x, 0.336 + h, z, 0.368, 0.333, 0.35)
      if (!simple) {
        for (let j = 0; j < 4; j++)
          a.add(
            gem,
            j === 1 ? 0xf44d94 : 0xffe2eb,
            x + rng() * 0.25 - 0.125,
            0.46 + h + rng() * 0.04,
            z + rng() * 0.25 - 0.125,
            0.106,
          )
        a.add(gem, 0x61933d, x, 0.218 + h, z, 0.185, 0.123, 0.193)
      }
    }
    a.add(gem, 0xffb1d0, 0, 0.81, 0, 0.456, 0.38, 0.45)
  } else if (k === 66) {
    a.cyl(ink, 0, 0.061, 0, 0.441, 0.122)
    a.cyl(0xce302a, 0, 0.398, 0, 0.355, 0.768)
    for (const y of [0.165, 0.727]) a.cyl(0x9e241e, 0, y, 0, 0.442, 0.084)
    a.cyl(0xfff0cd, 0, 0.691, 0, 0.413, 0.095)
    a.sphere(0xf4362b, 0, 0.794, 0, 0.449, 0.329, 0.449)
    a.cyl(slate, 0, 0.954, 0, 0.124, 0.092)
    for (const side of [1, -1]) {
      a.cyl(0xd83129, 0, 0.47, side * 0.224, 0.228, 0.22, 0.228, Math.PI * 0.5)
      a.cyl(steel, 0, 0.47, side * 0.303, 0.25, 0.077, 0.25, Math.PI * 0.5)
      a.box(ink, 0, 0.47, side * 0.355, 0.084, 0.082, 0.068)
    }
    if (!simple)
      for (let j = 0; j < 8; j++)
        a.cyl(steel, 0.193 * Math.sin(j * 0.7854), 0.789, 0.193 * Math.cos(j * 0.7854), 0.039, 0.048)
  } else {
    const green = 0x187b59
    a.add(new T.CylinderGeometry(0.214, 0.179, 0.75, 12), green, 0, 0.385, 0)
    a.cyl(ink, 0, 0.057, 0, 0.4, 0.114)
    a.cyl(0x144b42, 0, 0.748, 0, 0.447, 0.068)
    a.cyl(green, 0, 0.84, 0, 0.451, 0.189)
    a.add(new T.CylinderGeometry(0.169, 0.225, 0.074, 12), 0x259667, 0, 0.962, 0)
    for (const s of [-1, 1]) {
      a.box(ink, 0, 0.837, s * 0.212, 0.313, 0.124, 0.057)
      a.box(gold, 0, 0.743, s * 0.235, 0.301, 0.024, 0.02)
      a.box(white, 0, 0.542, s * 0.207, 0.208, 0.214, 0.022)
      a.box(green, 0, 0.539, s * 0.222, 0.093, 0.113, 0.011)
      a.box(green, 0, 0.613, s * 0.222, 0.116, 0.017, 0.011)
    }
  }
  result = a.geo()
  cache.set(tag, result)
  return result
}
