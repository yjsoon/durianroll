import * as T from 'three'
import { Art, white } from './art'
import { Body, type P } from './coachwork'
import { dist, lerp, offsetLine, type Pt } from './geo'
import { makeProp, type Item } from './items'
import { lowerFloor } from './passage-art'
import type { Passage } from './passages'
import { corridor } from './habitats'
import { cub, planter, instant, postcard, charm } from './bay-souvenirs'
import { lotusPools } from './lotus-pools'

// Marina Reservoir r9542146 and floating pontoon w1169523072, from
// public/map/0_-1.bin. North of ArtScience Museum, +z is the land side.
// The pier's outer corners have their own edge, not a diagonal shortcut.
const shore: Pt[] = [
  [300.2, -121.1],
  [301.7, -134.8],
  [306.5, -148.3],
  [314.2, -163],
  [322.9, -173],
  [333.6, -183.3],
  [347.2, -190.6],
  [359.8, -196.4],
  [375.7, -199.5],
  [389.5, -200.1],
  [404.4, -197.1],
  [428, -189.1],
  [467.8, -176],
  [466.3, -171.2],
  [480.1, -166.9],
]
const pier: Pt[] = [shore[11], [429.5, -193.5], [469.3, -180.3], shore[12]]
const east: Pt[] = [...shore.slice(12), [515.8, -155.9]]
const palms = [
  [330.2, -171.45, 8.1],
  [370, -183.1, 7.63],
  [376.3, -187.4, 8.96],
  [413.7, -176.2, 8.6],
  [417.8, -181.9, 9.35],
  [451.5, -171, 8.31],
]
const floats = [308, 331, 351, 370.8, 396, 422, 437, 462, 474, 500]
const quay = 'quay/'
const ring = 'quay/ring/'
const point = (a: Pt, b: Pt, t: number): Pt => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)]
const angle = (a: Pt, b: Pt) => Math.atan2(a[1] - b[1], b[0] - a[0])

// A mitred ground panel, directly in its parent draw cell. A slight
// tint across a plank gives the seam a soft edge at a distance.
const colour = new T.Color()
function band(a: Art, p: Pt, q: Pt, r: Pt, s: Pt, y: number, c: number, light = 1) {
  const j = a.p.length / 3
  a.p.push(p[0], y, p[1], r[0], y, r[1], q[0], y, q[1], s[0], y, s[1])
  colour.setHex(c)
  for (let i = 0; i < 4; i++) {
    if (i === 2) colour.multiplyScalar(light)
    a.c.push(colour.r, colour.g, colour.b)
    a.n.push(0, 1, 0)
  }
  a.i.push(j, j + 1, j + 2, j + 2, j + 1, j + 3)
}
// Retain the finish of each surveyed pedestrian way. No yellow edge
// lines or vehicle dividers. Reject distant paths before building their
// joint normals, and bound the cost of long boardwalks.
const finishes = [
  [0xdad2c4, 0xc3bdb3, 0x93958d, 1.35],
  [0xced0c9, 0xb0b6b1, 0x989f9c, 2.15],
  [0xcb925a, 0xb7784c, 0x744f3d, 0.347],
  [0xc99582, 0xb5796a, 0x916654, 0.78],
  [0xa3a6a6, 0x9ea1a1, 0xc9c8bd, 4.23],
]
export function footway(
  a: Art,
  line: number[],
  width: number,
  style: number,
  x: number,
  z: number,
  bound: number,
) {
  let close = false
  for (let j = 2; j < line.length; j += 2) {
    const x0 = line[j - 2],
      x1 = line[j],
      z0 = line[j - 1],
      z1 = line[j + 1]
    if (
      Math.min(x0, x1) > x + bound ||
      Math.max(x0, x1) < x - bound ||
      Math.min(z0, z1) > z + bound ||
      Math.max(z0, z1) < z - bound
    )
      continue
    close = true
    break
  }
  if (!close) return
  const axis: Pt[] = []
  for (let j = 0; j < line.length; j += 2) axis.push([line[j], line[j + 1]])
  const left = offsetLine(axis, -width / 2),
    right = offsetLine(axis, width / 2)
  const [base, accent, trim, step] = finishes[style - 1]
  // A small deterministic height offset prevents flicker at joins
  // while keeping crosswalks and furniture above the paving.
  const y = -0.045 + Math.abs((Math.round(line[0] * 10) * 7 + Math.round(line[1] * 10)) % 11) * 0.00067
  for (let j = 1; j < axis.length; j++) {
    const prev = axis[j - 1],
      next = axis[j]
    if (
      Math.min(prev[0], next[0]) > x + bound ||
      Math.max(prev[0], next[0]) < x - bound ||
      Math.min(prev[1], next[1]) > z + bound ||
      Math.max(prev[1], next[1]) < z - bound
    )
      continue
    const p = left[j - 1],
      q = left[j],
      r = right[j - 1],
      s = right[j]
    const n = Math.min(128, Math.max(1, Math.round(dist(prev, next) / step)))
    for (let k = 0; k < n; k++) {
      const t = k / n,
        u = (k + 1) / n
      band(
        a,
        point(p, q, t),
        point(p, q, u),
        point(r, s, t),
        point(r, s, u),
        y,
        k % (style === 3 ? 3 : 6) === 0 ? accent : base,
        style === 5 ? 1.008 : 1.052,
      )
    }
    for (const t of [0.035, 0.94])
      band(
        a,
        point(p, r, t),
        point(q, s, t),
        point(p, r, t + 0.025),
        point(q, s, t + 0.025),
        y + 0.0015,
        trim,
      )
  }
}

