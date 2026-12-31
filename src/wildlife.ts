import * as T from 'three'
import { Art, white } from './art'
import { corgi, hen, mynah, pigeon, rooster } from './neighbours'
import { cityBird } from './swarm/birdwatch/birds'
import { flightFeathers } from './swarm/hitchhikers/wing'
import { paw } from './swarm/paw-steps/gait'

// One metre in the model is one nominal item span. Right is +X and
// +Z is the flank closest to the camera in the collection viewer.
type Pt = [number, number, number]
const { sin, cos } = Math
const sphere = new T.SphereGeometry(0.5, 10, 7)
const soft = new T.SphereGeometry(0.5, 8, 5)
const detail = new T.SphereGeometry(0.5, 7, 4)
const tiny = new T.SphereGeometry(0.5, 5, 3)
const spur = new T.ConeGeometry(0.5, 1, 7)
const coal = 0x272437,
  ivory = 0xfff2d5,
  berry = 0xdf3840
const bone = new T.Vector3(),
  q = new T.Quaternion(),
  r = new T.Euler(),
  yAxis = new T.Vector3(0, 1, 0)
const sides = [-1, 1] as const
function link(a: Art, color: number, o: Pt, p: Pt, width: number, depth = width, end = 0) {
  const [x, y, z] = o
  bone.set(p[0] - x, p[1] - y, p[2] - z)
  const l = bone.length()
  r.setFromQuaternion(q.setFromUnitVectors(yAxis, bone.normalize()), 'YXZ')
  a.add(
    end ? spur : detail,
    color,
    (x + p[0]) * 0.5,
    (y + p[1]) * 0.5,
    (z + p[2]) * 0.5,
    width,
    l + (end ? 0 : width * 0.6),
    depth,
    r.y,
    r.z,
    r.x,
  )
}
function rot(a: Art, start: number, [x, y, z]: Pt, yaw: number, pitch: number, roll = 0) {
  const m = new T.Matrix4().makeRotationFromEuler(r.set(roll, yaw, pitch, 'YXZ'))
  for (let j = start; j < a.p.length; j += 3) {
    bone.set(a.p[j] - x, a.p[j + 1] - y, a.p[j + 2] - z).applyMatrix4(m)
    a.p[j] = bone.x + x
    a.p[j + 1] = bone.y + y
    a.p[j + 2] = bone.z + z
    bone.fromArray(a.n, j).transformDirection(m).toArray(a.n, j)
  }
}
function brightEye(a: Art, side: number, x: number, y: number, z: number, width: number, iris: number) {
  const h = width
  a.add(detail, 0x2b1d25, x, y, z * side, h * 0.73, h, h * 0.92)
  a.add(detail, iris, x + h * 0.09, y - 0.013, z * side + h * 0.11 * side, h * 0.67, h * 0.63, h * 0.69)
  a.add(detail, 0x191a28, x + h * 0.21, y + h * 0.038, (z + h * 0.14) * side, h * 0.53, h * 0.69, h * 0.59)
  a.add(tiny, 0xffffff, x + h * 0.4, y + h * 0.24, (z + h * 0.29) * side, h * 0.29)
  a.add(tiny, 0xffedce, x + h * 0.42, y - h * 0.11, (z + h * 0.32) * side, h * 0.12)
}
function tail(a: Art, points: Pt[], width: number, endWidth: number, color: number, tip = color) {
  for (let i = 1; i < points.length; i++) {
    const c = i >= points.length - 2 ? tip : color
    const size = width + ((endWidth - width) * i) / (points.length - 1)
    const u = points[i - 1],
      v = points[i]
    link(a, c, u, v, size, size)
    a.add(tiny, c, ...v, size * 0.96)
  }
}

