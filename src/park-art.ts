import { Body, type P } from './coachwork'
import { cream, gold, red, ink, teal, white, gem, orb } from './art'

// Avoid inventing an obstacle along an entire path. Each model fits its
// own measured span, including the kite tail and the basket's handles.
export const firstParkItem = 130
export const parkItems = [
  ['Frangipani', 0.091, 'Wah, smells nice!'],
  ['Saga seeds', 0.069, 'Little red hearts!'],
  ['Ixora', 0.11, 'Jungle flame!'],
  ['Squeaky ball', 0.081, 'Who’s a good dog?'],
  ['Rainbow bread ice cream', 0.14, 'Uncle, one more!'],
  ['Paper boat', 0.129, 'Sail away!'],
  ['Pinwheel', 0.15, 'Got wind or not?'],
  ['Ice pop', 0.147, 'Brain freeze!'],
  ['Rope toy', 0.228, 'Tug of war!'],
  ['Flying disc', 0.249, 'Catch, can?'],
  ['Picnic basket', 0.443, 'Got enough to share!'],
  ['Diamond kite', 0.568, 'Go fly kite!'],
] as const
export const parkItem = (k: number) => k >= firstParkItem && k < firstParkItem + parkItems.length
export const parkFlat = [130, 131, 132, 135, 136, 137, 138, 139, 141]
const { sin, cos, PI } = Math
const fruit = 0xf72731,
  coral = 0xff5830,
  orange = 0xff9922,
  purple = 0x9a59d6,
  pink = 0xff659c,
  sky = 0x1589d9,
  lilac = 0xb9a2f6,
  leaf = 0x569e39,
  lime = 0xb3d842,
  bark = 0x964521,
  cane = 0xe69a4f,
  tan = 0xffcd79
const turn = (angle: number, x: number, y: number, z: number): P => [
  cos(angle) * x - sin(angle) * z,
  y,
  sin(angle) * x + cos(angle) * z,
]

// Petals twist towards the next, with a yellow throat. The five
// outer ridges are curved even in the distant mesh.
function blossom(b: Body, far: boolean) {
  for (let i = 0; i < 5; i++) {
    const pt = (x: number, h: number, z: number) => turn((2 * PI * i) / 5, x, h, z)
    const mid = pt(0.14, 0.068, 0.011)
    const u = pt(0.02, 0.017, -0.01),
      v = pt(0.128, 0.087, -0.09),
      w = pt(0.2, 0.044, 0.056)
    b.face(gold, u, v, mid)
    b.face(0xffde5e, u, mid, w)
    const t = pt(0.475, 0.166, 0.076)
    const a = pt(0.398, 0.18, -0.119)
    const e = pt(0.353, 0.098, 0.195)
    b.face(white, v, a, t, mid)
    b.face(cream, mid, t, e, w)
    if (!far) {
      const ridge = pt(0.338, 0.128, 0.02)
      b.face(white, v, pt(0.3, 0.161, -0.154), a)
      b.face(white, a, pt(0.465, 0.172, -0.042), t)
      b.face(white, t, pt(0.449, 0.132, 0.153), e)
      b.face(0xffdc6e, mid, ridge, pt(0.23, 0.091, 0.003))
      b.face(0xfff8e8, e, pt(0.272, 0.082, 0.161), w)
    }
  }
  b.add(gem, orange, 0, 0.043, 0, 0.172, 0.091, 0.172)
}

