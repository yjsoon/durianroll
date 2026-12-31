import * as T from 'three'
import { cream, gold, red, ink, teal, white, gem } from './art'
import { Body, side, type Face, type P } from './coachwork'

// Keep the three sets contiguous. The full and small versions share
// silhouettes so collecting an item does not change its apparent size.
export const firstPavementItem = 120
export const pavementItems = [
  ['Five stones', 0.14, 'Catch all five!'],
  ['Chapteh', 0.15, 'One more kick!'],
  ['Rattan ball', 0.17, 'Takraw time!'],
  ['Transit card', 0.086, 'Tap out please!'],
  ['Folded umbrella', 0.34, 'Just in case!'],
  ['School backpack', 0.43, 'Got homework or not?'],
  ['Kopi bag', 0.19, 'Tie tight tight!'],
  ['Pandan waffle', 0.15, 'Extra kaya, please!'],
  ['Delivery bag', 0.61, 'Food’s here!'],
] as const
export const pavementItem = (k: number) =>
  k >= firstPavementItem && k < firstPavementItem + pavementItems.length

const blue = 0x237ac8,
  pink = 0xff4883,
  vanilla = 0xffdc8e
const { PI, sin, cos } = Math
const colours = [red, blue, gold, teal, pink]
const floor: Face = (x, y, e = 0) => [x, e, -y]

function stones(b: Body, far: boolean) {
  for (const [i, [x, z]] of [
    [-0.285, -0.2],
    [0.012, 0.04],
    [0.295, -0.156],
    [-0.25, 0.215],
    [0.263, 0.242],
  ].entries()) {
    // A square of batik folded into a tetrahedral beanbag.
    const az = i * 2.22,
      point = (j: number, r: number, h: number): P => [
        x + r * sin(az + (2 * PI * j) / 3),
        h,
        z + r * cos(az + (2 * PI * j) / 3),
      ]
    const bottom = [0, 1, 2].map((j) => point(j, 0.177, 0))
    const peak: P = [x, 0.246, z]
    b.face(colours[i], ...bottom)
    for (let j = 0; j < 3; j++) {
      b.face(colours[i], bottom[j], bottom[(j + 1) % 3], peak)
      if (!far) {
        const a = az + (PI * (2 * j + 1)) / 3
        b.add(gem, cream, x + 0.066 * sin(a), 0.077, z + 0.066 * cos(a), 0.069, 0.075, 0.045, a, 0, -0.34)
        b.tube(bottom[j], peak, 0.0065, vanilla, 3)
      }
    }
  }
}

function chapteh(b: Body, far: boolean) {
  if (far) {
    b.tube([0, 0, 0], [0, 0.123, 0], 0.23, ink, 7, true)
    b.tube([0, 0.123, 0], [0, 0.255, 0], 0.19, red, 7, true)
  } else {
    b.cyl(ink, 0, 0.042, 0, 0.475, 0.084)
    b.cyl(red, 0, 0.119, 0, 0.448, 0.075)
    b.cyl(gold, 0, 0.178, 0, 0.39, 0.054)
    b.cyl(ink, 0, 0.254, 0, 0.172, 0.101)
  }
  for (let i = 0; i < 5; i++) {
    const a = PI * 0.4 * i,
      height = i === 2 ? 1 : 0.818 - i * 0.027
    const feather = (u: number, v: number, y: number): P => [
      u * cos(a) + v * sin(a),
      y,
      v * cos(a) - u * sin(a),
    ]
    const stem = feather(0, 0.045, 0.25),
      tip = feather(0.05, 0.343, height)
    for (const sign of [-1, 1]) {
      const tint = colours[i]
      b.face(
        tint,
        stem,
        feather(sign * 0.114, 0.14, height * 0.69),
        feather(sign * 0.102, 0.223, height * 0.88),
        tip,
      )
    }
    if (!far) b.tube(stem, tip, 0.012, white, 4)
  }
}

