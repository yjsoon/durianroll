import * as T from 'three'
import { Art, white, gold, cream, ink } from './art'
import { lunchBag } from './swarm/lunch-rush/bag'
import type { Fit } from './swarm/workday-wardrobe/wear'
import type { Gesture } from './swarm/shop-chope'

const dye = 0x28202e,
  rose = 0xed4269,
  mint = 0x11ad99,
  royal = 0x2459cc
// skin, hair, top, bottom, footwear
export const outfits = [
  [0xe89e66, 0x625768, 0xed4567, 0x563468, 0x353052],
  [0x99512f, 0x29202a, 0x10bfc5, 0x193564, 0xf05b31],
  [0xc27b47, 0xfaa381, 0x228989, 0x285f69, 0x563833],
  [0xf0ae75, 0x77717c, 0xfcf4df, 0x6084b6, 0x2a7e87],
  [0x85402d, 0x271922, 0xff6d3f, 0x3b295e, 0x9744b1],
  [0xe29b63, 0x2d2434, 0x66b3ed, 0x283e59, 0x6c4034],
]
const pebble = new T.SphereGeometry(0.5, 7, 4),
  dot = new T.OctahedronGeometry(0.5)
const tube = new T.CylinderGeometry(0.5, 0.5, 1, 4, 1, true)
type XYZ = [number, number, number]
type Ring = [number, number, number, number, number?, number?]

// A short stack of elliptical cross sections. Use a fresh vertex ring at fabric
// seams so adjacent bands of colour never bleed into each other.
function stack(a: Art, colour: number | number[], rings: Ring[], n = 8, close = false) {
  const g = new T.BufferGeometry(),
    p: number[] = [],
    index: number[] = [],
    c: number[] = []
  let last = -1,
    base = 0
  const row = ([x, y, z, rx, rz = rx, pitch = 0]: Ring, col: number) => {
    const hue = new T.Color(col)
    for (let j = 0; j < n; j++) {
      const d = (2 * Math.PI * j) / n
      p.push(
        x + rx * Math.cos(d) * Math.cos(pitch),
        y + rx * Math.cos(d) * Math.sin(pitch),
        z + rz * Math.sin(d),
      )
      c.push(hue.r, hue.g, hue.b)
    }
  }
  for (let i = 1; i < rings.length; i++) {
    const tone = typeof colour === 'number' ? colour : colour[i - 1]
    if (tone !== last) {
      base = p.length / 3
      row(rings[i - 1], tone)
      last = tone
    }
    row(rings[i], tone)
    for (let j = 0; j < n; j++) {
      const v = base + j,
        w = base + ((j + 1) % n)
      index.push(v, v + n, w, w, v + n, w + n)
    }
    base += n
  }
  if (close) for (let j = 1; j < n - 1; j++) index.push(0, j, j + 1, base, base + j + 1, base + j)
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(c, 3))
  g.setIndex(index)
  g.computeVertexNormals()
  a.add(g, 0xffffff, 0, 0, 0)
}
function stroke(a: Art, colour: number, p: XYZ, q: XYZ, width: number) {
  const v = new T.Vector3(...q).sub(new T.Vector3(...p)),
    d = v.length()
  const rot = new T.Euler().setFromQuaternion(
    new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), v.normalize()),
    'YXZ',
  )
  a.add(
    tube,
    colour,
    (p[0] + q[0]) / 2,
    (p[1] + q[1]) / 2,
    (p[2] + q[2]) / 2,
    width,
    d,
    width,
    rot.y,
    rot.z,
    rot.x,
  )
}

