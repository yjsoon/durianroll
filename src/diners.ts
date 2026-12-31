import * as T from 'three'
import { Art, cream, gold, white, ink } from './art'

type Point = [number, number, number]
const pen = 0x2a2029,
  pink = 0xee4667,
  teal = 0x08877e,
  steel = 0xd3e0e5,
  coffee = 0x602f25
const soft = new T.SphereGeometry(0.5, 8, 6)
const bun = new T.SphereGeometry(0.5, 7, 4)
const bead = new T.OctahedronGeometry(0.5)
const spec = new T.TorusGeometry(0.048, 0.0065, 3, 8).rotateY(Math.PI / 2)
const prism = new T.CylinderGeometry(0.5, 0.5, 1, 7, 1, true)
const cuff = new T.CircleGeometry(0.5, 7).rotateX(-Math.PI / 2)
const fine = new T.CylinderGeometry(0.5, 0.5, 1, 4, 1, true)
// skin, hair, shirt, trousers, trim
const palette = [
  [0xf0ac7c, 0x67596c, 0xff5481, 0x463053, 0xfbd29d],
  [0xc47f46, 0x6d6668, 0xffefcb, 0x356a88, teal],
  [0x88482f, 0x251f2c, 0x3487db, 0x253047, 0x96deff],
  [0xe29a64, 0x412732, 0xf67b35, 0x4477b6, 0xffde64],
  [0xe29a68, 0x332634, 0xd84352, ink, cream],
  [0xcc804f, 0x554452, 0xf6b12e, 0x333449, 0x215293],
  [0xad6037, 0x1ab3a2, 0x126c65, 0x225259, 0xed5551],
  [0x874128, 0x281f28, 0xfcf7e5, 0x283650, 0xf06c24],
]

export function bar(a: Art, c: number, p: Point, q: Point, d: number, cap = false) {
  const v = new T.Vector3(...q).sub(new T.Vector3(...p))
  const length = v.length()
  const turn = new T.Euler().setFromQuaternion(
    new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), v.normalize()),
    'YXZ',
  )
  a.add(
    d < 0.04 ? fine : prism,
    c,
    (p[0] + q[0]) * 0.5,
    (p[1] + q[1]) * 0.5,
    (p[2] + q[2]) * 0.5,
    d,
    length,
    d,
    turn.y,
    turn.z,
    turn.x,
  )
  if (cap) a.add(cuff, c, ...q, d, d, d, turn.y, turn.z, turn.x)
}
function flare(
  a: Art,
  c: number,
  x: number,
  y: number,
  z: number,
  lower: number,
  upper: number,
  h: number,
  depth = 1,
  closed = false,
) {
  a.add(new T.CylinderGeometry(upper, lower, h, 10, 1, !closed), c, x, y, z, 1, 1, depth)
}