// A thin concrete lip carries the rail. Just beyond the metal cap is
// the dark tide band, visible from water level when coming back ashore.
function coping(a: Art, line: Pt[], rubber: boolean) {
  for (let i = 1; i < line.length; i++) {
    const p = line[i - 1],
      q = line[i],
      yaw = angle(p, q),
      l = dist(p, q)
    const [x, z] = point(p, q, 0.5)
    const edge = (off: number, y: number, w: number, h: number, c: number) =>
      a.box(c, x + off * Math.sin(yaw), y, z + off * Math.cos(yaw), l + 0.07, h, w, yaw)
    edge(0.08, -0.096, 0.69, 0.184, rubber ? 0x344853 : 0x82908b)
    edge(0.18, 0.013, 0.59, 0.061, rubber ? 0x52606c : 0xd5d5bf)
    edge(0.035, 0.046, 0.083, 0.025, rubber ? 0xffbd49 : 0x728484)
    edge(-0.17, -0.041, 0.31, 0.075, 0x354f58)
  }
}

// Boards follow the curve, with radial joints at each change of bearing.
// The smallest finds sit at -0.029 m. Keep even the inlays below them.
function boards(a: Art, out: Pt[], inside: Pt[], floating = false) {
  const timber = floating
    ? [0xaf7550, 0xa27151, 0xa57154, 0xb17b56]
    : [0xe1b07c, 0xd5a676, 0xd9a675, 0xdeae7a]
  for (let i = 1; i < out.length; i++) {
    const p = out[i - 1],
      q = out[i],
      r = inside[i - 1],
      s = inside[i]
    const steps = Math.round(dist(p, q) / 0.264)
    for (let j = 0; j < steps; j++) {
      const t = j / steps,
        end = (j + 1) / steps
      band(
        a,
        point(p, q, t),
        point(p, q, end),
        point(r, s, t),
        point(r, s, end),
        -0.0325,
        timber[(j + i + (j >> 2)) % 4],
        1.16,
      )
    }
    const trim = (t: number, u: number, c: number) =>
      band(a, point(p, r, t), point(q, s, t), point(p, r, u), point(q, s, u), -0.0298, c)
    trim(0.966, 1, floating ? 0x705450 : 0x926955)
    trim(0.924, 0.965, 0xc38d61)
    trim(0.097, 0.12, floating ? 0x704c41 : 0xbc8e60)
  }
}

