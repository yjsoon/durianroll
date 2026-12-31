import { ionBase, ionUpper, ionCanopy, ionPosts, ionTower, ionOrigin, ionRadius } from './orchard'
import { stencil } from './stencil'
import { lion } from './merlion-jet'
/**
 * Original, low-poly architectural miniatures. World positions, approximate
 * outlines and heights from fly-around-sg's survey / OSM, credited in-game.
 * Local frame in metres, +x east, +z south. One draw call per landmark.
 */
import * as T from 'three'
import { mat } from './art'

type V = [number, number, number]
type Point = [number, number]
type Model = (b: Batch) => void
export interface Landmark {
  name: string
  x: number
  z: number
  size: number
  radius: number
  make: () => T.Group
}
const { cos, sin, PI, sqrt, hypot, max, min, abs, atan2 } = Math
const TAU = PI * 2
const white = 0xfffdf3,
  pearl = 0xe4f0ec,
  blue = 0x579cc5,
  cyan = 0x92e2e6
const dark = 0x234566,
  glass = 0x397e9e,
  gold = 0xffbb37,
  ivory = 0xffe4b9
const terracotta = 0xcc5a38,
  red = 0xd23c32,
  slate = 0x39516a,
  green = 0x62bb62
const signs = [-1, 1]
const mix = (a: number, b: number, t: number) => a + (b - a) * t
function frame(x: number, z: number, a = 0) {
  const c = cos(a),
    s = sin(a)
  return (u: number, y: number, v: number): V => [x + c * u - s * v, y, z + s * u + c * v]
}
function ring(n: number, p: (a: number, i: number) => V): V[] {
  return Array.from({ length: n }, (_, i) => p((i * TAU) / n, i))
}

export class Batch {
  private pos: number[] = []
  private colors: number[] = []
  private palette = new Map<number, V>()
  tri(a: V, b: V, c: V, color: number) {
    let rgb = this.palette.get(color)
    if (!rgb) {
      const v = new T.Color(color)
      rgb = [Math.round(v.r * 255), Math.round(v.g * 255), Math.round(v.b * 255)]
      this.palette.set(color, rgb)
    }
    this.pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2])
    this.colors.push(rgb[0], rgb[1], rgb[2], rgb[0], rgb[1], rgb[2], rgb[0], rgb[1], rgb[2])
  }
  quad(a: V, b: V, c: V, d: V, color: number) {
    this.tri(a, b, c, color)
    this.tri(a, c, d, color)
  }
  skin(bottom: V[], top: V[], color: number | number[]) {
    for (let k = 0; k < top.length; k++) {
      const j = (k + 1) % top.length
      this.quad(
        bottom[k],
        top[k],
        top[j],
        bottom[j],
        typeof color === 'number' ? color : color[k % color.length],
      )
    }
  }
  cap(points: V[], color: number) {
    for (let k = 1; k < points.length - 1; k++) this.tri(points[0], points[k + 1], points[k], color)
  }
  // Boxes and cylinders start at y, unlike centred ellipsoids.
  box(x: number, y: number, z: number, w: number, h: number, d: number, color: number, yaw = 0) {
    const p = frame(x, z, yaw),
      u = w / 2,
      v = d / 2
    const panel = (s: number) => [p(-u, s, -v), p(u, s, -v), p(u, s, v), p(-u, s, v)]
    const bottom = panel(y),
      top = panel(y + h)
    this.skin(bottom, top, color)
    this.cap(top, color)
    this.cap(bottom.reverse(), color)
  }
  drum(x: number, y: number, z: number, r: number, h: number, color: number, n = 12, r2 = r, yaw = 0) {
    const level = (s: number, t: number) => ring(n, (a) => [x + cos(a + yaw) * s, t, z + sin(a + yaw) * s])
    const bottom = level(r, y),
      top = level(r2, y + h)
    this.skin(bottom, top, color)
    this.cap(top, color)
    this.cap(bottom.reverse(), color)
  }
  orb(x: number, y: number, z: number, w: number, h: number, d: number, color: number, n = 8, rows = 4) {
    const level = (v: number) =>
      ring(n, (a) => [x + cos(v) * w * cos(a), y + sin(v) * h, z + cos(v) * d * sin(a)])
    let last = level(-PI / 2 + PI / rows)
    for (let i = 2; i < rows; i++) {
      const next = level(-PI / 2 + (i * PI) / rows)
      this.skin(last, next, color)
      last = next
    }
    const low = level(-PI / 2 + PI / rows)
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n
      this.tri(low[i], low[j], [x, y - h, z], color)
      this.tri(last[j], last[i], [x, y + h, z], color)
    }
  }
  rod(a: V, b: V, r: number, color: number, n = 4) {
    const dx = b[0] - a[0],
      dy = b[1] - a[1],
      dz = b[2] - a[2]
    const f = hypot(dx, dz),
      length = hypot(dx, dy, dz)
    if (length < 1e-5) return
    const u = f ? dz / f : 1,
      v = f ? -dx / f : 0
    const level = (p: V) =>
      ring(n, (t) => {
        const c = r * cos(t),
          s = (r * sin(t)) / length
        return [p[0] + u * c + dy * v * s, p[1] + (dz * u - dx * v) * s, p[2] + v * c - dy * u * s]
      })
    this.skin(level(a), level(b), color)
  }
  build(name: string) {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(this.pos, 3))
    g.setAttribute('color', new T.Uint8BufferAttribute(this.colors, 3, true))
    g.computeVertexNormals()
    g.computeBoundingSphere()
    const mesh = new T.Mesh(g, mat)
    mesh.castShadow = mesh.receiveShadow = true
    const root = new T.Group()
    root.name = mesh.name = name
    root.add(mesh)
    return root
  }
}