function face(k: number) {
  const a = new Art(),
    [skin, hair, , , trim] = palette[k],
    glasses = k === 0 || k === 2
  a.add(soft, skin, 0, 0, 0, 0.361, 0.38, 0.404)
  for (const j of [-1, 1]) {
    a.add(bead, skin, -0.011, -0.026, j * 0.188, 0.082, 0.102, 0.07)
    a.add(bead, pen, 0.161, -0.016, j * 0.07, 0.036, 0.055, 0.04)
    a.box(
      k === 6 ? pen : hair,
      0.164,
      0.023,
      j * 0.067,
      0.012,
      0.013,
      0.052,
      -0.32 * j,
      0,
      (k === 1 ? 0.25 : -0.13) * j,
    )
    if (glasses) {
      a.add(spec, k === 0 ? 0x72334e : ink, 0.178, -0.013, j * 0.063, 1, 1, 1, -0.27 * j)
      bar(a, pen, [0.164, -0.01, j * 0.108], [-0.013, -0.013, j * 0.2], 0.013)
    }
    if ([0, 3, 4].includes(k)) a.add(bead, gold, 0, -0.072, j * 0.199, 0.029, 0.042, 0.032)
    bar(a, 0x722c32, [0.157, -0.096, 0], [0.163, -0.082, j * 0.039], 0.017)
  }
  if (glasses) a.box(pen, 0.189, -0.014, 0, 0.012, 0.009, 0.031)
  a.add(bead, skin, 0.177, -0.044, 0, 0.048, 0.051, 0.039)
  if (k === 1 || k === 7) a.add(bun, hair, 0.161, -0.072, 0, 0.035, 0.035, 0.122)
  if (k === 1 || k === 3) a.add(bead, 0x852938, 0.16, -0.097, 0, 0.018, 0.039, 0.065)
  if (k === 6) {
    a.add(soft, hair, -0.066, 0.007, 0, 0.332, 0.436, 0.476)
    for (const j of [-1, 1])
      a.add(bun, hair, 0.053, -0.038, 0.179 * j, 0.157, 0.392, 0.087, 0, 0.24, j * 0.09)
    flare(a, hair, -0.011, -0.205, 0, 0.207, 0.172, 0.14, 1.19, true)
    flare(a, 0x96e4b1, -0.011, -0.277, 0, 0.211, 0.21, 0.02, 1.19)
    a.add(bead, gold, 0.173, -0.242, 0.073, 0.063)
  } else {
    a.add(bun, hair, -0.097, 0.006, 0, 0.231, 0.293, 0.358)
    if (k === 1) {
      // Silver temples on a receding hairline.
      for (const j of [-1, 1]) a.add(bun, hair, -0.039, 0.039, 0.17 * j, 0.203, 0.149, 0.063)
    } else {
      const capped = k === 5 || k === 7
      a.add(soft, capped ? white : hair, -0.025, 0.091, 0, 0.388, 0.254, 0.434)
      if (capped) {
        if (k === 5) {
          a.add(bun, 0xe43e47, 0.153, 0.069, 0, 0.314, 0.045, 0.349)
          a.add(bead, 0xe43e47, 0.156, 0.119, 0, 0.042, 0.066, 0.072)
        } else {
          flare(a, white, -0.012, 0.169, 0, 0.194, 0.179, 0.13, 1.08, true)
          flare(a, 0xc82e38, -0.012, 0.129, 0, 0.196, 0.194, 0.023, 1.08)
        }
      } else {
        a.add(bun, hair, 0.112, 0.109, 0.045, 0.126, 0.146, 0.262, -0.43, 0.04, 0.36)
        if (k === 0 || k === 4) a.add(bun, hair, -0.176, 0.109, 0, 0.187, 0.182, 0.2)
        if (k === 3) {
          a.add(bun, hair, -0.23, -0.046, 0, 0.124, 0.348, 0.183, 0, -0.38)
          a.add(bun, trim, -0.195, 0.089, 0, 0.129, 0.097, 0.148)
        }
        if (k === 4) flare(a, 0xffdf73, -0.023, 0.092, 0, 0.199, 0.189, 0.034, 1.102)
      }
    }
  }
  return a.geo()
}

