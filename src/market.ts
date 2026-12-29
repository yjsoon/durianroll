import { stalls, lantern, balconies, curb } from './streetscape'
import * as T from 'three'
import { Art, red, teal, gold, white, cream, ink, gem, pipe, orb, cone, label } from './art'
import { mulberry } from './geo'
export const theta = 0.662,
  cs = Math.cos(theta),
  sn = Math.sin(theta)
export const world = (f: number, r: number) => ({ x: -2643 + cs * f + sn * r, z: 74 - sn * f + cs * r })
export const local = (x: number, z: number) => ({
  f: (x + 2643) * cs - (z - 74) * sn,
  r: (x + 2643) * sn + (z - 74) * cs,
})
export const start = world(-5.5, -1.24),
  heading = Math.PI / 2 - theta
const navy = 0x244352,
  leaf = 0x488746,
  coral = 0xec6343,
  concrete = 0xdcd2b8,
  wall = 0xfff7df
function streetGroup() {
  const g = new T.Group()
  g.rotation.y = theta
  g.position.set(-2643, 0, 74)
  return g
}
export function road() {
  const g = streetGroup(),
    a = new Art(),
    r = mulberry(994)
  // Seng Poh Road. All offsets measured from the road survey, in metres.
  for (let j = -16; j < 100; j += 2) a.box(0x989ba3, j + 1, 0.008, 2.25, 2.001, 0.024, 11.6)
  for (let z of [-3.29, -3.08, 7.66, 7.86])
    for (let j = -16; j < 100; j += 2) a.box(0xffc943, j + 1, 0.023, z, 2.001, 0.005, 0.105)
  for (let j = -2; j < 19; j++) {
    a.box(white, j * 5, 0.024, 5.61, 2.06, 0.004, 0.126)
    a.box(white, j * 5, 0.024, 0.82, 2.06, 0.004, 0.126)
  }
  for (let j = 0; j < 16; j++) a.box(white, 35, 0.026, -3.1 + j * 0.699, 3.1, 0.008, 0.358)
  for (const side of [-1, 1]) {
    const z = side === 1 ? 10 : -5.5
    a.box(0xefd8b9, 42, 0.006, z, 116, 0.09, 4)
    for (let i = -16; i < 100; i++) {
      const c = [0xd0c1ab, 0xe1cfb4, 0xd5c6ae, 0xe6d6bd][i & 3]
      a.box(c, i + 0.495, 0.05, z, 0.974, 0.018, 3.96)
      a.box(0xfff2da, i + 0.49, 0.065, z - side * 1.935, 0.976, 0.082, 0.183)
    }
    for (let l = -1; l <= 1; l++) a.box(0xbfb59e, 42, 0.061, z + l, 116, 0.004, 0.02)
  }
  for (let [x, w] of [
    [13, 38],
    [69, 67],
  ]) {
    a.box(0xeee4cb, x, 0.06, 2.24, w, 0.23, 2.03)
    a.box(0x89c647, x, 0.173, 2.24, w - 0.3, 0.085, 1.75)
    for (let j = 0; j < w * 3; j++) {
      const f = x - w / 2 + 0.4 + r() * (w - 0.8),
        z = 1.83 + r() * 0.91
      a.add(
        gem,
        [0x599e31, 0x86c838, 0x64b939][j % 3],
        f,
        0.295,
        z,
        0.55 + r() * 0.35,
        0.38 + r() * 0.36,
        0.62,
        j,
      )
      if (j % 2 === 1) a.add(gem, j % 3 ? 0xff6580 : 0xffbc51, f, 0.58, z, 0.21, 0.19, 0.215)
    }
  }
  // Subtle aggregate in the tarmac
  for (let j = 0; j < 1650; j++) {
    const f = r() * 45 - 12,
      z = r() * 11.2 - 3.4,
      s = 0.014 + r() * 0.047
    a.box([0xa1a5aa, 0x858c92, 0x9a9fa1][j % 3], f, 0.021, z, s, 0.001, s * 0.52, j)
  }
  // Direction sign
  a.cyl(navy, 4.55, 1.46, 1.59, 0.071, 2.92)
  a.box(white, 4.55, 2.68, 1.59, 0.126, 0.641, 3.32)
  label(g, 'Seng Poh Rd', 4.48, 2.68, 1.59, 3.21, 0.567, '#168058', '#fff', -Math.PI / 2)
  // Coloured pennants
  for (let f of [21, 51, 77]) {
    for (let i = 0; i < 27; i++) {
      const z = -7 + i * 0.704,
        y = 6.9 - 0.98 * Math.sin((i / 26) * Math.PI)
      a.box(ink, f, y, z, 0.028, 0.028, 0.735, 0, 0, -0.17 * Math.cos((i / 26) * Math.PI))
      a.add(
        cone,
        [0xff6154, 0xffc82a, 0x1ebcac, cream][i % 4],
        f,
        y - 0.38,
        z,
        0.052,
        0.768,
        0.651,
        0,
        Math.PI,
      )
    }
  }
  curb(a)
  g.add(a.mesh(false))
  return g
}
export function market() {
  const g = streetGroup(),
    a = new Art(),
    r = mulberry(42)
  a.box(0xd9cbb5, 25, 4.64, -39, 86, 9.28, 51)
  a.box(0x4c4a40, 46, 1.96, -11.82, 77, 3.95, 2.4)
  a.box(0x31575b, 46, 6.47, -12, 77, 4.61, 4.2)
  for (const [y, w, h, c] of [
    [0.165, 7, 0.25, concrete],
    [4, 7.8, 0.45, cream],
    [4.45, 7.46, 0.6, coral],
    [8.86, 7.83, 0.68, coral],
    [9.54, 7.68, 0.69, cream],
    [10.08, 7.24, 0.46, 0x7eb7aa],
  ]) {
    a.box(c, 46, y, -11.32, 77, h, w)
  }
  for (let i = 0; i <= 18; i++) {
    const x = 8.1 + i * 4.2
    a.box(cream, x, 4.67, -8.1, 0.41, 9, 0.47)
    a.box(0x86cdb0, x, 1.22, -8.08, 0.49, 2.43, 0.56)
    a.box(0x73b7aa, x + 2.1, 5.15, -8.11, 4.2, 0.85, 0.16)
    for (let j = 1; j < 8; j++) a.box(cream, x + j * 0.525, 7, -8.35, 0.065, 2.94, 0.12)
    a.box(cream, x + 2.1, 7.65, -8.33, 4.2, 0.093, 0.11)
    // Hawker bays with striped valances, display cases and produce
    const c = [red, teal, 0xff9527, 0xe56247][i % 4]
    for (let j = 0; j < 10; j++) {
      a.box(j % 2 ? cream : c, x + 0.21 + j * 0.42, 3.24, -7.91, 0.42, 0.105, 2, 0, 0, 0.34)
      a.box(j % 2 ? cream : c, x + 0.21 + j * 0.42, 2.825, -6.99, 0.42, 0.263, 0.11)
    }
    a.box(c, x + 2.1, 0.68, -8.9, 3.56, 1.26, 1.7)
    a.box(cream, x + 2.1, 1.29, -8.89, 3.74, 0.15, 1.82)
    for (let j = 0; j < 18; j++)
      a.add(
        gem,
        [gold, 0xf44933, 0x87c339][Math.floor(j / 6)],
        x + 0.51 + j * 0.177,
        1.42 + r() * 0.18,
        -8.16 - r() * 0.39,
        0.34,
        0.373,
        0.329,
      )
    lantern(a, x, 2.68, -6.86)
  }
  stalls(g, a)
  // Round west pavilion
  const drum = new T.CylinderGeometry(0.5, 0.5, 1, 44)
  for (const [y, c, d, h] of [
    [4.46, 0x37585b, 22, 8.92],
    [0.21, cream, 25, 0.31],
    [4, cream, 25.1, 0.66],
    [4.47, coral, 25, 0.47],
    [8.92, coral, 25, 0.79],
    [9.7, cream, 25, 0.87],
    [10.2, 0x60aa9d, 24, 0.37],
  ]) {
    a.add(drum, c, -3.5, y, -19.1, d, h, d)
  }
  for (let i = 0; i < 36; i++) {
    const t = (i * Math.PI) / 18
    a.box(cream, -3.5 + Math.sin(t) * 11.95, 4.59, -19.1 + Math.cos(t) * 11.95, 0.381, 9, 0.37, t)
  }
  // Sign angled along the approach to the market
  const sign = new T.Group()
  sign.position.set(9.27, 5.72, -5.74)
  sign.rotation.y = -0.64
  sign.scale.x = 0.78
  const b = new Art().box(cream, 0, 0, 0, 11.78, 2.391, 0.45).box(0xcb4631, 0, 0, 0.24, 11.57, 2.2, 0.16)
  label(sign, 'TIONG BAHRU MARKET', 0, 0.34, 0.346, 11.38, 1.262, '#d7442b', '#fff8de')
  label(sign, '中 峇 鲁 巴 刹', 0, -0.637, 0.348, 11.38, 0.742, '#d7442b', '#fff8de')
  sign.add(b.mesh())
  g.add(sign)
  for (const y of [5.12, 6.35]) a.box(navy, 11, y, -6.7, 0.13, 0.14, 4.25)
  g.add(a.mesh())
  return g
}
export function flats(index: number) {
  const g = streetGroup(),
    a = new Art(),
    x = index === 71 ? -10.65 : 55.7
  const names = [
    'KOPITIAM',
    'FRESH FRUITS',
    'BAKERY',
    'NASI LEMAK',
    'KAYA TOAST',
    'HARDWARE',
    'LAUNDRY',
    'BAK KUT TEH',
  ]
  const drum = new T.CylinderGeometry(0.5, 0.5, 1, 36)
  a.box(wall, x + 28.5, 5.45, 26.3, 57, 10.9, 21.35)
  a.box(0x315254, x + 30.4, 5.18, 14.94, 53.2, 10.36, 3.67)
  a.box(0xc06544, x + 29, 10.92, 25.52, 56, 0.25, 22.55)
  for (let i = 0; i < 8; i++) {
    const f = x + 4 + i * 6.6
    const c = [teal, red, 0xf49030, 0x2a809b][i % 4]
    a.box(cream, f, 5.265, 13.05, 0.631, 10.55, 1.12)
    for (let j = 0; j < 14; j++)
      a.box(j % 2 ? cream : c, f + 0.236 + j * 0.47, 2.81, 12.28, 0.473, 0.14, 1.99, 0, 0, -0.286)
    label(
      g,
      names[(i + (index === 58 ? 7 : 0)) % 8],
      f + 3.29,
      3.39,
      11.55,
      6.19,
      0.698,
      ['#147a75', '#bd4634', '#e77529', '#24618c'][i % 4],
      '#ffeecd',
      Math.PI,
    )
    for (let y of [5.23, 8.66]) {
      a.box(cream, f + 3.31, y, 12.91, 5.93, 3.33, 0.51)
      for (let j = 0; j < 3; j++) {
        const u = f + 1.3 + j * 2
        a.box(0x285562, u, y + 0.34, 12.63, 1.66, 1.79, 0.13)
        a.box(teal, u + 0.577, y + 0.34, 12.54, 0.57, 1.78, 0.141)
        for (let k = 0; k < 6; k++)
          a.box(0x6cc1a5, u + 0.577, y - 0.421 + k * 0.29, 12.451, 0.57, 0.048, 0.06)
        a.box(white, u - 0.259, y + 0.34, 12.536, 0.063, 1.79, 0.08)
      }
    }
  }
  for (const [y, h, c] of [
    [3.9, 0.34, white],
    [4.38, 0.74, wall],
    [7.25, 0.28, white],
    [7.7, 0.74, wall],
    [10.42, 0.28, white],
    [10.91, 0.65, wall],
    [11.27, 0.13, coral],
  ]) {
    a.add(drum, c, x + 4, y, 15.8, 8.63, h, 8.63)
    a.box(c, x + 30.5, y, 12.16, 53, h, 1.24)
  }
  a.add(drum, 0x365e65, x + 4, 5.22, 15.8, 7.47, 10.44, 7.47)
  for (let i = 0; i < 20; i++)
    a.box(
      cream,
      x + 4 + Math.sin(i * 0.314) * 3.74,
      5.24,
      15.8 + Math.cos(i * 0.314) * 3.74,
      0.18,
      10.451,
      0.12,
      i * 0.314,
    )
  balconies(a, x)
  label(g, String(index), x - 0.02, 7.91, 13.93, 3.19, 2.49, '#fff3db', '#18504e', -2)
  g.add(a.mesh())
  return g
}