// Six strips woven into a hollow ball. The strip alternates between
// over and under its neighbours instead of z-fighting at the crossings.
function takraw(b: Body, far: boolean) {
  if (far) {
    b.add(gem, 0xffb331, 0, 0.48, 0, 1)
    b.cyl(0x9a420c, 0, 0.48, 0, 1, 0.092)
    return
  }
  const phi = (1 + Math.sqrt(5)) / 2
  for (let i = 0; i < 6; i++) {
    const a = i % 2 ? -1 : 1
    const axis = new T.Vector3(...(i < 2 ? [0, a, phi] : i < 4 ? [a, phi, 0] : [phi, 0, a])).normalize()
    const across = new T.Vector3()
      .crossVectors(axis, new T.Vector3(i < 2 ? 1 : 0, i >= 4 ? 1 : 0, i === 2 || i === 3 ? 1 : 0))
      .normalize()
    const along = new T.Vector3().crossVectors(axis, across)
    const pos = (j: number, offset: number, extra = 0): P => {
      const u = (j * PI) / 15,
        r = 0.446 + extra + 0.03 * sin(u * 5) * (i % 2 ? 1 : -1)
      const p = across
        .clone()
        .multiplyScalar(r * sin(u))
        .addScaledVector(along, r * cos(u))
        .addScaledVector(axis, offset)
      return [p.x, p.y + 0.49, p.z]
    }
    for (let j = 0; j < 30; j++) {
      b.face(
        i % 2 ? 0xfdad2b : 0xffc75f,
        pos(j, -0.086),
        pos(j + 1, -0.086),
        pos(j + 1, 0.086),
        pos(j, 0.086),
      )
      b.face(
        0xac5011,
        pos(j, -0.014, 0.005),
        pos(j + 1, -0.014, 0.005),
        pos(j + 1, 0.014, 0.005),
        pos(j, 0.014, 0.005),
      )
    }
  }
}

function card(b: Body, far: boolean) {
  b.shell([-0.5, 0.5, 0, 0.314, 0.034], [[[-0.5, 0.5, 0.042, 0.314, 0.034], 0x163b80]], blue)
  b.rect(floor, 0x4ddbd9, 0, 0.057, 0.94, 0.42, 0.043)
  b.rect(floor, 0x194479, 0, -0.207, 0.94, 0.133, 0.044)
  b.rect(floor, white, -0.23, -0.205, 0.356, 0.036, 0.046)
  if (far) return
  // A tiny view of the waterfront. No real transport system branding.
  b.cyl(0xffef95, 0.304, 0.046, -0.127, 0.168, 0.008)
  const bay = 0x1d71aa
  for (const [x, h] of [
    [-0.4, 0.13],
    [-0.335, 0.18],
    [-0.266, 0.233],
    [-0.18, 0.14],
    [-0.12, 0.19],
    [-0.06, 0.09],
  ]) {
    b.rect(floor, bay, x, -0.135 + h / 2, 0.071, h, 0.051)
  }
  for (const x of [0.025, 0.109, 0.193]) b.rect(floor, white, x, -0.03, 0.049, 0.208, 0.052)
  b.rect(floor, white, 0.112, 0.078, 0.304, 0.043, 0.054)
  b.rect(floor, red, 0.387, -0.205, 0.116, 0.119, 0.05)
  b.text(floor, white, 'GO', 0.157, -0.205, 0.19, 0.075, 0.052)
  for (const z of [-0.142, -0.083, 0.12]) b.rect(floor, cream, 0.184, z, 0.22, 0.014, 0.055)
}