type Fill = (a: Art, rings: number[][], tint: number, y: number) => void
function lilyPonds(a: Art, fill: Fill) {
  for (const pool of lotusPools) {
    fill(a, [pool], 0x438e9a, -0.014)
    for (let i = 0, j = pool.length - 2; i < pool.length; j = i, i += 2) {
      const x = pool[i],
        z = pool[i + 1],
        u = pool[j],
        v = pool[j + 1]
      const yaw = Math.atan2(z - v, u - x)
      a.ground(0x405760, (u + x) / 2, -0.008, (v + z) / 2, Math.hypot(x - u, z - v) + 0.16, 0.47, yaw)
      a.ground(0x849393, (u + x) / 2, -0.004, (v + z) / 2, Math.hypot(x - u, z - v) + 0.12, 0.25, yaw)
    }
  }
  // Sky reflections, floating pads and a curled flower. Every part
  // shares the pavement draw and stays low enough to roll through.
  const pad = new T.CircleGeometry(0.5, 9, 0.12, Math.PI * 1.87).rotateX(-Math.PI / 2)
  const bud = new T.OctahedronGeometry(0.5)
  for (const [j, [x, z]] of [
    [419, -141.5],
    [418.5, -155],
    [423, -148.1],
    [370.9, -172],
    [337.4, -153.6],
    [402, -168],
    [353.3, -164.1],
    [385.6, -162.9],
    [371.2, -158.3],
    [380.5, -172.2],
    [390.9, -171.2],
    [344.5, -160.5],
    [363.4, -164.8],
    [356.5, -156.7],
    [404.8, -139.1],
    [390.3, -143.4],
    [400.6, -152.9],
    [395.1, -134.6],
    [405.6, -146.9],
  ].entries()) {
    const t = j * 2.4
    a.ground(0x86cac4, x - 0.14, -0.009, z + 0.41, 1.65, 0.091, -0.24)
    a.ground(0x86cac4, x + 0.42, -0.009, z - 0.54, 0.88, 0.092, -0.24)
    a.add(pad, 0x83b649, x, 0.007, z, 0.84, 0.1, 0.78, t)
    for (let i = 0; i < 4; i++) {
      const r = t + 1.54 * i
      a.add(
        pad,
        [0x328052, 0x97bc41, 0x50a355, 0x4f9941][i],
        x + 0.73 * Math.cos(r),
        0.003,
        z + 0.73 * Math.sin(r),
        0.63,
        0.1,
        0.74,
        r,
      )
    }
    if (j % 3 === 2) continue
    for (let i = 0; i < 6; i++) {
      const r = t + (Math.PI * i) / 3
      a.add(
        bud,
        i % 2 ? 0xff92ba : 0xffc5d6,
        x + 0.166 * Math.cos(r),
        0.114,
        z - 0.166 * Math.sin(r),
        0.45,
        0.112,
        0.203,
        r,
        0.51,
      )
    }
    a.add(bud, 0xffc849, x, 0.136, z, 0.211, 0.196, 0.211)
  }
  pad.dispose()
  bud.dispose()
}

