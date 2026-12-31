import * as T from 'three'
import { flyerPlan as f, flyerYaw, entrance } from '../flyer-plan'
import {
  landmarks,
  museumPetals,
  museumPlinth,
  museumSides,
  sandsFeet,
  sandsLobby,
  supertrees,
} from '../landmarks'
import { mulberry } from '../geo'

// These are luminaires, never replacement models. Metres in the corresponding
// landmark's local coordinates. Every site is culled and collected as a unit.
type Point = [number, number, number]
type Frame = (x: number, y: number, z: number) => Point
const { cos, sin, PI, hypot } = Math
const tau = PI * 2
const sides = [-1, 1]
const champagne = 0xffda86,
  ivory = 0xffefcf,
  honey = 0xffaf4f
const ice = 0xbdffff,
  aqua = 0x41dafa,
  iris = 0x858aff,
  orchid = 0xeb80fd,
  rose = 0xff517f

function frame(x: number, z: number, yaw: number): Frame {
  const c = cos(yaw),
    s = sin(yaw)
  return (u, y, v) => [x + c * u - s * v, y, z + s * u + c * v]
}

function mix(a: Point, b: Point, t: number): Point {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
}

// No normal, texture, light source or shader per lamp. Flat colours also
// work in the CPU rasteriser, which uses the first corner of each triangle.
class Fixtures {
  private vertices: number[] = []
  private colours: number[] = []
  private faces: number[] = []
  private palette = new Map<number, Point>()
  private vertex(p: Point, colour: number) {
    let rgb = this.palette.get(colour)
    if (!rgb) {
      const c = new T.Color(colour)
      rgb = [Math.round(255 * c.r), Math.round(255 * c.g), Math.round(255 * c.b)]
      this.palette.set(colour, rgb)
    }
    this.vertices.push(...p)
    this.colours.push(...rgb)
  }
  quad(a: Point, b: Point, c: Point, d: Point, colour: number, end = colour) {
    const i = this.vertices.length / 3
    this.vertex(a, colour)
    this.vertex(b, colour)
    this.vertex(c, end)
    this.vertex(d, end)
    this.faces.push(i, i + 1, i + 2, i, i + 2, i + 3)
  }
  tri(a: Point, b: Point, c: Point, colour: number, end = colour) {
    const i = this.vertices.length / 3
    this.vertex(a, colour)
    this.vertex(b, colour)
    this.vertex(c, end)
    this.faces.push(i, i + 1, i + 2)
  }
  // A strip following an edge of a building. Each end can have a different elevation.
  trim(a: Point, b: Point, width: number, colour: number, end = colour) {
    this.quad(a, b, [b[0], b[1] + width, b[2]], [a[0], a[1] + width, a[2]], colour, end)
  }
  geometry() {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(this.vertices, 3))
    g.setAttribute('color', new T.Uint8BufferAttribute(this.colours, 3, true))
    g.setIndex(this.faces)
    g.computeBoundingSphere()
    return g
  }
}

// The ribbon follows the outside of the existing SkyPark hull, including
// the long, tapered cantilever. Each point is a centre station and half-beam.
const bow = [
  [-80, 149, 2],
  [-75, 142, 18],
  [-50, 111, 21],
  [-23, 73, 21],
  [5, 21, 21],
  [26, -31, 21],
  [40, -85, 20],
  [47, -125, 16],
  [50, -148, 11],
  [54, -161, 6],
  [56, -169, 0.25],
]