export function pet(kind: number, phase?: number, riding = false) {
  const a = new Art(),
    short = kind === corgi,
    t = phase ?? 0.45
  const fur = short ? 0xea832d : 0xb96933,
    light = short ? 0xffad42 : 0xe09a5b,
    ear = short ? 0xba4e2c : 0x623328,
    bib = short ? 0xfff9ea : ivory,
    muzzle = short ? bib : 0x60413b,
    collar = short ? 0x1d92b3 : 0xf43a46
  const wag = phase === undefined ? 0.14 : sin(t * 2.04) * 0.22
  const h = (short ? 0.232 : 0.348) + (phase === undefined ? 0 : 0.02 * (1 - cos(t * 2)))
  const base = a.p.length
  a.add(
    sphere,
    fur,
    -0.048,
    h,
    0,
    short ? 0.738 : 0.701,
    short ? 0.341 : 0.388,
    short ? 0.329 : 0.315,
    0,
    0.047,
  )
  a.add(soft, bib, -0.029, h - 0.068, 0, 0.567, 0.222, 0.271)
  a.add(soft, bib, 0.171, h + 0.005, 0, 0.298, 0.362, 0.332, 0, 0.12)
  if (!short) a.add(soft, 0x5a3e37, -0.13, h + 0.09, 0, 0.482, 0.223, 0.285, 0, 0.067)
  const origin: Pt = [-0.314, h + 0.049, 0]
  if (short) {
    a.add(soft, bib, -0.403, h + 0.117, wag * 0.37, 0.174, 0.163, 0.162, 0, -0.22)
    a.add(detail, fur, -0.389, h + 0.106, wag * 0.37, 0.147, 0.154, 0.164)
  } else {
    const curve: Pt[] = [origin]
    for (let i = 1; i <= 8; i++) {
      const u = i / 8
      curve.push([
        -0.314 - 0.211 * sin(u * 2.98),
        h + 0.049 + u * 0.335 + 0.024 * sin(t * 1.82) * u,
        wag * sin(u * 1.64),
      ])
    }
    tail(a, curve, 0.141, 0.053, fur, ivory)
  }
  // Folded legs alternate diagonally. Raised feet reveal the dark pads.
  for (const side of sides)
    for (const fore of sides) {
      const rootX = fore > 0 ? 0.152 : -0.249,
        z = side * 0.103,
        step = t + (fore * side > 0 ? Math.PI : 0)
      const paddle = riding && fore > 0
      // On the ground a planted paw stays put while the body passes over it.
      const planted = phase !== undefined && !riding && paw(short, step)
      const stride = planted ? planted[0] : phase === undefined ? 0 : sin(step) * (short ? 0.062 : 0.105)
      const x = stride + (paddle ? 0.069 + 0.054 * sin(step) : 0)
      const high = planted
        ? planted[1]
        : phase === undefined
          ? 0
          : paddle
            ? 0.044 + 0.048 * cos(step) + 0.022 * sin(step)
            : (short ? 0.052 : 0.076) * Math.max(0, cos(step)) + (riding ? 0.047 : 0)
      const ankle: Pt = [rootX + x, 0.054 + high, z]
      const knee: Pt = [rootX + 0.39 * x - fore * (short ? 0.027 : 0.042), 0.51 * h + 0.49 * high, z]
      link(a, fore < 0 ? fur : bib, [rootX, h, z], knee, fore < 0 ? 0.153 : 0.117, 0.108)
      link(a, short ? bib : light, knee, ankle, 0.08, 0.076)
      a.add(detail, bib, ankle[0] + 0.017, high + 0.036, z, 0.119, 0.074, 0.092)
      if (riding) a.add(tiny, 0x7c544c, ankle[0] + 0.018, high + 0.003, z, 0.064, 0.019, 0.057)
    }
  const neck: Pt = [0.182, h + 0.1, 0]
  // A webbing collar with a bright metal tag against the chest.
  a.add(soft, fur, 0.194, h + 0.102, 0, 0.263, 0.291, 0.27, 0, -0.23)
  a.add(soft, collar, 0.21, h + 0.081, 0, 0.306, 0.092, 0.331, 0, -0.26)
  a.add(detail, 0xffcb39, 0.354, h + 0.005, 0, 0.024, 0.073, 0.067)
  const start = a.p.length
  const X = 0.242,
    Y = h + (short ? 0.217 : 0.244),
    W = short ? 0.398 : 0.364
  a.add(sphere, light, X, Y, 0, 0.387, W, 0.456)
  for (const s of sides) {
    const e = a.p.length
    const tip: Pt = [X - 0.079, Y + (short ? 0.322 : 0.302), s * (short ? 0.227 : 0.211)]
    const root: Pt = [X - 0.048, Y + 0.107, s * 0.136]
    link(a, ear, root, tip, 0.219, 0.173, 1)
    link(
      a,
      0xf48880,
      [X + 0.012, Y + 0.117, s * 0.138],
      [tip[0] + 0.027, tip[1] - 0.037, tip[2]],
      0.147,
      0.115,
      1,
    )
    a.add(detail, ear, ...tip, 0.049, 0.048, 0.052)
    if (!short && s === 1) rot(a, e, root, -0.56, -1.08, 0.42 + 0.14 * sin(t * 2))
    else rot(a, e, root, 0, 0.09 * sin(t * 2 + 0.7 * s), s * 0.052 * cos(t + 0.25))
    a.add(soft, bib, X + 0.058, Y - 0.057, s * 0.114, 0.244, 0.199, 0.204, -s * 0.159)
    if (!short) a.add(soft, 0x613d34, X + 0.116, Y + 0.034, s * 0.118, 0.136, 0.14, 0.154, -s * 0.16)
    brightEye(a, s, X + 0.16, Y + 0.028, 0.11, 0.084, 0x945332)
    a.add(
      detail,
      short ? bib : light,
      X + 0.141,
      Y + 0.099,
      s * 0.107,
      0.04,
      0.027,
      0.066,
      -s * 0.33,
      0,
      s * 0.29,
    )
    a.add(detail, 0xfa8772, X + 0.143, Y - 0.039, 0.16 * s, 0.033, 0.028, 0.05, -s * 0.68)
  }
  if (short) a.add(soft, bib, X + 0.148, Y + 0.04, 0, 0.112, 0.276, 0.082, 0, 0.16)
  const pant = phase === undefined ? 0 : 0.013 * sin(t * 2)
  a.add(soft, coal, X + 0.171, Y - 0.118, 0, 0.149, 0.095, 0.154)
  a.add(soft, 0xf76672, X + 0.227, Y - 0.139 + pant, 0, 0.083, 0.125, 0.096, 0, -0.32)
  a.add(detail, 0xcb3954, X + 0.268, Y - 0.14 + pant, 0, 0.014, 0.058, 0.009, 0, -0.32)
  a.add(soft, muzzle, X + 0.177, Y - 0.059, 0, short ? 0.187 : 0.23, 0.14, 0.194)
  a.add(detail, coal, X + (short ? 0.258 : 0.28), Y - 0.035, 0, 0.074, 0.065, 0.098)
  a.add(tiny, 0x736276, X + (short ? 0.281 : 0.305), Y - 0.017, 0.007, 0.017, 0.014, 0.047)
  rot(
    a,
    start,
    neck,
    phase === undefined ? 0.22 : 0.13 * sin(t + 0.46),
    riding ? 0.17 + 0.092 * sin(t) : 0.043 * cos(t * 2),
    0.086 * sin(t),
  )
  if (riding) rot(a, base, [0, h, 0], 0, 0.087 * sin(t), 0.062 * cos(t))
  return a.geo()
}