export function promenadeFloor(a: Art, fill: Fill) {
  // Timber walk w620580650. Flare the western entrance towards the
  // garden, then narrow the last span past the shelter by the pontoon.
  const outside = shore.slice(2, 13)
  const inside = offsetLine(outside, 6.9)
  inside[0] = [318, -149.8]
  inside[1] = [323, -158.4]
  inside[3] = [337, -178.6]
  inside[4] = [349, -185.3]
  inside[5] = [361, -189.3]
  inside[9] = [426.2, -183.4]
  inside[10] = [447.9, -177.37]
  outside[10] = point(shore[11], shore[12], 0.56)
  // Turn inland around the ramp, then carry the boards under the bridge.
  outside.push([461.25, -170.46], [515.45, -152.6])
  inside.push([458.57, -165.88], [513.9, -147.93])
  boards(a, outside, inside)
  boards(a, [pier[1], pier[2]], [pier[0], pier[3]], true)
  coping(a, shore.slice(0, 12), false)
  coping(a, pier, true)
  coping(a, east, false)
  for (const [j, [x, z]] of palms.entries()) {
    const yaw = [0.63, 0.21, 0.11, -0.28, -0.29, -0.26][j]
    a.ground(0xe7ddd0, x, -0.018, z, 2.15, 2.15, yaw)
    a.ground(0x4d5c5d, x, -0.015, z, 1.84, 1.84, yaw)
    for (let i = -6; i <= 6; i++) {
      const d = 0.131 * i
      a.ground(0x869393, x + d * Math.sin(yaw), -0.009, z + d * Math.cos(yaw), 1.66, 0.08, yaw)
    }
    a.ground(0x835235, x, -0.002, z, 0.65, 0.65, yaw)
  }
  lilyPonds(a, fill)
}

// Curved stainless fins, wire cables and occasional lifesaving rings.
// Use normal k41 panel geometry scaling and IDs so all the hardware
// travels with the right panel when a big durian rolls a section away.
const railModels = new Map<number, T.BufferGeometry>()
export function railStyle(t: Item) {
  return t.k === 41 && t.id.startsWith(quay) ? (t.id.startsWith(ring) ? 2 : 1) : 0
}
export function marinaRail(style: number, far = false) {
  const key = style + (far ? 2 : 0)
  let mesh = railModels.get(key)
  if (mesh) return mesh
  const b = new Body()
  // metres in the YZ plane, unit length along the edge
  const steel = 0x79929c
  for (const side of [-1, 1]) {
    const u = side * 0.478
    if (far) {
      b.box(steel, u, 0.504, 0, 0.032, 1.012, 0.09)
      continue
    }
    const slices = [
      [0.42, -0.083],
      [0.81, -0.044],
      [1, 0.046],
    ]
    const rib = (y: number, z: number): P[] => [
      [u - 0.016, y, z - 0.051],
      [u + 0.016, y, z - 0.051],
      [u + 0.016, y, z + 0.051],
      [u - 0.016, y, z + 0.051],
    ]
    let low = rib(0, 0.021)
    for (const [y, z] of slices) {
      const high = rib(y, z)
      b.connect(low, high, steel)
      low = high
    }
    b.box(0x4a5e64, u, 0.052, 0.025, 0.069, 0.105, 0.163)
  }
  b.box(0x425968, 0, 0.999, 0.046, 1.006, 0.094, 0.099)
  if (!far)
    b.face(0xd0e4e6, [-0.5, 1.047, 0.004], [-0.5, 1.047, 0.091], [0.5, 1.047, 0.091], [0.5, 1.047, 0.004])
  for (const h of far ? [0.38, 0.69] : [0.22, 0.46, 0.72]) {
    const z = h < 0.25 ? -0.022 : -0.056
    b.rect((x, y) => [x, y, z], 0x6c8187, 0, h, 1, far ? 0.045 : 0.033)
  }
  if (style === 2) {
    // Clamp each orange float to the path side of its cables. The ring
    // and all four reflective bands are one low-poly annulus.
    const circle = (r: number, d: number) =>
      Array.from({ length: 16 }, (_, i): P => {
        const t = ((i + 0.5) * Math.PI) / 8
        return [(r * Math.cos(t)) / 2.4, 0.572 + r * Math.sin(t), d]
      })
    const red = [0xff561c, 0xff561c, 0xff561c, white]
    const outer = circle(0.414, 0.037),
      inner = circle(0.249, 0.037)
    const rim = circle(0.414, 0.173),
      hole = circle(0.249, 0.173)
    if (!far) b.connect(outer, rim, red)
    b.connect(rim, hole, red)
    if (!far) b.connect(hole, inner, red)
    if (!far) b.connect(inner, outer, red)
    if (!far) b.box(steel, 0, 0.947, 0.094, 0.043, 0.141, 0.116)
  }
  mesh = b.geo().scale(1, 1 / 2.6, 1 / 2.6)
  railModels.set(key, mesh)
  return mesh
}