function sands(out: Fixtures, far: boolean) {
  const rand = mulberry(3349)
  const rooms = [0xffb861, 0xffde9a, 0xffecba, 0xffcf86, 0x65b8d4, 0x82b9ff, 0xf19544]
  for (const [x, z, length, yaw, span] of sandsFeet) {
    const p = frame(x, z, yaw)
    const end = length / 2
    // Glazing is linear within each 13.5 m course, even on the curved elevation.
    const garden = (h: number) => 26 + (span - 26) * Math.max(0, 1 - h / 138) ** 1.6
    for (const face of sides) {
      const columns = face < 0 ? 10 : 6
      for (let i = 0; i < 14; i++) {
        const y = 13.5 * i
        const z1 = garden(y),
          z2 = garden(y + 13.5)
        const wall = (u: number, h: number, lift = 0.14) =>
          p(u, h, face < 0 ? h * 0.012 - lift : z1 + (z2 - z1) * ((h - y) / 13.5) + lift)
        for (const d of sides) {
          const u = d * end
          const edge = face < 0 ? 1.88 : 2.13
          const w = far ? 1.4 : 0.72
          out.quad(
            wall(u - w, y, edge),
            wall(u + w, y, edge),
            wall(u + w, y + 13.5, edge),
            wall(u - w, y + 13.5, edge),
            face < 0 ? champagne : 0xffaf68,
          )
        }
        for (let j = 0; j < 4; j++) {
          if (i === 13 && j > 1) continue
          const h = y + 3.375 * j + (face < 0 ? 0.43 : 0.77)
          const height = far ? 3.1 : face < 0 ? 2.14 : 1.86
          for (let c = 0; c < columns; c++) {
            if (rand() > (i === 0 ? 0.72 : 0.455)) continue
            const center = ((c + 0.5) * length) / columns - end
            const u = (length / columns) * (0.25 + rand() * 0.1)
            const tone = rooms[Math.floor(rand() * rooms.length)]
            if (far && j % 2) continue
            out.quad(
              wall(center - u, h),
              wall(center + u, h),
              wall(center + u, h + height),
              wall(center - u, h + height),
              tone,
              far ? tone : 0xb46941,
            )
          }
        }
      }
    }
  }
  const beam = bow.map(([x, z, w], i) => {
    const a = bow[Math.max(0, i - 1)],
      b = bow[Math.min(bow.length - 1, i + 1)]
    const p = frame(x, z, Math.atan2(b[1] - a[1], b[0] - a[0]))
    return (d: number, y: number, extra: number) => p(0, y, (w + extra) * d)
  })
  for (const d of sides) {
    for (let i = 1; i < beam.length; i++) {
      const a = beam[i - 1],
        b = beam[i]
      const r = Math.min(1, (beam.length - i) * 0.38, i * 0.6)
      out.trim(
        a(d, 199 - 2.45 * r, 0.99),
        b(d, 199 - 2.45 * r, 0.99),
        r * (far ? 4.3 : 2.6),
        champagne,
        ivory,
      )
      out.quad(
        a(d, 199.96, 0.34),
        b(d, 199.96, 0.34),
        b(d, 199.96, far ? -2.3 : -0.72),
        a(d, 199.96, far ? -2.3 : -0.72),
        ivory,
      )
      if (!far) out.trim(a(d, 199 - 3.6 * r, 0.13), b(d, 199 - 3.6 * r, 0.13), 0.64, 0xf08640)
    }
  }
  if (far) return
  for (let i = 1; i < sandsLobby.length; i++) {
    const [x, z] = sandsLobby[i - 1],
      [u, v] = sandsLobby[i]
    const p = frame(x, z, Math.atan2(v - z, u - x)),
      length = hypot(u - x, v - z)
    for (const side of sides) {
      out.trim(p(-1, 14.22, 12.13 * side), p(length + 1, 14.22, 12.13 * side), 0.63, champagne)
      for (let a = 0; a < length - 2; a += 4.4)
        out.trim(p(a + 0.43, 5.89, 10.61 * side), p(a + 3.87, 5.89, 10.61 * side), 5.55, 0xda6734, 0xffdf92)
    }
  }
}