function pod(b: Body, far: boolean) {
  const shell = (x: number): P => [x, 0.095 + 0.033 * cos(6 * x), 0.12 - 0.205 * cos(x * 6)]
  const steps = far ? 5 : 9
  for (let i = 0; i < steps; i++) {
    const x = (i / steps - 0.5) * 0.913,
      t = x + 0.913 / steps
    const u = shell(x),
      v = shell(t)
    const rim = (q: P, h: number, z: number): P => [q[0], q[1] + h, q[2] + z]
    b.face(bark, rim(u, -0.047, 0.04), rim(v, -0.047, 0.04), rim(v, 0.012, 0.106), rim(u, 0.012, 0.106))
    b.face(cane, u, v, rim(v, 0.012, 0.121), rim(u, 0.012, 0.121))
    b.face(0xa65829, u, v, rim(v, 0.029, -0.077), rim(u, 0.029, -0.077))
    if (!far) b.tube(rim(u, 0.034, -0.068), rim(v, 0.034, -0.068), 0.016, 0xc17736, 4)
  }
  for (const [x, z, angle] of [
    [-0.38, 0.18, 0.2],
    [-0.219, 0.06, -0.27],
    [-0.046, -0.052, 0.02],
    [0.156, 0.057, 0.18],
    [0.343, 0.213, 0.67],
    [0.294, -0.213, 0.45],
    [-0.125, -0.243, -0.24],
  ]) {
    const y = z > -0.15 ? 0.179 : 0.084
    b.add(far ? gem : orb, 0xd60e26, x, y, z, 0.173, 0.139, 0.205, angle)
    if (!far) b.add(gem, 0xffcdc5, x + 0.023, y + 0.058, z + 0.035, 0.033, 0.021, 0.073, angle + 0.25)
  }
}

function cluster(b: Body, far: boolean) {
  const flowers = far ? 5 : 9
  for (let n = 0; n < 2; n++) {
    const s = n ? 1 : -1
    const a: P = [-0.22, 0.037, -0.011],
      t: P = [-0.33, 0.08, 0.451 * s],
      r: P = [-0.207, 0.135, 0.21 * s]
    b.face(leaf, a, [-0.436, 0.057, 0.173 * s], t, r)
    b.face(0x70b740, a, r, t, [0.005, 0.067, 0.243 * s])
  }
  for (let j = 0; j < flowers; j++) {
    const a = j * 2.4,
      r = Math.sqrt(j / (flowers - 1))
    const x = 0.13 + 0.25 * r * cos(a),
      h = 0.389 - 0.18 * r,
      z = 0.31 * r * sin(a)
    const base: P = [x, h, z]
    b.tube([-0.391, 0.064, 0.013], base, far ? 0.024 : 0.017, orange, 4)
    for (let p = 0; p < 4; p++) {
      const t = (u: number, v: number): P => {
        const [dx, , dz] = turn((p * PI) / 2 + a, u, 0, v)
        return [x + dx, h + u * 0.24 - (dx * cos(a) + dz * sin(a)) * 0.38 * r, z + dz]
      }
      b.face((p + j) % 2 ? red : coral, base, t(0.081, -0.052), t(0.144, 0), t(0.078, 0.055))
    }
    if (!far) b.add(gem, 0xffcd2e, x, h + 0.015, z, 0.068, 0.04, 0.068)
  }
}

