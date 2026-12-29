import { vehicle } from './vehicles'
import { snack } from './snacks'
import { animal } from './animals'
import { husk } from './durian'
import * as T from 'three'
import { Art, white, cream, gold, red, ink, teal, gem, cone, pipe, orb, tree } from './art'
export const specs = [
  ['Sweet wrapper', 0.064, 'Don’t litter lah!'],
  ['Chope tissue', 0.105, 'Seat taken!'],
  ['Kopi peng', 0.14, 'Kopi, gao gao!'],
  ['Curry puff', 0.125, 'Still hot sia!'],
  ['Drink can', 0.13, 'Shiok ah!'],
  ['Dragon fruit', 0.16, 'Pink power!'],
  ['Durian', 0.27, 'Eh, my cousin!'],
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
    case 1:
    case 2:
    case 3:
    case 4:
    case 5:
      cache.set(k, snack(k))
      return cache.get(k)!
    case 6:
      a.add(husk(false, false), 0xffffff, 0, 0.441, 0, 0.866, 0.866, 0.866, 0.1, 0.39)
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
      a.cyl(0x732520, 0, 1.01, 0, 0.136, 0.012)
      for (const j of [-1, 1]) {
        a.box(0xcd272d, j * 0.291, 0.72, 0, 0.082, 0.26, 0.62)
        a.box(0xd33132, 0, 0.72, j * 0.291, 0.62, 0.26, 0.082)
        for (let i = -1; i <= 1; i++) a.box(0xff7851, i * 0.144, 0.725, j * 0.341, 0.016, 0.135, 0.013)
        for (const u of [-1, 1]) a.box(0x871e22, j * 0.326, 0.045, u * 0.326, 0.127, 0.07, 0.127)
      }
      break
    case 9:
    case 10:
      cache.set(k, animal(k))
      return cache.get(k)!
    case 11:
      for (let j of [-1, 1]) {
        wheel(-0.12, 0.113, j * 0.21, 0.22)
        a.cyl(metal, -0.13, 0.54, 0.17 * j, 0.038, 0.893)
      }
      a.box(ink, -0.13, 0.98, 0, 0.072, 0.077, 0.42)
      a.box(0xb43848, 0, 0.484, 0, 0.41, 0.62, 0.452)
      a.box(0xe9475d, 0, 0.788, 0, 0.454, 0.106, 0.492)
      a.box(0x9d3346, 0, 0.157, 0, 0.427, 0.057, 0.48)
      for (let j = -2; j <= 2; j++) {
        a.box(0xf5a290, j * 0.078, 0.469, 0, 0.016, 0.568, 0.471)
        a.box(0xf5a290, 0, 0.469, j * 0.091, 0.433, 0.568, 0.016)
      }
      for (let i = 0; i < 4; i++) a.box(cream, 0, 0.24 + i * 0.15, 0, 0.421, 0.017, 0.465)
      break
    case 12:
      a.cyl(0xbab6a4, 0, 0.32, 0, 0.19, 0.64)
      a.cyl(metal, 0, 0.055, 0, 0.58, 0.09)
      a.cyl(cream, 0, 0.65, 0, 1, 0.09)
      a.cyl(0x55c5bb, 0, 0.696, 0, 0.945, 0.012)
      break
    case 13:
    case 15:
    case 16:
    case 19:
    case 21:
      cache.set(k, vehicle(k))
      return cache.get(k)!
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
  } else if (k === 13) {
    for (const d of [-1, 1]) {
      a.add(new T.TorusGeometry(0.18, 0.022, 3, 8), ink, 0.312 * d, 0.205, 0)
      a.box(gold, 0.172 * d, 0.32, 0, 0.352, 0.036, 0.04, 0, -0.606 * d)
    }
    a.box(gold, 0, 0.441, 0, 0.42, 0.053, 0.043)
    a.box(ink, 0.219, 0.525, 0, 0.037, 0.156, 0.226)
  } else if (k === 12) {
    a.cyl(teal, 0, 0.66, 0, 0.998, 0.092)
    a.box(ink, 0, 0.309, 0, 0.147, 0.623, 0.147)
  } else if (k === 7) {
    a.add(cone, 0xff632d, 0, 0.512, 0, 0.65, 0.911, 0.65)
    a.box(ink, 0, 0.043, 0, 0.718, 0.08, 0.718)
  } else if (k === 9 || k === 10) {
    const c = k === 9 ? 0xe98428 : 0x88614b
    a.add(gem, c, 0, 0.26, 0, 0.81, 0.38, 0.38)
    a.add(gem, c, 0.275, 0.507, 0, 0.424, 0.422, 0.422)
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