// The rim and capsule end discs move around the axle. The cabin glass
// must stay horizontal, so it has its own shared, upright instance buffer.
function wheel(out: Fixtures, live: boolean) {
  const n = f.capsules * (live ? 3 : 1)
  const radial = (i: number, r: number, z: number): Point => [
    r * cos((i * tau) / n),
    r * sin((i * tau) / n),
    z,
  ]
  const outer = live ? f.halfWidth + 0.59 : 3.94
  const band = live ? 0.64 : 0.99
  for (let i = 0; i < n; i++) {
    const next = i + 1
    const hue = (i * tau) / n
    const light = sin(hue) > 0.46 ? 0xff8385 : sin(hue) < -0.52 ? 0xe682ff : 0xff487b
    for (const side of sides) {
      const v = side * outer
      out.quad(
        radial(i, f.rim - band, v),
        radial(next, f.rim - band, v),
        radial(next, f.rim + band, v),
        radial(i, f.rim + band, v),
        light,
        0xffb4a3,
      )
      // Edge-on views need a thin strip on top of the actual truss.
      const axle = side * (live ? f.halfWidth : 3)
      const w = live ? 0.62 : 0.93
      out.quad(
        radial(i, f.rim + band, axle - w),
        radial(next, f.rim + band, axle - w),
        radial(next, f.rim + band, axle + w),
        radial(i, f.rim + band, axle + w),
        0xff7799,
      )
      if (live) {
        const inner = side * 1.57
        out.quad(
          radial(i, f.rim - 1.68, inner),
          radial(next, f.rim - 1.68, inner),
          radial(next, f.rim - 1.31, inner),
          radial(i, f.rim - 1.31, inner),
          iris,
        )
      }
    }
  }
  for (let i = 0; i < f.capsules; i++) {
    const theta = (tau * i) / f.capsules
    for (const side of sides) {
      // Live spokes cross in pairs, while the miniature has straight radial wires.
      const w = theta + (live ? PI / f.capsules : 0)
      const rimAngle = w + (live ? 0.027 : 0)
      const rootAngle = w + (live ? 0.42 : 0)
      const a = live ? 2 : 3,
        b = f.rim - (live ? 0.23 : 0.9)
      const p = (s: number, r: number, v: number, t: number): Point => [
        r * cos(t) - s * sin(t),
        r * sin(t) + s * cos(t),
        side * v,
      ]
      const width = live ? 0.19 : 0.34
      out.quad(
        p(-width, a, live ? 8.18 : 7.23, rootAngle),
        p(width, a, live ? 8.18 : 7.23, rootAngle),
        p(width, b, 3.03, rimAngle),
        p(-width, b, 3.03, rimAngle),
        0x678fea,
        0xc775bf,
      )
    }
  }
}

function capsule(out: Fixtures, live: boolean) {
  for (const d of sides) {
    const end = d * (live ? 3.91 : 3.9)
    const at = (i: number, r: number, z = end): Point => [cos((i * tau) / 8) * r, sin((i * tau) / 8) * r, z]
    for (let j = 0; j < 8; j++) {
      if (live) {
        // Leave the painted wing motif intact inside a lit aluminium hoop.
        out.quad(
          at(j, 0.72),
          at(j + 1, 0.72),
          at(j + 1, 1.82, d * 3.68),
          at(j, 1.82, d * 3.68),
          ivory,
          0xffbf83,
        )
      } else {
        out.tri([0, 0, end], at(j, 1.47), at(j + 1, 1.47), ivory)
      }
    }
    // Sidelights sit on the two glazed panels just above the waist rail.
    const rows = live ? 6 : 1
    for (let j = 0; j < rows; j++) {
      const z = -3.17 + (j * 6.34) / rows
      const low = z + 0.076,
        high = z + 6.34 / rows - 0.076
      out.quad(
        [d * 2.13, -0.38, low],
        [d * 2.13, -0.38, high],
        [d * 1.94, 0.82, high],
        [d * 1.94, 0.82, low],
        0xff9457,
        ivory,
      )
    }
  }
}

