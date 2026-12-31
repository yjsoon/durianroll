import * as T from 'three'
import { Batch } from '../landmarks'
import { stencil } from '../stencil'
import type { Pt } from '../geo'
import {
  type Parade,
  station,
  inside,
  outside,
  median,
  north,
  south,
  straight,
  turn,
  type Pose,
} from './weekend-line'

type V = [number, number, number]
type Point = (side: number, y: number, forward?: number) => V

const ink = 0x152039,
  white = 0xfaffff,
  ice = 0x94edff,
  cyan = 0x27c0f7
const lime = 0xbeef46,
  orange = 0xff9927,
  scarlet = 0xf53b52,
  steel = 0x707c99
const colours = [0xfe5d94, 0x53d6c7, 0x4694ff, 0xc2ef4e]
const asphalt = 0.008

function frame(p: Pose): Point {
  const s = Math.sin(p.yaw),
    c = Math.cos(p.yaw)
  return (side, y, forward = 0) => [p.x + c * side + s * forward, y, p.z + s * side - c * forward]
}

function mesh(b: Batch, name: string, paint: T.MeshBasicMaterial) {
  const m = b.build(name).children[0] as T.Mesh
  m.geometry.deleteAttribute('normal')
  m.material = paint
  m.castShadow = m.receiveShadow = false
  return m
}

function block(
  b: Batch,
  p: Point,
  side: number,
  y: number,
  w: number,
  h: number,
  depth: number,
  colour: number,
) {
  const r = w / 2,
    d = depth / 2
  const ring = (level: number) => [
    p(side - r, level, -d),
    p(side + r, level, -d),
    p(side + r, level, d),
    p(side - r, level, d),
  ]
  const a = ring(y),
    c = ring(y + h)
  b.skin(a, c, colour)
  b.cap(c, colour)
  b.cap(a, colour)
}

// A continuous, level ribbon with strips of light baked into the tarmac.
// Asphalt, kerbs and small edge lights share the same curved cross sections.
export function tarmac(line: Parade, paint: T.MeshBasicMaterial) {
  const b = new Batch()
  const path = line.path
  const step = 2
  // Temporary blue apron and a lighter central strip for the masts.
  for (let s = south; s < north; s += 5) {
    const a = frame(station(s, 0)),
      q = frame(station(s + 5, 0))
    const stripe = (lo: number, hi: number, tone: number) => {
      b.quad(a(lo, asphalt), a(hi, asphalt), q(hi, asphalt), q(lo, asphalt), tone)
    }
    const o = inside + 2.45,
      f = outside - 2.45,
      m = (o + f) / 2
    stripe(o, o + 0.67, 0x16568f)
    stripe(o + 0.67, m - 0.11, s % 20 === 0 ? 0x2b5d8b : 0x204878)
    stripe(m - 0.11, m + 0.11, 0x85e7ff)
    stripe(m + 0.11, f - 0.67, s % 20 === 0 ? 0x2b5d8b : 0x204878)
    stripe(f - 0.67, f, 0x16568f)
  }
  for (const k of [straight, 2 * straight + turn]) {
    const p = frame(station(k === straight ? north : south, median))
    for (let i = 0; i < turn; i += step) {
      const a = frame(path[k + i]),
        q = frame(path[k + i + step])
      b.tri(a(2.45, asphalt), q(2.45, asphalt), p(0, asphalt), 0x1e4977)
    }
  }
  for (let k = 0; k < path.length - 1; k += step) {
    const l = path[k],
      r = path[k + step]
    const a = frame(l),
      q = frame(r)
    const bright = k % 14 === 0 || k % 14 === 12
    const bend = l.speed < 13
    const tone = bright ? 0x56637e : k % 14 === 10 || k % 14 === 2 ? 0x4d5a75 : 0x414d68
    const strip = (x: number, y: number, h: number, c: number) =>
      b.quad(a(x, h), a(y, h), q(y, h), q(x, h), c)
    strip(-1.96, 1.96, asphalt, tone)
    for (const side of [-1, 1]) {
      const edge = side * 2.45
      strip(side * 1.96, side * 2.09, asphalt, white)
      strip(
        side * 2.09,
        edge,
        asphalt,
        bend ? (k % 4 === 0 ? white : scarlet) : side === 1 ? 0x308deb : 0x4e628b,
      )
      b.quad(a(edge, -0.128), a(edge, asphalt), q(edge, asphalt), q(edge, -0.128), 0x273252)
    }
  }
  for (const s of [-120, -68, -26, 43, 87]) {
    for (const off of [inside, outside]) {
      const p = frame(station(s, off))
      const sign = off === inside ? 1 : -1
      const y = asphalt + 0.012
      for (const dir of [-1, 1]) {
        b.quad(
          p(0, y, sign * 1.1),
          p(dir * 1.3, y, -sign * 0.45),
          p(dir * 1.3, y, -sign * 0.9),
          p(0, y, sign * 0.65),
          ice,
        )
      }
    }
  }
  for (const offset of [inside, outside]) {
    const p = frame(station(0, offset))
    const y = asphalt + 0.012
    for (let i = -5; i < 5; i++) {
      for (let j = -1; j < 1; j++) {
        const a = i * 0.388,
          z = j * 0.39
        b.quad(
          p(a, y, z),
          p(a + 0.388, y, z),
          p(a + 0.388, y, z + 0.39),
          p(a, y, z + 0.39),
          (i + j) % 2 ? white : ink,
        )
      }
    }
  }
  return mesh(b, 'Demonstration circuit', paint)
}