type Place = (x: number, z: number, make: () => Item[]) => void

function railing(add: Place, path: Pt[], side: string) {
  const line = offsetLine(path, 0.29)
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1],
      b = line[i]
    const span = dist(a, b)
    const yaw = angle(a, b)
    const count = Math.ceil(span / 2.58)
    const len = span / count,
      dx = (b[0] - a[0]) / count
    const [u, v] = point(a, b, 0.5)
    add(u, v, () => {
      const items: Item[] = []
      for (let j = 0; j < count; j++) {
        const [x, z] = point(a, b, (j + 0.5) / count)
        // Leave a few open landings, including the natural extension
        // of a straight roll beyond the four otters.
        if ((x > 405 && x < 414) || (x > 316 && x < 321) || (x > 353 && x < 357) || (x > 445 && x < 452))
          continue
        const rescue = floats.some((at) => at > x - dx * 0.5 && at <= x + dx * 0.5)
        const name = (rescue ? ring : quay + 'rail/') + side + '/' + i + '/' + j
        const t = makeProp(name, 41, x, z, yaw, Math.max(1.07, len))
        t.rail = len
        items.push(t)
      }
      return items
    })
  }
}

export function promenadeItems(add: Place) {
  railing(add, shore.slice(0, 12), 'west')
  railing(add, pier, 'pontoon')
  railing(add, east, 'east')
  // Siting is illustrative. The benches sit inside the three open
  // shelters, leaving the otter and pedestrian corridors free.
  for (const [j, [x, z, yaw]] of [
    [343.9, -177.3, 0.463],
    [352.9, -181.7, 0.386],
    [361.3, -184.5, 0.223],
    [385, -185.4, -0.058],
    [394.7, -184.5, -0.23],
    [404.4, -181.3, -0.317],
    [426.3, -175.55, -0.268],
    [433.8, -173.6, -0.268],
    [441.7, -171.4, -0.268],
  ].entries())
    add(x, z, () => [makeProp(quay + 'bench/' + j, 53, x, z, yaw + Math.PI)])
  for (const [j, [x, z, h]] of palms.entries())
    add(x, z, () => {
      const palm = makeProp(quay + 'palm/' + j, 17, x, z, j * 1.37, h)
      palm.pavingY = -0.002
      return [palm]
    })
  // A rainbow-bread cart stands by the palm, clear of the main walk.
  add(378.7, -188.1, () => [makeProp(quay + 'ice', 48, 378.7, -188.1, Math.PI + 0.09)])
  // Mapped broadleaf rows w620580644–647 behind the landing and
  // below the approach to the Helix. Skip the existing t454/-158.
  for (const [i, [a, b]] of (
    [
      [
        [470.6, -151.9],
        [446.8, -159.2],
      ],
      [
        [474.6, -157.6],
        [450.8, -164.9],
      ],
      [
        [508.1, -147.4],
        [488.7, -153.2],
      ],
      [
        [509.4, -141.1],
        [485.6, -148.4],
      ],
    ] as [Pt, Pt][]
  ).entries())
    for (let j = 0; j < 4; j++) {
      const [x, z] = point(a, b, j / 3)
      if (Math.hypot(x - 454, z + 158) < 5) continue
      add(x, z, () => {
        const t = makeProp(quay + 'shade/' + i + '/' + j, 18, x, z, 2 * i + j, 7.35 + ((j + i) % 3) * 0.56)
        t.crown = [2.94, 1]
        return [t]
      })
    }
}