function terminal(out: Fixtures) {
  const { x, z, yaw } = f.sign
  const sign = frame(x, z, yaw)
  out.trim(sign(-16, 20.76, 0.38), sign(16, 20.76, 0.38), 0.19, rose)
  out.trim(sign(-16, 24.29, 0.38), sign(16, 24.29, 0.38), 0.18, ice)
  for (const deck of f.floors) {
    const points = deck.points
    for (let i = 0; i < points.length; i++) {
      const [x, z] = points[i],
        [nx, nz] = points[(i + 1) % points.length]
      const p = frame(x, z, Math.atan2(nz - z, nx - x))
      const length = hypot(nx - x, nz - z)
      out.trim(p(0, deck.h - 0.76, 0.64), p(length, deck.h - 0.76, 0.64), 0.63, deck.h > 19 ? rose : 0x85d3f5)
      if (deck.h === 7 && i === entrance.index) continue
      if ((i + deck.h) % 3 !== 0 && length > 2.4) {
        const a = deck.h - 6.1
        out.trim(p(0.31, a, 0.06), p(length - 0.31, a, 0.06), 3.8, 0x874534, 0xffbb77)
      }
    }
  }
}

function fullerton(out: Fixtures, far: boolean) {
  // A classical stone cornice with amber uplights between the portico windows.
  const plan = [
    [20, -54],
    [10, -63],
    [-10, -63],
    [-39, -15],
    [-39, -2],
    [-13, 61],
    [12, 61],
    [20, 21],
  ]
  const rand = mulberry(1928)
  for (let i = 0; i < plan.length; i++) {
    const [x, z] = plan[i],
      [u, v] = plan[(i + 1) % plan.length]
    const length = hypot(u - x, v - z)
    const cols = Math.max(1, Math.round(length / 5.2))
    const at = (k: number, h: number, offset: number, scale = 1): Point => [
      (x + ((u - x) * k) / cols) * scale - (offset * (v - z)) / length,
      h,
      (z + ((v - z) * k) / cols) * scale + (offset * (u - x)) / length,
    ]
    for (const [y, s, w, tint] of [
      [6.93, 1.02, 0.72, honey],
      [19.17, 1.04, 1.76, champagne],
      [27.17, 0.67, 0.8, honey],
    ]) {
      out.trim(at(0, y, 0.16, s), at(cols, y, 0.16, s), w, tint, ivory)
    }
    for (let n = 0; n < cols; n++) {
      if (far) {
        out.trim(at(n - 0.16, 7.72, 1.18), at(n + 0.16, 7.72, 1.18), 10.8, 0xf09c52)
        continue
      }
      out.trim(at(n + 0.28, 1.29, 0.51), at(n + 0.72, 1.29, 0.51), 4.13, 0xc6713a, 0xffc068)
      out.quad(
        at(n - 0.087, 7.58, 1.22),
        at(n + 0.087, 7.58, 1.22),
        at(n + 0.16, 18.16, 1.05),
        at(n - 0.16, 18.16, 1.05),
        ivory,
        0xbc7944,
      )
      for (const y of [8.51, 14.33]) {
        if (rand() > 0.79) continue
        const tint = rand() < 0.15 ? 0xe59053 : 0xffcb75
        out.trim(at(n + 0.27, y, 0.12, 0.98), at(n + 0.73, y, 0.12, 0.98), 3.49, tint, 0xde7b42)
      }
    }
  }
}

function esplanade(out: Fixtures, far: boolean) {
  // Light grazes the underside of each sunshade. Use the same 28 x 8
  // division as the actual thorn tips, with small gaps between diamonds.
  const rand = mulberry(2002)
  for (const [x, z, r, yaw] of [
    [-21, 46, 49, -0.27],
    [19, -47, 55, 1.31],
  ]) {
    const p = frame(x, z, yaw)
    const at = (i: number, j: number, off = 0) => {
      const a = (i * tau) / 28,
        b = (j * PI) / 16,
        k = cos(b)
      return p((r + off) * k * cos(a), 8 + (27 + off) * sin(b) + 4 * k * cos(a), (34 + off) * k * sin(a))
    }
    for (let i = 0; i < 28; i++) {
      const a = at(i, 0, 0.23),
        b = at(i + 1, 0, 0.23)
      out.trim(a, b, -0.94, 0xff9654)
      if (!far) {
        const A = mix(a, b, 0.095),
          B = mix(a, b, 0.905)
        out.quad(
          [A[0], 0.7, A[2]],
          [B[0], 0.7, B[2]],
          [B[0], B[1] - 1.39, B[2]],
          [A[0], A[1] - 1.39, A[2]],
          0x995833,
          0xf4a654,
        )
      }
      for (let j = 0; j < 8; j++) {
        const tip = at(i + 0.55, j + 0.3, 3.59)
        const left = at(i, j, 0.24),
          right = at(i + 1, j, 0.24)
        const tone = rand() < 0.2 ? 0xf4c878 : rand() < 0.4 ? 0xd5793e : 0xf69c4f
        if (far && (i + j) % 2) continue
        out.tri(mix(left, right, 0.08), mix(left, right, 0.92), mix(tip, left, 0.12), tone, 0x914f37)
        if (!far && j < 7) {
          const above = at(i + 1, j + 1, 0.2)
          out.tri(right, mix(right, above, 0.31), tip, 0xffda82, 0xff9d62)
        }
      }
    }
  }
}