// Both long sides of the temporary circuit are lit by the same slim bank
// of floodlights. The median leaves the public footpath completely open.
export function mast(s: number, paint: T.MeshBasicMaterial) {
  const b = new Batch()
  const p = frame(station(s, median))
  block(b, p, 0, -0.13, 0.86, 0.47, 0.86, ink)
  block(b, p, 0, 0.34, 0.39, 8.1, 0.42, steel)
  block(b, p, 0, 8.4, 6.54, 0.3, 0.44, 0x2c3952)
  for (const d of [-1, 1]) {
    b.rod(p(0, 6.38), p(d * 2.45, 8.41), 0.13, 0x64819e)
    const u = d * 3
    block(b, p, u, 8.58, 1.76, 0.83, 0.88, ink)
    for (const f of [-0.453, 0.453]) {
      b.quad(p(u - 0.77, 8.72, f), p(u + 0.77, 8.72, f), p(u + 0.77, 9.27, f), p(u - 0.77, 9.27, f), 0xa3eaff)
      for (let j = -1; j <= 1; j++) {
        const x = u + j * 0.51
        b.quad(p(x - 0.19, 8.81, f), p(x + 0.19, 8.81, f), p(x + 0.19, 9.18, f), p(x - 0.19, 9.18, f), white)
      }
    }
    const x = u + d * 0.9
    b.quad(p(x, 8.73, -0.4), p(x, 8.73, 0.4), p(x, 9.26, 0.4), p(x, 9.26, -0.4), white)
    b.quad(
      p(d * 2, 8.57, -0.27),
      p(d * 3.88, 8.57, -0.27),
      p(d * 3.88, 8.57, 0.27),
      p(d * 2, 8.57, 0.27),
      ice,
    )
  }
  block(b, p, 0, 0.48, 0.405, 0.21, 0.44, orange)
  const m = mesh(b, 'Apron floodlights', paint)
  const [x, , z] = p(0, 0)
  return { m, x, z }
}

// A two-way timing bridge. Reverse the lettering for the returning lane.
// The far tower is short of the nearest rain tree on the seaward side.
export function gantry(paint: T.MeshBasicMaterial) {
  const b = new Batch()
  const p = frame(station(0, median))
  const edge = (outside - inside) / 2 + 2.89
  for (const d of [-1, 1]) {
    const side = d * edge
    block(b, p, side, -0.14, 0.63, 6.53, 0.78, ink)
    block(b, p, side, 0.09, 0.67, 1.43, 0.81, scarlet)
    block(b, p, side, 2.08, 0.67, 3.49, 0.82, cyan)
    b.rod(p(side, 4.82), p(side - d * 2, 6.45), 0.123, steel)
  }
  block(b, p, 0, 6.15, edge * 2 + 0.7, 2.28, 1.36, ink)
  block(b, p, 0, 6.08, edge * 2 + 0.72, 0.115, 1.38, cyan)
  block(b, p, 0, 8.41, edge * 2 + 0.72, 0.133, 1.38, white)
  for (const side of [-1, 1]) {
    const face = (u: number, y: number) => p(u * side, y, -side * 0.71)
    stencil(b, 'MARINA BAY', (u, v) => face(u - 3.34, v + 7.3), 8.86, 1.05, white, 0.17)
    stencil(b, 'PIT DEMO', (u, v) => face(u + 4.18, v + 7.3), 5.06, 0.81, lime, 0.148)
    for (let i = 0; i < 3; i++) {
      const offset = 7.3 + i * 0.64
      b.quad(
        face(offset, 6.68),
        face(offset + 0.39, 6.68),
        face(offset + 0.97, 7.87),
        face(offset + 0.58, 7.87),
        i === 2 ? white : cyan,
      )
    }
    for (let i = -2; i <= 2; i++) {
      const x = side * (6.72 + i * 0.53)
      block(b, p, x, 5.61, 0.51, 0.59, 0.57, ink)
      const f = -side * 0.301
      b.quad(p(x - 0.15, 5.75, f), p(x + 0.15, 5.75, f), p(x + 0.15, 6.01, f), p(x - 0.15, 6.01, f), lime)
    }
  }
  return mesh(b, 'Pit demo timing bridge', paint)
}