function umbrella(b: Body, far: boolean) {
  const make = (x: number, r: number, twist: number): P[] =>
    Array.from({ length: 12 }, (_, i) => {
      const a = (PI * i) / 6 + twist,
        rad = (i % 2 ? 0.64 : 1) * r
      return [x, 0.106 + cos(a) * rad, sin(a) * rad]
    })
  const folds = [pink, 0xbb154b, 0xff5447, 0xc31245]
  const start = make(-0.29, 0.104, -0.32),
    mid = make(0.084, 0.077, 0),
    top = make(0.42, 0.043, 0.55)
  b.connect(start, mid, folds)
  b.connect(mid, top, folds)
  b.face(ink, ...start)
  b.tube([0.386, 0.106, 0], [0.5, 0.106, 0], 0.037, ink, 7, true)
  b.tube([-0.462, 0.106, 0], [-0.284, 0.106, 0], 0.069, ink, 8, true)
  b.tube([0.05, 0.106, 0], [0.12, 0.106, 0], 0.084, 0xffedf0, 9)
  if (!far) {
    b.tube([-0.327, 0.106, 0], [-0.283, 0.106, 0], 0.071, gold, 8)
    b.tube([-0.49, 0.106, 0], [-0.46, 0.106, 0], 0.064, pink, 8, true)
    b.cyl(gold, 0.083, 0.19, 0, 0.037, 0.02)
  }
}

function bag(b: Body, far: boolean, school: boolean) {
  const straps = school ? 0x273682 : 0x154f46,
    fabric = school ? 0x1981e0 : 0x04ba6c,
    stripe = school ? gold : 0xc7f78c
  const w = school ? 0.348 : 0.492,
    d = school ? 0.182 : 0.36,
    bevel = school ? 0.083 : 0.038
  b.shell(
    [-w + 0.02, w - 0.02, 0, d - 0.018, bevel],
    [
      [[-w, w, 0.102, d, bevel], straps],
      [[-w, w, 0.708, d, bevel], fabric],
      [[-w + 0.002, w - 0.002, 0.803, d + 0.008, bevel], straps],
      [[-w + 0.034, w - 0.034, 0.887, d - 0.015, bevel], fabric],
    ],
    fabric,
  )
  // Front pocket and the two shoulder straps.
  if (school) b.box(red, 0, 0.305, 0.19, 0.543, 0.397, 0.21)
  const z = school ? 0.296 : d + 0.002,
    f = side(1, z)
  b.rect(f, stripe, 0, school ? 0.449 : 0.168, w * 1.53, 0.052, 0.004)
  if (!far) {
    for (const s of [-1, 1]) {
      b.box(straps, s * 0.15, 0.41, -d - 0.092, 0.084, 0.602, 0.054, 0, -s * 0.132)
      for (const q of [-1, 1])
        b.box(straps, s * 0.15, 0.419 + q * 0.283, -d - 0.032, 0.085, 0.053, 0.192, 0, 0, -q * 0.407)
      b.box(straps, s * 0.137, 0.902, 0, 0.056, 0.148, 0.064)
      b.box(straps, s * (w + 0.01), 0.29, 0, 0.084, 0.337, d * 1.22)
    }
    b.box(straps, 0, 0.961, 0, 0.313, 0.058, 0.065)
    b.rect(f, straps, 0, school ? 0.454 : 0.225, w * 1.51, 0.014, 0.008)
    b.rect(f, white, 0.198, school ? 0.424 : 0.191, 0.034, 0.075, 0.012)
    if (school) {
      b.add(gem, teal, 0.365, 0.53, 0, 0.127, 0.31, 0.135)
      b.cyl(white, 0.365, 0.693, 0, 0.106, 0.058)
      // A little yellow chick on the zipper.
      b.rect(f, white, 0, 0.62, 0.289, 0.116, -0.11)
      b.rect(f, blue, 0, 0.62, 0.197, 0.023, -0.102)
      b.add(gem, gold, -0.055, 0.298, z + 0.026, 0.216, 0.207, 0.152)
      for (const s of [-1, 1]) b.add(gem, ink, s * 0.04 - 0.055, 0.327, z + 0.099, 0.028)
      b.add(gem, 0xfe7f30, -0.055, 0.292, z + 0.106, 0.094, 0.038, 0.051)
    } else {
      // Bowl of hot rice, picked out on the green fabric.
      const arc = (y: number, r: number, tint: number, sign: number) => {
        const rim = Array.from({ length: 11 }, (_, i) =>
          f(r * cos((PI * i) / 10), y + sign * r * sin((PI * i) / 10), 0.016),
        )
        b.face(tint, ...rim)
      }
      arc(0.526, 0.222, white, -1)
      arc(0.555, 0.166, white, 1)
      b.rect(f, white, 0, 0.321, 0.172, 0.039, 0.015)
      for (const dx of [-0.333, -0.27]) b.stroke(f, stripe, dx, 0.409, dx + 0.157, 0.653, 0.04, 0.017)
      b.rect(f, stripe, 0, 0.747, 0.684, 0.027, 0.012)
    }
  } else b.rect(f, white, 0, school ? 0.277 : 0.547, 0.239, 0.146, 0.009)
}