export const sandsLobby = [
  [-84, 144],
  [-50, 103],
  [-17, 50],
  [6, 8],
  [27, -36],
  [42, -82],
  [53, -102],
]
export const sandsFeet = [
  [-76, 103, 59, -0.96, 52],
  [-21, 5, 61, -1.13, 51],
  [17, -84, 51, -1.29, 49],
]
function sands(b: Batch, pocket = false) {
  // Each curved hotel slab splays into two feet. The western wing is glazed.
  for (const [x, z, length, yaw, span] of sandsFeet) {
    const p = frame(x, z, yaw)
    const bay = (y: number) => y * 0.012
    const garden = (y: number) => 26 + (span - 26) * max(0, 1 - y / 138) ** 1.6
    const end = length / 2
    for (let i = 0; i < 14; i++) {
      const y0 = i * 13.5,
        y1 = y0 + 13.5
      const course = (y: number, face: number) => {
        const r = face ? garden(y) : bay(y) + 12
        return [p(-end, y, r - 12), p(end, y, r - 12), p(end, y, r), p(-end, y, r)]
      }
      b.skin(course(y0, 0), course(y1, 0), [i < 4 ? glass : i < 10 ? blue : 0x8ed7de, white, glass, white])
      b.skin(course(y0, 1), course(y1, 1), [glass, pearl, i < 7 ? glass : blue, pearl])
      for (const d of signs) {
        const slot = (y: number, v: number) => p(d * (end - 2), y, v)
        b.quad(
          slot(y0, bay(y0) + 12),
          slot(y1, bay(y1) + 12),
          slot(y1, garden(y1) - 12),
          slot(y0, garden(y0) - 12),
          dark,
        )
      }
      if (pocket) {
        if (i % 2 === 1)
          for (const side of [bay(y1) - 0.3, garden(y1) + 0.3])
            b.quad(p(-end, y1 - 2, side), p(end, y1 - 2, side), p(end, y1, side), p(-end, y1, side), ivory)
        continue
      }
      // The garden elevation has a curved profile with cream fins,
      // blue-grey balcony glass and irregular bands of planters.
      for (let n = -3; n <= 3; n++) {
        const u = (n * length) / 6,
          edge = Math.abs(n) === 3
        const offset = edge ? 0.91 : 0.61
        b.rod(
          p(u, y0, garden(y0) + offset),
          p(u, y1, garden(y1) + offset),
          edge ? 1.12 : 0.38,
          edge ? white : pearl,
        )
        if (!edge && i > 1 && i < 13 && (i * 13 + n * 7) % 4 !== 2) {
          const y = y0 + 2
          b.rod(p(u - 2.8, y, garden(y) + 1), p(u + 2.7, y, garden(y) + 1), 0.82, n % 2 ? 0x5da05e : 0x8fbb68)
        }
      }
      for (let j = 0; j < 4; j++) {
        const y = y0 + j * 3.375
        for (const v of [bay(y) - 0.3, garden(y) + 0.45]) {
          b.rod(p(-end, y, v), p(end, y, v), v < 3 ? 0.25 : 0.54, v < 3 ? cyan : white)
        }
      }
    }
    for (let k = 0; k <= 10; k += pocket ? 5 : 1) {
      const u = (length * k) / 10 - end
      b.rod(p(u, 0, -0.3), p(u, 189, bay(189) - 0.3), k % 10 === 0 ? 1.5 : 0.63, pearl)
    }
    const [u, , v] = p(0, 0, 13.5)
    b.box(u, 184, v, length + 2, 9, 26, dark, yaw)
    for (const side of signs) {
      for (const offset of [4, 22]) {
        b.rod(p(side * end, 181, offset), p(side * (end + 1.6), 195, offset), 1.5, white)
      }
    }
  }
  // Tie the three feet together with the glazed, ribbed hotel lobby.
  // The glass ends stay recessed between the outward-leaning east wings.
  const lobby = sandsLobby
  for (let i = 1; i < lobby.length; i++) {
    const [x, z] = lobby[i - 1],
      [nx, nz] = lobby[i],
      len = hypot(nx - x, nz - z),
      a = atan2(nz - z, nx - x)
    const p = frame(x, z, a)
    const [cx, , cz] = p(len * 0.5, 0, 0)
    b.box(cx, 0.15, cz, len + 2.4, 13.6, 21, 0x437f9e, a)
    b.box(cx, 11.9, cz, len + 3.1, 1.25, 23.3, ivory, a)
    b.box(cx, 14, cz, len + 4.2, 1.2, 24, pearl, a)
    b.box(cx, 4.3, cz, len + 3, 1.08, 23.8, slate, a)
    if (!pocket)
      for (let j = 0; j < len; j += 4.4) {
        b.rod(p(j, 0, -10.8), p(j, 14.6, -10.8), 0.36, white)
        b.rod(p(j, 0, 10.8), p(j, 14.6, 10.8), 0.36, pearl)
        b.rod(p(j, 14.6, -10.8), p(j, 19, 0), 0.42, white)
        b.rod(p(j, 14.6, 10.8), p(j, 19, 0), 0.42, white)
      }
    for (const side of signs)
      b.quad(p(0, 14.8, side * 10), p(len, 14.8, side * 10), p(len, 18.8, 0), p(0, 18.8, 0), 0x9ed6d8)
  }
  // The sky park is a shallow, asymmetric hull. The bow projects past tower 3.
  const plan = [
    [-80, 149, 2, 4],
    [-75, 142, 18, 11],
    [-50, 111, 21, 13],
    [-23, 73, 21, 13],
    [5, 21, 21, 13],
    [26, -31, 21, 13],
    [40, -85, 20, 12],
    [47, -125, 16, 10],
    [50, -148, 11, 7],
    [54, -161, 6, 4],
    [56, -169, 0.25, 1],
  ]
  const paths = plan.map(([x, z, w, h], i) => {
    const [x0, z0] = plan[max(0, i - 1)],
      [x1, z1] = plan[min(plan.length - 1, i + 1)]
    const p = frame(x, z, atan2(z1 - z0, x1 - x0))
    return (offset: number, height: number) => p(0, 199 + height * h, w * offset)
  })
  const section = [
    [-1, 0],
    [-1, -0.19],
    [-0.92, -0.42],
    [-0.59, -0.87],
    [0, -1],
    [0.59, -0.87],
    [0.92, -0.42],
    [1, -0.19],
    [1, 0],
  ]
  for (let i = 1; i < paths.length; i++) {
    const a = paths[i - 1],
      c = paths[i]
    const strips = [dark, white, pearl, 0xb4d3d9, 0xb4d3d9, pearl, white, dark]
    for (let k = 1; k < section.length; k++) {
      const [u, v] = section[k - 1],
        [s, t] = section[k]
      b.quad(a(u, v), c(u, v), c(s, t), a(s, t), strips[k - 1])
    }
    b.quad(a(-1, 0), c(-1, 0), c(1, 0), a(1, 0), 0xfbcf92)
    for (const d of signs) b.rod(a(d, 0), c(d, 0), 0.88, white)
    if (i <= 1 || i >= 7) continue
    b.quad(a(-0.89, 0.04), c(-0.89, 0.04), c(-0.3, 0.04), a(-0.3, 0.04), 0x24d6e3)
    b.quad(a(0.28, 0.02), c(0.28, 0.02), c(0.85, 0.02), a(0.85, 0.02), green)
    for (let k = 0; k < 5; k += pocket ? 3 : 1) {
      const u = k * 0.2,
        [x0, , z0] = a(0.6, 0),
        [x1, , z1] = c(0.6, 0)
      const x = mix(x0, x1, u),
        z = mix(z0, z1, u)
      b.rod([x, 199, z], [x, 204, z], 0.53, slate, 4)
      b.orb(x, 204, z, 3, 3, 3, k % 2 ? 0x8cca5f : 0x37a773, 6, 3)
    }
  }
  b.box(-26, 199, 78, 14, 7, 27, glass, 0.51)
  b.box(-26, 206, 78, 18, 1.5, 29, white, 0.51)
  b.drum(36, 199, -78, 9, 5, glass, 12, 12)
  b.drum(36, 204, -78, 13, 2, white)
}

function flyer(b: Batch) {
  const yaw = -0.663,
    p = frame(0, 0, yaw)
  const rim = (i: number, z: number, r = 72) => p(r * cos((i * TAU) / 28), 90 + r * sin((i * TAU) / 28), z)
  b.drum(0, 0, 0, 54, 13, dark, 24, 60)
  for (const y of [4, 9, 13]) b.drum(0, y, 0, 55 + y * 0.47, 1.25, white, 24)
  for (const d of signs) {
    for (const side of signs) b.rod(p(side * 11, 13, d * 22), p(0, 90, d * 14), 2.8, white, 8)
    b.rod(p(0, 90, d * 12), p(0, 90, d * 18), 5.3, slate, 12)
  }
  b.rod(p(0, 90, -15), p(0, 90, 15), 4.5, pearl, 12)
  for (let i = 0; i < 28; i++) {
    for (const d of signs) {
      b.rod(rim(i, 3 * d), rim(i + 1, 3 * d), 1.24, white, 6)
      b.rod(p(0, 90, 10 * d), rim(i, 3 * d), 0.32, pearl)
    }
    b.rod(rim(i, 3), rim(i + 1, -3), 0.55, pearl)
    const [x, y, z] = rim(i, 0, 73.5)
    b.box(x, y - 2, z, 4.5, 4.2, 8.1, glass, yaw)
    b.box(x, y + 1.2, z, 5.2, 1.15, 8.5, white, yaw)
    b.box(x, y - 2.2, z, 4.9, 0.95, 8.5, red, yaw)
    b.box(x, y - 1.8, z, 4.8, 3.7, 0.6, white, yaw)
  }
}

// The same sections drive both the shell and the overhead contacts.
// A low roll fits under the ten rising petals, right up to the plinth.
export const museumPlinth = 34
export const museumSides = 24
export const museumPetals = [34, 43, 48, 49, 51, 46, 39, 36, 36, 37].map((length, i) => {
  const height = [63, 48, 39, 35, 33, 31, 31, 32, 32, 33][i]
  const angle = -1.15 + (TAU * i) / 10
  const p = frame(0, 0, angle)
  const a = 1.19 + 0.7 * ((height - 31) / 32)
  const sections = Array.from({ length: 9 }, (_, k) => {
    const t = k / 8
    const x = 8 + ((length - 8) * sin(a * t)) / sin(min(a, PI / 2))
    const w = min(0.329 * x, 12) - max(0, t - 0.6) ** 2 * 28
    const y = 11 + ((height - 11) * (1 - cos(a * t))) / (1 - cos(a))
    const back = 1.3 + 6 * t
    const h = y + 8.5 * (1 - t ** 4)
    return { x, w, y, h, back }
  })
  return { angle, height, sections, p }
})