// The live F1 Pit Building's track-facing wall runs from its southern
// garage step to the north corner. All fittings sit on that exact wall.
export function garages(wall: Pt[], paint: T.MeshBasicMaterial) {
  const b = new Batch()
  const a = wall[7],
    q = wall[8]
  const dx = q[0] - a[0],
    dz = q[1] - a[1],
    span = Math.hypot(dx, dz)
  const loc = (t: number, y: number, out = 0.07): V => [
    a[0] + (dx * t - dz * out) / span,
    y,
    a[1] + (dz * t + dx * out) / span,
  ]
  function face(start: number, end: number, lo: number, hi: number, c: number, out = 0.07) {
    b.quad(loc(start, lo, out), loc(end, lo, out), loc(end, hi, out), loc(start, hi, out), c)
  }
  face(0.5, span - 0.5, 0, 3.35, 0x122842)
  face(0.5, span - 0.5, 3.15, 4.04, ink, 0.61)
  face(0.5, span - 0.5, 3.75, 3.87, ice, 0.64)
  face(0.5, span - 0.5, 4, 4.38, cyan, 0.16)
  face(0.5, span - 0.5, 10.86, 11.32, 0x219ad6)
  face(0.5, span - 0.5, 14.61, 14.87, 0xc4f5ff)
  face(0.5, span - 0.5, 7.54, 8.34, 0x243861, 0.17)
  face(0.5, span - 0.5, 8.28, 8.43, 0xe7ffff, 0.19)
  // Coloured garage strips and glass bays in the pit clubhouse.
  const signs = ['PIT ENTRY', 'GARAGE 06', 'GARAGE 10', 'PIT LANE', 'GARAGE 18', 'GARAGE 22', 'PIT EXIT']
  const width = (span - 2) / 28
  for (let i = 0; i < 28; i++) {
    const lo = 1 + i * width,
      hi = lo + width
    const c = colours[Math.floor(i / 2) % 4]
    if (i % 2 === 0) face(lo - 0.166, lo + 0.166, 4.51, 14.54, 0x6ea7d2, 0.147)
    for (let j = 0; j < 4; j++) {
      const edge = lo + (j * width) / 4
      face(
        edge,
        edge + width / 4 - 0.16,
        8.5,
        10.79,
        (i + j) % 5 === 0 ? 0xffc47a : (i * j) % 3 === 1 ? 0x86cde1 : 0x446a98,
        0.105,
      )
      face(edge, edge + width / 4 - 0.16, 8.5, 8.72, 0x2c3b55, 0.12)
    }
    face(lo, hi - 0.5, 3.17, 3.47, c, 0.64)
    face(lo + 0.65, hi - 0.65, 0.36, 3.05, i % 4 ? 0x234265 : 0x487395, 0.09)
    face(lo + 0.65, hi - 0.65, 2.82, 3.05, i % 4 ? 0xffdb92 : white, 0.16)
    face(lo + 0.65, hi - 0.65, 0.28, 0.43, 0x495978, 0.14)
    for (let k = 0; k < 3; k++) {
      const e = lo + 1.27 + 2.84 * k
      face(e, e + 2.48, 1.12, 2.47, (i + k) % 4 ? 0x16223b : 0xd7895a, 0.14)
      face(e, e + 2.48, 1.27, 1.39, c, 0.16)
    }
    face(lo, lo + 0.35, 0.24, 3.19, 0xf6ecdf, 0.26)
    if (i % 4 === 2) {
      face(lo - 8, lo + 8, 5.44, 7.86, ink, 0.22)
      stencil(b, signs[Math.floor(i / 4)], (u, v) => loc(lo + u, 6.63 + v, 0.27), 10, 1.09, white)
    }
  }
  for (const k of [0.25, 0.75]) {
    const x = span * k
    face(x - 23, x + 23, 10, 14.16, ink, 0.31)
    stencil(b, 'SINGAPORE', (u, v) => loc(x + u, 12.08 + v, 0.34), 23.45, 2.27, white, 0.17)
    for (const d of [-1, 1])
      for (let i = 0; i < 4; i++)
        for (let j = 0; j < 2; j++) {
          const a = x + d * (14.74 + 1.32 * i)
          face(a, a + 1.32, 10.7 + j * 1.32, 12.02 + j * 1.32, (i + j) % 2 ? white : 0x308ad3, 0.36)
        }
  }
  return mesh(b, 'Pit building lights', paint)
}

