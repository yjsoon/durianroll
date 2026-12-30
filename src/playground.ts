import * as T from 'three'
import { cream, gold, red, ink, white, teal, gem, cone } from './art'
import { Body, side, type P } from './coachwork'

// Lengths in metres. Keep the on-screen items and their album models in
// the same scale. A hollow net gives less growth than a solid bench.
export const outside = [
  ['Drinking fountain', 1.1, 'Water break!'],
  ['Barbecue pit', 1.38, 'Who booked the pit?'],
  ['Playground slide', 3.3, 'One more time!'],
  ['Air walker', 2.04, 'Uncle, your turn!'],
  ['Picnic table', 2.55, 'Chope the whole table!'],
  ['Basketball hoop', 3.95, 'Three points, can!'],
  ['Car park sign', 2.75, 'Park here can?'],
  ['Park map', 2.22, 'You are here.'],
  ['Basketball', 0.245, 'One bounce and in!'],
  ['Shuttlecock', 0.083, 'Your serve!'],
  ['Spring rider', 1.4, 'Boing!'],
  ['Park pavilion', 3.66, 'Rain coming, faster!'],
  ['Football', 0.22, 'Goal lah!'],
  ['Water bottle', 0.277, 'Lim kopi later.'],
  ['Goalposts', 7.32, 'Move the goalposts!'],
  ['Tennis net', 12.8, 'Game, set, match!'],
  ['Badminton net', 6.12, 'Doubles anyone?'],
] as const

const leaf = 0x298369,
  blue = 0x0875b8,
  marine = 0x07518e,
  signal = 0xff6835,
  peach = 0xf6ad6b,
  steel = 0xb9cdd0,
  silver = 0x79919c,
  dark = 0x3e565c,
  rubber = 0x233741,
  warm = 0xcc7540
const half = [-1, 1]
const rim = new T.TorusGeometry(0.223, 0.018, 5, 23)
const bolt = new T.OctahedronGeometry(0.5)
const ball = new T.SphereGeometry(0.5, 12, 10)
const cork = new T.SphereGeometry(0.5, 8, 6)
const circle = new T.TorusGeometry(0.5, 0.016, 3, 24)
const helical = new T.CatmullRomCurve3(
  Array.from(
    { length: 46 },
    (_, i) => new T.Vector3(0.121 * Math.cos(i * 0.614), 0.099 + i * 0.0075, 0.121 * Math.sin(i * 0.614)),
  ),
)
const spring = new T.TubeGeometry(helical, 44, 0.031, 5, false)
const cap = new T.CylinderGeometry(0.12, 0.15, 0.12, 8)
const flare = new T.CylinderGeometry(0.032, 0.011, 0.056, 12, 1, true)
const recycle = new T.CylinderGeometry(0.5, 0.445, 1, 4)
const cache = new Map<number, T.BufferGeometry>()