function lotus(out: Fixtures, far: boolean) {
  const at = (i: number, r: number, y: number): Point => [
    r * cos((i * tau) / museumSides),
    y,
    r * sin((i * tau) / museumSides),
  ]
  for (let i = 0; i < museumSides; i++) {
    out.trim(at(i, museumPlinth + 0.14, 1.53), at(i + 1, museumPlinth + 0.14, 1.53), 0.44, 0x65c9fa)
    if (!far && i % 3 !== 2)
      out.quad(
        at(i, 13.7, 3),
        at(i + 1, 13.7, 3),
        at(i + 1, 15.24, 6.29),
        at(i, 15.24, 6.29),
        0x86503a,
        0xffc483,
      )
  }
  // Below the petal lip, the blue wash follows the curve from stem to tip.
  for (const { p, sections } of museumPetals) {
    const edge = (k: number, d: number) => {
      const { x, w, y } = sections[k]
      return p(x - 0.51, y + 1.06, d * (w + 0.12))
    }
    // The backmost petal rises above the cup. Its inner face is exposed
    // to viewers across the bay, where the outer wash alone vanishes.
    const back = (k: number, d: number) => {
      const { x, w, h, back } = sections[k]
      return p(x - back - 0.19, h + 0.16, d * w * 0.925)
    }
    const last = sections.length - 1
    for (let k = 1; k <= last; k++) {
      const a = sections[k - 1],
        b = sections[k]
      if (!far) {
        out.quad(
          p(a.x + 0.1, a.y - 0.08, -a.w * 0.35),
          p(a.x + 0.1, a.y - 0.08, a.w * 0.35),
          p(b.x + 0.1, b.y - 0.08, b.w * 0.35),
          p(b.x + 0.1, b.y - 0.08, -b.w * 0.35),
          k < 3 ? 0x453f9c : k < 6 ? 0x686cea : 0x91a7ff,
          k < 5 ? 0x5c5ce0 : k < 7 ? 0x9eaaff : 0xbfdfff,
        )
      }
      for (const d of sides) out.trim(edge(k - 1, d), edge(k, d), far ? 1.15 : 0.78, k < 5 ? iris : aqua, ice)
    }
    out.trim(edge(last, -1), edge(last, 1), 0.74, aqua, ice)
    for (let k = 5; k <= last; k++) {
      if (sections[k].h < 34) continue
      out.quad(
        back(k - 1, -1),
        back(k - 1, 1),
        back(k, 1),
        back(k, -1),
        k < 7 ? 0x554faf : 0x7c9cff,
        k < 7 ? 0x6761ce : ice,
      )
    }
  }
}