export { asphalt }

// Two-sided marshalling lamps, steady amber while a driver is yielding.
export function signal(paint: T.MeshBasicMaterial) {
  const b = new Batch(),
    p = frame(station(0, median))
  for (const d of [-1, 1])
    for (let i = -2; i <= 2; i++) {
      const x = d * (6.72 + i * 0.53),
        f = -d * 0.31
      b.quad(p(x - 0.18, 5.7, f), p(x + 0.18, 5.7, f), p(x + 0.18, 6.05, f), p(x - 0.18, 6.05, f), orange)
    }
  return mesh(b, 'Yield lamps', paint)
}

// Two small marshals in the median between lanes. Swing arm and flag
// share one pivot, kept away from the public walk and the passing cars.
export function marshal(stationM: number, colour: number, paint: T.MeshBasicMaterial) {
  const { x, z, yaw } = station(stationM, median)
  const home = new T.Group()
  home.name = 'Track marshal'
  home.position.set(x, asphalt, z)
  home.rotation.y = -yaw + (stationM > 0 ? -0.64 : Math.PI - 0.64)
  const b = new Batch()
  const vest = 0xf86d27,
    shadow = 0xbc4328
  for (const side of [-1, 1]) {
    b.box(0.132 * side, 0, 0.06, 0.21, 0.155, 0.341, ink)
    b.box(0.132 * side, 0.118, 0, 0.184, 0.728, 0.23, shadow)
    b.box(0.132 * side, 0.27, 0, 0.189, 0.136, 0.239, white)
  }
  b.box(0, 0.763, 0, 0.53, 0.628, 0.314, vest)
  b.box(0, 0.895, 0, 0.534, 0.104, 0.324, white)
  for (const x of [-0.16, 0.16]) b.box(x, 0.987, 0, 0.064, 0.408, 0.327, white)
  b.orb(0, 1.568, 0, 0.224, 0.264, 0.207, 0xb1623a, 7, 4)
  b.drum(0, 1.675, 0, 0.251, 0.164, white, 8)
  b.box(0, 1.666, 0.154, 0.406, 0.067, 0.301, white)
  b.box(0, 1.572, 0.176, 0.359, 0.084, 0.083, ink)
  b.rod([-0.229, 1.29, 0], [-0.356, 0.902, 0.135], 0.12, vest)
  b.drum(-0.356, 0.804, 0.135, 0.085, 0.129, white, 5)
  home.add(mesh(b, 'Race official', paint))
  const arm = new Batch()
  arm.rod([0, 0, 0], [0.485, 0, 0], 0.118, vest)
  arm.box(0.498, -0.084, 0, 0.139, 0.168, 0.16, white)
  arm.rod([0.45, 0, 0], [1.61, 0, 0], 0.026, ink)
  for (let i = 0; i < 5; i++)
    for (let j = 0; j < 3; j++) {
      const point = (u: number, v: number): V => [
        0.74 + u * 0.171,
        -0.024 - v * 0.185,
        0.109 * Math.sin(0.96 * u),
      ]
      arm.quad(
        point(i, j),
        point(i + 1, j),
        point(i + 1, j + 1),
        point(i, j + 1),
        colour || ((i + j) % 2 ? ink : white),
      )
    }
  const flag = mesh(arm, 'Flag', paint)
  flag.position.set(0.212, 1.267, 0)
  home.add(flag)
  return { home, flag, x, z }
}
