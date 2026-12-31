import { arcade } from './market-shell'
import { stalls, lantern, balconies, curb, pennants } from './streetscape'
import * as T from 'three'
import { Art, red, teal, gold, white, cream, gem, label, polygon } from './art'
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
  if (!far) curb(a)
  g.add(a.mesh(false))
  const bunting = far ? undefined : pennants()
  if (bunting) g.add(bunting.mesh)
  return Object.assign(g, { bunting })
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
    [4, 7.26, 0.45, cream],
    [4.45, 7.12, 0.6, coral],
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
      a.box([red, teal, 0xff9527, 0xe56247][i % 4], x + 2.1, 3.19, -8.64, 4.18, 0.27, 2, 0, 0, 0.34)
      continue
    }
    for (let j = 1; j < 8; j++) a.box(cream, x + j * 0.525, 7, -8.35, 0.065, 2.94, 0.12)
    a.box(cream, x + 2.1, 7.65, -8.33, 4.2, 0.093, 0.11)
    // Hang lanterns between columns under the striped valances. Keep both
    // inside the edge of the arcade so a tall roller clears the fringe.
    const c = [red, teal, 0xff9527, 0xe56247][i % 4]
    for (let j = 0; j < 10; j++) {
      a.box(j % 2 ? cream : c, x + 0.21 + j * 0.42, 3.24, -8.64, 0.42, 0.105, 2, 0, 0, 0.34)
      a.box(j % 2 ? cream : c, x + 0.21 + j * 0.42, 2.825, -7.72, 0.42, 0.263, 0.11)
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
    lantern(a, x + 0.64, 2.53, -7.98)
  }
  a.box(0x244951, 50, 1.928, -8.36, 5.22, 3.744, 0.182)
  for (let i = 0; i < 9; i++) a.box(0x8aa4aa, 50, 0.12 + i * 0.145, -7.642 - i * 0.08, 4.18, 0.166, 0.173)
  if (!far) {
    a.box(cream, 50, 3.32, -8.016, 6.03, 0.8, 0.54)
    label(g, '↑  FOOD CENTRE  •  02', 50, 3.32, -7.733, 5.936, 0.694, '#127568', '#fff7dd')
  }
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
  // Frame the sign inside the recess over the fruit stall. Both its
  // lettering and the approaching cats stay in view along Seng Poh.
  const sign = new T.Group()
  sign.position.set(6.8, 6.84, -8.34)
  sign.rotation.y = -0.423
  sign.scale.set(0.525, 0.716, 1)
  const b = new Art().box(cream, 0, 0, 0, 11.78, 2.391, 0.45).box(0xcb4631, 0, 0, 0.24, 11.57, 2.2, 0.16)
  label(sign, 'TIONG BAHRU MARKET', 0, 0.34, 0.346, 11.38, 1.262, '#d7442b', '#fff8de')
  label(sign, '中 峇 鲁 巴 刹', 0, -0.637, 0.348, 11.38, 0.742, '#d7442b', '#fff8de')
  sign.add(b.mesh())
  g.add(sign)
  for (const y of [6.36, 7.46]) {
    a.box(navy, 4.62, y, -10.77, 0.13, 0.14, 2.73)
    a.box(navy, 8.1, y, -8.014, 0.13, 0.14, 0.326)
  }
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
  // Leave four metres at each end for the glazed stair bays. The two
  // eight-shop rows share the existing 6.6 m balcony and awning kit.
  const scale = 49 / (8 * 6.6)
  const fit = (f: number) => x + 4 + (f - x - 4) * scale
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
    const shop = (i + (index === 58 ? 7 : 0)) % 8
    shopWindow(a, f + 3.25, c, shop)
    label(
      g,
      names[shop],
      fit(f + 3.29),
      3.39,
      11.55,
      6.19 * scale,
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
  a.box(cream, x + 56.8, 5.265, 13.05, 0.631, 10.55, 1.12)
  if (!far) balconies(a, x)
  // Scale this run in place, preserving one closed mesh and the original
  // normals of the many axis-aligned shopfront and railing faces.
  for (let j = 0; j < a.p.length; j += 3) {
    a.p[j] = fit(a.p[j])
    if (!a.n[j] || Math.abs(a.n[j]) === 1) continue
    a.n[j] /= scale
    const len = Math.hypot(a.n[j], a.n[j + 1], a.n[j + 2])
    for (let k = j; k < j + 3; k++) a.n[k] /= len
  }
  a.box(wall, x + 28.5, 5.45, 26.3, 57, 10.9, 21.35)
  a.box(0xc06544, x + 28.5, 10.92, 25.52, 56, 0.25, 22.55)
  stairBays(a, g, x, index, far)
  if (far) {
    g.add(a.mesh(false))
    return g
  }
  // The address band occupies the lintel above the existing shop signs.
  // Keep the centre aligned with the street viewpoint in build_housing.py.
  const panel = index === 71 ? 18.99 : 81.5
  a.box(cream, panel, 4.38, 11.504, 6.43, 0.76, 0.19)
  label(g, index + '  SENG POH ROAD', panel, 4.38, 11.39, 6.32, 0.68, '#155e52', '#fff2cf', Math.PI)
  serviceSide(a, x, index)
  g.add(a.mesh())
  return g
}