export function body(a: Art, k: number, motion = 0) {
  const [skin, , shirt, pants, trim] = palette[k],
    up = k >= 4
  const shoulders = up ? 1.136 : 1.004
  const lean = up ? 0.049 : [0.087, 0.027, 0.096, 0.038][k],
    hip = up ? 0.685 : 0.54
  for (const j of [-1, 1]) {
    if (up) {
      const stagger = j < 0 ? 0.05 : -0.067
      bar(a, pants, [stagger, 0.067, 0.129 * j], [0, hip + 0.052, 0.086 * j], 0.19)
      a.add(bun, 0x312c3d, stagger + 0.046, 0.061, 0.129 * j, 0.335, 0.122, 0.19)
    } else {
      // Seat pad at .45 m, folded knees below the tabletop.
      const trouser = k === 1 ? skin : pants,
        x = 0.27 + j * 0.03
      bar(a, pants, [-0.046, 0.551, 0.085 * j], [0.309, 0.547, 0.116 * j], 0.194)
      a.add(bun, pants, 0.29, 0.541, 0.116 * j, 0.231, 0.197, 0.204)
      bar(a, trouser, [0.299, 0.537, 0.116 * j], [x, 0.063, 0.135 * j], 0.153)
      a.add(bun, pants, x + 0.055, 0.064, 0.137 * j, 0.301, 0.128, 0.166)
      if (k === 1) a.add(bun, skin, x + 0.108, 0.089, 0.137 * j, 0.18, 0.071, 0.145)
    }
  }
  const scale = k === 0 || k === 1 ? 1.08 : 1
  a.add(
    soft,
    shirt,
    lean * 0.49,
    (hip + shoulders) * 0.5,
    0,
    0.37 * scale,
    shoulders - hip + 0.177,
    0.462 * scale,
    0,
    -0.14,
  )
  flare(a, shirt, 0, hip + 0.07, 0, 0.187 * scale, 0.179 * scale, 0.151, 1.25, true)
  a.add(bun, shirt, lean, shoulders - 0.014, 0, 0.315, 0.178, 0.464 * scale)
  bar(a, skin, [lean, shoulders, 0], [lean + 0.014, shoulders + 0.208, 0], 0.167)
  if (up) {
    // Apron bib, crossover ties, waist pocket and coloured hem.
    for (const j of [-1, 1]) {
      bar(
        a,
        trim,
        [lean + 0.093, shoulders + 0.057, 0.094 * j],
        [lean + 0.155, shoulders - 0.088, 0.125 * j],
        0.047,
      )
      bar(
        a,
        trim,
        [lean + 0.109, shoulders + 0.043, 0.095 * j],
        [lean - 0.088, shoulders + 0.056, 0.112 * j],
        0.045,
      )
      bar(a, trim, [lean - 0.081, shoulders + 0.061, 0.111 * j], [-0.169, hip + 0.117, -0.13 * j], 0.038)
    }
    a.box(trim, 0.217, 0.924, 0, 0.046, 0.347, 0.335, 0, 0.02)
    a.box(trim, 0.163, 0.605, 0, 0.049, 0.39, 0.463, 0, -0.18)
    for (const j of [-1, 1]) {
      bar(a, trim, [0.19, 0.793, 0.201 * j], [-0.046, 0.793, 0.237 * j], 0.059)
      bar(a, trim, [-0.045, 0.793, 0.235 * j], [-0.178, 0.793, 0.111 * j], 0.054)
    }
    bar(a, trim, [-0.178, 0.793, 0.111], [-0.178, 0.793, -0.111], 0.052)
    a.box(trim, 0.194, 0.786, 0, 0.056, 0.059, 0.459)
    a.box(cream, 0.195, 0.598, 0, 0.021, 0.12, 0.276, 0, -0.18)
    a.box(k === 4 ? pink : gold, 0.21, 0.642, 0, 0.016, 0.023, 0.275, 0, -0.18)
    a.box(k === 4 ? pink : white, 0.243, 1.008, 0, 0.013, 0.063, 0.113)
  } else if (k === 0) {
    for (const j of [-1, 1])
      for (let i = 0; i < 3; i++)
        a.add(bead, trim, 0.215 + i * 0.009, 0.668 + 0.105 * i, j * 0.094, 0.055, 0.056, 0.056)
  } else if (k === 1) {
    flare(a, trim, 0.003, 0.61, 0, 0.207, 0.205, 0.03, 1.25)
    for (const j of [-1, 1]) bar(a, trim, [0.139, 1.031, 0.097 * j], [0.209, 0.927, 0], 0.031)
  } else if (k === 2) {
    for (const j of [-1, 1]) bar(a, trim, [0.179, 1.049, 0.093 * j], [0.23, 0.909, 0], 0.034)
    a.box(white, 0.213, 0.863, 0.097, 0.038, 0.075, 0.087, 0, -0.092)
  } else {
    for (const j of [-1, 1]) bar(a, gold, [0.13, 1.031, 0.097 * j], [0.207, 0.954, 0], 0.011)
    a.add(bead, gold, 0.205, 0.939, 0, 0.04)
  }
  const yaw =
      [0.064, -0.29, 0.099, 0.318, -0.086, 0.123, -0.123, 0.198][k] + motion * (k % 2 ? 0.137 : -0.091),
    tilt =
      [-0.198, 0.055, -0.23, 0.017, -0.095, -0.16, -0.064, -0.172][k] + motion * (k < 4 ? 0.106 : -0.079)
  a.add(face(k), 0xffffff, lean + 0.041, shoulders + 0.261, 0, 1, 1, 1, yaw, tilt)
}