function bin(a: Body, simple: boolean) {
  // Four caster wheels, a tapered blue body, yellow lid and wheeled
  // handles. Two decals face the approach with simple sorting icons.
  a.add(recycle, blue, 0, 0.548, 0, 1.36, 0.772, 1.066, 0.7854)
  a.box(marine, 0, 0.922, 0, 1.088, 0.098, 0.838)
  a.box(0xffc624, 0, 1.017, 0, 1.067, 0.1, 0.819)
  a.box(marine, 0, 1.077, -0.29, 0.94, 0.068, 0.115)
  if (simple) {
    a.box(dark, 0, 0.082, 0, 0.781, 0.164, 0.589)
    return
  }
  for (const s of half) {
    a.box(0xf69c20, 0, 1.021, s * 0.402, 0.48, 0.091, 0.028)
    a.box(ink, 0, 1.034, s * 0.416, 0.387, 0.039, 0.012)
    a.box(marine, s * 0.502, 0.852, 0, 0.096, 0.092, 0.6)
    a.box(steel, s * 0.557, 0.846, 0, 0.028, 0.034, 0.48)
    for (const t of half) {
      a.box(silver, 0.363 * s, 0.141, 0.252 * t, 0.084, 0.107, 0.063)
      a.cyl(ink, 0.362 * s, 0.078, 0.252 * t, 0.151, 0.072, 0.151, Math.PI / 2)
      a.cyl(steel, 0.362 * s, 0.078, 0.252 * t, 0.061, 0.082, 0.061, Math.PI / 2)
    }
    const f = side(s, 0.379)
    a.rect(f, cream, 0, 0.617, 0.696, 0.404, 0.001)
    a.rect(f, marine, 0, 0.752, 0.65, 0.093, 0.005)
    a.text((x, y, e) => f(s * x, y, e), white, 'RECYCLE', 0, 0.753, 0.534, 0.065, 0.009)
    for (let i = 0; i < 4; i++) {
      const u = (i - 1.5) * 0.157
      const c = [leaf, blue, warm, teal][i]
      a.rect(f, c, u, 0.568, 0.097, 0.136, 0.009)
      if (i === 0 || i === 3) a.rect(f, c, u, 0.654, 0.044, 0.044, 0.009)
      a.rect(f, cream, u, 0.558, 0.076, 0.04, 0.012)
    }
  }
}

function water(a: Body, simple: boolean) {
  a.box(teal, 0, 0.446, 0, 0.321, 0.892, 0.353)
  a.box(steel, 0, 0.877, 0.052, 0.474, 0.126, 0.48)
  a.box(ink, 0, 0.938, 0.083, 0.339, 0.022, 0.33)
  a.box(steel, 0, 1.005, -0.12, 0.395, 0.182, 0.093)
  a.box(silver, 0, 1.055, -0.075, 0.174, 0.061, 0.148)
  if (simple) return
  a.cyl(white, 0, 0.956, 0.077, 0.26, 0.019)
  a.cyl(dark, 0, 0.968, 0.077, 0.05, 0.012)
  a.box(blue, 0.084, 0.73, 0.181, 0.103, 0.057, 0.017)
  a.box(silver, 0, 0.047, 0, 0.432, 0.094, 0.415)
  for (let j = 0; j < 5; j++) a.box(ink, 0, 0.171 + 0.032 * j, 0.177, 0.211, 0.012, 0.011)
  a.box(steel, 0, 1.018, 0.014, 0.076, 0.037, 0.079)
  for (let i = 0; i < 7; i++)
    a.add(gem, 0x83e8fa, 0, 1.016 + 0.046 * Math.sin(i * 0.52) - 0.002 * i * i, 0.056 + i * 0.017, 0.017)
}

function bbq(a: Body, simple: boolean) {
  a.box(0xb4b2aa, 0, 0.4, 0, 1.21, 0.8, 0.684)
  a.box(0xdc8c66, 0, 0.741, 0, 1.38, 0.124, 0.798)
  a.box(ink, 0, 0.825, -0.05, 1.091, 0.078, 0.56)
  a.box(0xe5cbb6, 0, 0.94, -0.35, 1.38, 0.301, 0.105)
  a.box(ink, 0, 0.387, 0.346, 0.82, 0.455, 0.034)
  for (const t of half) a.box(0xeab296, t * 0.63, 0.922, 0, 0.115, 0.278, 0.791)
  if (simple) return
  a.box(warm, 0, 0.184, 0.363, 0.81, 0.042, 0.049)
  for (let i = 0; i < 12; i++) {
    a.add(
      gem,
      i % 3 ? 0x48535b : 0xff674e,
      ((i % 6) - 2.5) * 0.178,
      0.871,
      Math.floor(i / 6) * 0.22 - 0.11,
      0.15,
      0.068,
      0.147,
    )
  }
  for (let i = -7; i <= 7; i++) a.box(silver, i * 0.074, 0.92, -0.063, 0.019, 0.021, 0.535)
  for (let i = 0; i < 5; i++) {
    const d = i * 0.11 - 0.29
    a.box(peach, d, 0.953, 0.014, 0.019, 0.019, 0.53)
    for (let j = 0; j < 3; j++)
      a.add(gem, j % 2 ? gold : 0xc7743b, d, 0.964, -0.16 + 0.102 * j, 0.084, 0.068, 0.105)
  }
}