function portrait(s: number, swing: number) {
  const a = new Art(),
    [skin, hair] = outfits[s]
  stack(
    a,
    skin,
    [
      [0.02, -0.117, 0, 0.041, 0.046],
      [0.014, -0.098, 0, 0.075, 0.081],
      [0.006, -0.051, 0, 0.104, 0.115],
      [0, 0.022, 0, 0.116, 0.128],
      [-0.009, 0.078, 0, 0.094, 0.109],
      [-0.005, 0.111, 0, 0.058, 0.074],
    ],
    12,
    true,
  )
  const glasses = s === 0 || s === 1
  for (const sign of [-1, 1]) {
    a.add(dot, skin, -0.004, -0.023, 0.12 * sign, 0.053, 0.062, 0.039)
    a.add(dot, dye, 0.105, -0.017, 0.046 * sign, 0.024, 0.039, 0.029)
    a.box(hair, 0.106, 0.011, 0.045 * sign, 0.011, 0.008, 0.036, -0.37 * sign, 0, -0.09 * sign)
    if (glasses) {
      const frame = new T.TorusGeometry(0.033, 0.004, 3, 8).rotateY(Math.PI / 2)
      a.add(frame, dye, 0.113, -0.016, 0.041 * sign, 1, 1, 1, -0.23 * sign)
      if (s === 1) a.add(dot, ink, 0.112, -0.016, 0.041 * sign, 0.026, 0.065, 0.07, -0.23 * sign)
      stroke(a, dye, [0.104, -0.014, 0.073 * sign], [0, -0.014, 0.127 * sign], 0.009)
    }
    if (s === 0 || s === 4) a.add(dot, gold, 0.005, -0.049, 0.126 * sign, 0.019, 0.023, 0.018)
  }
  if (glasses) a.box(dye, 0.121, -0.015, 0, 0.008, 0.006, 0.022)
  a.add(dot, skin, 0.106, -0.039, 0, 0.04, 0.036, 0.032)
  for (const sign of [-1, 1]) stroke(a, 0x7b3731, [0.105, -0.073, 0], [0.107, -0.063, 0.025 * sign], 0.012)
  if (s === 3) a.add(pebble, hair, 0.103, -0.053, 0, 0.017, 0.026, 0.073)
  if (s === 2) {
    // Folded scarf with a contrasting edge and a small brooch.
    stack(
      a,
      hair,
      [
        [-0.064, -0.138, 0, 0.1, 0.14],
        [-0.051, -0.058, 0, 0.092, 0.146],
        [-0.043, 0.052, 0, 0.123, 0.138],
        [0, 0.102, 0, 0.091, 0.105],
        [0, 0.14, 0, 0.032, 0.044],
      ],
      10,
      true,
    )
    stack(
      a,
      [rose, hair, hair],
      [
        [0, -0.211, 0, 0.136, 0.158],
        [0, -0.198, 0, 0.135, 0.155],
        [0, -0.156, 0, 0.127, 0.144],
        [-0.022, -0.118, 0, 0.098, 0.13],
      ],
      10,
      true,
    )
    for (const sign of [-1, 1])
      a.add(pebble, hair, 0.041, -0.038, 0.112 * sign, 0.084, 0.233, 0.065, 0, 0.36, sign * 0.12)
    a.add(dot, gold, 0.116, -0.182, 0.065, 0.032)
  } else {
    const cap = s === 1
    stack(
      a,
      cap ? white : hair,
      [
        [-0.018, 0.038, 0, 0.129, 0.133],
        [-0.015, 0.083, 0, 0.111, 0.121],
        [-0.02, 0.122, 0, 0.069, 0.078],
        [-0.024, 0.136, 0, 0.021, 0.032],
      ],
      10,
      true,
    )
    if (!cap) {
      a.add(pebble, hair, -0.074, 0.003, 0, 0.133, 0.191, 0.23)
      const side = s === 5 ? 1 : -1
      a.add(pebble, hair, 0.068, 0.071, 0.044 * side, 0.095, 0.086, 0.155, -side * 0.36, 0.1, side * 0.23)
      if (s === 0) a.add(pebble, hair, -0.122, 0.069, 0, 0.128, 0.127, 0.128)
      if (s === 4) {
        a.add(pebble, rose, -0.126, 0.041, 0, 0.075)
        a.add(pebble, hair, -0.171, -0.007, 0.054 * swing, 0.092, 0.216, 0.118, 0, -0.51, 0.5 * swing)
        stack(
          a,
          0xffcc30,
          [
            [-0.008, 0.022, 0, 0.128, 0.14],
            [-0.008, 0.052, 0, 0.128, 0.14],
          ],
          10,
        )
      }
    } else {
      a.add(pebble, gold, 0.107, 0.038, 0, 0.202, 0.031, 0.193)
      a.add(dot, royal, 0.097, 0.076, 0, 0.025, 0.04, 0.045)
    }
  }
  return a.geo()
}