export function arm(a: Art, k: number, j: number, elbow: Point, hand: Point) {
  const [skin, , shirt] = palette[k],
    up = k >= 4,
    armColour = k === 6 ? shirt : skin
  const shoulder: Point = [up ? 0.055 : 0.07, up ? 1.129 : 1, 0.212 * j]
  const cuff: Point = [0, 1, 2].map((i) => 0.28 * shoulder[i] + 0.72 * elbow[i]) as Point
  a.add(bun, shirt, ...shoulder, 0.172, 0.178, 0.172)
  bar(a, shirt, shoulder, cuff, 0.161, true)
  bar(a, armColour, cuff, elbow, 0.129)
  a.add(bun, armColour, ...elbow, 0.148, 0.148, 0.146)
  bar(a, armColour, elbow, hand, 0.116)
  a.add(bun, k === 6 ? white : skin, ...hand, 0.139, 0.156, 0.137)
}

export function seatedDiner(style: number, lift = 0): T.BufferGeometry {
  const a = new Art(),
    k = style
  body(a, k, lift)
  if (k === 0) {
    arm(
      a,
      k,
      1,
      [0.15, 0.843 + 0.124 * lift, 0.311 + 0.062 * lift],
      [0.344 - 0.034 * lift, 1.018 + 0.186 * lift, 0.135],
    )
    arm(a, k, -1, [0.186, 0.801, -0.258], [0.405, 0.829, -0.164])
    for (const s of [-1, 1])
      bar(
        a,
        0xae562d,
        [0.273 - 0.019 * lift, 1.1 + 0.172 * lift, 0.236 + 0.025 * s],
        [0.468 - 0.134 * lift, 0.816 + 0.349 * lift, 0.016 * s],
        0.015,
      )
  } else if (k === 1) {
    arm(a, k, 1, [0.133, 0.803, 0.269], [0.356, 0.829, 0.203])
    arm(
      a,
      k,
      -1,
      [0.178, 0.838 + 0.053 * lift, -0.287],
      [0.314 + 0.093 * lift, 1.064 + 0.071 * lift, -0.187],
    )
    a.add(
      bun,
      palette[k][0],
      0.325 + 0.093 * lift,
      1.124 + 0.071 * lift,
      -0.184,
      0.117,
      0.14,
      0.069,
      0,
      -0.09,
    )
  } else if (k === 2) {
    arm(
      a,
      k,
      -1,
      [0.131, 0.86 + 0.127 * lift, -0.254],
      [0.346 - 0.053 * lift, 0.932 + 0.205 * lift, -0.115],
    )
    arm(a, k, 1, [0.155, 0.818, 0.261], [0.402, 0.833, 0.183])
    bar(
      a,
      steel,
      [0.291 - 0.048 * lift, 0.968 + 0.162 * lift, -0.171],
      [0.46 - 0.124 * lift, 0.837 + 0.348 * lift, 0],
      0.023,
    )
    a.add(bun, steel, 0.468 - 0.124 * lift, 0.837 + 0.348 * lift, 0.012, 0.102, 0.034, 0.072, -0.6, -0.121)
  } else {
    arm(a, k, 1, [0.131, 0.842 + 0.057 * lift, 0.263], [0.352 - 0.075 * lift, 1.014 + 0.123 * lift, 0.142])
    arm(a, k, -1, [0.067, 0.761, -0.274], [0.214, 0.643, -0.179])
    flare(a, cream, 0.352 - 0.075 * lift, 1.053 + 0.123 * lift, 0.055, 0.06, 0.068, 0.152, 1, true)
    flare(a, teal, 0.352 - 0.075 * lift, 1.04 + 0.123 * lift, 0.055, 0.065, 0.067, 0.036)
    flare(a, coffee, 0.352 - 0.075 * lift, 1.129 + 0.123 * lift, 0.055, 0.059, 0.059, 0.004, 1, true)
  }
  return a.geo()
}