// Recessed treads feed a smooth steel chute. The other end is an open
// stair. Physical contact uses six progressively higher climbable steps.
function slide(a: Body, simple: boolean, roof = true) {
  const post = 0x008988
  for (const s of half)
    for (const z of half) {
      const x = -0.363 + 0.35 * s,
        v = 0.422 * z
      a.box(post, x, 1.036, v, 0.083, 2.072, 0.083)
      if (!simple) a.add(gem, gold, x, 2.101, v, 0.147)
    }
  a.box(red, -0.36, 1.179, 0, 0.846, 0.097, 1.01)
  a.box(steel, 0.793, 0.671, 0, 1.873, 0.079, 0.677, 0, -0.611)
  a.box(signal, 1.522, 0.163, 0, 0.258, 0.071, 0.76)
  for (const s of half) {
    a.box(gold, 0.808, 0.737, s * 0.348, 1.89, 0.196, 0.072, 0, -0.611)
    a.box(gold, 1.508, 0.211, s * 0.348, 0.247, 0.12, 0.078)
    a.box(teal, -1.174, 0.648, s * 0.399, 1.391, 0.092, 0.078, 0, 0.943)
    a.box(blue, -0.36, 1.555, s * 0.439, 0.646, 0.541, 0.074)
    if (!simple) {
      a.box(cream, -0.36, 1.601, s * 0.484, 0.457, 0.142, 0.025)
      for (const t of [-1, 0, 1]) a.add(gem, signal, -0.36 + 0.152 * t, 1.601, s * 0.505, 0.082)
      a.box(signal, -1.175, 1.156, 0.42 * s, 1.348, 0.084, 0.074, 0, 0.948)
      a.box(signal, -1.538, 0.472, s * 0.42, 0.066, 0.44, 0.071)
    }
  }
  for (let j = 0; j < 6; j++)
    a.box(j % 2 ? 0xf1c040 : 0xe65e43, -1.518 + j * 0.138, 0.163 + 0.182 * j, 0, 0.177, 0.065, 0.798)
  if (roof) slideRoof(a)
}
function slideRoof(a: Body) {
  a.add(cone, 0xe85342, -0.36, 2.28, 0, 1.584, 0.61, 1.577, Math.PI / 8)
  a.add(gem, gold, -0.36, 2.61, 0, 0.157)
}

// Keep the canopy and railings in distinct batches near the player.
// Leave the distant models and collectible thumbnails in one piece.
export function slideSection(roof: boolean) {
  const key = roof ? 472 : 372
  const cached = cache.get(key)
  if (cached) return cached
  const a = new Body()
  if (roof) slideRoof(a)
  else slide(a, false, false)
  const scale = 1 / outside[2][1]
  const geo = a.geo().scale(scale, scale, scale)
  cache.set(key, geo)
  return geo
}
function exercise(a: Body, simple: boolean) {
  for (const d of half) {
    const x = d * 0.832
    a.box(0x23938d, x, 0.671, 0, 0.135, 1.342, 0.146)
    a.box(ink, x, 0.062, 0, 0.338, 0.124, 0.31)
    a.cyl(steel, x, 1.005, 0, 0.191, 0.317, 0.191, Math.PI / 2)
    a.box(gold, d * 0.63, 0.631, 0, 0.08, 0.944, 0.087, 0, d * -0.34)
    a.box(0xf0a626, d * 0.292, 0.222, 0, 0.453, 0.092, 0.129)
    a.box(ink, d * 0.272, 0.278, 0, 0.314, 0.07, 0.562)
    if (!simple) {
      a.add(gem, gold, x, 1.345, 0, 0.177)
      for (let j = -2; j <= 2; j++) a.box(steel, d * 0.27, 0.316, 0.084 * j, 0.21, 0.017, 0.025)
      a.tube([x, 1.174, 0], [x, 1.26, -0.417], 0.041, gold)
      a.box(white, x, 0.794, 0.077, 0.101, 0.203, 0.018)
      for (let j = 0; j < 3; j++) a.box(teal, x, 0.831 - 0.031 * j, 0.088, 0.07, 0.012, 0.006)
    }
  }
  a.tube([-0.85, 1.267, -0.417], [0.85, 1.267, -0.417], 0.048, gold, 8, true)
  if (!simple) a.tube([-0.35, 1.267, -0.417], [0.35, 1.267, -0.417], 0.051, dark)
}

