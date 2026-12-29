import * as T from 'three'
import { Art, white, cream, gold, red, ink, teal, gem, cone, pipe, orb, tree } from './art'
export const specs = [
  ['Sweet wrapper', 0.064, 'Don’t litter lah!'],
  ['Chope tissue', 0.105, 'Seat taken!'],
  ['Kopi peng', 0.14, 'Kopi, gao gao!'],
  ['Curry puff', 0.125, 'Still hot sia!'],
  ['Drink can', 0.13, 'Shiok ah!'],
  ['Dragon fruit', 0.16, 'Pink power!'],
  ['Durian', 0.27, 'King of fruits!'],
  ['Traffic cone', 0.44, 'Can pass already!'],
  ['Kopitiam stool', 0.46, 'Sit first lah.'],
  ['Community cat', 0.58, 'Meow leh!'],
  ['Otter', 0.85, 'Whole family coming!'],
  ['Auntie’s trolley', 1.02, 'Going market!'],
  ['Hawker table', 1.2, 'Table for ten!'],
  ['Shared bike', 1.76, 'Park properly hor!'],
  ['Market parasol', 2.45, 'Got shade!'],
  ['Taxi', 4.5, 'On call!'],
  ['Hatchback', 3.95, 'COE very ex!'],
  ['Palm', 6.6, 'So tropical!'],
  ['Rain tree', 9, 'Garden city!'],
  ['Double-decker', 12, 'Move in please!'],
  ['Street lamp', 8, 'Lights out!'],
  ['Market van', 5.2, 'Fresh delivery!'],
] as const
const cache = new Map<number, T.BufferGeometry>()
export function model(k: number) {
  const saved = cache.get(k)
  if (saved) return saved
  const a = new Art(),
    pink = 0xff6388,
    blue = 0x2281ed,
    metal = 0xacc6cd,
    brown = 0x774736,
    green = 0x85bc25
  const wheel = (x: number, y: number, z: number, d: number) => {
    a.cyl(ink, x, y, z, d, 0.086, d, Math.PI / 2)
    a.cyl(metal, x, y, z, d * 0.58, 0.092, d * 0.58, Math.PI / 2)
  }
  switch (k) {
    case 0:
      a.sphere(pink, 0, 0.19, 0, 0.54, 0.4, 0.38)
      for (let j of [-1, 1]) a.add(cone, gold, j * 0.35, 0.19, 0, 0.44, 0.32, 0.44, 0, (j * Math.PI) / 2)
      break
    case 1:
      a.box(0x29bddd, 0, 0.145, 0, 1, 0.29, 0.64)
      a.box(white, 0, 0.16, 0, 0.64, 0.3, 0.65)
      a.sphere(pink, 0, 0.304, 0, 0.49, 0.04, 0.34)
      a.box(white, 0.065, 0.38, 0, 0.31, 0.17, 0.17, 0, 0.3)
      break
    case 2:
      a.add(new T.CylinderGeometry(0.35, 0.25, 0.69, 12), 0xb75031, 0, 0.35, 0)
      a.cyl(cream, 0, 0.37, 0, 0.323 * 2, 0.31)
      a.cyl(red, 0, 0.395, 0, 0.65, 0.155)
      a.cyl(white, 0, 0.704, 0, 0.76, 0.09)
      a.cyl(cream, 0, 0.766, 0, 0.64, 0.06)
      a.add(pipe, red, 0.09, 0.886, 0, 0.053, 0.28, 0.053, 0, -0.22)
      break
    case 3:
      a.sphere(0xffa12c, 0, 0.23, 0, 0.92, 0.46, 0.62)
      for (let i = -4; i <= 4; i++)
        a.sphere(0xffcc46, i * 0.102, 0.19, Math.cos(i * 0.31) * 0.24, 0.18, 0.18, 0.18)
      break
    case 4:
      a.cyl(red, 0, 0.49, 0, 0.56, 0.93)
      a.cyl(white, 0, 0.48, 0, 0.575, 0.18)
      for (let y of [0.04, 0.96]) a.cyl(metal, 0, y, 0, 0.545, 0.08)
      a.box(ink, 0, 1, 0.1, 0.16, 0.01, 0.12)
      break
    case 5:
    case 6:
      a.add(gem, k === 5 ? pink : green, 0, 0.44, 0, 0.83, 0.91, 0.83)
      for (let i = 0; i < 48; i++) {
        const y = (i / 48 - 0.5) * 0.8,
          t = Math.sqrt(0.17 - y * y)
        a.add(
          cone,
          k === 5 ? 0x84cb46 : 0xb3d437,
          t * Math.cos(i * 2.4),
          y + 0.45,
          t * Math.sin(i * 2.4),
          0.165,
          0.242,
          0.165,
          -i * 2.4,
          -Math.acos(y / 0.42),
        )
      }
      a.cyl(brown, 0, 0.925, 0, 0.082, 0.19)
      break
    case 7:
      a.box(ink, 0, 0.05, 0, 0.73, 0.1, 0.73)
      a.add(cone, 0xff561b, 0, 0.55, 0, 0.62, 0.99, 0.62)
      a.add(new T.CylinderGeometry(0.132, 0.178, 0.15, 8), white, 0, 0.56, 0)
      break
    case 8:
      for (let x of [-0.29, 0.29])
        for (let z of [-0.29, 0.29]) a.box(red, x, 0.46, z, 0.11, 0.92, 0.11, 0, x * 0.28, -z * 0.28)
      a.cyl(red, 0, 0.922, 0, 0.884, 0.156)
      a.cyl(0xff7661, 0, 1, 0, 0.78, 0.015)
      a.cyl(ink, 0, 1.01, 0, 0.136, 0.012)
      break
    case 9:
    case 10: {
      const c = k === 9 ? 0xf39937 : 0x99624b
      a.sphere(c, 0, 0.293, 0, 0.72, 0.44, 0.39)
      a.sphere(c, 0.27, 0.51, 0, 0.46, 0.435, 0.46)
      for (let s of [-1, 1]) {
        a.sphere(ink, 0.47, 0.54, s * 0.101, 0.062)
        a.add(k === 9 ? cone : orb, c, 0.27, 0.708, s * 0.137, 0.154, 0.226, 0.145)
        a.sphere(cream, 0.45, 0.445, s * 0.063, 0.13, 0.122, 0.134)
        for (let j of [-1, 1]) a.sphere(c, 0.22 * j, 0.114, 0.112 * s, 0.134, 0.228, 0.125)
      }
      a.sphere(ink, 0.51, 0.49, 0, 0.068)
      a.add(orb, c, -0.4, 0.39, 0, 0.107, 0.54, 0.118, 0, k === 9 ? -0.45 : 1.25)
      break
    }
    case 11:
      for (let j of [-1, 1]) {
        wheel(-0.12, 0.113, j * 0.21, 0.22)
        a.cyl(metal, -0.13, 0.54, 0.17 * j, 0.038, 0.893)
      }
      a.box(ink, -0.13, 0.98, 0, 0.072, 0.077, 0.42)
      a.box(pink, 0, 0.484, 0, 0.41, 0.62, 0.452)
      for (let i = 0; i < 4; i++) a.box(white, 0, 0.24 + i * 0.15, 0, 0.417, 0.041, 0.46)
      break
    case 12:
      a.cyl(0xbab6a4, 0, 0.32, 0, 0.19, 0.64)
      a.cyl(metal, 0, 0.055, 0, 0.58, 0.09)
      a.cyl(cream, 0, 0.65, 0, 1, 0.09)
      a.cyl(0x55c5bb, 0, 0.696, 0, 0.945, 0.012)
      break
    case 13:
      for (let j of [-1, 1]) {
        a.add(new T.TorusGeometry(0.18, 0.019, 6, 18), ink, j * 0.316, 0.198, 0)
        a.box(gold, 0.16 * j, 0.246, 0, 0.334, 0.036, 0.046, 0, j * -0.32)
        a.box(gold, j * 0.227, 0.34, 0, 0.04, 0.376, 0.046, 0, 0.38 * j)
      }
      a.box(gold, 0, 0.45, 0, 0.34, 0.044, 0.05)
      a.box(ink, -0.17, 0.52, 0, 0.178, 0.052, 0.087)
      a.box(ink, 0.184, 0.554, 0, 0.036, 0.114, 0.33)
      a.box(gold, 0.332, 0.424, 0, 0.174, 0.121, 0.18)
      break
    case 14:
      a.cyl(metal, 0, 0.452, 0, 0.034, 0.902)
      for (let i = 0; i < 12; i++)
        a.add(
          new T.ConeGeometry(0.5, 0.23, 1, 1, true, (i * Math.PI) / 6, Math.PI / 6),
          i % 2 ? white : red,
          0,
          0.872,
          0,
        )
      break
    case 17:
    case 18:
      cache.set(k, tree(k === 17))
      return cache.get(k)!
    case 20:
      a.cyl(0x63787c, 0, 0.481, 0, 0.017, 0.962)
      for (let j of [-1, 1]) {
        a.box(0x63787c, j * 0.103, 0.967, 0, 0.225, 0.015, 0.017, 0, j * 0.242)
        a.box(cream, j * 0.236, 0.99, 0, 0.1, 0.022, 0.04)
      }
      break
    default: {
      const bus = k === 19,
        van = k === 21,
        c = bus ? 0x96d42c : van ? cream : k === 15 ? blue : 0xff6859
      const w = bus ? 0.225 : 0.427,
        h = bus ? 0.36 : van ? 0.45 : 0.314
      a.box(c, 0, h * 0.39, 0, 0.986, h * 0.49, w)
      a.box(c, van ? -0.05 : 0, h * 0.729, 0, bus ? 0.99 : van ? 0.885 : 0.643, h * 0.51, w * 0.922)
      a.box(ink, van ? 0.268 : 0, h * 0.756, 0, bus ? 1 : van ? 0.266 : 0.653, h * 0.346, w * 0.94)
      if (bus) {
        a.box(ink, 0, 0.164, 0, 1, 0.077, 0.237)
        a.box(0x497f36, 0, 0.099, 0, 1, 0.018, 0.237)
      }
      for (let x of [-0.327, 0.327])
        for (let s of [-1, 1]) {
          wheel(x, bus ? 0.052 : 0.09, s * w * 0.446, bus ? 0.091 : 0.17)
          a.box(
            x > 0 ? 0xffed9d : red,
            Math.sign(x) * 0.483,
            bus ? 0.09 : 0.129,
            s * w * 0.34,
            0.045,
            0.04,
            0.074,
          )
        }
      if (k === 15) a.box(gold, 0, 0.336, 0, 0.092, 0.044, 0.183)
      a.box(ink, 0.5, h * 0.288, 0, 0.016, 0.056, w * 0.45)
    }
  }
  const g = a.geo()
  cache.set(k, g)
  return g
}

