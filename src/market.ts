import { arcade } from './market-shell'
import { stalls, lantern, balconies, curb } from './streetscape'
import * as T from 'three'
import { Art, red, teal, gold, white, cream, ink, gem, cone, label } from './art'
import { mulberry } from './geo'
export const theta = 0.662,
  cs = Math.cos(theta),
  sn = Math.sin(theta)
export const world = (f: number, r: number) => ({ x: -2643 + cs * f + sn * r, z: 74 - sn * f + cs * r })
export const local = (x: number, z: number) => ({
  f: (x + 2643) * cs - (z - 74) * sn,
  r: (x + 2643) * sn + (z - 74) * cs,
})
// The food centre is on level 2, above the wet market. The long aisle faces
// the opening opposite Seng Poh Lane. U goes down the aisle, V to its right.
export const hallYaw = theta - Math.PI / 2
export const aisle = (u: number, v: number) => world(50 - v, u - 55)
export function hallLocal(x: number, z: number) {
  const { f, r } = local(x, z)
  return { u: r + 55, v: 50 - f }
}
// The near side of the roof sits immediately above the exit ramp. For a
// view looking straight out of the gate, the camera may still be inside
// after the fruit reaches the street. Keep the ground floor in that view.
export function outsideGate(x: number, z: number, yaw: number, d: number) {
  if (d >= 23 || Math.abs(x - start.x) > 93 || Math.abs(z - start.z) > 93) return 0
  const { u, v } = hallLocal(x, z)
  const alignment = Math.cos(yaw - heading)
  if (u < 45 || u > 79 || alignment < 0.22 || Math.abs(v) > 26) return 0
  const edge = (u - 47.5) / alignment
  if (edge > 4.4 * d || Math.abs(v - edge * Math.sin(yaw - heading)) > 8 + d * 0.37) return 0
  return Math.min(1, Math.max(0, (4.4 * d - edge) / (2 * d)), Math.max(0, (alignment - 0.22) / 0.31))
}
// 4.76 m between the rails, leaving space for the spikes and cargo.
export const marketLimit = 4.38
export const deck = 4.22
export const hallFloor = (u: number) => deck * Math.min(1, Math.max(0, (46 - u) / 11))
export const start = aisle(0, 0),
  heading = Math.PI - theta
const navy = 0x244352,
  coral = 0xec6343,
  concrete = 0xdcd2b8,
  wall = 0xfff7df