function table(a: Body, simple: boolean) {
  for (let i = -2; i <= 2; i++) a.box(i % 2 ? warm : 0xd79259, 0, 0.808, i * 0.152, 2.546, 0.097, 0.143)
  for (const s of half) {
    a.box(leaf, s * 0.806, 0.335, 0, 0.153, 0.175, 1.59)
    for (const t of half) {
      a.box(leaf, s * 0.806, 0.414, t * 0.392, 0.133, 0.962, 0.098, 0, 0, 0.57 * t)
      if (!simple) a.add(bolt, cream, s * 0.88, 0.328, 0.609 * t, 0.063)
    }
    a.box(peach, 0, 0.449, s * 0.684, 2.51, 0.096, 0.329)
    if (!simple) a.box(warm, 0, 0.489, s * 0.693, 2.53, 0.022, 0.041)
  }
}

function hoop(a: Body, simple: boolean) {
  a.box(0x238274, 0, 1.545, -0.609, 0.194, 3.09, 0.19)
  a.box(0x2870a7, 0, 0.938, -0.603, 0.305, 1.875, 0.321)
  a.box(white, 0, 3.389, 0.202, 1.818, 1.09, 0.076)
  a.box(0x4c94bf, 0, 3.389, 0.201, 1.853, 1.122, 0.064)
  a.box(teal, 0, 3, -0.207, 0.148, 0.178, 0.828)
  a.box(red, 0, 3.06, 0.306, 0.212, 0.08, 0.163)
  if (simple) {
    a.box(signal, 0, 3.05, 0.54, 0.447, 0.038, 0.439)
    a.add(gem, cream, 0, 2.87, 0.535, 0.304, 0.32, 0.308)
    return
  }
  for (const s of half) {
    a.tube([0, 2.17, -0.6], [s * 0.49, 3.175, 0.148], 0.049, teal)
    a.box(red, 0, 3.25 + s * 0.207, 0.243, 0.625, 0.035, 0.018)
    a.box(red, s * 0.292, 3.25, 0.243, 0.033, 0.448, 0.018)
  }
  a.add(rim, signal, 0, 3.05, 0.56, 1, 1, 1, 0, 0, Math.PI / 2)
  const net = (i: number, y: number, r: number): P => [
    Math.sin((Math.PI * i) / 6) * r,
    y,
    0.56 + Math.cos((Math.PI * i) / 6) * r,
  ]
  for (let i = 0; i < 12; i++) {
    for (const s of half) a.tube(net(i, 3.041, 0.213), net(i + s, 2.664, 0.132), 0.0065, cream, 4)
    a.tube(net(i, 2.665, 0.135), net(i + 1, 2.665, 0.135), 0.009, white, 4)
  }
}