// Local references for the white sun shelters and cable railings:
// fly-around-sg/src/areas/marinabay/east/promenade.ts. This version
// matches the game's measured 3 m roof and reuses its exact piers.
const shelters = new Set(['w172471575', 'w172471576', 'w620580651'])
export function sunShelter(plan: Passage, footprint: Pt[], x: number, z: number, h: number) {
  if (!shelters.has(plan.source)) return
  const n = footprint.length
  const start = footprint.findIndex((p, i) => p[1] - footprint[(i + n - 1) % n][1] > 8)
  if (start < 0 || n % 2 || n < 4) return
  const b = new Body(),
    group = new T.Group()
  const supports = lowerFloor(group, b, plan, x, z, white, 0, footprint)
  // Some end supports sit at the middle of the sloping cross-beam.
  // Bridge that gap with a short bearing on top of each actual column.
  for (const part of plan.parts) {
    const u = (part.x0 + part.x1) * 0.5 - x,
      v = (part.z0 + part.z1) * 0.5 - z
    b.box(0x6c878e, u, plan.clearance + 0.093, v, 0.52, 0.206, 0.52)
  }
  const at = (j: number) => footprint[(start + n + j) % n]
  const steel = 0xc4d3d3
  for (let j = 0; j < n / 2 - 1; j++) {
    const p = at(-1 - j),
      q = at(-2 - j),
      r = at(j),
      s = at(j + 1)
    const pt = (t: number, v: number, y: number): P => {
      const [u, w] = point(point(p, q, t), point(r, s, t), v)
      return [u - x, y, w - z]
    }
    function girder(a: P, c: P, w: number, depth: number, tint: number) {
      const dx = c[0] - a[0],
        dy = c[1] - a[1],
        dz = c[2] - a[2],
        l = Math.hypot(dx, dy, dz)
      b.box(
        tint,
        (a[0] + c[0]) * 0.5,
        (a[1] + c[1]) * 0.5,
        (a[2] + c[2]) * 0.5,
        l + 0.01,
        depth,
        w,
        Math.atan2(-dz, dx),
        Math.asin(dy / l),
      )
    }
    for (const v of [0, 1]) {
      const y = plan.clearance
      girder(pt(0, v, y + 0.137), pt(1, v, y + 0.137), 0.19, 0.271, white)
      girder(pt(0, v, y + 0.04), pt(1, v, y + 0.04), 0.214, 0.08, 0x476370)
    }
    const spans = Math.round(dist(p, q) / 5)
    const curve = (v: number) => h - 0.215 + 0.167 * Math.sin(v * Math.PI)
    for (let k = 0; k <= spans; k++) {
      if (k === 0 && j > 0) continue
      const t = k / spans
      for (let i = 0; i < 4; i++) {
        const post = (v: number) => pt(t, v, curve(v) - 0.181)
        girder(post(i / 4), post((i + 1) / 4), 0.172, 0.314, i % 2 ? white : steel)
      }
      if (k)
        girder(
          pt(t - 0.61 / spans, 0.5, h - 0.39),
          pt(t - 0.39 / spans, 0.5, h - 0.39),
          0.22,
          0.066,
          0xffefb6,
        )
    }
    for (let i = 0; i < 28; i++) {
      const v = (i + 0.5) / 28,
        a = v - 0.012,
        c = v + 0.012
      const end = (t: number, u: number, y: number) => pt(t, u, curve(u) + y)
      b.face(
        i % 7 === 4 ? steel : white,
        end(0, a, 0.043),
        end(0, c, 0.007),
        end(1, c, 0.007),
        end(1, a, 0.043),
      )
      b.face(0x86a7b1, end(0, c, 0.007), end(0, c, -0.077), end(1, c, -0.077), end(1, c, 0.007))
    }
  }
  const mesh = b.mesh()
  group.userData.revealPiers = supports.reveal.bind(supports, mesh.geometry)
  group.add(mesh)
  group.position.set(x, 0, z)
  return group
}