// Distant objects are simplified before instancing to keep a street playable on phones.
const coarse = new Map<number, T.BufferGeometry>()
export function smallModel(k: number) {
  const found = coarse.get(k)
  if (found) return found
  const a = new Art()
  if (k === 17 || k === 18) {
    a.box(0x896248, 0, 0.28, 0, 0.054, 0.56, 0.054)
    a.add(gem, k === 17 ? 0x69bd38 : 0x66b848, 0, 0.692, 0, 0.7, k === 17 ? 0.3 : 0.578, 0.675)
  } else if (k === 20) a.box(0x4b626b, 0, 0.5, 0, 0.018, 1, 0.018)
  else if ([15, 16, 19, 21].includes(k)) {
    const bus = k === 19,
      w = bus ? 0.222 : 0.421,
      h = bus ? 0.36 : 0.325
    a.box(
      k === 15 ? 0x2084ed : k === 19 ? 0x9ed742 : k === 21 ? cream : red,
      0,
      h * 0.32,
      0,
      1,
      h * 0.64,
      w,
    )
    a.box(ink, 0, h * 0.79, 0, bus ? 0.99 : 0.65, h * 0.36, w * 0.93)
  } else if (k === 14) {
    a.add(cone, red, 0, 0.83, 0, 1, 0.28, 1)
    a.box(ink, 0, 0.4, 0, 0.05, 0.8, 0.05)
  } else {
    const colors = [
      0xf44873,
      0x20d5fe,
      red,
      gold,
      red,
      0xff4493,
      0xa1c941,
      0xff6c16,
      red,
      0xff9a26,
      0x87573c,
      0xff5e86,
      cream,
      gold,
    ]
    const h = [0.34, 0.27, 0.79, 0.42, 1, 0.86, 0.84, 0.85, 0.89, 0.49, 0.42, 1, 0.68, 0.53][k]
    a.box(colors[k], 0, h * 0.5, 0, k === 2 || k === 4 ? 0.54 : 0.93, h, 0.56)
  }
  const geo = a.geo()
  coarse.set(k, geo)
  return geo
}