// A paw stamp on a ribbed rubber ball or a flying disc.
function paw(b: Body, y: number, unit: number, col: number) {
  b.add(gem, col, 0, y, 0.1 * unit, 0.394 * unit, 0.044, 0.296 * unit)
  for (let i = 0; i < 4; i++) {
    const a = (i - 1.5) * 0.704
    b.add(
      gem,
      col,
      0.275 * unit * sin(a),
      y,
      unit * (0.045 - 0.311 * cos(a)),
      0.134 * unit,
      0.04,
      0.17 * unit,
      -a,
    )
  }
}
function toss(b: Body, far: boolean, disc: boolean) {
  if (disc) {
    b.tube([0, 0, 0], [0, 0.117, 0], 0.5, sky, far ? 10 : 20, true)
    b.tube([0, 0.109, 0], [0, 0.15, 0], 0.43, white, far ? 10 : 20, true)
    if (!far) b.cyl(teal, 0, 0.152, 0, 0.768, 0.019)
    paw(b, far ? 0.152 : 0.166, 1, far ? coral : white)
  } else {
    b.add(far ? gem : orb, 0xffb40a, 0, 0.5, 0)
    for (const s of [-1, 1]) {
      b.tube([0, 0.5 + s * 0.192, 0], [0, 0.5 + s * 0.235, 0], 0.462, 0xfffbce, far ? 7 : 14, true)
      if (!far) b.tube([0, 0.5 + s * 0.239, 0], [0, 0.5 + s * 0.298, 0], 0.428, fruit, 14, true)
    }
    if (!far) {
      b.cyl(0xffbc24, 0, 0.937, 0, 0.565, 0.089)
      paw(b, 0.989, 0.822, ink)
    }
  }
}
function iceCream(b: Body, far: boolean) {
  // A block of strawberry ice cream held between two halves of
  // rainbow bread. Pink, cream and green marbling follows the fold.
  b.box(pink, 0, 0.332, 0, 0.968, 0.488, 0.304)
  b.box(0xe04d73, 0, 0.286, 0, 0.88, 0.343, 0.323)
  for (const s of [-1, 1]) {
    b.box(cream, 0, 0.25, s * 0.193, 0.998, 0.5, 0.127)
    const colours = [0xfdafb2, 0xb5d959, cream, 0xff949c, 0x92d369]
    for (let i = 0; i < 5; i++) {
      const x = (i - 2) * 0.2
      b.box(colours[i], x, 0.264, s * 0.245, 0.201, 0.453, 0.069)
      if (!far) b.add(gem, colours[i], x, 0.477, s * 0.224, 0.298, 0.123, 0.141)
    }
    if (!far) {
      for (let i = 0; i < 7; i++) {
        b.add(
          gem,
          i % 2 ? 0x97ce62 : 0xffa4a1,
          -0.393 + i * 0.127,
          0.16 + (i % 3) * 0.066,
          s * 0.281,
          0.22,
          0.099,
          0.014,
          0,
          0.48,
        )
      }
    }
  }
  b.box(0x9dce59, 0, 0.046, 0, 0.998, 0.092, 0.415)
  for (let i = 0; i < (far ? 3 : 10); i++)
    b.add(
      gem,
      i % 2 ? 0xffaad2 : 0xe13463,
      -0.423 + i * 0.091,
      0.579,
      0.057 * cos(i * 3.88),
      0.071,
      0.037,
      0.053,
    )
}
function boat(b: Body, far: boolean) {
  const end: P = [-0.5, 0.352, 0],
    tip: P = [0.5, 0.352, 0],
    peak: P = [0, 0.541, 0]
  for (const side of [-1, 1]) {
    const a: P = [-0.311, 0.001, 0.132 * side],
      e: P = [0.311, 0.001, 0.132 * side],
      c: P = [0, 0.236, 0.191 * side]
    b.face(white, end, [0, 0.12, 0], c)
    b.face(white, tip, c, [0, 0.12, 0])
    b.face(side > 0 ? cream : 0xaddae4, peak, a, e)
    b.face(side > 0 ? 0x69c8ea : sky, a, c, end)
    b.face(0x57aeed, a, e, c)
    b.face(side > 0 ? sky : 0x69c8ea, e, tip, c)
    if (!far) {
      b.tube(c, tip, 0.013, white, 4)
      b.tube(end, c, 0.013, white, 4)
      b.tube(a, e, 0.018, red, 4)
      b.face(fruit, peak, [-0.078, 0.413, 0.038 * side], [0.078, 0.413, 0.038 * side])
    }
  }
}
function wheel(b: Body, far: boolean) {
  b.tube([-0.48, 0.039, 0], [0.243, 0.04, 0], 0.041, 0xff9f30, 6, true)
  for (let i = 0; i < 4; i++) {
    const a = (i * PI) / 2 + 0.241
    const pt = (x: number, h: number, z: number): P => {
      const u = turn(a, x, h, z)
      u[0] += 0.172
      return u
    }
    const color = [pink, sky, orange, lime][i],
      shade = [red, teal, gold, 0x38a445][i]
    const centre = pt(0, 0.133, 0),
      tip = pt(0.287, 0.089, -0.13)
    b.face(shade, centre, tip, pt(0.185, 0.296, 0.039))
    b.face(color, centre, pt(0.185, 0.296, 0.039), pt(0.26, 0.22, 0.12))
    b.face(color, tip, pt(0.26, 0.22, 0.12), pt(0.185, 0.296, 0.039))
    if (!far) b.tube(pt(0.22, 0.18, -0.046), pt(0.266, 0.16, 0.004), 0.021, white, 4)
  }
  b.add(gem, white, 0.172, 0.177, 0, 0.138, 0.189, 0.138)
  b.add(gem, red, 0.172, 0.234, 0, 0.107)
}
function pop(b: Body, far: boolean) {
  b.box(tan, -0.322, 0.063, 0, 0.344, 0.068, 0.097)
  b.cyl(tan, -0.441, 0.063, 0, 0.099, 0.069)
  b.box(teal, 0.118, 0.103, 0, 0.692, 0.202, 0.296)
  b.box(0x99de39, 0.266, 0.106, 0, 0.32, 0.208, 0.302)
  b.box(cream, 0.039, 0.101, 0, 0.078, 0.205, 0.307)
  b.add(gem, 0x9fec4d, 0.399, 0.105, 0, 0.214, 0.208, 0.306)
  if (!far)
    for (let i = 0; i < 3; i++) {
      const z = (i - 1) * 0.086
      b.box(0x64d9c5, -0.122, 0.205, z, 0.217, 0.029, 0.04)
      b.box(0xd5fa69, 0.25, 0.211, z, 0.27, 0.025, 0.04)
    }
}
function tug(b: Body, far: boolean) {
  const cols = [sky, cream, fruit]
  // Three twisted strands with a large stopper knot at each end.
  if (far) b.tube([-0.36, 0.151, 0], [0.36, 0.151, 0], 0.097, sky, 6)
  else
    for (let i = 0; i < 3; i++) {
      const point = (j: number): P => {
        const a = (j / 6 + i / 3) * PI * 2
        return [(j - 6) * 0.052, 0.15 + 0.047 * cos(a), 0.047 * sin(a)]
      }
      for (let j = 0; j < 12; j++) b.tube(point(j), point(j + 1), 0.053, cols[i], 4)
    }
  for (const s of [-1, 1]) {
    b.add(gem, s === 1 ? red : sky, 0.294 * s, 0.148, 0, 0.262, 0.303, 0.308)
    if (!far)
      for (let i = 0; i < 3; i++)
        b.add(gem, cols[i], 0.29 * s, 0.154, 0.092 * (i - 1), 0.157, 0.315, 0.164, 0.035, 1.27 * s)
    for (let i = 0; i < (far ? 3 : 6); i++) {
      const a = (2 * i * PI) / (far ? 3 : 6)
      b.tube(
        [0.394 * s, 0.15, 0],
        [0.481 * s, 0.138 + 0.069 * cos(a), 0.113 * sin(a)],
        0.024,
        cols[(i + 1) % 3],
        4,
        true,
      )
    }
  }
}
function picnic(b: Body, far: boolean) {
  b.box(cane, 0, 0.232, 0, 0.947, 0.464, 0.614)
  b.box(bark, 0, 0.036, 0, 0.959, 0.055, 0.628)
  b.box(tan, 0, 0.449, 0, 0.987, 0.068, 0.646)
  const plaid = [red, 0xff9691, white]
  for (const side of [-1, 1]) {
    if (!far) {
      for (let j = 0; j < 7; j++) {
        const x = (j - 3) * 0.135
        for (let i = 0; i < 4; i++)
          b.box((i + j) % 2 ? tan : 0xd6883c, x, 0.11 + 0.086 * i, side * 0.31, 0.127, 0.078, 0.016)
      }
      for (let j = 0; j < 4; j++) b.box(tan, side * 0.475, 0.253, 0.14 * (j - 1.5), 0.019, 0.366, 0.041)
    }
    const handle = (j: number): P => [
      0.411 * cos((j * PI) / 10),
      0.457 + 0.4 * sin((j * PI) / 10),
      side * 0.229,
    ]
    for (let i = 0; i < 10; i++) b.tube(handle(i), handle(i + 1), 0.034, bark, far ? 4 : 6)
    b.box(cream, -0.112, 0.393, side * 0.34, 0.442, 0.241, 0.04)
    for (let i = 0; i < 5; i++)
      for (let j = 0; j < 3; j++)
        b.box(
          plaid[(i % 2) + (j % 2)],
          -0.112 + (i - 2) * 0.087,
          0.299 + j * 0.085,
          side * 0.367,
          0.088,
          0.086,
          0.024,
        )
  }
  b.box(red, -0.119, 0.512, 0, 0.443, 0.061, 0.713)
  if (!far)
    for (let i = 0; i < 5; i++)
      for (let j = 0; j < 8; j++)
        b.box(
          plaid[(i % 2) + (j % 2)],
          -0.119 + (i - 2) * 0.087,
          0.539,
          0.087 * (j - 3.5),
          0.088,
          0.014,
          0.088,
        )
  b.add(gem, orange, 0.253, 0.53, 0.138, 0.26)
  b.add(gem, leaf, 0.297, 0.659, 0.144, 0.173, 0.094, 0.103, 0.36, 0.29)
  b.add(gem, red, 0.214, 0.537, -0.14, 0.255)
  b.add(gem, gold, 0.154, 0.704, -0.142, 0.257, 0.158, 0.177)
}
function kite(b: Body, far: boolean) {
  const top: P = [0.49, 0.037, 0],
    lower: P = [-0.205, 0.121, 0],
    pivot: P = [0.207, 0.147, 0]
  for (const s of [-1, 1]) {
    const wing: P = [0.188, 0.006, 0.394 * s]
    b.face(s === 1 ? pink : gold, top, wing, pivot)
    b.face(s === 1 ? sky : purple, lower, wing, pivot)
    b.tube(pivot, wing, 0.012, cream, 4)
    if (!far) {
      b.tube(top, wing, 0.008, fruit, 4)
      b.tube(wing, lower, 0.008, coral, 4)
      b.add(gem, white, 0.253, 0.081, 0.187 * s, 0.118, 0.017, 0.164, -0.189, 0, -s * 0.36)
      b.add(gem, ink, 0.274, 0.097, 0.187 * s, 0.071, 0.029, 0.101, 0.038, 0, -s * 0.36)
    }
  }
  b.tube(top, pivot, 0.012, white, 4)
  b.tube(lower, pivot, 0.012, white, 4)
  let a = lower
  for (let j = 0; j < 4; j++) {
    const x = -0.245 - j * 0.078,
      z = 0.063 * sin(j * 1.933 + 0.19),
      y = 0.045
    const t: P = [x, y, z]
    b.tube(a, t, 0.014, red, 4)
    for (const s of [-1, 1])
      b.face(
        [gold, teal, lilac, red][j],
        t,
        [x - 0.044, 0.021, z + s * 0.079],
        [x + 0.03, 0.061, z + s * 0.078],
      )
    a = t
  }
}
export function parkModel(k: number, far = false) {
  const b = new Body()
  switch (k) {
    case 130:
      blossom(b, far)
      break
    case 131:
      pod(b, far)
      break
    case 132:
      cluster(b, far)
      break
    case 133:
      toss(b, far, false)
      break
    case 134:
      iceCream(b, far)
      break
    case 135:
      boat(b, far)
      break
    case 136:
      wheel(b, far)
      break
    case 137:
      pop(b, far)
      break
    case 138:
      tug(b, far)
      break
    case 139:
      toss(b, far, true)
      break
    case 140:
      picnic(b, far)
      break
    case 141:
      kite(b, far)
      break
    default:
      throw new Error('Unknown park pickup')
  }
  const g = b.geo()
  // Keep both detail levels on the same floor, within their measured span.
  g.computeBoundingBox()
  const { min, max } = g.boundingBox!
  const width = Math.max(max.x - min.x, max.y - min.y, max.z - min.z)
  g.translate(-0.5 * (min.x + max.x), -min.y, -0.5 * (min.z + max.z))
  g.scale(1 / width, 1 / width, 1 / width)
  return g
}