// The enamel tile and painted window motifs sit on the solid shopfront.
// Only their street faces are visible, so keep each mark to two triangles.
const enamel = new T.PlaneGeometry()
enamel.userData.closed = true
function shopWindow(a: Art, x: number, tint: number, shop: number) {
  const ink = 0x193e49,
    paint = [0xf8b056, 0x81ca9c, 0xfc9563, 0x8bced1][shop % 4]
  function mark(c: number, u: number, y: number, w: number, h: number, r: number, z: number) {
    a.add(enamel, c, x + u, y, z, w, h, 1, Math.PI, r)
  }
  // Double glazed sliding doors, hardwood rails and brass pulls.
  const door = shop % 3 ? 0x286569 : 0x9b5734
  mark(door, 0, 1.14, 2.12, 2.24, 0, 12.394)
  for (const side of [-1, 1]) {
    mark(shop % 2 ? 0x95c4b0 : 0x78a9ab, side * 0.49, 1.44, 0.839, 1.28, 0, 12.38)
    mark(ink, side * 0.49, 0.44, 0.805, 0.52, 0, 12.38)
    mark(0xf6c061, side * 0.166, 1.15, 0.053, 0.37, 0, 12.35)
    mark(paint, side * 1.946, 0.385, 1.67, 0.41, 0, 12.403)
    for (let j = 0; j < 5; j++)
      mark(cream, side * (1.316 + 0.313 * j), 0.393, 0.196, 0.196, Math.PI / 4, 12.388)
    mark(cream, side * 1.92, 2.162, 1.66, 0.054, 0, 12.415)
  }
  // Print one pictogram on each shop window, in the same order as names.
  const u = (shop % 2 ? 1 : -1) * 1.517
  const badge = (c: number, f: number, y: number, w: number, h: number, r = 0, z = 12.464) =>
    mark(c, u + f, 1.45 + y, w, h, r, z)
  badge(ink, 0, 0, 0.733, 1.04, 0, 12.492)
  badge(tint, 0, 0.014, 0.657, 0.957, 0, 12.481)
  if (shop === 0 || shop === 7) {
    // kopi and bak kut teh
    badge(cream, 0, -0.036, 0.431, 0.17)
    badge(cream, 0, -0.135, 0.304, 0.109)
    badge(cream, 0, -0.214, 0.517, 0.044)
    if (!shop) badge(cream, 0.209, -0.049, 0.114, 0.113, Math.PI / 4)
    for (const i of [-1, 0, 1]) badge(cream, i * 0.122, 0.206, 0.032, 0.168, -0.31)
  } else if (shop === 1 || shop === 3) {
    // fresh fruit, pandan leaf
    badge(shop === 1 ? gold : cream, 0, -0.041, 0.37, 0.35, Math.PI / 4)
    badge(0x81d49a, 0.088, 0.236, 0.225, 0.11, 0.4)
    badge(shop === 1 ? cream : 0xe87939, -0.094, 0.039, 0.083, 0.115, 0, 12.446)
  } else if (shop === 2 || shop === 4) {
    badge(cream, 0, 0.012, 0.452, 0.426, -0.16)
    badge(0xb45826, 0, 0.005, 0.322, 0.309, -0.16, 12.442)
    badge(gold, -0.032, 0.024, 0.147, 0.132, -0.16, 12.427)
  } else if (shop === 5) {
    badge(cream, 0, -0.018, 0.077, 0.55, 0.42)
    badge(cream, 0.07, 0.175, 0.38, 0.134, 0.42)
  } else {
    badge(cream, 0, 0, 0.313, 0.472)
    badge(cream, 0, 0.119, 0.536, 0.182)
    badge(tint, 0, 0.244, 0.114, 0.119, Math.PI / 4, 12.439)
  }
}