// The western deck follows the game's Marina Reservoir waterline.
// Its north, east and south faces form a viewing balcony. Leave an
// unrailed stretch at the spout so a small durian can enter the bay.
const photoDeck: Pt[] = [
  [-148, -230],
  [-130, -214],
  [-138, -207],
  [-154, -220],
  [-164, -217],
]
const photoShore: Pt[] = [
  [-164, -217],
  [-160, -185],
  [-152, -179],
  [-168, -146],
]
const shade: [number, number, number][] = [
  [-185, -172, 8.42],
  [-201, -181, 9.3],
  [-184, -187, 8.32],
  [-198, -191, 8.43],
  [-197, -206, 9.66],
  [-182, -208, 8.16],
  [-166, -174, 8.5],
  [-172.5, -168, 7.24],
  [-166.5, -160, 7.63],
]
export function merlionFloor(a: Art, fill: Fill) {
  // Local light granite paving with curved fan inlays. The threshold
  // and sightlines at the four openings stay free of extra geometry.
  fill(
    a,
    [
      [
        -181,
        -215,
        -171,
        -221,
        -148,
        -230,
        -130,
        -214,
        -138,
        -207,
        -154,
        -220,
        ...photoShore.slice(0, 3).flat(),
        -160,
        -162,
        -172,
        -156,
        -193,
        -170,
        -203,
        -184,
        -203,
        -202,
        -189,
        -208.5,
      ],
    ],
    0xe0d3c1,
    -0.0333,
  )
  boards(
    a,
    [
      [-148, -230],
      [-130, -214],
    ],
    [
      [-154, -220],
      [-138, -207],
    ],
  )
  coping(a, photoDeck, false)
  coping(a, photoShore.slice(0, 3), false)
  const joint = (
    x: number,
    z: number,
    r: number,
    R: number,
    start: number,
    end: number,
    c: number,
    y: number,
  ) => {
    const pt = (angle: number, radius: number): Pt => [
      x + Math.cos(angle) * radius,
      z + Math.sin(angle) * radius,
    ]
    const n = Math.ceil(((end - start) * R) / 1.18)
    for (let i = 0; i < n; i++) {
      const q = start + ((end - start) * i) / n,
        t = start + ((end - start) * (i + 1)) / n
      band(a, pt(q, r), pt(t, r), pt(q, R), pt(t, R), y, c, i % 4 === 0 ? 0.94 : 1.02)
    }
  }
  for (let j = 0; j < 5; j++) {
    const r = 5.21 + j * 2.46
    joint(-165, -197, r, r + 0.135, 1.5, 4.46, 0x9c928b, -0.026)
    joint(-165, -197, r + 0.16, r + 0.295, 1.5, 4.46, 0xfbf1d7, -0.026)
    joint(-165, -197, r + 0.38, r + 0.94, 1.5, 4.46, j % 2 ? 0xc1baaa : 0xc9bdab, -0.026)
  }
  for (const [x, z, r] of [
    [-189, -199, 2.87],
    [-174, -174, 2.44],
  ]) {
    joint(x, z, r - 0.49, r - 0.095, 0, Math.PI * 2, 0xa59885, -0.024)
    joint(x, z, r - 0.093, r + 0.016, 0, Math.PI * 2, 0xf5d985, -0.024)
  }
  for (const [x, z] of shade) {
    a.box(0x786d62, x, -0.042, z, 1.77, 0.05, 1.77)
    a.box(0x514f4a, x, -0.025, z, 1.58, 0.036, 1.58)
    for (let i = -3; i < 4; i++) a.box(0x777269, x + i * 0.197, -0.009, z, 0.069, 0.017, 1.56)
    joint(x, z, 0.32, 0.42, 0, Math.PI * 2, 0xffc442, 0.002)
  }
}