export const parkBlue = 0x025297
function parking(a: Body, simple: boolean, plate?: string) {
  a.box(dark, 0, 0.985, 0, 0.092, 1.97, 0.094)
  a.box(silver, 0, 0.963, 0, 0.078, 1.796, 0.123)
  a.box(cream, 0, 2.19, 0, 1.296, 1.119, 0.069)
  a.box(parkBlue, 0, 2.19, 0, 1.229, 1.058, 0.078)
  for (const s of half) {
    a.box(cream, 0, 2.031, s * 0.042, 1.167, 0.022, 0.011)
    const f = side(s, 0.049)
    a.text((x, y, e) => f(s * x, y, e), white, 'P', 0, 2.38, 0.59, 0.53)
    if (plate)
      a.text((x, y, e) => f(s * x, y, e), white, plate, 0, 1.84, Math.min(1.062, plate.length * 0.219), 0.212)
  }
  if (!simple) {
    a.cyl(silver, 0, 0.087, 0, 0.295, 0.174)
    for (const y of [0.254, 0.395]) a.box(gold, 0, y, 0, 0.111, 0.071, 0.134)
  }
}
// Keep the collected number plate on the husk without caching thousands
// of unique signs. The sticker owns and disposes of this geometry.
export function parkingSouvenir(code: string) {
  const a = new Body()
  parking(a, false, code)
  const unit = 1 / outside[6][1]
  return a.geo().scale(unit, unit, unit)
}
function waymap(a: Body, simple: boolean) {
  for (const s of half) {
    a.box(leaf, s * 0.609, 1.069, 0, 0.117, 2.138, 0.113)
    a.box(silver, s * 0.609, 0.082, 0, 0.176, 0.164, 0.212)
  }
  a.box(cream, 0, 1.444, 0, 1.18, 1.21, 0.085)
  a.box(leaf, 0, 2.047, 0, 1.329, 0.296, 0.122)
  a.box(0x98cb73, 0, 1.452, 0, 1.033, 0.772, 0.094)
  if (simple) return
  for (const s of half) {
    const f = side(s, 0.051)
    a.text((x, y, e) => f(s * x, y, e), white, 'PARK MAP', 0, 2.052, 1.058, 0.15, 0.018)
    a.rect(f, 0x54b7ce, -0.18, 1.427, 0.351, 0.387, 0.009)
    const pts = [
      [-0.466, 1.782],
      [-0.121, 1.776],
      [0.186, 1.633],
      [0.137, 1.237],
      [-0.021, 1.121],
      [0.409, 1.113],
    ]
    for (let i = 1; i < pts.length; i++)
      a.stroke(f, white, pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1], 0.049, 0.018)
    a.rect(f, red, 0.193, 1.597, 0.113, 0.126, 0.024)
    a.rect(f, ink, -0.343, 0.964, 0.331, 0.041, 0.024)
    a.rect(f, teal, 0.146, 0.964, 0.438, 0.041, 0.024)
  }
  a.box(0x195e49, 0, 2.181, 0, 1.386, 0.076, 0.315)
}

function balls(a: Body, k: number, simple: boolean) {
  const r = k === 78 ? 0.1225 : 0.11
  a.add(simple ? gem : ball, k === 78 ? 0xfb782a : cream, 0, r, 0, 2 * r)
  if (simple) return
  if (k === 78) {
    for (const h of [0, 1.571]) a.add(circle, 0x83392e, 0, r, 0, 0.245, 0.245, 0.245, h)
    for (const s of half) a.add(circle, 0x83392e, 0, r * (1 + 0.605 * s), 0, 0.193, 0.193, 0.193, 0, 0, 1.571)
  } else {
    for (let j = 0; j < 9; j++) {
      const h = 2.391 * j,
        theta = Math.acos(1 - ((j + 0.5) * 2) / 9),
        m = Math.sin(theta)
      a.add(gem, ink, Math.cos(h) * m * 0.093, 0.11 + 0.093 * Math.cos(theta), Math.sin(h) * m * 0.093, 0.075)
    }
  }
}