function lotus(b: Batch, pocket = false) {
  b.drum(0, 0, 0, museumPlinth, 2, glass, museumSides)
  b.drum(0, 2, 0, 13, 11, dark, 24, 18)
  b.drum(0, 12, 0, 16, 10, pearl, 24, 25)
  b.drum(0, 22, 0, 11, 0.4, glass, 24)
  // Dark mullions and reflections in a two-storey band of tinted glazing.
  if (!pocket) {
    b.drum(0, 2, 0, 13.1, 9.8, 0x497f9b, 24, 17.57)
    for (let i = 0; i < 24; i++) {
      const yaw = (TAU * i) / 24
      const p = frame(0, 0, yaw)
      const a = p(13.14, 2, 0),
        c = p(17.63, 11.85, 0)
      b.rod(a, c, 0.157, 0x223f57, 5)
      const q = frame(0, 0, yaw + TAU / 24)
      b.rod(p(15.24, 6.48, 0), q(15.24, 6.48, 0), 0.115, 0x20384c, 5)
      const near = frame(0, 0, yaw + PI / 24)
      // Vertical panels with a continuous rim around the podium.
      const radius = museumPlinth * cos(PI / museumSides)
      const at = (v: number, y: number): V => near(radius + 0.035, y, v)
      const half = museumPlinth * sin(PI / museumSides)
      b.quad(
        at(-half, 0.08),
        at(-half, 1.86),
        at(half, 1.86),
        at(half, 0.08),
        i % 3 === 0 ? 0x397e9e : 0x315e7b,
      )
      for (const v of [-half, 0]) b.rod(at(v, 0), at(v, 1.92), 0.042, 0x182f46, 4)
      b.rod(at(-half, 1.96), at(half, 1.96), 0.093, 0xe9e9da, 5)
    }
    for (const angle of [-1.15, 0.63, 2.28]) {
      const p = frame(0, 0, angle)
      const fascia = (u: number, v: number, x: number) => p(x, 9.55 + v, -u)
      b.quad(
        fascia(-8.85, -1.12, 16.95),
        fascia(8.85, -1.12, 16.95),
        fascia(8.85, 1.12, 16.95),
        fascia(-8.85, 1.12, 16.95),
        0x193549,
      )
      stencil(b, 'ARTSCIENCE MUSEUM', (u, v) => fascia(u, v, 17.02), 15.63, 1.04, white)
    }
  }
  for (const { p, sections } of museumPetals) {
    const at = (k: number) => {
      const { x, y, w, h, back } = sections[k]
      return [
        p(x, y, -w * 0.38),
        p(x, y, w * 0.38),
        p(x - 0.62, y + 1.1, w),
        p(x - back, h, w * 0.93),
        p(x - back, h, -w * 0.93),
        p(x - 0.62, y + 1.1, -w),
      ]
    }
    let prev = at(0)
    for (let k = 1; k <= 8; k++) {
      const next = at(k)
      b.skin(prev, next, [white, pearl, 0xcbdadc, white, 0xcbdadc, pearl])
      prev = next
    }
    b.cap(prev, dark)
    b.rod(prev[3], prev[4], 0.6, white)
    b.rod(prev[0], prev[1], 0.6, white)
  }
}

export const supertrees = [
  [3, 3, 50, 29],
  [28, -39, 42, 25],
  [-20, 43, 42, 25],
  [-35, -36, 37, 24],
  [46, -3, 37, 24],
  [-27, 74, 28, 17],
  [63, -24, 37, 23],
  [-7, -51, 34, 21],
  [-49, -3, 34, 21],
  [25, 35, 30, 19],
  [56, 24, 30, 19],
  [55, -58, 25, 15],
]
function grove(b: Batch, pocket = false) {
  const trees = supertrees
  for (const [x, z, h, w] of trees) {
    const r = w / 2
    if (pocket) {
      b.drum(x, 0, z, r * 0.34, h * 0.73, 0x65a552, 6, r * 0.26)
      b.drum(x, h * 0.46, z, r * 0.25, h * 0.42, 0xb84999, 6, r * 0.53)
      b.drum(x, h * 0.88, z, r * 0.53, h * 0.12, 0xe067b7, 9, r)
      b.drum(x, h * 0.97, z, r * 0.68, h * 0.04, 0x9c367c, 9)
      for (let j = 0; j < 5; j++) {
        const a = (TAU * j) / 5
        b.rod(
          [x + r * 0.26 * cos(a), h * 0.44, z + r * 0.26 * sin(a)],
          [x + r * cos(a), h, z + r * sin(a)],
          0.62,
          0xffc0d6,
          3,
        )
      }
      continue
    }
    b.drum(x, 0, z, r * 0.31, h * 0.77, 0x447c64, 8, r * 0.22)
    b.drum(x, h * 0.7, z, r * 0.29, h * 0.21, 0xb24995, 8, r * 0.5)
    b.drum(x, h * 0.9, z, r * 0.52, h * 0.025, 0x62296c)
    const point = (i: number, u: number, y: number): V => [
      x + r * u * cos((i * TAU) / 10),
      h * y,
      z + r * u * sin((i * TAU) / 10),
    ]
    for (let k = 0; k < 10; k++) {
      const a = point(k, 0.32, 0.02),
        waist = point(k + 0.23, 0.29, 0.64)
      const elbow = point(k + 0.5, 0.52, 0.83),
        top = point(k + 0.7, 1, 1)
      b.rod(a, waist, 0.38, k % 2 ? 0xb84d96 : 0xf08ebe)
      b.rod(waist, elbow, 0.49, 0xa33987)
      b.rod(elbow, top, 0.45, 0xde69b7)
      b.rod(elbow, point(k - 0.3, 1, 1), 0.23, 0x98378a, 3)
      b.rod(top, point(k + 1.7, 1, 1), 0.28, 0xf68fd6, 3)
      const [u, y, v] = point(k, 0.25, 0.33 + 0.2 * sin(k * 2.7))
      b.orb(u, y, v, r * 0.1, h * 0.13, r * 0.1, k % 3 ? 0x55b744 : 0x96ce52, 5, 3)
    }
    if (h === 50) {
      b.drum(x, 39, z, 8, 4, dark, 14, 10)
      b.drum(x, 43, z, 11, 1, ivory, 14)
      b.drum(x, 44, z, 8, 2, 0xb94f97, 14)
    }
  }
  const walk: Point[] = [
    [28, -39],
    [13, -29],
    [-2, -25],
    [-19, -25],
    [-31, -17],
    [-36, -4],
    [-31, 14],
    [-25, 31],
    [-20, 43],
  ]
  for (let i = 1; i < walk.length; i++) {
    const [x, z] = walk[i - 1],
      [u, v] = walk[i]
    b.rod([x, 22, z], [u, 22, v], 1.8, gold)
    const [tx, tz] = i < 4 ? walk[0] : walk[walk.length - 1]
    b.rod([x, 22, z], [tx, 36, tz], 0.23, white)
  }
}

function conservatory(rx: number, rz: number, h: number, yaw: number): Model {
  return (b) => {
    const p = frame(0, 0, yaw)
    const spot = (s: number, a: number, f = 1) => {
      const k = sqrt(max(0.001, 1 - s * s)),
        v = f * rz * k * cos(a)
      return p(rx * s, 2 + h * f * k * sin(a) * (1 - 0.4 * s), v)
    }
    const n = rx > 65 ? 18 : 13
    for (let i = 0; i < n; i++) {
      const s = cos((i * PI) / n),
        t = cos(((i + 1) * PI) / n)
      for (let j = 0; j < 12; j++) {
        const a = (j * PI) / 12,
          c = ((j + 1) * PI) / 12
        const tint = [0x54b3c7, 0x83d1d5, 0x82dcd2, 0x62becb]
        b.quad(spot(s, a), spot(t, a), spot(t, c), spot(s, c), tint[(i + j) % 4])
        b.rod(spot(s, a, 1.035), spot(s, c, 1.035), 1.1, white)
        if (j === 0 || j === 11) {
          const A = spot(s, j === 0 ? a : c),
            B = spot(t, j === 0 ? a : c)
          b.quad(A, B, [B[0], 0, B[2]], [A[0], 0, A[2]], dark)
        }
      }
    }
  }
}