export function hawker(style: number, lift = 0): T.BufferGeometry {
  const a = new Art(),
    k = style + 4
  body(a, k, lift)
  if (style === 0 || style === 2) {
    for (const s of [-1, 1])
      arm(
        a,
        k,
        s,
        [0.167 + 0.069 * lift, 1.006 + 0.029 * lift, 0.284 * s],
        [0.421 + 0.092 * lift, 1.105 - 0.065 * lift, 0.149 * s],
      )
    flare(a, white, 0.441 + 0.092 * lift, 1.137 - 0.065 * lift, 0, 0.121, 0.186, 0.04, 1, true)
    if (style === 0) {
      for (let i = 0; i < 2; i++) {
        a.box(
          0xce6c21,
          0.438 + 0.092 * lift,
          1.178 - 0.065 * lift + i * 0.052,
          0,
          0.181,
          0.045,
          0.185,
          0.36 * i,
        )
        a.box(
          0xffda87,
          0.438 + 0.092 * lift,
          1.2 - 0.065 * lift + i * 0.052,
          0,
          0.166,
          0.008,
          0.166,
          0.36 * i,
        )
      }
    } else {
      flare(a, pink, 0.441 + 0.092 * lift, 1.213 - 0.065 * lift, 0, 0.082, 0.141, 0.116, 1, true)
      flare(a, 0xef9e31, 0.441 + 0.092 * lift, 1.272 - 0.065 * lift, 0, 0.131, 0.131, 0.004, 1, true)
      for (let i = -1; i <= 1; i++)
        a.add(
          bead,
          i ? 0x7abf49 : white,
          0.441 + 0.092 * lift + 0.051 * i,
          1.275 - 0.065 * lift,
          0.026 * i,
          0.063,
          0.041,
          0.067,
        )
    }
  } else if (style === 1) {
    arm(a, k, 1, [0.122, 1.036, 0.259], [0.314, 1.232 + 0.088 * lift, 0.219 - 0.11 * lift])
    arm(a, k, -1, [0.17, 0.999, -0.246], [0.405, 1.042, -0.163])
    bar(
      a,
      coffee,
      [0.238, 1.33 + 0.088 * lift, 0.276 - 0.11 * lift],
      [0.38, 1.187 + 0.088 * lift, 0.172 - 0.11 * lift],
      0.041,
    )
    bar(
      a,
      steel,
      [0.368, 1.201 + 0.088 * lift, 0.179 - 0.11 * lift],
      [0.558, 1.017 + 0.088 * lift, 0.021 - 0.11 * lift],
      0.024,
    )
    a.add(bun, steel, 0.57, 1.016 + 0.088 * lift, 0.018 - 0.11 * lift, 0.151, 0.099, 0.161)
  } else {
    arm(a, k, 1, [0.135, 1.201 + 0.075 * lift, 0.34], [0.357, 1.371 + 0.158 * lift, 0.266])
    arm(a, k, -1, [0.187, 1.03, -0.276], [0.406, 1.092, -0.114])
    a.add(
      new T.CylinderGeometry(0.079, 0.071, 0.176, 9),
      steel,
      0.416,
      1.384 + 0.158 * lift,
      0.172,
      1,
      1,
      1,
      0,
      0,
      -1.98,
    )
    bar(a, 0xc36b2f, [0.45, 1.318 + 0.158 * lift, 0.083], [0.457, 1.127, -0.051], 0.023)
    flare(a, steel, 0.458, 1.092, -0.03, 0.071, 0.079, 0.172, 1, true)
    flare(a, 0xb8632d, 0.458, 1.177, -0.03, 0.067, 0.067, 0.006, 1, true)
  }
  return a.geo()
}

// Eight small sets of poses, shared by all tables and stalls. Arms, utensils
// and the head are articulated before baking each pose, preserving the grip.
const poses = new Map<number, T.BufferGeometry>()
export function eating(style: number, t: number) {
  const k = Math.round(Math.min(1, (0.5 - 0.5 * Math.cos(t)) * 1.12) * 9)
  const key = style * 10 + k
  let pose = poses.get(key)
  if (!pose) {
    pose = style < 4 ? seatedDiner(style, k / 9) : hawker(style - 4, k / 9)
    poses.set(key, pose)
  }
  return pose
}