export function bird(kind: number, phase?: number, riding = false, peck = 0, fanOut?: number) {
  if (kind === mynah || kind === pigeon) return cityBird(kind, phase, riding, peck, fanOut)
  const a = new Art(),
    t = phase ?? 0.31
  const chicken = kind === hen || kind === rooster,
    cock = kind === rooster,
    myna = kind === mynah
  const neck = chicken ? (cock ? 0xd14b21 : 0xc68a54) : myna ? 0x332c38 : 0x4f5c78
  const body = chicken ? (cock ? 0x743023 : 0x966445) : myna ? 0x383643 : 0x9ca6bd
  const wing = chicken ? (cock ? 0x913821 : 0xb97a45) : myna ? 0x292735 : 0x8189a8
  const beak = chicken ? 0xffb738 : myna ? 0xffc313 : 0x433751,
    feet = chicken ? 0xe1a14e : myna ? 0xffbf28 : 0xeb6f7e,
    black = chicken ? (cock ? 0x173947 : 0x614033) : myna ? 0x28212b : 0x383956
  const h = (chicken ? 0.385 : 0.313) + (phase === undefined ? 0 : 0.016 * (1 - cos(2 * t)))
  const stem = chicken ? 0.21 : 0.143
  const X = 0.211,
    Y = h + stem + 0.099
  const arc = phase === undefined ? 0 : sin(t)
  for (const s of sides) {
    const knee: Pt = [0.028 + s * arc * 0.059, h - 0.139, s * 0.064]
    const toe: Pt = [s * arc * 0.095, 0.024 + (riding ? 0.044 : 0.028) * Math.max(0, s * cos(t)), s * 0.066]
    link(a, feet, knee, toe, chicken ? 0.034 : 0.026)
    link(a, feet, toe, [toe[0] - 0.042, toe[1] - 0.008, toe[2]], 0.024)
    for (const f of [-1, 0, 1])
      link(a, feet, toe, [toe[0] + (f ? 0.079 : 0.106), toe[1] - 0.01, toe[2] + 0.035 * f], 0.022)
  }
  const breast = a.p.length
  a.add(sphere, body, -0.01, h, 0, 0.683, 0.412, 0.394, 0, 0.064)
  a.add(soft, chicken ? body : myna ? 0x403a4a : 0xb7c1cf, 0.039, h - 0.066, 0, 0.456, 0.309, 0.338)
  a.add(soft, neck, 0.172, h + 0.086, 0, 0.323, stem + 0.225, 0.366, 0, -0.218)
  if (!chicken && !myna) {
    a.add(soft, 0x7c537d, 0.172, h + 0.093, 0, 0.332, 0.267, 0.382, 0, -0.218)
    a.add(soft, 0x168887, 0.184, h + 0.149, 0, 0.319, 0.23, 0.363, 0, -0.166)
  }
  // Tail feathers overlap. The cock has an arch of green-black sickles,
  // while mynas have white tips and pigeons show a dark terminal band.
  const fan = a.p.length
  for (let s = -2; s <= 2; s++) {
    const z = s * 0.043
    if (cock) {
      const y = h + 0.087 + 0.018 * s
      for (let j = 0; j < 3; j++) {
        const start: Pt = [-0.217, y, z],
          mid: Pt = [-0.355, y + 0.224 - j * 0.049, z * 1.28],
          end: Pt = [-0.573 - j * 0.023, y + 0.11 - j * 0.07, z * 0.94]
        a.add(soft, j === 0 ? 0x1b6560 : 0x172e3d, ...mid, 0.485, 0.173, 0.047, 0, -0.34)
        link(a, j === 0 ? 0x123843 : 0x204a4a, [-0.461, y + 0.238 - j * 0.064, z], end, 0.094, 0.049, 1)
        link(a, black, start, mid, 0.099, 0.049)
      }
    } else {
      const rise = chicken ? 0.183 : 0.044
      a.add(soft, black, -0.357, h + rise, z, 0.438, 0.092, 0.1, s * 0.101, chicken ? -0.71 : -0.121)
      a.add(soft, wing, -0.355, h + rise + 0.011, z, 0.32, 0.09, 0.103, s * 0.101, chicken ? -0.71 : -0.121)
      if (myna) a.add(detail, white, -0.547, h + rise + 0.023, z, 0.08, 0.062, 0.088, s * 0.098, -0.102)
    }
  }
  rot(a, fan, [-0.232, h + 0.062, 0], arc * 0.091, 0.054 * cos(2 * t))
  for (const s of sides) {
    // Each wing hinges at the shoulder. The tips unfold on the ride.
    const shoulder: Pt = [0.087, h + 0.107, s * 0.133]
    const k = a.p.length
    if (fanOut !== undefined) {
      flightFeathers(a, detail, s, shoulder[1], fanOut)
      rot(a, k, shoulder, -s * (1 - fanOut) * 0.8, 0, s * (0.76 - 1.86 * fanOut))
      continue
    }
    const flap = riding ? 0.54 + 0.46 * sin(t * 2 + s * 0.085) : 0.017 * (1 + sin(t * 2))
    a.add(soft, wing, -0.032, h + 0.042, s * 0.148, 0.507, 0.241, 0.126, 0, 0.033)
    for (let f = 0; f < 4; f++) {
      const x = -0.222 + 0.039 * f
      const y = h + 0.136 - 0.048 * f
      const z = 0.146 + 0.01 * f
      const long = 0.31 + 0.044 * f + 0.122 * flap
      const primary = chicken ? (f % 2 ? black : wing) : myna && f < 2 ? white : black
      a.add(detail, primary, x, y, s * z, long, 0.074, 0.064, -s * flap * 0.76, -0.19 + f * 0.065)
      a.add(detail, wing, x + 0.065, y + 0.014, s * (z + 0.017), 0.21, 0.062, 0.051, 0, -0.129)
    }
    if (!chicken && !myna)
      for (const j of [0, 1])
        a.add(detail, black, -0.171 + j * 0.091, h + 0.058, s * 0.199, 0.048, 0.183, 0.024, 0, 0.49)
    if (myna) a.add(detail, white, -0.157, h + 0.056, s * 0.196, 0.103, 0.133, 0.03, 0, 0.61)
    if (chicken) {
      for (let j = 0; j < 3; j++)
        a.add(
          detail,
          cock ? 0xe86022 : 0xe4ad69,
          0.025 - 0.063 * j,
          h + 0.055,
          s * 0.208,
          0.104,
          0.066,
          0.029,
          0,
          0.65,
        )
    }
    rot(a, k, shoulder, s * flap * 0.75, -flap * 0.56, -s * flap * 1.76)
  }
  const head = a.p.length
  // A deliberate head-bob on the ground and a shorter glance in the air.
  a.add(sphere, neck, X, Y, 0, 0.347, 0.323, 0.353)
  if (chicken) {
    a.add(soft, cock ? berry : 0xae5034, X + 0.082, Y - 0.017, 0, 0.229, 0.195, 0.31)
    for (let j = 0; j < 4; j++) {
      const w = cock ? 1 : 0.52
      a.add(
        soft,
        cock ? 0xea253b : berry,
        X + 0.1 - j * 0.072 * w,
        Y + 0.149 + (j === 1 ? 0.046 : 0.017) * w,
        0,
        0.093 * w,
        (j === 3 ? 0.116 : 0.163) * w,
        0.063 * w,
        0,
        -0.27,
      )
    }
    for (const s of sides)
      a.add(detail, berry, X + 0.143, Y - 0.118, s * 0.053, 0.065, cock ? 0.162 : 0.07, 0.066, 0, -0.18)
  } else if (myna) {
    for (let j = 0; j < 4; j++)
      link(
        a,
        coal,
        [X + 0.049, Y + 0.127, (j - 1.5) * 0.032],
        [X + 0.129 - 0.03 * j, Y + 0.227 - 0.012 * j, (j - 1.5) * 0.047],
        0.043,
        0.054,
        1,
      )
  }
  for (const s of sides) {
    if (!myna)
      a.add(
        detail,
        chicken ? 0xffbe43 : 0xec8540,
        X + 0.086,
        Y + 0.025,
        0.134 * s,
        0.117,
        0.108,
        0.052,
        -0.37 * s,
      )
    brightEye(a, s, X + 0.101, Y + 0.027, 0.136, chicken ? 0.071 : 0.083, myna ? 0xe8a329 : 0x68371c)
  }
  const tip: Pt = [X + (myna ? 0.31 : chicken ? 0.257 : 0.29), Y - 0.032, 0]
  link(a, beak, [X + 0.112, Y + 0.012, 0], tip, myna ? 0.104 : 0.083, 0.124, 1)
  link(
    a,
    chicken ? 0xe08b19 : myna ? 0xe89208 : 0x795968,
    [X + 0.138, Y - 0.044, 0],
    [tip[0] - 0.014, tip[1] - 0.015, 0],
    0.045,
    0.098,
    1,
  )
  if (!myna && !chicken) a.add(detail, white, X + 0.169, Y + 0.018, 0, 0.068, 0.066, 0.092)
  rot(
    a,
    head,
    [X, h + 0.13, 0],
    0.19 * sin(t + 0.4),
    0.13 * cos(2 * t + 0.85) + (riding ? 0.19 : 0),
    0.048 * sin(t),
  )
  // Bend from the ankles and hinge the head independently, bringing the
  // bill down to the crumbs without rotating the feet through the ground.
  if (peck) {
    peck *= chicken ? 0.89 : myna ? 0.83 : 0.86
    rot(a, head, [X, h + 0.124, 0], 0, -peck * 0.91)
    rot(a, breast, [0, h - 0.12, 0], 0, -peck * (chicken ? 0.97 : 0.73))
  }
  return a.geo()
}