function esplanade(b: Batch) {
  for (const [x, z, r, yaw] of [
    [-21, 46, 49, -0.27],
    [19, -47, 55, 1.31],
  ]) {
    const p = frame(x, z, yaw)
    const at = (i: number, j: number, outset = 0) => {
      const t = (TAU * i) / 28,
        a = (j * PI) / 16,
        v = cos(a)
      return p(
        (r + outset) * v * cos(t),
        8 + (27 + outset) * sin(a) + 4 * v * cos(t),
        (34 + outset) * v * sin(t),
      )
    }
    const edge = ring(28, (_, i) => at(i, 0))
    const floor = edge.map(([x, , z]): V => [x, 0, z])
    b.skin(floor, edge, glass)
    b.cap(floor.reverse(), slate)
    for (let i = 0; i < 28; i++)
      for (let j = 0; j < 8; j++) {
        const a = at(i, j),
          c = at(i + 1, j),
          d = at(i + 1, j + 1),
          e = at(i, j + 1)
        const tip = at(i + 0.55, j + 0.3, 3.3)
        b.tri(a, c, tip, slate)
        b.tri(c, d, tip, 0xdfcea2)
        if (j < 7) b.tri(d, e, tip, white)
        b.tri(e, a, tip, ivory)
      }
  }
  b.box(-7, 0, 0, 58, 8, 55, slate, 0.12)
  b.box(-7, 8, 0, 60, 2, 57, pearl, 0.12)
}

function fullerton(b: Batch) {
  const outline: Point[] = [
    [20, -54],
    [10, -63],
    [-10, -63],
    [-39, -15],
    [-39, -2],
    [-13, 61],
    [12, 61],
    [20, 21],
  ]
  const band = (s: number, y: number): V[] => outline.map(([x, z]) => [x * s, y, z * s])
  b.skin(band(1, 0), band(1, 6.8), 0xe9c995)
  b.skin(band(1.02, 6.8), band(1.02, 7.7), white)
  b.skin(band(0.98, 7.7), band(0.98, 19), slate)
  b.skin(band(1.04, 19), band(1.04, 21), ivory)
  b.cap(band(1.04, 21), pearl)
  b.skin(band(0.97, 21), band(0.82, 24), terracotta)
  b.cap(band(0.82, 24), 0xf6e2cb)
  b.skin(band(0.67, 24), band(0.67, 28), ivory)
  b.cap(band(0.67, 28), white)
  for (let i = 0; i < outline.length; i++) {
    const [x, z] = outline[i],
      [u, v] = outline[(i + 1) % outline.length]
    const n = max(1, Math.round(hypot(x - u, z - v) / 5.2))
    for (let k = 0; k < n; k++) {
      const a = mix(x, u, k / n),
        c = mix(z, v, k / n)
      b.drum(a, 7, c, 1.15, 12, white, 6, 0.91)
      b.drum(a, 18, c, 1.35, 1, white, 6)
      b.box(mix(x, u, (k + 0.5) / n), 1, mix(z, v, (k + 0.5) / n), 2.3, 4.6, 0.85, glass, atan2(v - z, u - x))
    }
    b.rod([x * 0.987, 13, z * 0.987], [u * 0.987, 13, v * 0.987], 0.67, ivory)
    b.rod([x * 0.68, 26, z * 0.68], [u * 0.68, 26, v * 0.68], 0.79, glass)
  }
  for (const side of signs) {
    b.drum(side * 8, 21, -56, 4.7, 6, ivory, 10)
    b.drum(side * 8, 27, -56, 5, 3, terracotta, 10, 0.5)
    b.drum(side * 8, 30, -56, 0.39, 2, gold, 6)
  }
}

function granite(b: Batch) {
  b.drum(0, -0.21, 0, 4.29, 0.7, 0x4d555f, 32)
  b.drum(0, 0.49, 0, lion.plinth, 0.17, 0xb9c3be, 32)
  b.drum(0, 0.66, 0, 4.23, 0.08, 0x829091, 32)
  b.drum(0, 0.74, 0, 4.29, 0.1, 0xd3dad3, 32)
}
// Curved courses of mosaic tile and a small white crest.
function merlionBase(b: Batch) {
  granite(b)
  const mosaic = [0x185876, 0x2097a8, 0x72b1be, 0x365786, 0x228698, 0x497caa]
  const wave = (i: number, j: number): V => {
    const a = (i * TAU) / 56
    const r = 1 - j * 0.063
    return [
      0.21 + 3.81 * r * cos(a),
      0.84 + 0.067 * j + ((0.18 + 0.039 * j) * (0.7 + 0.3 * sin(a * 4)) * sin(a * 6 + j * 0.16) * j) / 9,
      2.67 * r * sin(a),
    ]
  }
  for (let j = 0; j < 10; j++)
    for (let i = 0; i < 56; i++)
      b.quad(
        wave(i, j),
        wave(i, j + 1),
        wave(i + 1, j + 1),
        wave(i + 1, j),
        j === 9 ? white : mosaic[(i * 13 + j * 7 + (i % 4) * j) % mosaic.length],
      )
  b.cap(
    Array.from({ length: 56 }, (_, i) => wave(i, 10)),
    0x427a8b,
  )
}
// Compact static copy for distant visits and souvenirs. The water
// remains in the bay when the statue joins the rolling collection.
function merlion(b: Batch) {
  granite(b)
  for (let i = 0; i < 11; i++) {
    const a = (i * TAU) / 11
    const x = 2.54 * cos(a),
      z = 2.12 * sin(a)
    b.orb(x, 1.25, z, 0.87, 0.7, 0.83, 0x53bcda, 7, 4)
    b.orb(x + 0.1, 1.68, z, 0.61, 0.46, 0.57, white, 7, 3)
  }
  // Folded fish tail and overlapping scales.
  for (let k = 0; k < 7; k++) {
    const t = k / 6,
      x = -1.18 + 0.9 * sin(t * 2.2),
      y = 1.5 + t * 4,
      r = 1.6 - 0.54 * t
    b.orb(x, y, 0, r, 1.08, r, pearl, 10, 4)
    for (let i = 0; i < 8; i++) {
      const a = ((i + (k % 2) * 0.5) * PI) / 4
      b.orb(x + 0.89 * r * cos(a), y, r * 0.9 * sin(a), 0.46, 0.52, 0.42, white, 5, 3)
    }
  }
  for (const d of signs) {
    b.orb(-2.1, 2.45, d * 0.89, 0.71, 1.23, 0.71, pearl, 7, 4)
    b.rod([-2, 2.4, d * 0.48], [-2.54, 3.86, d * 1.78], 0.37, white, 5)
  }
  // The low-detail spout has to meet the same water arc even while
  // the optional sculpture pack is loading.
  b.orb(-0.57, 7.42, 0, 1.84, 2.22, 1.66, white, 12, 6)
  for (let k = 0; k < 12; k++) {
    const a = (k * PI) / 6
    b.orb(-1.12 + 0.61 * cos(a), 7.24 + 1.75 * cos(a), 1.54 * sin(a), 0.98, 0.82, 0.73, pearl, 7, 4)
  }
  for (const d of signs) {
    b.orb(0.84, 8.47, d * 0.76, 0.4, 0.34, 0.3, dark, 8)
    b.orb(1.05, 8.59, d * 0.87, 0.17, 0.13, 0.12, white, 6)
    b.orb(1.07, 7.98, d * 0.5, 0.85, 0.55, 0.67, white, 10)
    b.orb(-0.31, 8.53, d * 1.38, 0.54, 0.61, 0.34, white)
    b.orb(0.23, 6.54, d * 1.33, 0.72, 1.3, 0.55, white)
  }
  b.orb(0.88, 7.23, 0, 0.85, 0.52, 0.86, white)
  b.orb(lion.nose - 0.05, lion.height, 0, 0.35, 0.35, 0.53, dark)
  b.orb(1.57, 8.22, 0, 0.39, 0.21, 0.41, slate)
}