function kopi(b: Body, far: boolean) {
  b.shell(
    [-0.207, 0.207, 0, 0.172, 0.063],
    [
      [[-0.283, 0.283, 0.067, 0.213, 0.061], 0x552611],
      [[-0.238, 0.238, 0.48, 0.198, 0.097], 0x9d4928],
      [[-0.207, 0.207, 0.518, 0.18, 0.061], 0xfcc67a],
      [[-0.041, 0.041, 0.683, 0.046, 0.018], cream],
      [[-0.121, 0.121, 0.773, 0.085, 0.041], white],
    ],
    white,
  )
  b.tube([0.108, 0.482, 0.029], [0.193, 0.989, -0.05], 0.026, red, 6, true)
  b.box(0x43ba85, 0, 0.654, 0, 0.163, 0.089, 0.159)
  if (!far) {
    b.add(new T.TorusGeometry(0.143, 0.015, 4, 14), 0x46c988, -0.174, 0.734, 0, 1.26, 0.77, 1, 0, -0.61)
    for (const s of [-1, 1]) {
      b.tube([s * 0.269, 0.073, 0.167], [s * 0.213, 0.464, 0.133], 0.013, 0xf6ddaf)
      b.tube([s * 0.166, 0.518, 0.103], [s * 0.067, 0.658, 0.041], 0.011, white)
    }
    b.tube([0.126, 0.546, 0.025], [0.147, 0.646, 0.015], 0.028, white, 6)
    b.tube([0.177, 0.888, -0.033], [0.183, 0.923, -0.039], 0.028, white, 6)
  }
}

function waffle(b: Body, far: boolean) {
  if (far) {
    b.tube([0, 0, 0], [0, 0.114, 0], 0.479, 0xb46320, 8)
    b.tube([0, 0.114, 0], [0, 0.217, 0], 0.454, 0xa4c629, 8, true)
  } else {
    b.cyl(0xb46320, 0, 0.083, 0, 0.95, 0.133)
    b.cyl(0xd88d2c, 0, 0.144, 0, 0.96, 0.067)
    b.cyl(0xb2d53d, 0, 0.182, 0, 0.909, 0.034)
    for (const r of [-2, -1, 0, 1, 2]) {
      const w = 0.895 - 0.091 * r * r
      b.box(0x6f9a1e, 0.162 * r, 0.201, 0, 0.053, 0.043, w)
      b.box(0x7ca923, 0, 0.202, 0.162 * r, w, 0.047, 0.044)
    }
  }
  // The open paper sleeve wraps the lower half.
  b.box(0xd58050, 0, 0.131, 0.273, 0.998, 0.262, 0.492)
  b.box(0xffbd85, 0, 0.274, 0.249, 0.989, 0.043, 0.461)
  b.rect(floor, cream, 0, -0.077, 0.984, 0.058, 0.298)
  if (!far) {
    b.rect(floor, red, 0, -0.259, 0.496, 0.174, 0.3)
    b.text(floor, white, 'KAYA', 0, -0.26, 0.488, 0.114, 0.304)
  }
}

export function pavementModel(k: number, far: boolean) {
  const b = new Body()
  switch (k) {
    case 120:
      stones(b, far)
      break
    case 121:
      chapteh(b, far)
      break
    case 122:
      takraw(b, far)
      break
    case 123:
      card(b, far)
      break
    case 124:
      umbrella(b, far)
      break
    case 125:
      bag(b, far, true)
      break
    case 126:
      kopi(b, far)
      break
    case 127:
      waffle(b, far)
      break
    case 128:
      bag(b, far, false)
      break
  }
  return b.geo()
}