// At both ends of both blocks, URA MP2025 Conserved Building 40810/40812
// and HDB Existing Building 974094/980020 show a roughly three-metre
// splay. Fit that profile to the existing playable footprints. The soft
// bends, glazing, tiled thresholds and period fittings are illustrative.
function stairProfile() {
  // Trace the two ends in opposite directions and close behind the shops.
  // Each level is a single extrusion, including the projecting sunshades.
  function strip(end: number[][]) {
    const profile = [
      ...end,
      ...end
        .slice()
        .reverse()
        .map(([f, z]) => [57 - f, z]),
    ]
    const mesh = polygon(profile.flat(), 1)
    mesh.userData.closed = true
    return mesh
  }
  const lip = strip([
    [-0.19, 15.71],
    [-0.19, 15.18],
    [-0.1, 14.71],
    [0.09, 14.255],
    [2.29, 12.055],
    [2.82, 11.68],
    [3.49, 11.54],
  ])
  const glass = strip([
    [0.075, 15.79],
    [0.075, 15.45],
    [0.162, 15],
    [0.445, 14.61],
    [2.645, 12.41],
    [3.04, 12.13],
    [3.49, 12.04],
    [4.03, 12.04],
    [4.03, 13.105],
  ])
  return { lip, glass }
}
let profile: ReturnType<typeof stairProfile> | undefined
function stairBays(a: Art, g: T.Group, x: number, index: number, far: boolean) {
  // Reuse the same two sections on both sides of the street at both LODs.
  const { lip, glass } = (profile ??= stairProfile())
  const trim = index === 58 ? 0x277c6c : 0x285d82
  const rim = index === 58 ? 0x6da790 : 0x7098a8
  a.add(glass, index === 58 ? 0x32666b : 0x366882, x, 0, 0, 1, 10.55, 1)
  // Abutting layers keep the horizontal pinstripes free of z-fighting.
  for (const [bottom, edge, top] of [
    [3.73, 4.01, 4.75],
    [7.11, 7.4, 8.07],
    [10.28, 10.67, 11.205],
  ]) {
    a.add(lip, white, x, bottom, 0, 1, edge - bottom, 1)
    if (!far) a.add(lip, rim, x, edge, 0, 1, 0.064, 1)
    const base = far ? edge : edge + 0.064
    a.add(lip, wall, x, base, 0, 1, top - base, 1)
  }
  a.add(lip, coral, x, 11.205, 0, 1, 0.13, 1)
  for (const side of [-1, 1]) {
    const end = x + (side > 0 ? 57 : 0)
    const yaw = side * Math.PI * 0.75,
      nx = side * Math.SQRT1_2,
      nz = -Math.SQRT1_2
    const f = end - side * 1.545,
      z = 13.51
    function detail(c: number, u: number, y: number, out: number, w: number, h: number, d: number, roll = 0) {
      a.box(c, f + nx * out + nz * u, y, z + nz * out - nx * u, w, h, d, yaw, roll)
    }
    for (const u of [-1.555, -0.777, 0, 0.777, 1.555]) detail(cream, u, 5.23, 0.027, 0.095, 10.46, 0.092)
    for (const [u, r, angle] of [
      [0.075, 15.45, 0.5],
      [0.162, 15, 0.58],
      [3.04, 12.13, 0.92],
      [3.49, 12.04, 1],
    ]) {
      a.box(cream, end - side * u, 5.23, r, 0.112, 10.46, 0.152, side * angle * Math.PI)
    }
    if (far) continue
    // enamelled block plate above the ribbon windows
    detail(trim, 0, 7.91, 0.46, 2.62, 2.34, 0.22)
    detail(cream, 0, 7.91, 0.564, 2.49, 2.21, 0.06)
    label(g, String(index), f + nx * 0.607, 7.91, z + nz * 0.607, 2.38, 2.1, '#fff3db', '#18504e', yaw)
    for (const y of [3.05, 6.47, 9.76]) detail(cream, 0, y, 0.05, 3.13, 0.071, 0.06)
    // Recessed double doors, fanlight, brass handles and glazed tile sill.
    detail(trim, 0, 0.44, 0.066, 3.13, 0.88, 0.102)
    detail(cream, 0, 0.9, 0.107, 3.15, 0.087, 0.09)
    for (const k of [-1, 1]) {
      detail(0x5faca9, k * 0.383, 1.81, 0.058, 0.69, 1.7, 0.064)
      detail(0x77482f, k * 0.79, 1.39, 0.085, 0.122, 2.78, 0.135)
      detail(0x995c36, k * 0.383, 0.56, 0.119, 0.72, 0.89, 0.08)
      detail(0x77482f, k * 0.383, 0.56, 0.167, 0.55, 0.68, 0.038)
      detail(0xffc764, k * 0.144, 1.24, 0.149, 0.046, 0.43, 0.083)
      for (const t of [0.978, 1.191, 1.4]) detail(cream, k * t, 0.51, 0.123, 0.142, 0.142, 0.039, Math.PI / 4)
    }
    detail(0x77482f, 0, 1.4, 0.11, 0.115, 2.8, 0.127)
    detail(0x77482f, 0, 2.732, 0.114, 1.705, 0.146, 0.143)
    detail(cream, 0, 3.003, 0.168, 1.91, 0.12, 0.52)
  }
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