function shuttle(a: Body, simple: boolean) {
  a.add(cork, cream, 0, 0.0126, 0, 0.025)
  a.add(flare, white, 0, 0.052, 0)
  a.cyl(0x008961, 0, 0.025, 0, 0.03, 0.006)
  if (simple) return
  for (let j = 0; j < 12; j++) {
    const phi = (j * Math.PI) / 6
    a.tube(
      [0.014 * Math.sin(phi), 0.028, 0.014 * Math.cos(phi)],
      [0.032 * Math.sin(phi + 0.128), 0.082, 0.032 * Math.cos(phi + 0.128)],
      0.0011,
      0xe9d986,
      3,
    )
  }
}

// A little green dinosaur on a steel spring.
function rocker(a: Body, simple: boolean) {
  a.cyl(ink, 0, 0.064, 0, 0.428, 0.128)
  if (simple) a.box(silver, 0, 0.282, 0, 0.224, 0.418, 0.262)
  else a.add(spring, 0x3163a4, 0, 0, 0)
  a.box(0xf6a338, 0, 0.498, 0, 0.891, 0.152, 0.498)
  a.box(red, 0, 0.588, 0, 0.516, 0.041, 0.388)
  for (const t of half) {
    const z = 0.225 * t
    a.add(gem, 0x62ac51, 0.032, 0.575, z, 1.194, 0.44, 0.169)
    a.add(gem, 0x79bd54, 0.392, 0.798, z, 0.525, 0.604, 0.194)
    a.add(gem, 0xb8d450, 0.477, 0.787, z, 0.474, 0.283, 0.194)
    if (simple) continue
    a.add(gem, cream, 0.399, 0.908, z * 1.376, 0.132)
    a.add(gem, ink, 0.422, 0.912, z * 1.545, 0.071)
    a.add(cone, signal, 0.227, 1.017, z, 0.187, 0.216, 0.16, 0, 0.33)
    a.add(cone, gold, 0.069, 0.822, z, 0.171, 0.238, 0.144, 0, 0.37)
    a.add(gem, 0x469c60, -0.483, 0.641, z, 0.419, 0.221, 0.176, 0, -0.457)
    a.box(0x327d59, -0.16, 0.398, z, 0.171, 0.14, 0.141)
    a.add(gem, gold, -0.039, 0.58, z * 1.39, 0.091)
  }
  a.tube([0.261, 0.826, -0.371], [0.261, 0.826, 0.371], 0.038, 0xff9732, 6, true)
  a.tube([0.143, 0.348, -0.373], [0.143, 0.348, 0.373], 0.035, ink, 6, true)
}

function shade(a: Body, simple: boolean) {
  a.box(0xc4cbb9, 0, 0.079, 0, 3.42, 0.158, 3.42)
  for (const j of half)
    for (const k of half) {
      a.box(teal, 1.322 * j, 1.279, 1.322 * k, 0.127, 2.46, 0.127)
      a.box(cream, 1.322 * j, 0.419, 1.322 * k, 0.226, 0.551, 0.226)
      if (!simple) a.box(0x56a389, 1.322 * j, 2.264, 1.322 * k, 0.266, 0.123, 0.266)
    }
  a.box(0x1c6859, 0, 2.421, 0, 3.652, 0.161, 3.652)
  const pyramid = new T.ConeGeometry(2.574, 0.91, 4)
  a.add(pyramid, 0x438870, 0, 2.93, 0, 1, 1, 1, Math.PI / 4)
  if (!simple) {
    for (const s of half) {
      a.box(cream, 0, 2.158, 1.322 * s, 2.58, 0.087, 0.129)
      a.box(cream, 1.322 * s, 2.158, 0, 0.129, 0.087, 2.58)
      for (const j of half) a.tube([0, 3.408, 0], [j * 1.82, 2.506, s * 1.82], 0.052, 0x2a7158)
    }
    a.add(gem, gold, 0, 3.423, 0, 0.224)
  }
  pyramid.dispose()
}