function grove(out: Fixtures, far: boolean) {
  const walk = [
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
    const p = frame(x, z, Math.atan2(v - z, u - x))
    for (const d of sides)
      out.trim(p(0, 21.8, 1.82 * d), p(hypot(u - x, v - z), 21.8, 1.82 * d), 0.69, honey, champagne)
  }
  for (const [x, z, h, w] of supertrees) {
    const glow = h >= 42 ? orchid : h >= 34 ? 0xe574c9 : 0x9494ff
    const stem = (k: number, u: number, y: number): Point => [
      x + w * u * 0.5 * cos((k * tau) / 10),
      h * y,
      z + w * u * 0.5 * sin((k * tau) / 10),
    ]
    for (let i = 0; i < 10; i++) {
      const top = stem(i + 0.7, 1.024, 0.993)
      out.trim(top, stem(i + 1.7, 1.024, 0.993), far ? 1 : 0.68, glow, 0xffcbde)
      if (far) continue
      const elbow = stem(i + 0.5, 0.57, 0.83)
      out.trim(elbow, top, 0.7, glow)
      if (i % 2 === 0) {
        const foot = stem(i, 0.37, 0.02),
          waist = stem(i + 0.23, 0.34, 0.64)
        out.trim(waist, elbow, 1.12, iris, glow)
        const dx = 0.31 * sin((i * tau) / 10),
          dz = -0.31 * cos((i * tau) / 10)
        out.quad(
          foot,
          [foot[0] + dx, foot[1], foot[2] + dz],
          [waist[0] + dx, waist[1], waist[2] + dz],
          waist,
          0x505ab6,
          glow,
        )
      }
    }
  }
}

const flyerName = 'Singapore Flyer'
type Builder = (out: Fixtures, far: boolean) => void
type Circuit = {
  area: T.Sphere
  root: T.Group
  build?: Builder
  near?: T.Object3D
  far?: T.Object3D
}
function circuit(name: string, height: number, radius: number, build?: Builder): Circuit {
  const { x, z } = landmarks.find((l) => l.name === name)!
  const root = new T.Group()
  root.name = name
  root.position.set(x, 0, z)
  root.visible = false
  return { root, build, area: new T.Sphere(new T.Vector3(x, height, z), radius) }
}

// Use the same lookup for the normal game and the race. With no lookup we
// assume level ground and the static replica used by Landmark.make().
export class BayLights {
  readonly root = new T.Group()
  private readonly circuits = [
    circuit('Marina Bay Sands', 100, 224, sands),
    circuit(flyerName, f.hub, 144),
    circuit('ArtScience Museum', 32, 70, lotus),
    circuit('Supertree Grove', 25, 104, grove),
    circuit('Esplanade', 19, 126, esplanade),
    circuit('The Fullerton Hotel', 14, 75, fullerton),
  ]
  private readonly lamps = new T.MeshBasicMaterial({
    vertexColors: true,
    side: T.DoubleSide,
    toneMapped: false,
    polygonOffset: true,
    polygonOffsetFactor: -0.6,
    polygonOffsetUnits: -1,
  })
  private readonly neon = this.lamps.clone()
  private readonly materials = new Set<T.Material>([this.lamps, this.neon])
  private readonly eye = new T.Vector3()
  private readonly vp = new T.Matrix4()
  private readonly view = new T.Frustum()
  private readonly hub = new T.Group()
  private pods?: T.InstancedMesh
  private rim?: T.Mesh
  private disposed = false

  constructor(
    private readonly lookup?: (name: string) => T.Object3D | undefined,
    // Apply the player's existing sightline to each new batch, including
    // the ones loaded after changing distance or turning onto the bay.
    private readonly prepare?: (mesh: T.Mesh) => void,
  ) {
    this.root.name = 'Marina Bay lights'
    this.root.visible = false
    for (const c of this.circuits) this.root.add(c.root)
  }

  private ready<M extends T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>>(mesh: M): M {
    this.prepare?.(mesh)
    this.materials.add(mesh.material)
    return mesh
  }

  private mesh(build: Builder, far: boolean, material = this.lamps) {
    const out = new Fixtures()
    build(out, far)
    return this.ready(new T.Mesh(out.geometry(), material))
  }