function groceries(a: Art, x: number, y: number, z: number) {
  // The woven tote hangs from its straps rather than tilting with the arm.
  for (const d of [-1, 1]) stroke(a, 0x0d6264, [x, y, z], [x + d * 0.064, y - 0.083, z], 0.015)
  stack(
    a,
    [0x006c68, mint, cream, mint],
    [
      [x, y - 0.23, z, 0.088, 0.052],
      [x, y - 0.207, z, 0.091, 0.055],
      [x, y - 0.16, z, 0.098, 0.059],
      [x, y - 0.141, z, 0.1, 0.06],
      [x, y - 0.08, z, 0.105, 0.064],
    ],
    8,
    true,
  )
  for (let j = 0; j < 3; j++)
    a.add(
      dot,
      [0x85c934, 0x218146, 0x40ad45][j],
      x - 0.054 + j * 0.023,
      y - 0.061,
      z + 0.02,
      0.052,
      0.112,
      0.044,
      0,
      0.49 - 0.34 * j,
    )
  a.add(dot, 0xff872e, x + 0.048, y - 0.086, z, 0.092)
}

function parasol(a: Art, x: number, y: number, z: number, fabric: number) {
  const h = 1.071 + (y - 0.565) * 0.72
  stroke(a, ink, [x, y - 0.059, z], [x, h + 0.141, z], 0.014)
  a.add(dot, gold, x, h + 0.141, z, 0.037, 0.068, 0.037)
  const p: number[] = [],
    c: number[] = []
  const arc = (theta: number, r: number, b: number) => [
    x + r * Math.cos(theta),
    h + b,
    z + r * Math.sin(theta),
  ]
  for (let i = 0; i < 10; i++) {
    const u = (i * Math.PI) / 5,
      v = u + Math.PI / 5
    const O = arc(0, 0, 0.144),
      A = arc(u, 0.233, 0.092),
      B = arc(v, 0.233, 0.092)
    const P = arc(u, 0.362, 0),
      Q = arc(v, 0.362, 0),
      M = arc((u + v) / 2, 0.347, -0.038)
    p.push(...O, ...B, ...A, ...A, ...B, ...P, ...P, ...B, ...Q, ...P, ...Q, ...M)
    const tint = new T.Color(i % 2 ? fabric : cream)
    for (let j = 0; j < 12; j++) c.push(tint.r, tint.g, tint.b)
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(c, 3))
  g.computeVertexNormals()
  a.add(g, 0xffffff, 0, 0, 0)
}