function goal(a: Body, simple: boolean) {
  for (const s of half) {
    const x = s * 3.592
    a.tube([x, 0, 0.65], [x, 2.436, 0.65], 0.061, white, 6)
    a.tube([x, 0.051, 0.65], [x, 0.051, -0.697], 0.044, steel)
    a.tube([x, 0.051, -0.697], [x, 2.42, 0.65], 0.036, steel)
  }
  a.tube([-3.65, 2.43, 0.65], [3.65, 2.43, 0.65], 0.063, white, 8, true)
  a.box(steel, 0, 0.049, -0.697, 7.23, 0.057, 0.065)
  if (simple) return
  for (let i = 0; i <= 27; i++) {
    const x = -3.52 + (i * 7.04) / 27
    a.tube([x, 0.05, -0.697], [x, 2.424, 0.65], 0.012, cream, 3)
  }
  for (let i = 1; i <= 8; i++) {
    const f = i / 9
    a.box(cream, 0, 0.05 + 2.37 * f, -0.697 + 1.346 * f, 7.2, 0.024, 0.024)
  }
}

function net(a: Body, k: number, simple: boolean) {
  const l = k === 85 ? 12.8 : 6.12,
    y = k === 85 ? 1.065 : 1.55
  for (const s of half) {
    a.box(teal, s * (l * 0.5 - 0.041), y / 2, 0, 0.082, y, 0.081)
    if (!simple) a.box(silver, s * (l * 0.5 - 0.063), 0.06, 0, 0.126, 0.12, 0.158)
  }
  a.box(white, 0, y, 0, l, 0.062, 0.057)
  const bottom = y - (k === 85 ? 0.928 : 0.73)
  a.box(ink, 0, bottom, 0, l, 0.032, 0.028)
  if (simple) return
  const count = Math.floor(l / 0.188)
  // Open weave keeps the player and court visible through a net.
  for (let i = 1; i < count; i++)
    a.rect(side(1, 0), rubber, l * (i / count - 0.5), (y + bottom) * 0.5, 0.013, y - bottom)
  for (let i = 1; i <= 6; i++) a.rect(side(1, 0.005), ink, 0, bottom + ((y - bottom) * i) / 7, l, 0.013)
}

export function yardModel(k: number, simple = false, exhibit = false) {
  const key = k + (simple ? 100 : 0) + (exhibit ? 200 : 0)
  const cached = cache.get(key)
  if (cached) return cached
  const a = new Body()
  switch (k) {
    case 32:
      bin(a, simple)
      break
    case 70:
      water(a, simple)
      break
    case 71:
      bbq(a, simple)
      break
    case 72:
      slide(a, simple)
      break
    case 73:
      exercise(a, simple)
      break
    case 74:
      table(a, simple)
      break
    case 75:
      hoop(a, simple)
      break
    case 76:
      parking(a, simple, exhibit ? 'A10' : undefined)
      break
    case 77:
      waymap(a, simple)
      break
    case 78:
    case 82:
      balls(a, k, simple)
      break
    case 79:
      shuttle(a, simple)
      break
    case 80:
      rocker(a, simple)
      break
    case 81:
      shade(a, simple)
      break
    case 83:
      a.cyl(0x6cc8e2, 0, 0.108, 0, 0.102, 0.216)
      a.add(cap, 0x69c5d2, 0, 0.22, 0, 0.343, 0.247, 0.343)
      a.cyl(blue, 0, 0.252, 0, 0.059, 0.048)
      a.cyl(cream, 0, 0.114, 0, 0.106, 0.084)
      if (!simple) for (const s of half) a.cyl(blue, 0, 0.114 + s * 0.024, 0, 0.108, 0.011)
      break
    case 84:
      goal(a, simple)
      break
    case 85:
    case 86:
      net(a, k, simple)
      break
    default:
      throw new Error('Unrecognised yard fixture ' + k)
  }
  const geometry = a.geo()
  const scale = 1 / (k === 32 ? 1.14 : outside[k - 70][1])
  geometry.scale(scale, scale, scale)
  cache.set(key, geometry)
  return geometry
}