// The outline changes twice before the roof terrace. Preserve the plaza
// under the projecting glass nose, and the residence's recessed corners.
function ion(b: Batch, pocket = false) {
  const loop = (p: Point[], y: number): V[] => p.map(([x, z]) => [x, y, z])
  function lid(p: Point[], y: number, c: number, ceiling = false) {
    const v = loop(p, y)
    for (const [i, j, k] of T.ShapeUtils.triangulateShape(
      p.map(([x, z]) => new T.Vector2(x, -z)),
      [],
    )) {
      b.tri(v[i], v[ceiling ? k : j], v[ceiling ? j : k], c)
    }
  }
  const glasswork = [0x9cdad8, 0x72ccdf, 0x418db3, 0x75adcd, 0xc2aed1, 0x9abdd3, 0xe7c8ae]
  if (pocket) {
    // Keep the four surveyed outlines. A collar, a few crossed ribs and
    // ten broad courses describe the mall at ~30 pixels across.
    b.skin(loop(ionBase.local, 0), loop(ionBase.local, 7), slate)
    lid(ionBase.local, 0, dark, true)
    b.skin(loop(ionUpper.local, 7), loop(ionUpper.local, 22), glasswork)
    lid(ionUpper.local, 7, pearl, true)
    lid(ionUpper.local, 22, ivory)
    b.skin(loop(ionCanopy.local, 17.5), loop(ionCanopy.local, 23), pearl)
    lid(ionCanopy.local, 23, 0xc3dbdf)
    const r = ionUpper.local
    for (let i = 0; i < r.length; i += 3) {
      const [x, z] = r[i],
        [u, v] = r[(i + 3) % r.length]
      b.rod([x * 1.012, 7, z * 1.012], [u * 1.012, 22, v * 1.012], 1.1, white, 3)
    }
    const top = ionTower.high
    for (let j = 0; j < 10; j++) {
      const h = mix(22, top, j / 10),
        end = mix(22, top, (j + 1) / 10)
      b.skin(loop(ionTower.local, h), loop(ionTower.local, end - 2), j % 3 === 0 ? 0x83b9d3 : blue)
      b.skin(loop(ionTower.local, end - 2), loop(ionTower.local, end), j % 2 ? pearl : white)
    }
    lid(ionTower.local, top, slate)
    return
  }
  function podium(points: Point[], rows: number[], lobby = false) {
    // Subdivide long straight walls without losing the tight bends near
    // the entrance. Repeat the diagonal pearl ribs around the corners.
    let panel = 0
    for (let i = 0; i < points.length; i++) {
      const [x, z] = points[i],
        [tx, tz] = points[(i + 1) % points.length]
      const w = Math.hypot(tx - x, tz - z)
      if (w < 0.01) continue
      const nx = (z - tz) / w,
        nz = (tx - x) / w,
        n = Math.ceil(w / (lobby ? 4.6 : 6.3))
      const pt = (u: number, y: number, out = 0): V => [
        mix(x, tx, u / n) + out * nx,
        y,
        mix(z, tz, u / n) + out * nz,
      ]
      for (let l = 0; l < n; l++, panel++) {
        for (let j = 1; j < rows.length; j++) {
          const a = pt(l, rows[j - 1]),
            q = pt(l + 1, rows[j - 1]),
            r = pt(l + 1, rows[j]),
            d = pt(l, rows[j])
          const h = (panel + Math.floor(j / 2)) % 7
          b.tri(a, q, r, lobby ? (j === 1 ? dark : glass) : glasswork[h])
          b.tri(a, r, d, lobby ? (j === 1 ? 0x265672 : 0x5598af) : glasswork[(h + 1) % 7])
          if (!lobby && w / n > 1.6) b.rod(a, r, 0.126, pearl, 3)
          if (lobby || j === rows.length - 1 || j === 1)
            b.rod(d, r, j === rows.length - 1 ? 0.23 : 0.13, white, 4)
        }
        if (lobby) {
          b.rod(pt(l, 0), pt(l, 7), 0.16, pearl, 4)
          if (w / n > 2) {
            const plate = (lo: number, hi: number, c: number, margin = 0.085, o = 0.075) =>
              b.quad(
                pt(l + margin, lo, o),
                pt(l + 1 - margin, lo, o),
                pt(l + 1 - margin, hi, o),
                pt(l + margin, hi, o),
                c,
              )
            plate(0.09, 2.85, panel % 6 === 1 ? 0xe9bc81 : 0x346585)
            plate(2.9, 3.13, ivory, 0.025)
            if (panel % 3 !== 0) plate(0.16, 0.64, panel % 3 === 1 ? 0xb09b83 : slate, 0.11, 0.095)
            else b.rod(pt(l + 0.5, 0, 0.11), pt(l + 0.5, 2.84, 0.11), 0.046, pearl, 4)
          }
        }
      }
    }
  }
  podium(ionBase.local, [0, 3.63, 7], true)
  podium(ionUpper.local, [7, 10.5, 14, 17.5, 19.75, 22])
  podium(ionCanopy.local, [17.5, 19.75, 22])
  lid(ionUpper.local, 7, slate, true)
  lid(ionCanopy.local, 17.5, 0xb1c7d0, true)
  lid(ionCanopy.local, 22, pearl)
  lid(ionUpper.local, 22, 0xe0e3d0)
  for (const [x, z] of ionPosts) {
    const fork: V = [x, 8.2, z]
    b.rod([x, 0, z], fork, 0.91, pearl, 8)
    for (const side of signs) b.rod(fork, [x + side * 4.4, 17.66, z + side * 1.35], 0.62, white, 6)
    b.drum(x, 0, z, 1.13, 0.5, slate, 8)
  }
  // Face north-east towards Orchard Road. The left-to-right direction
  // seen from the pavement runs west along the cantilevered fascia.
  const fascia = (u: number, v: number, o = 0.33): V => [
    9.4 - u * 0.88575 + o * 0.46425,
    19.72 + v,
    -66.4 - u * 0.46425 - o * 0.88575,
  ]
  b.quad(fascia(-12, -1.74), fascia(12, -1.74), fascia(12, 1.74), fascia(-12, 1.74), 0x153357)
  stencil(b, 'ION ORCHARD', (u, v) => fascia(u, v, 0.39), 20.5, 1.82, white)
  b.orb(14, 22.2, 1, 19, 7.5, 17, cyan, 16, 6)
  b.drum(14, 22, 1, 19.2, 0.52, white, 16)
  for (let i = 0; i < 22; i++) {
    const a = (i * TAU) / 22,
      x = 53 * cos(a),
      z = 39 * sin(a)
    if (x < -20 && z > -20) continue
    b.orb(x, 23.4, z, 4.4, 3.35, 3.9, i % 2 ? green : 0x97c853, 6, 3)
  }
  const f = (y: number) => loop(ionTower.local, y)
  const h = (ionTower.high - 22 - 3.2) / 54
  for (let j = 0; j < 54; j++) {
    const y = 22 + j * h
    b.skin(f(y), f(y + h - 0.51), j % 11 === 0 ? cyan : j > 34 ? 0x85bacf : glass)
    b.skin(f(y + h - 0.51), f(y + h), pearl)
  }
  const base = f(22),
    top = f(ionTower.high)
  for (let i = 0; i < top.length; i++) b.rod(base[i], top[i], 0.4, i % 5 ? white : pearl, 4)
  b.skin(f(ionTower.high - 3.2), top, white)
  lid(ionTower.local, ionTower.high, slate)
}

export const duxton = [
  [-34.7, -112.2, -0.55],
  [15.6, -108, 0.72],
  [44.9, -69, 1.11],
  [25.8, -11.4, -0.45],
  [-11.6, 22.7, -1.09],
  [-6.1, 92.8, 1.29],
  [4.8, 138.4, 1.4],
]
function pinnacle(b: Batch) {
  for (const [x, z, yaw] of duxton) {
    const p = frame(x, z, yaw)
    b.box(x, 0, z, 38, 151, 21, white, yaw)
    for (const d of signs) {
      for (const u of [-12.6, 0, 12.6]) {
        const [a, , c] = p(u, 0, 10.6 * d)
        b.box(a, 6, c, 9.4, 142, 1, dark, yaw)
      }
      for (let k = 1; k <= 49; k++) {
        const h = 3 * k
        b.quad(
          p(-19, h, 11.4 * d),
          p(-19, h + 0.91, 11.4 * d),
          p(19, h + 0.91, 11.4 * d),
          p(19, h, 11.4 * d),
          k % 5 === 0 ? 0xa6c1cd : pearl,
        )
      }
      for (const u of [-18, 18, -6, 6]) {
        const [x0, , z0] = p(u, 0, 11.6 * d)
        b.box(x0, 0, z0, 1.45, 151, 1.6, white, yaw)
      }
      const [tx, , tz] = p(19 * d, 0, 0)
      b.box(tx, 0, tz, 1.2, 151, 7, 0x7a92ad, yaw)
    }
    b.box(x, 149, z, 41, 3, 24, pearl, yaw)
    b.box(x, 152, z, 39, 0.5, 22, green, yaw)
    b.box(x, 152, z, 8, 4, 9, white, yaw)
  }
  for (let i = 0; i < duxton.length - 1; i++) {
    const [x, z] = duxton[i],
      [a, c] = duxton[i + 1]
    const yaw = atan2(c - z, a - x),
      len = hypot(a - x, c - z)
    const centre = frame((x + a) / 2, (c + z) / 2, yaw)
    for (const y of [76, 149]) {
      b.box((x + a) / 2, y, (c + z) / 2, len, 3.1, 11.8, white, yaw)
      b.box((x + a) / 2, y + 3.1, (c + z) / 2, len, 0.5, 10.2, green, yaw)
      for (const d of signs) {
        b.rod(centre(-len / 2, y + 3.8, d * 5.35), centre(len / 2, y + 3.8, d * 5.35), 0.78, glass)
      }
      for (let k = 0; k < 4; k++) {
        const [u, , v] = centre((k - 1.5) * 4, 0, k % 2 ? 2 : -2)
        b.orb(u, y + 5, v, 2.6, 2.3, 2.35, k % 2 ? green : 0x409960, 6, 3)
      }
    }
  }
}