// The long tail starts behind the pelvis, stays clear of the leading
// hand and ends in a loose curl. Brows and a pale cheek ruff surround
// the darker skin of the face.
export function monkey(phase?: number, riding = false) {
  const a = new Art(),
    t = phase ?? 0.14
  const hair = 0x836454,
    cape = 0x917866,
    light = 0xd4b28b,
    ear = 0xcc8567,
    dark = 0x493631,
    skin = 0xbd7860
  const lift = phase === undefined ? 0 : 0.008 * (1 - cos(t * 2))
  const hip: Pt = [-0.145, 0.244 + lift, 0],
    shoulder: Pt = [0.106, 0.301 + lift, 0]
  const root: Pt = [-0.218, 0.277, 0]
  const path: Pt[] = [root]
  for (let j = 1; j <= 16; j++) {
    const u = j / 16
    const angle = 2.77 * u
    path.push([
      -0.218 - 0.238 * sin(angle * 0.94) - 0.105 * u,
      0.277 + 0.157 * (1 - cos(angle)) + 0.055 * sin(angle * 1.9),
      0.081 * sin(t - 4 * u) * u + 0.032 * u,
    ])
  }
  tail(a, path, 0.044, 0.02, cape, dark)
  a.add(sphere, cape, -0.031, 0.276 + lift, 0, 0.427, 0.242, 0.212, 0, 0.207)
  a.add(soft, light, -0.006, 0.221 + lift, 0, 0.331, 0.167, 0.186, 0, 0.113)
  a.add(soft, hair, ...hip, 0.259, 0.226, 0.226)
  a.add(soft, hair, ...shoulder, 0.212, 0.25, 0.246, 0, 0.26)
  for (const s of sides)
    for (const fore of [1, -1]) {
      const x = fore === 1 ? 0.142 : -0.16,
        z = fore === 1 ? 0.083 : 0.078
      const wave = t + (fore * s === 1 ? Math.PI : 0)
      const grip = riding && fore === 1 ? (1 + sin(wave)) * 0.5 : 0
      const reach = phase === undefined ? fore * 0.016 : 0.086 * sin(wave) + 0.14 * grip
      const y = 0.028 + (phase === undefined ? 0 : 0.055 * Math.max(0, cos(wave))) + 0.113 * grip
      const foot: Pt = [x + reach, y, z * s],
        anchor: Pt = fore === 1 ? [...shoulder] : [...hip]
      anchor[2] = z * s
      const bend: Pt = [
        x + 0.31 * reach - fore * 0.053,
        fore === 1 ? 0.154 + y * 0.45 : 0.146 + y * 0.64,
        (z + 0.018) * s,
      ]
      link(a, fore === 1 ? cape : hair, anchor, bend, fore === 1 ? 0.079 : 0.109)
      link(a, hair, bend, foot, 0.069, 0.063)
      a.add(detail, dark, foot[0] + 0.013, y, z * s, 0.092, 0.05, 0.061)
      for (let j = -1; j <= 1; j++)
        a.add(tiny, dark, foot[0] + 0.054, y - 0.011, z * s + j * 0.016, 0.041, 0.024, 0.018)
    }
  const face = a.p.length
  const x = 0.172,
    y = 0.46 + lift
  a.add(sphere, hair, x, y, 0, 0.279, 0.28, 0.303)
  a.add(soft, light, x + 0.047, y - 0.039, 0, 0.237, 0.232, 0.296)
  for (const s of sides) {
    a.add(soft, skin, x - 0.024, y - 0.006, 0.16 * s, 0.105, 0.114, 0.068, -0.37 * s, 0.25)
    a.add(detail, 0x8c493a, x + 0.004, y - 0.009, 0.173 * s, 0.068, 0.073, 0.044, -0.34 * s, 0.28)
    for (let j = 0; j < 3; j++) {
      const u = 0.11 - 0.018 * j
      link(
        a,
        j === 0 ? cape : light,
        [x + 0.049, y - 0.032 * j, u * s],
        [x - 0.008, y - 0.106 - 0.018 * j, (u + 0.046) * s],
        0.075,
        0.067,
        1,
      )
    }
    a.add(soft, ear, x + 0.096, y + 0.011, s * 0.055, 0.128, 0.142, 0.137, -s * 0.28, 0.07)
    a.add(detail, dark, x + 0.113, y + 0.067, s * 0.061, 0.064, 0.034, 0.104, -s * 0.18, 0.08, -s * 0.22)
    brightEye(a, s, x + 0.14, y + 0.018, 0.061, 0.071, 0x8d4523)
  }
  a.add(soft, 0xe6a789, x + 0.143, y - 0.05, 0, 0.115, 0.115, 0.164)
  for (const s of sides) {
    a.add(tiny, 0x563337, x + 0.198, y - 0.037, s * 0.017, 0.017, 0.013, 0.017)
    link(a, 0x6a3a33, [x + 0.193, y - 0.077, 0], [x + 0.175, y - 0.072, 0.047 * s], 0.008)
  }
  for (let j = -2; j <= 2; j++)
    link(
      a,
      j % 2 ? cape : hair,
      [x + 0.021, y + 0.119, j * 0.029],
      [x - 0.06, y + 0.166 - j * j * 0.008, j * 0.029],
      0.04,
      0.039,
      1,
    )
  rot(a, face, [0.118, 0.349, 0], 0.25 * sin(t + 0.45), -0.04 + 0.064 * cos(t * 2), 0.093 * cos(t + 0.3))
  return a.geo()
}