export function merlionItems(add: Place) {
  railing(add, photoDeck, 'merlion')
  railing(add, [photoShore[0], [-162.8, -207.4]], 'merlionNW')
  railing(add, [[-160.66, -190.3], photoShore[1], photoShore[2], [-157, -168.69]], 'merlionSE')
  // Interleave local pedestrians with a few short flock routes. The
  // shoreline, approaches and arc through the park remain traversable.
  const routes = [
    [-177.7, -169.3, -177.7, -194.5, 0, 4],
    [-172, -191, -175.8, -207.7, 0, 3],
    [-157.5, -222.9, -140.3, -212.1, 0, 4],
    [-151.5, -226.8, -135.7, -214.4, 0, 4],
    [-169, -187, -159.5, -177.2, 0, 3],
    [-182.3, -180, -189.1, -190.6, 0, 2],
    [-184.4, -201.2, -182, -193.2, 3, 4],
    [-172.9, -184.8, -176.8, -182.1, 3, 4],
    [-169.5, -171.6, -161.6, -175.3, 4, 3],
  ]
  for (const [x, z, u, v, pack, count] of routes) {
    const path = [
      Math.round(x * 10),
      Math.round(z * 10),
      Math.round(u * 10),
      Math.round(v * 10),
      (10 << 6) | (pack << 3) | count,
    ]
    add((x + u) * 0.5, (z + v) * 0.5, () => corridor(path, 0, 0, 0))
  }
  function place(id: string, k: number, x: number, z: number, yaw = 0, s?: number) {
    add(x, z, () => {
      const t = makeProp('parkPhoto/' + id, k, x, z, yaw, s)
      t.pavingY = -0.016
      return [t]
    })
  }
  for (const [i, [x, z, s]] of shade.entries()) place('shade' + i, 18, x, z, i * 0.73, s)
  place('cub', cub, -188.8, -199, Math.PI)
  for (let j = 0; j < 10; j++) {
    const angle = (Math.PI * 2 * j) / 10
    place('flowers' + j, planter, -189 + 2.16 * Math.sin(angle), -199 + 2.16 * Math.cos(angle), angle)
  }
  // A short, dotted trail along the camera view. None of these have to
  // be spawned by the walk. They can all be found on a normal roll.
  const path = [0, instant, 1, 0, 134, 2, postcard, 1, 0, 131, 4, 0, charm, 3, 2]
  for (const [i, k] of path.entries()) {
    const along = 1.36 + i * 1.194,
      lateral = [0.08, -0.015, -0.24, 0.19, -0.064, 0.285, -0.01][i % 7]
    const x = -174.1 + Math.sin(0.24) * along + Math.cos(0.24) * lateral
    const z = -174 - Math.cos(0.24) * along + Math.sin(0.24) * lateral
    place('trail' + i, k, x, z, k === instant ? 0.47 : i * 1.91)
  }
  // Loose objects at the viewing rail and in the shade. Keep traffic
  // lanes clear and the main activity on the pedestrian surfaces.
  for (const [i, [k, x, z]] of [
    [2, -155.7, -222.3],
    [1, -154, -223.4],
    [4, -151, -221.3],
    [instant, -149, -219.7],
    [134, -147.3, -218.6],
    [2, -146.1, -217.4],
    [postcard, -143.9, -216.2],
    [1, -142, -214.8],
    [charm, -140.2, -213],
    [4, -137.2, -213],
    [135, -136, -215.9],
    [2, -167.6, -186.8],
    [1, -168.3, -184],
    [postcard, -170.1, -182.1],
    [charm, -181.2, -188.6],
    [130, -182.7, -187.4],
    [1, -182.6, -191.6],
    [4, -182, -193.6],
    [instant, -185.7, -196.5],
    [2, -179.1, -183.5],
    [1, -181.3, -179.6],
    [2, -180.2, -178.96],
    [134, -179.8, -176.5],
    [4, -186, -174.7],
    [1, -184.2, -175.2],
    [postcard, -195.3, -194.16],
  ].entries())
    place('deck' + i, k, x, z, i * 1.192)
}