function jewel(b: Batch, glassShell = b, pocket = false) {
  // Rain Vortex and offset ring of faceted, triangular glass panes.
  const profile = [
    [1, 0],
    [1.01, 8],
    [0.992, 15],
    [0.947, 21],
    [0.88, 27],
    [0.79, 32],
    [0.68, 35.5],
    [0.55, 37],
    [0.43, 36.5],
    [0.33, 35],
    [0.23, 32],
    [0.14, 27],
    [0.066, 24.5],
  ]
  const shell = (i: number, j: number): V => {
    const [r, y] = profile[j],
      angle = (TAU * (i + (j % 2) * 0.48)) / 32
    return [-10 * r + 103 * r * cos(angle), y, -2 * r + 84 * r * sin(angle)]
  }
  for (let j = 0; j < profile.length - 1; j++)
    for (let i = 0; i < 32; i++) {
      const a = shell(i, j),
        c = shell(i + 1, j),
        d = shell(i + 1, j + 1),
        e = shell(i, j + 1)
      const facets = [0x6dc2cb, 0x83d2d7, 0xa0e1e5, 0x87c8db, 0x7cbad0]
      glassShell.tri(a, c, d, j < 2 ? glass : facets[(i + j) % 5])
      glassShell.tri(a, d, e, j < 2 ? blue : facets[(i + j + 2) % 5])
      if (pocket) {
        if (i % 4 === 0) b.rod(a, e, 0.85, pearl, 3)
        continue
      }
      b.rod(a, c, 0.29, j < 3 ? slate : pearl, 3)
      b.rod(a, e, 0.36, white, 3)
      if (j % 2) b.rod(a, d, 0.26, pearl, 3)
      else b.rod(c, e, 0.26, pearl, 3)
    }
  if (pocket) {
    b.drum(0, 0, 0, 6.5, 24.7, cyan, 12, 7.2)
    b.drum(0, 24, 0, 8.1, 1.3, 0x056b96, 12)
    b.drum(-10, 0, -2, 86, 0.6, slate, 20)
    return
  }
  // The rest of the Rain Vortex descends through the basement.
  b.drum(0, 0, 0, 25, 0.59, 0x25b9d8, 25)
  b.drum(0, 0.63, 0, 12, 0.5, 0x9af5fd, 22)
  b.drum(0, 0.72, 0, 7.6, 24, 0x19b8f1, 18, 5.3)
  b.drum(0, 24, 0, 5.6, 1.58, cyan, 24, 6.63)
  for (let j = 0; j < 18; j++) {
    const a = (TAU * j) / 18
    b.rod(
      [7.61 * cos(a), 1, 7.61 * sin(a)],
      [5.68 * cos(a), 25, 5.68 * sin(a)],
      0.337,
      j % 3 === 0 ? white : 0x96fffc,
      4,
    )
  }
  for (let i = 0; i < 4; i++) {
    const count = 16 + i * 7
    for (let j = 0; j < count; j++) {
      const a = (TAU * j) / count,
        x = (35 + i * 16) * cos(a) - 4,
        z = (27 + i * 12) * sin(a)
      if (abs(z) < 11 || abs(x) < 12) continue
      b.drum(x, 0, z, 8 + i * 0.75, 4 + i * 3, j % 3 === 2 ? 0x297863 : 0x43904b, 7)
      b.orb(
        x,
        4 + i * 3,
        z,
        10,
        4.4 + (j % 3),
        8,
        j % 3 === 0 ? 0xaed946 : j % 3 === 1 ? 0x63c444 : 0x1da678,
        7,
        4,
      )
    }
  }
  for (const dir of signs) {
    for (let j = -7; j <= 7; j++) {
      const a = (PI * j) / 24 + (dir < 0 ? PI : 0)
      b.rod([82 * cos(a) - 6, 0, 66 * sin(a)], [64 * cos(a) - 6, 34, 53 * sin(a)], 0.76, ivory, 4)
    }
  }
  for (const dir of signs) {
    b.box(-8, 0, dir * 82, 45, 8, 9, slate)
    b.box(-8, 8, dir * 82, 49, 1.5, 12, white)
    for (let i = -3; i <= 3; i++) b.box(-8 + i * 6, 0, dir * 86.5, 1, 8.4, 1, white)
  }
}
function controlTower(b: Batch) {
  b.drum(0, 0, 0, 3, 58, white, 16)
  for (const d of signs) b.box(0, 0, d * 3, 1.4, 57, 0.3, dark)
  const bands = [
    [57, 3, 8.6, 1, slate],
    [58, 8.6, 9.7, 1.5, pearl],
    [59.5, 9.7, 10.6, 3.2, dark],
    [62.7, 10.6, 11.1, 1.1, white],
    [63.8, 10.4, 11.4, 3.9, glass],
    [67.7, 11.7, 11.7, 1.1, white],
    [68.8, 5, 6, 3.7, dark],
    [72.5, 6.5, 6.5, 1, white],
    [73.5, 2, 2, 1.5, slate],
  ]
  for (const [y, r, t, h, color] of bands) b.drum(0, y, 0, r, h, color, 16, t)
  for (let i = 0; i < 12; i++) {
    const a = (i * TAU) / 12
    b.rod([8.8 * cos(a), 58, 8.8 * sin(a)], [11.7 * cos(a), 68, 11.7 * sin(a)], 0.45, white)
  }
  b.orb(0, 77.6, 0, 3.4, 3.4, 3.4, white, 12, 7)
  for (let k = 0; k < 24; k++) {
    const a = (TAU * k) / 24
    b.rod([11.37 * cos(a), 67.48, 11.37 * sin(a)], [10.61 * cos(a), 63.25, 10.61 * sin(a)], 0.16, dark, 4)
    if (k % 4 === 0) {
      b.drum(8.8 * cos(a), 68, 8.8 * sin(a), 0.124, 3.2, slate, 5)
      b.drum(8.8 * cos(a), 71.2, 8.8 * sin(a), 0.23, 0.47, 0xff5143, 5)
    }
    if (k % 3 === 1)
      b.rod([2.98 * cos(a), 0.28, 2.98 * sin(a)], [2.98 * cos(a), 57, 2.98 * sin(a)], 0.17, 0xb6d6e4, 4)
  }
  b.drum(0, 62.92, 0, 11.25, 0.38, 0xeda833, 24)
  b.drum(0, 0.1, 0, 4.01, 1.32, slate, 12)
  b.drum(0, 1.44, 0, 4.06, 0.32, pearl, 12)
}

function stadium(b: Batch) {
  const p = frame(0, 0, -0.785)
  // Open sliding roof reveals a ring of red seats and the pitch.
  const layer = (r: number, h: number, z = r) => ring(48, (a) => p(r * cos(a), h, z * sin(a)))
  b.skin(layer(149, 0), layer(149, 13), slate)
  b.skin(layer(149, 13), layer(128, 30), [red, red, white, red, red, white])
  b.skin(layer(129, 29), layer(81, 9, 55), [red, red, 0xe95039, red, white])
  b.drum(0, 0, 0, 105, 8.6, green, 32)
  for (let i = 0; i < 10; i++) {
    const [x, , z] = p((i - 4.5) * 10.5, 0, 0)
    b.box(x, 8.6, z, 10.5, 0.08, 68, i % 2 ? 0x77c759 : 0x71bd58, -0.785)
  }
  for (const d of signs) {
    b.rod(p(-53, 9, d * 34), p(53, 9, d * 34), 0.84, white)
    b.rod(p(d * 53, 9, 34), p(d * 53, 9, -34), 0.84, white)
  }
  b.rod(p(0, 9, 34), p(0, 9, -34), 0.86, white)
  const rim = (q: number, t: number) => {
    const a = (TAU * q) / 48
    const hole = (abs(cos(a) / 73) ** 3 + abs(sin(a) / 53) ** 3) ** (-1 / 3)
    const r = mix(hole, 150, t)
    return p(cos(a) * r, 85 - 73 * (r / 150) ** 1.91, sin(a) * r)
  }
  for (let i = 0; i < 48; i++)
    for (let k = 0; k < 7; k++) {
      const t = k / 7,
        u = (k + 1) / 7,
        a = rim(i, t),
        c = rim(i + 1, t),
        d = rim(i + 1, u),
        e = rim(i, u)
      b.quad(a, c, d, e, i % 3 === 2 ? 0xc8d7df : 0xe7e9ee)
      b.rod(a, e, i % 3 === 0 ? 1.6 : 0.72, white, 3)
      if (k === 0) b.rod(a, c, 2.1, white, 6)
      if (k === 6) b.rod(d, e, 1.5, white, 6)
    }
}