export function walker(style: number, phase: number, waiting = false, riding = false, lunch = false, order?: Gesture): T.BufferGeometry {
  const s = style,
    a = new Art(),
    [skin, , shirt, pants, shoe] = outfits[s]
  const running = s === 1 || s === 4,
    stocky = s === 0 || s === 3,
    skirt = s === 2
  const t = waiting ? 0.09 : Math.sin(phase),
    lift = waiting ? 0 : Math.cos(phase),
    width = stocky ? 0.145 : 0.124
  const bob = (1 - t * t) * (running ? 0.032 : 0.016),
    hx = running && !waiting ? 0.068 : 0.016
  const hip = 0.412 + bob,
    sy = 0.68 + bob
  const legs: Fit['legs'] = []
  let hand: XYZ = [0, 0, 0]
  for (const sign of [-1, 1]) {
    const forward = t * sign,
      step = Math.max(0, lift * sign)
    const z = sign * 0.061
    const ankleX = riding
      ? 0.038 + 0.171 * forward
      : forward * (running ? 0.202 : skirt ? 0.103 : 0.152) - (running ? 0.071 * step : 0)
    const ankleY = riding ? 0.102 + 0.054 * step : 0.053 + step * (running ? 0.137 : 0.055)
    // Inverse kinematics keeps the stance foot on the road as the pelvis bobs.
    const span = Math.hypot(ankleX, hip - ankleY)
    const bend = Math.sqrt(Math.max(0.0001, (running ? 0.211 : 0.197) ** 2 - span * span * 0.25)) / span
    const kx = ankleX * 0.5 + (hip - ankleY) * bend * (skirt ? 0.29 : 1),
      ky = (hip + ankleY) * 0.5 + ankleX * bend
    const shin = Math.atan2(ankleX - kx, ky - ankleY),
      thigh = Math.atan2(kx, hip - ky),
      joint = (thigh + shin) / 2
    legs.push({ z, kx, ky, ax: ankleX, ay: ankleY })
    const shorts = s === 1 || s === 3,
      sock = s === 1 || s === 4
    stack(
      a,
      [sock ? white : shorts ? skin : pants, shorts ? skin : pants, shorts ? skin : pants, pants],
      [
        [ankleX, ankleY - 0.007, z, 0.037, 0.038, shin * 0.6],
        [ankleX * 0.64 + kx * 0.36, ankleY * 0.64 + ky * 0.36, z, 0.043, 0.04, shin],
        [kx, ky, z, 0.054, 0.046, joint],
        [kx * 0.63, ky * 0.63 + hip * 0.37, z, 0.056, 0.052, thigh * 0.9],
        [0, hip + 0.014, z, 0.066, 0.057, thigh * 0.45],
      ],
      7,
    )
    const sole = running ? white : shoe
    stack(
      a,
      [sole, shoe, shoe],
      [
        [ankleX + 0.026, ankleY - 0.053, z, 0.081, 0.044],
        [ankleX + 0.027, ankleY - 0.033, z, 0.084, 0.046],
        [ankleX + 0.025, ankleY - 0.013, z, 0.08, 0.043],
        [ankleX, ankleY + 0.01, z, 0.05, 0.04],
      ],
      7,
      true,
    )
    const bag = s === 0 && sign === 1,
      shade = skirt && sign === -1,
      cup = s === 3 && sign === -1
    const ax = hx - forward * (running ? 0.065 : 0.014),
      az = (width - 0.003) * sign
    const wave = riding && !shade && !bag && !cup
    // Free palm above the head, then elbows down to catch balance.
    // The other arm counterbalances unless it already holds something.
    const raise = running || s === 5 ? forward : t
    const swing = Math.sin(phase * 2 + sign * 0.38)
    const gesture = order && sign === (s === 3 ? 1 : -1) ? order : undefined
    const upper = wave
      ? 1.72 + 0.98 * raise
      : shade
        ? 0.16
        : bag
          ? -0.21
          : cup
            ? -0.22
            : -forward * (running ? 0.88 : 0.54) - 0.13 + (gesture?.reach ?? 0) * 1.92
    const lower = wave
      ? 2.18 + 0.94 * raise + 0.36 * swing
      : shade
        ? 1.78
        : bag
          ? 0.32
          : cup
            ? 1.16
            : upper + (running ? 1.46 : 0.33) + (gesture?.raise ?? 0) * 0.93
    const ex = ax + 0.145 * Math.sin(upper),
      ey = sy - 0.145 * Math.cos(upper),
      ez = az + (wave ? 0.116 - 0.026 * raise : 0.034) * sign
    const wx = ex + 0.136 * Math.sin(lower),
      wy = ey - 0.136 * Math.cos(lower),
      wz = ez + (wave ? 0.055 + 0.081 * swing : 0.02) * sign
    // An upraised arm has no vertical section to loft. Turn the
    // sleeve all the way around the shoulder and cap both ends.
    const elbow: XYZ = [ex, ey, ez]
    if (wave) {
      const cloth = running ? skin : shirt
      stroke(a, cloth, [ax, sy, az], elbow, 0.093)
      a.add(pebble, cloth, ax, sy, az, 0.096)
      a.add(pebble, cloth, ex, ey, ez, 0.087)
    } else
      stack(
        a,
        running ? skin : shirt,
        [
          [ex, ey - 0.018, ez, 0.035],
          [ax * 0.48 + ex * 0.52, sy * 0.48 + ey * 0.52, (az + ez) * 0.5, 0.047],
          [ax, sy, az, 0.049],
          [ax, sy + 0.029, az, 0.026],
        ],
        7,
        true,
      )
    const v: XYZ = [wx, wy, wz]
    if (sign === 1) hand = v
    stroke(a, skirt ? shirt : skin, elbow, v, 0.072)
    a.add(pebble, skirt ? shirt : skin, ex, ey, ez, 0.073)
    if (wave) {
      a.add(pebble, skin, ...v, 0.081, 0.123, 0.098, 0, lower)
      a.add(dot, skin, wx + 0.041, wy, wz - sign * 0.019, 0.054, 0.064, 0.05)
    } else a.add(pebble, skin, ...v, 0.071, 0.086, 0.068)
    if (bag) groceries(a, ...v)
    if (shade) parasol(a, ...v, lunch ? shirt : 0xffb125)
    if (lunch && sign === 1 && !bag && !running) lunchBag(a, ...v, s === 3)
    if (running && sign === 1)
      a.box(ink, wx * 0.81 + ex * 0.19, wy * 0.81 + ey * 0.19, wz, 0.067, 0.035, 0.072, 0, lower)
    if (cup) {
      for (const d of [-1, 1]) stroke(a, rose, v, [wx + 0.039 * d, wy - 0.06, wz], 0.009)
      stack(
        a,
        [0xad6940, cream, rose],
        [
          [wx, wy - 0.153, wz, 0.033],
          [wx, wy - 0.098, wz, 0.04],
          [wx, wy - 0.07, wz, 0.042],
          [wx, wy - 0.056, wz, 0.046],
        ],
        7,
        true,
      )
    }
  }
  const trunk = stocky ? 0.111 : 0.092
  if (skirt)
    stack(
      a,
      [pants, shirt, pants],
      [
        [0, 0.186 + bob, 0, 0.16, 0.19],
        [0, 0.213 + bob, 0, 0.159, 0.188],
        [0, hip, 0, 0.108, 0.144],
        [0, hip + 0.066, 0, 0.104, 0.141],
      ],
      10,
      true,
    )
  if (s === 3)
    stack(
      a,
      [shirt, royal, shirt, royal, shirt],
      [
        [0, hip - 0.018, 0, trunk, width],
        [hx * 0.21, hip + 0.065, 0, trunk + 0.011, width],
        [hx * 0.29, hip + 0.087, 0, trunk + 0.012, width],
        [hx * 0.68, sy - 0.086, 0, trunk + 0.01, width],
        [hx * 0.75, sy - 0.063, 0, trunk + 0.009, width],
        [hx, sy + 0.042, 0, 0.094, width - 0.023],
      ],
      10,
      true,
    )
  else
    stack(
      a,
      [s === 4 ? pants : shirt, shirt, shirt, shirt],
      [
        [0, hip - 0.021, 0, trunk, width],
        [hx * 0.12, hip + 0.025, 0, trunk + 0.004, width + 0.004],
        [hx * 0.37, hip + 0.114, 0, trunk - 0.003, width - 0.004],
        [hx, sy - 0.002, 0, trunk + 0.006, width + 0.007],
        [hx, sy + 0.047, 0, 0.063, width - 0.025],
      ],
      10,
      true,
    )
  if (s === 0)
    for (let j = 0; j < 3; j++) {
      const x = 0.122 + j * 0.002,
        y = 0.478 + bob + j * 0.063
      a.add(dot, cream, x, y, 0, 0.021, 0.015, 0.015)
      for (const d of [-1, 1])
        a.add(dot, j % 2 ? 0xffb1ab : cream, x - 0.014, y + 0.021 * d, 0.072 * d, 0.025, 0.036, 0.039)
    }
  if (running) {
    for (const sign of [-1, 1])
      stroke(
        a,
        s === 1 ? white : gold,
        [hx + 0.069, sy + 0.006, 0.079 * sign],
        [hx + 0.081, sy - 0.059, 0],
        0.022,
      )
    if (s === 1) {
      a.box(white, hx + 0.069, sy - 0.094, 0, 0.019, 0.069, 0.099, 0, -0.298)
      for (const shift of [-0.026, 0, 0.026])
        a.box(royal, hx + 0.08, sy - 0.094, shift, 0.005, 0.039, 0.014, 0, -0.298)
    }
  }
  if (s === 5) {
    a.box(ink, -0.117, 0.554 + bob, 0, 0.101, 0.25, 0.203)
    a.box(royal, -0.161, 0.515 + bob, 0, 0.059, 0.127, 0.188)
    a.box(gold, -0.191, 0.539 + bob, 0, 0.005, 0.013, 0.156)
    for (const d of [-1, 1]) {
      a.box(ink, 0.08, sy - 0.058, d * 0.088, 0.04, 0.191, 0.032, 0, 0.083, -0.11 * d)
      a.box(ink, 0.014, sy + 0.027, 0.084 * d, 0.164, 0.036, 0.038)
      stroke(a, royal, [0.068, sy + 0.042, d * 0.07], [0.116, sy - 0.113, 0], 0.012)
    }
    a.box(white, 0.114, sy - 0.13, 0, 0.014, 0.072, 0.057)
    a.box(royal, 0.122, sy - 0.135, 0, 0.003, 0.019, 0.031)
  }
  stack(
    a,
    skin,
    [
      [hx, sy + 0.011, 0, 0.056],
      [hx, sy + 0.103, 0, 0.057],
    ],
    7,
  )
  a.add(
    portrait(s, t),
    0xffffff,
    hx + 0.013,
    0.852 + bob,
    0,
    1,
    1,
    1,
    (running ? 0.085 * t : 0.19 * t) + (order?.look ?? 0),
    (running ? -0.078 : 0.01) + (order?.pitch ?? 0),
    0.04 * lift,
  )
  const g = a.geo()
  g.userData.fit = { style, hx, hip, sy, width, trunk, legs, hand, riding, busy: lunch || s === 0 } satisfies Fit
  return g
}