export function streetGroup() {
  const g = new T.Group()
  g.rotation.y = theta
  g.position.set(-2643, 0, 74)
  return g
}
export function road(far = false) {
  const g = streetGroup(),
    a = new Art(),
    r = mulberry(994)
  // Draw paving around the two surveyed parking bays. The surface,
  // junctions and markings are supplied by the LTA detail layer.
  for (let i = -16; i < 100; i++) {
    const f = i + 0.5
    const z = -3.59 - Math.min(2.62, Math.max(0, Math.min((f - 34) * 0.255, (65 - f) * 0.255)))
    const w = 7.65 + z
    if (w > 0.05) a.box([0xd7c8ae, 0xe6d6bc, 0xe3d7bf][(i + 18) % 3], f, 0.038, z - w * 0.5, 0.986, 0.056, w)
    if (f < 43 || f > 56) a.box(0xe6d6bd, f, 0.032, 10.1, 0.985, 0.067, 3.84)
  }
  for (let [x, w] of [
    [19.1, 46],
    [65.3, 27.3],
    [91, 18],
  ]) {
    a.box(0xeee4cb, x, 0.06, 2.24, w, 0.23, 2.03)
    a.box(0x89c647, x, 0.173, 2.24, w - 0.3, 0.085, 1.75)
    if (far) {
      a.box(0x6bb949, x, 0.42, 2.24, w - 0.3, 0.53, 1.36)
      continue
    }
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
  if (!far)
    for (let j = 0; j < 1650; j++) {
      const f = r() * 45 - 12,
        z = r() * 11.2 - 3.4,
        s = 0.014 + r() * 0.047
      a.ground([0xa1a5aa, 0x858c92, 0x9a9fa1][j % 3], f, 0.0215, z, s, s * 0.52, j)
    }
  // Coloured pennants
  for (let f of [21, 72]) {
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
  if (!far) curb(a)
  g.add(a.mesh(false))
  return g
}
export function market(far = false) {
  const g = streetGroup(),
    a = new Art(),
    r = mulberry(42)
  arcade(a, far)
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
    if (i === 9 || i === 10) continue
    a.box(cream, x, 4.67, -8.1, 0.41, 9, 0.47)
    a.box(0x86cdb0, x, 1.22, -8.08, 0.49, 2.43, 0.56)
    a.box(0x73b7aa, x + 2.1, 5.15, -8.11, 4.2, 0.85, 0.16)
    if (far) {
      a.box([red, teal, 0xff9527, 0xe56247][i % 4], x + 2.1, 3.19, -7.91, 4.18, 0.27, 2, 0, 0, 0.34)
      continue
    }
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
  a.box(0x244951, 50, 1.928, -8.36, 5.22, 3.744, 0.182)
  for (let i = 0; i < 9; i++) a.box(0x8aa4aa, 50, 0.12 + i * 0.145, -7.642 - i * 0.08, 4.18, 0.166, 0.173)
  if (!far) label(g, '↑  FOOD CENTRE  •  02', 50, 3.32, -7.384, 5.936, 0.694, '#127568', '#fff7dd')
  if (!far) stalls(g, a)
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
  if (far) {
    g.add(a.mesh(false))
    return g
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
export function flats(index: number, far = false) {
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
    if (far) {
      a.box(c, f + 3.29, 2.81, 12.28, 6.56, 0.18, 1.99, 0, 0, -0.286)
      a.box(c, f + 3.29, 3.39, 11.55, 6.18, 0.698, 0.1)
      for (const y of [5.23, 8.66]) {
        a.box(0x285562, f + 3.31, y + 0.34, 12.63, 5.6, 1.79, 0.13)
        for (let k = 0; k < 3; k++) a.box(teal, f + 1.87 + 2 * k, y + 0.34, 12.54, 0.575, 1.78, 0.141)
      }
      continue
    }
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
  if (far) {
    g.add(a.mesh(false))
    return g
  }
  // The address band occupies the lintel above the existing shop signs.
  // Keep the centre aligned with the street viewpoint in build_housing.py.
  const panel = index === 71 ? 18.99 : 81.5
  a.box(cream, panel, 4.38, 11.504, 6.43, 0.76, 0.19)
  label(g, index + '  SENG POH ROAD', panel, 4.38, 11.39, 6.32, 0.68, '#155e52', '#fff2cf', Math.PI)
  balconies(a, x)
  serviceSide(a, x, index)
  label(g, String(index), x + 57.09, 8.13, 20.7, 3, 2.21, '#fff3db', '#18504e', Math.PI / 2)
  label(g, String(index), x - 0.02, 7.91, 13.93, 3.19, 2.49, '#fff3db', '#18504e', -2)
  g.add(a.mesh())
  return g
}

// The walk from Seng Poh Lane used to end at a flat wall. Wrap the short
// ends in bands, louvres and corner windows. Across the lane at the back,
// service balconies and drying poles face the neighbouring low-rise flats.
function serviceSide(a: Art, x: number, index: number) {
  const rim = index === 58 ? 0x6da790 : 0x7098a8,
    pane = 0x346073
  const r = mulberry(index)
  const rear = 36.982
  for (const y of [3.87, 7.26, 10.53]) {
    a.box(cream, x + 28.51, y, rear, 57.38, 0.25, 0.86)
    a.box(rim, x + 28.51, y + 0.141, rear + 0.31, 57.38, 0.072, 0.26)
    for (const side of [x, x + 57]) {
      a.box(cream, side, y, 26.39, 0.39, 0.25, 21.36)
      a.box(rim, side, y + 0.143, 26.39, 0.41, 0.071, 21.36)
    }
  }
  for (const side of [-1, 1]) {
    const end = x + (side > 0 ? 57 : 0)
    for (const z of [17.19, 24.02, 32.725]) {
      a.box(0xd8c9ad, end + side * 0.051, 5.41, z, 0.159, 10.69, 0.435)
    }
    for (const y of [1.85, 5.82, 9.02]) {
      for (const z of [20.78, 28.53, 34.87]) {
        if (y === 9.02 && z === 20.78) continue
        const w = z === 34.87 ? 2.95 : 4.64
        a.box(pane, end + side * 0.028, y, z, 0.215, 1.87, w)
        a.box(cream, end + side * 0.148, y - 0.943, z, 0.265, 0.119, w + 0.148)
        a.box(white, end + side * 0.128, y + 0.51, z, 0.055, 0.091, w)
        for (const k of [-1, 0, 1]) a.box(cream, end + side * 0.134, y, z + k * w * 0.25, 0.053, 1.88, 0.077)
        a.box(rim, end + side * 0.18, y, z + side * w * 0.391, 0.048, 1.811, w * 0.235)
      }
    }
  }
  for (let i = 0; i < 8; i++) {
    const c = x + (i + 0.5) * 7.111
    a.box(0xd9c4ae, c - 3.23, 5.4, rear + 0.234, 0.181, 10.76, 0.234)
    a.box(i % 3 === 1 ? 0xb5865a : rim, c - 1.65, 1.49, rear + 0.075, 2.63, 2.96, 0.197)
    a.box(pane, c + 1.56, 1.93, rear + 0.084, 2.94, 1.67, 0.183)
    a.box(cream, c + 1.56, 1.96, rear + 0.18, 0.063, 1.79, 0.077)
    a.box(0xa15946, c, 3.17, rear + 0.38, 6.47, 0.17, 1.14, 0, 0, 0.219)
    for (const y of [5.83, 9.11]) {
      a.box(pane, c, y, rear + 0.047, 5.54, 1.86, 0.205)
      a.box(white, c, y + 0.49, rear + 0.184, 5.54, 0.081, 0.084)
      a.box(cream, c, y - 1.05, rear + 0.42, 5.88, 0.235, 1.138)
      for (let k = -2; k <= 2; k++) a.box(white, c + k * 0.932, y, rear + 0.167, 0.059, 1.875, 0.066)
      a.box(rim, c + 0.45, y - 0.635, rear + 0.824, 4.82, 0.67, 0.217)
      a.box(cream, c + 0.45, y - 0.217, rear + 0.886, 4.84, 0.12, 0.21)
      a.box(0xdae4d9, c - 2.42, y - 0.446, rear + 0.416, 1.07, 0.65, 0.526)
      a.cyl(0x5b7882, c - 2.56, y - 0.446, rear + 0.704, 0.54, 0.057, 0.54, Math.PI / 2)
      if (r() > 0.55) continue
      a.box(0x604f44, c + 0.37, y + 0.424, rear + 1.125, 3.68, 0.048, 0.061)
      for (let k = 0; k < 3; k++) {
        a.box(
          [0xcf4c2f, white, 0x60c5c4, 0xf9b939][(i + k) % 4],
          c - 0.57 + 0.87 * k,
          y + 0.07,
          rear + 1.15,
          0.655,
          0.789,
          0.047,
          0,
          (r() - 0.5) * 0.16,
          0.09,
        )
      }
    }
  }
  // Three rows of terracotta roof tiles and two small access hatches.
  for (const [z, rx] of [
    [19.84, -0.072],
    [30.77, 0.072],
  ]) {
    a.box(0xcb7051, x + 28.6, 11.037, z, 56.28, 0.165, 10.95, 0, 0, rx)
  }
  for (let i = 0; i < 59; i++) a.box(0xae533b, x + 0.75 + i * 0.956, 11.19, 25.28, 0.067, 0.345, 22.43)
  a.box(0xdc9063, x + 28.55, 11.496, 25.28, 56.26, 0.219, 0.419)
  for (const f of [x + 8.16, x + 47.83]) {
    a.box(wall, f, 11.65, 31.92, 4.21, 1.13, 3.4)
    a.box(pane, f, 11.91, 31.92, 4.243, 0.287, 3.415)
    a.box(cream, f, 12.263, 31.92, 4.43, 0.156, 3.571)
  }
}