function sultan(b: Batch) {
  const yaw = 0.417,
    p = frame(0, 0, yaw)
  const dome = (x: number, y: number, z: number, r: number) => {
    b.drum(x, y, z, r, 0.36 * r, dark, 14)
    const profile = [
      [0.97, 0.36],
      [1.08, 0.96],
      [0.99, 1.38],
      [0.69, 1.84],
      [0.31, 2.11],
      [0.08, 2.42],
      [0.045, 2.85],
    ]
    const level = ([s, t]: number[]) => ring(16, (a) => [x + r * s * cos(a), y + r * t, z + r * s * sin(a)])
    for (let j = 1; j < profile.length; j++) {
      b.skin(level(profile[j - 1]), level(profile[j]), [gold, 0xffcc4a, 0xf7ac23, gold])
    }
  }
  b.box(0, 0, 0, 44, 12, 35, ivory, yaw)
  b.box(0, 12, 0, 45, 1, 36, white, yaw)
  b.box(0, 13, 0, 38, 2, 26, 0x85a789, yaw)
  for (const d of signs) {
    for (let i = -4; i <= 4; i++) {
      const [x, , z] = p(i * 4.6, 0, d * 17.65)
      for (const y of [1.3, 7]) {
        b.box(x, y, z, 2.4, 2.9, 0.55, glass, yaw)
        b.orb(x, y + 2.65, z, 1.16, 1.4, 0.81, glass, 6, 3)
      }
      b.drum(x, 13, z, 0.65, 1.7, white, 5, 0.07)
    }
    const [x, , z] = p(24 * d, 0, 0)
    b.box(x, 0, z, 11.6, 17, 11.6, white, yaw)
    b.box(x, 16, z, 12.6, 1, 12.6, ivory, yaw)
    const [u, , v] = p(29.9 * d, 0, 0)
    b.box(u, 0, v, 0.45, 7, 4.5, dark, yaw)
    b.orb(u, 6.8, v, 1.6, 2.75, 2.2, dark)
    dome(x, 17, z, 5.1)
    for (const side of signs) {
      const [a, , c] = p(22 * d, 0, side * 17.5)
      b.drum(a, 0, c, 1.52, 24, white, 8)
      for (const y of [13, 20, 24]) b.drum(a, y, c, 2.1, 0.58, gold, 8)
      dome(a, 24, c, 1.3)
    }
  }
}

function temple(b: Batch) {
  const yaw = 0.497,
    p = frame(-2, 0, yaw)
  const roof = (x: number, z: number, y: number, w: number, d: number, rise: number) => {
    const edge = (s: number): V[] => {
      const points: V[] = []
      for (const side of signs) {
        for (let k = 0; k <= 8; k++) {
          const u = k * 0.25 - 1
          const h = y + rise * s ** 1.5 + 1.6 * (1 - s) * abs(u) ** 3
          points.push(p(x + side * u * w * 0.5 * (1 - 0.55 * s), h, z + side * d * 0.5 * (1 - 0.97 * s)))
        }
      }
      return points
    }
    let prev = edge(0)
    for (let i = 1; i <= 3; i++) {
      const next = edge(i / 3)
      b.skin(prev, next, slate)
      for (let j = 0; j < 18; j++) {
        b.rod(prev[j], next[j], j % 9 === 0 || j % 9 === 8 ? 0.33 : 0.19, 0x708197)
        if (i === 1) b.rod(prev[j], prev[(j + 1) % 18], 0.28, red)
      }
      prev = next
    }
    b.rod(p(x - w * 0.24, y + rise, z), p(x + w * 0.24, y + rise, z), 0.46, gold, 6)
  }
  b.box(-1, 0, 0, 65, 1, 35, pearl, yaw)
  for (let i = 0; i < 3; i++) {
    const w = 46 - i * 4,
      d = 32 - i * 4,
      y = 1 + i * 6.2
    b.box(-2, y, 0, w, 6.2, d, ivory, yaw)
    b.box(-2, y + 4.3, 0, w + 2, 1.2, d + 2, red, yaw)
    for (const side of signs) {
      for (let j = 0; j <= 10; j++) {
        const [x, , z] = p(w * (j / 10 - 0.5), 0, side * (d * 0.5 + 0.5))
        b.rod([x, y, z], [x, y + 5, z], 0.48, red, 5)
        if (j === 10) continue
        const [u, , v] = p(w * (j / 10 - 0.45), 0, side * (d * 0.5 + 0.1))
        b.box(u, y + 0.7, v, w * 0.064, 3.5, 0.3, i === 0 ? 0x93302d : slate, yaw)
      }
    }
    roof(0, 0, y + 5.4, w + 6, d + 6, i === 2 ? 8 : 3.8)
  }
  const [x, , z] = p(29, 0, 0)
  b.box(x, 0, z, 8, 7, 32, red, yaw)
  roof(29, 0, 7, 11, 36, 3.1)
  for (const d of signs) {
    const [u, , v] = p(29, 0, d * 11)
    b.box(u, 8, v, 7, 4, 8, ivory, yaw)
    roof(29, d * 11, 12, 9, 11, 3)
  }
  b.drum(-2, 27, 0, 1.23, 3.8, gold, 8, 0.13)
}

function cathedral(b: Batch) {
  const yaw = 0.499,
    p = frame(0, 0, yaw)
  const gable = (x: number, z: number, w: number, d: number, h: number, angle: number) => {
    const q = frame(x, z, angle)
    b.box(x, 0, z, w, h, d, white, angle)
    for (const side of signs) {
      const v = (side * d) / 2,
        u = (side * w) / 2
      b.tri(q(-w / 2, h, v), q(w / 2, h, v), q(0, h + 6, v), white)
      b.quad(q(u, h, -d / 2), q(u, h, d / 2), q(0, h + 6, d / 2), q(0, h + 6, -d / 2), slate)
    }
  }
  gable(0, 0, 12, 52, 14, yaw)
  const [a, , c] = p(0, 0, -3)
  gable(a, c, 9, 62, 13, yaw + PI / 2)
  b.box(0, 0, 0, 21, 8, 47, white, yaw)
  for (const d of signs)
    for (let k = 0; k < 9; k++) {
      const z = k * 5 - 21
      const [u, , v] = p(10.6 * d, 0, z)
      b.box(u, 0, v, 1, 10, 1, pearl, yaw)
      b.drum(u, 10, v, 0.63, 2.4, white, 4, 0.05)
      for (const [r, y] of [
        [10.5, 2],
        [6, 9],
      ]) {
        const [x, , c] = p(r * d, 0, z + 2.5)
        b.box(x, y, c, 0.4, 3.5, 1.4, glass, yaw)
        b.tri(
          p((r + 0.21) * d, y + 3.5, z + 1.8),
          p((r + 0.21) * d, y + 3.5, z + 3.2),
          p((r + 0.21) * d, y + 5, z + 2.5),
          glass,
        )
      }
    }
  const [x, , z] = p(0, 0, 30.8)
  b.box(x, 0, z, 11, 24, 11, white, yaw)
  for (const y of [8, 15, 22]) b.box(x, y, z, 12, 0.75, 12, pearl, yaw)
  for (const d of signs)
    for (const e of signs) {
      const [u, , v] = p(d * 5.4, 0, 30.8 + e * 5.4)
      b.box(u, 0, v, 1.7, 26, 1.7, pearl, yaw)
      b.drum(u, 26, v, 1.3, 5.4, white, 4, 0.06)
      for (const k of [0, 1]) {
        const [a, , c] = p(k ? 5.6 * d : 2 * e, 0, 30.8 + (k ? 1.9 * e : 5.6 * d))
        b.box(a, 16, c, k ? 0.5 : 1.5, 5, k ? 1.5 : 0.5, glass, yaw)
      }
    }
  b.drum(x, 23, z, 5.5, 6, white, 8)
  b.drum(x, 29, z, 5.1, 32, white, 8, 0.12)
  b.drum(x, 61, z, 0.17, 3, gold, 5)
  b.box(x, 62.8, z, 2, 0.3, 0.3, gold, yaw)
}