  private wheelSet(live: boolean) {
    const set = new T.Group()
    set.name = live ? 'Turning wheel lights' : 'Fixed wheel lights'
    const rim = this.mesh(wheel, live, this.neon)
    rim.name = 'Rim lights'
    const out = new Fixtures()
    capsule(out, live)
    const pods = this.ready(new T.InstancedMesh(out.geometry(), this.lamps, f.capsules))
    pods.name = 'Capsule lights'
    pods.boundingSphere = new T.Sphere(new T.Vector3(), f.outer + 5)
    if (live) {
      this.pods = pods
      this.rim = rim
      pods.instanceMatrix.setUsage(T.DynamicDrawUsage)
    } else {
      const m = new T.Matrix4()
      for (let i = 0; i < f.capsules; i++) {
        const a = (i * tau) / f.capsules
        pods.setMatrixAt(i, m.makeTranslation(f.cabin * cos(a), f.cabin * sin(a), 0))
      }
    }
    set.add(rim, pods)
    this.hub.add(set)
    return set
  }

  private flyer(c: Circuit, model: T.Object3D | undefined, seconds: number, steady: boolean) {
    if (!this.hub.parent) {
      this.hub.position.y = f.hub
      this.hub.rotation.y = flyerYaw
      c.root.add(this.mesh(terminal, false), this.hub)
    }
    // Read the displayed pose, including a stopped wheel or a switch back
    // to the fixed mesh. Never integrate a second, drifting animation clock.
    const assembly = model?.getObjectByName('Singapore Flyer on Marina Promenade')
    const rim = assembly?.visible && assembly.getObjectByName('Observation wheel')
    const pods = assembly?.visible && assembly.getObjectByName('Singapore Flyer capsules')
    const live = !!rim && pods instanceof T.InstancedMesh && pods.count === f.capsules
    if (live) {
      c.near ??= this.wheelSet(true)
      this.rim!.rotation.z = rim.rotation.z
      this.pods!.instanceMatrix.array.set(pods.instanceMatrix.array)
      this.pods!.instanceMatrix.needsUpdate = true
    } else c.far ??= this.wheelSet(false)
    if (c.near) c.near.visible = live
    if (c.far) c.far.visible = !live
    const active = live ? c.near! : c.far!
    const rimLight = active.children[0] as T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>
    rimLight.material.color.setScalar(steady ? 1 : 0.93 + 0.07 * sin(seconds * 0.54))
  }

  /** Call after the physical landmarks update and before drawing.
   * hidden receives bare landmark names, without the saved-game L prefix. */
  update(
    camera: T.PerspectiveCamera,
    seconds: number,
    hidden: (name: string) => boolean,
    steady: boolean,
  ): void {
    if (this.disposed) return
    camera.getWorldPosition(this.eye)
    this.view.setFromProjectionMatrix(
      this.vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
    )
    this.root.visible = false
    for (const c of this.circuits) {
      const site = c.root
      site.visible = false
      const horizontal = (site.position.x - this.eye.x) ** 2 + (site.position.z - this.eye.z) ** 2
      if (horizontal > 2600 ** 2 || hidden(site.name)) continue
      const model = this.lookup?.(site.name)
      if (this.lookup && (!model?.visible || (!model.children.length && !(model instanceof T.Mesh)))) continue
      const rise = model?.position.y ?? 0
      const dist2 = horizontal + (this.eye.y - rise) ** 2
      if (dist2 > 2600 ** 2) continue
      c.area.center.y += rise - site.position.y
      site.position.y = rise
      if (!this.view.intersectsSphere(c.area)) continue
      if (c.build) {
        const far = dist2 > 1150 ** 2
        if (far && !c.far) site.add((c.far = this.mesh(c.build, true)))
        if (!far && !c.near) site.add((c.near = this.mesh(c.build, false)))
        if (c.near) c.near.visible = !far
        if (c.far) c.far.visible = far
      } else this.flyer(c, model, seconds, steady)
      this.root.visible = site.visible = true
    }
  }

  dispose(): void {
    if (this.disposed) return
    this.disposed = true
    this.root.removeFromParent()
    this.root.traverse((o) => {
      if (o instanceof T.InstancedMesh) o.dispose()
      if (o instanceof T.Mesh) o.geometry.dispose()
    })
    for (const material of this.materials) material.dispose()
    this.materials.clear()
    this.root.clear()
    this.root.visible = false
  }
}