function lauPaSat(b: Batch) {
  const yaw = 0.16
  b.drum(0, 0, 0, 36, 0.37, pearl, 8, 36, yaw)
  b.drum(0, 0.37, 0, 28, 4.8, dark, 8, 28, yaw)
  for (const [r, y, t, h, color] of [
    [37, 4.9, 23, 4.7, terracotta],
    [23, 9.6, 23, 1.5, ivory],
    [24, 11.1, 7.3, 3.9, 0xde6b40],
    [7.3, 15, 7.3, 1.2, white],
    [4.1, 16.2, 4.1, 4.9, slate],
    [5.3, 21.1, 1, 3.2, terracotta],
    [1, 24.3, 0.1, 3, gold],
  ])
    b.drum(0, y, 0, r, h, color, 8, t, yaw)
  for (let i = 0; i < 8; i++) {
    const a = (i * TAU) / 8 + yaw,
      c = a + PI / 4
    for (let j = 0; j < 6; j++) {
      const x = mix(cos(a), cos(c), j / 6) * 35,
        z = mix(sin(a), sin(c), j / 6) * 35
      b.rod([x, 0, z], [x, 4.9, z], 0.26, white, 5)
      b.drum(x, 4, z, 0.24, 0.92, white, 6, 0.85)
    }
    const [x, , z] = frame(0, 0, (a + c) / 2)(4, 0, 0)
    b.orb(x, 18.6, z, 1.2, 1.35, 1.2, ivory, 6, 4)
    b.rod([37 * cos(a), 5, 37 * sin(a)], [23 * cos(a), 9.6, 23 * sin(a)], 0.36, ivory)
    b.rod([24 * cos(a), 11.1, 24 * sin(a)], [7.3 * cos(a), 15, 7.3 * sin(a)], 0.29, ivory)
  }
}
function cloudPagoda(b: Batch) {
  b.drum(0, 0, 0, 15, 4.3, ivory, 6, 13)
  for (let i = 0; i < 7; i++) {
    const y = 4.3 + i * 4.75,
      r = 7.5 - 0.32 * i
    b.drum(0, y, 0, r * 0.76, 4.75, white, 6)
    b.drum(0, y + 0.15, 0, r * 0.94, 0.61, red, 6)
    for (let j = 0; j < 6; j++) {
      const a = (j * PI) / 3,
        c = a + PI / 3
      const q = (t: number): V => {
        const x = mix(cos(a), cos(c), t),
          z = mix(sin(a), sin(c), t)
        return [x * r * 1.1, y + 3 + 1.21 * (2 * t - 1) ** 4, z * r * 1.1]
      }
      const peak = (t: number): V => {
        const scale = i === 6 ? 0.04 : 0.62
        return [
          mix(cos(a), cos(c), t) * r * scale,
          y + 4.75 + (i === 6 ? 1.6 : 0),
          mix(sin(a), sin(c), t) * r * scale,
        ]
      }
      for (let k = 0; k < 4; k++) {
        const s = k / 4,
          t = (k + 1) / 4
        b.quad(q(s), q(t), peak(t), peak(s), terracotta)
        b.rod(q(s), q(t), 0.18, red, 3)
      }
      const p = frame(0, 0, (a + c) / 2)
      const [x, , z] = p(r * 0.67, 0, 0)
      b.box(x, y, z, 0.6, 2.81, 1.52, red, (a + c) / 2)
      b.rod([r * 0.8 * cos(a), y, r * 0.8 * sin(a)], [r * 0.8 * cos(a), y + 4, r * 0.8 * sin(a)], 0.21, red)
    }
  }
  b.drum(0, 39, 0, 0.92, 4.1, gold, 7, 0.09)
}

function landmark(name: string, x: number, z: number, size: number, radius: number, model: Model): Landmark {
  return {
    name,
    x,
    z,
    size,
    radius,
    make() {
      const b = new Batch()
      if (model === jewel) {
        const outer = new Batch()
        jewel(b, outer)
        const root = b.build(name)
        const pane = outer.build('Jewel glass lattice').children[0] as T.Mesh
        const glaze = mat.clone() as T.MeshToonMaterial
        glaze.transparent = true
        glaze.opacity = 0.448
        glaze.depthWrite = false
        glaze.side = T.DoubleSide
        pane.material = glaze
        pane.castShadow = false
        root.add(pane)
        return root
      }
      model(b)
      const root = b.build(name)
      if (model === merlion) {
        root.children[0].name = 'Merlion miniature'
        const stone = new Batch()
        merlionBase(stone)
        for (const side of signs) stone.orb(0.85, 8.64, 0.651 * side, 0.078, 0.078, 0.078, 0x432f2b, 8)
        stone.rod([0.9, lion.height, 0], [lion.nose, lion.height, 0], 0.113, 0x5a6667, 10)
        const base = stone.build('Merlion mosaic').children[0]
        base.visible = false
        root.add(base)
      }
      return root
    },
  }
}

// Size is the characteristic longest span. Radius is the ground contact proxy.
// Independent pickup models. Gallery and street models never inherit
// layer masks or changes in geometry from the pile.
const reduced: Record<string, (b: Batch) => void> = {
  'ArtScience Museum': (b) => lotus(b, true),
  'ION Orchard': (b) => ion(b, true),
  'Supertree Grove': (b) => grove(b, true),
  'Marina Bay Sands': (b) => sands(b, true),
  'Jewel Changi Airport': (b) => jewel(b, b, true),
}
const pocketCache = new Map<string, T.Group>()
export function pocketLandmark(name: string) {
  if (!Object.hasOwn(reduced, name)) return
  if (!pocketCache.has(name)) {
    const kit = new Batch()
    reduced[name](kit)
    pocketCache.set(name, kit.build(name))
  }
  return pocketCache.get(name)!.clone()
}

export const landmarks: Landmark[] = [
  landmark('Marina Bay Sands', 520, 140, 340, 45, sands),
  landmark('Singapore Flyer', 793, -488, 165, 54, flyer),
  landmark('ArtScience Museum', 353, -121, 90, 30, lotus),
  landmark('Supertree Grove', 880, 335, 155, 45, grove),
  landmark('Flower Dome', 967, 52, 170, 51, conservatory(85, 50, 38, 0.32)),
  landmark('Cloud Forest', 1117, 124, 113, 42, conservatory(56, 42, 55, 0.46)),
  landmark('Esplanade', -70, -530, 180, 58, esplanade),
  landmark('The Fullerton Hotel', -326, -134, 128, 37, fullerton),
  landmark('Merlion', lion.x, lion.z, 8.6, lion.plinth, merlion),
  landmark('ION Orchard', ...ionOrigin, ionTower.high, ionRadius, ion),
  landmark('The Pinnacle@Duxton', -1640, 905, 291, 46, pinnacle),
  landmark('Jewel Changi Airport', 14893, -8314, 208, 85, jewel),
  landmark('Changi Control Tower', 14839, -8201, 81, 4, controlTower),
  landmark('National Stadium', 2041, -2149, 312, 145, stadium),
  landmark('Sultan Mosque', 332, -1904, 62, 19, sultan),
  landmark('Buddha Tooth Relic Temple', -1309, 387, 68, 22, temple),
  landmark('St Andrew’s Cathedral', -415, -808, 66, 16, cathedral),
  landmark('Lau Pa Sat', -614, 485, 73, 33, lauPaSat),
  landmark('Cloud Pagoda', -13918, -5988, 43, 10, cloudPagoda),
]

/** Fallback for a second, coarse skyline layer without the original OSM IDs. */
const replaced: Point[] = [
  [505, 141],
  [466, 258],
  [522, 156],
  [554, 58],
  [496, 209],
  [537, 106],
  [800, -489],
  [363, -116],
  [376, -146],
  [-51, -576],
  [-91, -483],
  [-2716, -2085],
  [14878, -8317],
  ...duxton.map(([x, z]): Point => [x - 1640, z + 905]),
  ...landmarks.map(({ x, z }): Point => [x, z]),
]
export function isLandmarkFootprint(x: number, z: number): boolean {
  return replaced.some(([u, v]) => abs(x - u) < 3 && abs(z - v) < 3)
}
