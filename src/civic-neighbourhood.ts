import { ShapeUtils, Vector2 } from 'three'
import type { Batch } from './landmarks'
import type { Pt } from './geo'
import {
  type V,
  cos,
  sin,
  PI,
  tau,
  sides,
  run,
  facade,
  porcelain,
  limestone,
  ivory,
  marble,
  slate,
  sea,
  teal,
  ink,
  gold,
  vermilion,
} from './civic-kit'

export function birds(b: Batch, far = false) {
  // Songbird stand in its busy days. Slender columns with perforated braces,
  // awning strips, suspension hooks, bamboo cages and a different bird in each.
  for (const x of [-3.5, 3.5])
    for (const d of sides) {
      const z = 1.26 * d
      b.drum(x, 0, z, 0.18, 0.23, limestone, 8)
      b.box(x, 0.2, z, 0.12, 3, 0.12, teal)
      b.rod([x, 2.52, z], [x * 0.81, 3.16, z], 0.054, teal)
      b.rod([x, 2.55, z], [x, 3.16, z * 0.42], 0.054, teal)
    }
  for (const d of sides) {
    b.box(0, 3.11, 1.26 * d, 7.2, 0.14, 0.13, teal)
    b.box(0, 3.17, 0.65 * d, 7.16, 0.1, 0.08, ink)
  }
  run(10, 0, 7.2, (x, i) => {
    b.box(x, 3.16, 0, 0.06, 0.095, 2.65, ink)
    const shade = i % 2 === 0 ? vermilion : ivory
    for (const d of sides) {
      b.quad(
        [x - 0.36, 3.32, 0],
        [x + 0.36, 3.32, 0],
        [x + 0.36, 3.25, 1.35 * d],
        [x - 0.36, 3.25, 1.35 * d],
        shade,
      )
      b.quad(
        [x - 0.36, 3.25, 1.35 * d],
        [x + 0.36, 3.25, 1.35 * d],
        [x + 0.36, 3.07, 1.35 * d],
        [x - 0.36, 3.07, 1.35 * d],
        shade,
      )
    }
  })
  for (const d of sides)
    run(7, 0, 6.45, (x, i) => {
      const k = i + (d === 1 ? 1 : 4),
        r = 0.25 + 0.023 * (k % 3),
        y = 1.9 + 0.112 * ((k * 3) % 4),
        z = d * 0.65
      const bamboo = k % 2 === 0 ? 0x90413b : 0xd38445
      const top = y + 0.58,
        crown = y + 0.74
      if (d < 0) x += 0.19
      if (far) {
        b.drum(x, y, z, r, 0.51, bamboo, 5)
        b.drum(x, y + 0.51, z, r, 0.23, gold, 5, 0.071)
        b.rod([x, crown, z], [x, 3.22, z], 0.024, slate, 3)
        return
      }
      b.drum(x, y, z, r, 0.065, bamboo, 9)
      b.drum(x, y + 0.065, z, r * 0.99, 0.04, gold, 9)
      b.drum(x, top - 0.03, z, r, 0.04, bamboo, 9)
      for (let j = 0; j < 8; j++) {
        const a = (j * tau) / 8 + 0.2
        const u = x + r * 0.93 * cos(a),
          v = z + r * 0.93 * sin(a)
        b.rod([u, y + 0.1, v], [u, top, v], 0.013, bamboo, 3)
        b.rod([u, top, v], [x, crown, z], 0.016, bamboo, 3)
      }
      b.drum(x, crown - 0.017, z, 0.063, 0.05, gold, 5)
      b.rod([x, crown, z], [x, 3.22, z], 0.014, slate, 3)
      b.box(x, y + 0.23, z, 0.03, 0.03, 0.48, bamboo)
      const f = k % 3 === 0 ? -1 : 1
      const feather = [0x38a4e9, 0xfdaf24, 0xf56052, 0x8eb847, ink][k % 5]
      b.orb(x, y + 0.32, z, 0.132, 0.099, 0.08, feather, 5, 3)
      b.orb(x + f * 0.085, y + 0.406, z, 0.074, 0.076, 0.072, feather, 5, 3)
      b.tri([x + f * 0.12, y + 0.377, z], [x + f * 0.12, y + 0.434, z], [x + f * 0.21, y + 0.393, z], gold)
      b.tri([x - f * 0.08, y + 0.28, z], [x - f * 0.21, y + 0.25, z], [x - f * 0.09, y + 0.34, z], ink)
    })
}

export function whampoa(b: Batch) {
  // Dry basin, shrubs and an ascending porcelain dragon over broken waves.
  const cobalt = 0x266586,
    scale = 0x64a8a3,
    belly = 0xffe4a0,
    clay = 0xe7dbc0
  b.drum(0, 0, 0, 2.9, 0.38, teal, 24)
  b.drum(0, 0.38, 0, 2.91, 0.09, marble, 24)
  b.drum(0, 0.47, 0, 2.68, 0.025, 0x587f4c, 24)
  for (let i = 0; i < 18; i++) {
    const a = (tau * i) / 18
    b.orb(
      cos(a) * 2.2,
      0.56,
      sin(a) * 2.2,
      0.51,
      0.32,
      0.55,
      [0x86b749, 0x5c933b, 0xd6c548, 0xb25549, 0x75b745, 0x407a4a][i % 6],
      6,
      3,
    )
  }
  const path = (t: number): V => [0.31 * sin(5 * PI * t - 0.4), 0.53 + t * 3.27, 0.19 * sin(5 * PI * t + 0.8)]
  const ring = (t: number, j: number): V => {
    const r = 0.24 - 0.11 * t + 0.035 * sin(t * PI)
    const [x, y, z] = path(t)
    return [x + r * cos((j * tau) / 8), y, z + r * sin((j * tau) / 8)]
  }
  for (let i = 0; i < 26; i++) {
    const t = i / 26,
      q = (i + 1) / 26
    for (let j = 0; j < 8; j++) {
      const hue = j === 1 || j === 2 ? belly : [clay, cobalt, scale, porcelain, scale][(j + i) % 5]
      b.quad(ring(t, j), ring(q, j), ring(q, j + 1), ring(t, j + 1), hue)
    }
    const [x, y, z] = ring(t, 6)
    b.tri([x, y, z], [x, y + 0.22, z - 0.15], ring(q, 6), vermilion)
  }
  for (let i = 0; i < 9; i++) {
    const a = (tau * i) / 9,
      x = cos(a),
      z = sin(a)
    b.orb(x * 0.63, 0.72, z * 0.63, 0.39, 0.31, 0.39, cobalt, 6, 3)
    b.rod([x * 0.68, 0.74, z * 0.68], [x * 0.93, 0.98, z * 0.93], 0.125, scale, 5)
    b.orb(x * 0.94, 1, z * 0.94, 0.18, 0.16, 0.16, porcelain, 5, 3)
  }
  for (const d of sides) {
    const t = d === 1 ? 0.69 : 0.83
    const [x, y, z] = path(t)
    const elbow: V = [x + 0.38 * d, y - 0.06, z + 0.13]
    const claw: V = [x + 0.57 * d, y + 0.38, z + 0.24]
    b.rod([x, y, z], elbow, 0.09, scale, 6)
    b.rod(elbow, claw, 0.083, cobalt, 6)
    for (const j of [-1, 0, 1])
      b.rod(claw, [claw[0] + j * 0.13, claw[1] + 0.14, claw[2] + Math.abs(j) * 0.095], 0.034, gold)
  }
  const [x, y, z] = path(1)
  b.orb(x, y, z, 0.32, 0.24, 0.33, cobalt, 8, 4)
  b.orb(x, y - 0.03, z + 0.27, 0.24, 0.13, 0.22, vermilion, 7, 3)
  b.orb(x, y + 0.094, z + 0.21, 0.23, 0.11, 0.28, scale, 7, 3)
  for (const d of sides) {
    b.rod([x + d * 0.16, y + 0.11, z - 0.1], [x + d * 0.26, y + 0.45, z - 0.31], 0.054, gold, 5)
    b.rod([x + d * 0.22, y + 0.32, z - 0.24], [x + d * 0.39, y + 0.41, z - 0.29], 0.037, gold)
    b.orb(x + d * 0.201, y + 0.13, z + 0.19, 0.1, 0.103, 0.076, porcelain, 6, 3)
    b.orb(x + d * 0.216, y + 0.13, z + 0.24, 0.055, 0.055, 0.049, ink, 5, 3)
    b.rod([x + d * 0.15, y, z + 0.37], [x + d * 0.49, y - 0.03, z + 0.33], 0.026, belly)
    b.rod([x + d * 0.49, y - 0.03, z + 0.33], [x + d * 0.56, y + 0.17, z + 0.26], 0.026, belly)
    for (let i = 0; i < 4; i++)
      b.tri(
        [x + d * 0.15, y - 0.13 + i * 0.07, z + 0.08],
        [x + d * 0.49, y - 0.09 + i * 0.11, z - 0.15],
        [x + d * 0.18, y - 0.06 + i * 0.07, z - 0.03],
        i % 2 ? vermilion : gold,
      )
  }
  b.orb(x, y + 0.43, z + 0.18, 0.13, 0.13, 0.13, 0xff785b)
}

// Extrude the dragon's mosaic cheek profile with a real eye opening.
function cheek(b: Batch, z: number, d: number) {
  const orange = 0xf4803d,
    trim = 0x43aec1
  const profile: Pt[] = [
    [3.05, 0.14],
    [3.05, 0.66],
    [2.7, 0.66],
    [2.7, 1.32],
    [1.97, 1.32],
    [1.73, 1.03],
    [1.28, 1.04],
    [1.13, 1.49],
    [1.48, 1.73],
    [2.14, 1.78],
    [2.14, 2.07],
    [1.72, 2.07],
    [1.44, 1.91],
    [0.92, 1.91],
    [0.68, 2.29],
    [0.68, 2.89],
    [0.95, 3.06],
    [1.36, 3.06],
    [1.57, 2.76],
    [2.09, 2.77],
    [2.91, 3.53],
    [3.05, 3.55],
    [3.05, 3.14],
    [3.49, 3.14],
    [4.53, 4],
    [4.79, 3.89],
    [4.79, 3.53],
    [3.92, 2.77],
    [4.23, 2.62],
    [4.05, 2.41],
    [4.23, 2.23],
    [4, 2],
    [4.29, 1.81],
    [3.68, 1.35],
    [3.68, 0.14],
  ].map(([x, y]) => [-x - 0.81, y])
  const eye: Pt[] = Array.from({ length: 8 }, (_, i) => [
    -3.38 + 0.33 * cos((tau * i) / 8 + 0.2),
    2.52 + 0.33 * sin((tau * i) / 8 + 0.2),
  ])
  const contour = profile.map((t) => new Vector2(...t)),
    hole = eye.map((t) => new Vector2(...t))
  const verts = profile.concat(eye)
  const p = ([x, y]: Pt, t: number): V => [x, y, z + d * t]
  for (const [i, j, k] of ShapeUtils.triangulateShape(contour, [hole])) {
    for (const t of [-0.09, 0.09]) b.tri(p(verts[i], t), p(verts[j], t), p(verts[k], t), orange)
  }
  for (const list of [profile, eye])
    for (let i = 0; i < list.length; i++) {
      const u = list[i],
        v = list[(i + 1) % list.length]
      b.quad(p(u, -0.09), p(v, -0.09), p(v, 0.09), p(u, 0.09), trim)
      b.rod(p(u, 0.1), p(v, 0.1), 0.052, list === eye ? porcelain : trim, 4)
    }
  const f = facade(b, 0, z + d * 0.108)
  for (const y of [0.38, 0.83, 1.28, 1.73, 2.18, 2.63, 3.08]) {
    const lo = y < 1.3 ? -4.41 : y < 1.9 ? -4.53 : -4.79
    const hi = y < 1.3 ? -3.95 : y < 1.9 ? -3.68 : y < 2.9 ? -3.81 : -3.73
    f.line(lo, y, hi, y, 0.021, 0xffb056)
  }
  for (let i = 0; i < 3; i++) f.line(-3.42 - i * 0.21, 1.7, -3.42 - i * 0.21, 2.1, 0.025, 0xffb056)
}

export function playground(b: Batch) {
  // Sliding cheeks at one end, a serpentine climb-through spine at the other.
  const trim = 0x43aec1,
    orange = 0xf4803d
  b.box(-3.5, 0, 0, 3.36, 0.14, 2.7, limestone)
  for (const d of sides) {
    cheek(b, d * 1.07, d)
    const top: V = [-4.31, 1.68, d * 0.76],
      foot: V = [-1.32, 0.21, d * 0.76]
    b.rod(top, foot, 0.095, trim, 6)
    b.quad(top, [-4.31, 1.65, d * 0.61], [-1.32, 0.18, d * 0.61], foot, orange)
  }
  b.box(-3.32, 1.45, 0, 1.76, 0.18, 1.99, trim)
  b.quad([-4.31, 1.61, -0.61], [-4.31, 1.61, 0.61], [-1.32, 0.22, 0.61], [-1.32, 0.22, -0.61], marble)
  b.box(-1.15, 0.13, 0, 0.45, 0.1, 1.34, trim)
  // The hoops turn to follow the tangent of the curved tunnel in plan.
  const at = (t: number): V => [
    -2.51 + 7.55 * t,
    1.56 + 0.48 * sin(PI * t) - 1.31 * t * t,
    0.75 * sin(2 * PI * t),
  ]
  const colors = [0xf45545, 0xff8d35, 0xffd43f, 0x47ba5b, 0x429fd9, 0x6664b5]
  function point(t: number, rad: number): V {
    const [x, y, z] = at(t),
      a = Math.atan2(0.75 * 2 * PI * cos(2 * PI * t), 7.55)
    return [x - 0.61 * cos(rad) * sin(a), y + 0.53 + 0.64 * sin(rad), z + 0.61 * cos(rad) * cos(a)]
  }
  for (let i = 0; i <= 30; i++) {
    const t = i / 30
    for (let j = 0; j < 9; j++) {
      const a = PI * ((j / 9) * 1.63 - 0.32),
        c = PI * (((j + 1) / 9) * 1.63 - 0.32)
      b.rod(point(t, a), point(t, c), 0.041, colors[Math.floor(i * 0.19)], 3)
    }
    if (i > 0) {
      const s = (i - 1) / 30
      for (const d of sides) {
        const a = d === 1 ? -0.32 * PI : 1.31 * PI
        b.rod(point(s, a), point(t, a), 0.069, trim, 4)
      }
      b.quad(
        point(s, -0.32 * PI),
        point(s, 1.31 * PI),
        point(t, 1.31 * PI),
        point(t, -0.32 * PI),
        i % 2 ? 0xd08841 : gold,
      )
    }
    if (i === 7 || i === 17 || i === 25 || i === 30) {
      const [x, y, z] = at(t)
      for (const d of sides) {
        b.drum(x, 0, z + d * 0.43, 0.145, 0.12, slate, 6)
        b.rod([x, 0.089, z + d * 0.43], [x, y, z + d * 0.18], 0.115, sea, 5)
      }
    }
  }
  const [x, y, z] = at(1)
  b.box(x + 0.35, 0, z, 0.7, y, 0.7, orange)
}

export function dancer(b: Batch) {
  // The 1.2 m figure stands on a tapered granite plinth. The fan of the skirt
  // sweeps out to the viewer’s left before curving back toward the dancer.
  const granite = 0x949aa7,
    marble = 0xfff6db,
    shadow = 0xb7b2a4
  b.drum(0, 0, 0, 0.5, 0.11, slate, 16)
  b.drum(0, 0.11, 0, 0.396, 0.88, granite, 16, 0.504)
  b.drum(0, 0.99, 0, 0.54, 0.14, 0xc2c3ba, 16)
  b.drum(0, 1.13, 0, 0.31, 0.035, shadow, 12, 0.28)
  const rim: Pt[] = [
    [-0.47, 1.91],
    [-0.48, 1.76],
    [-0.46, 1.58],
    [-0.4, 1.46],
    [-0.29, 1.31],
    [-0.14, 1.2],
    [0.04, 1.15],
    [0.18, 1.17],
    [0.31, 1.21],
    [0.35, 1.27],
  ]
  for (let i = 0; i < rim.length - 1; i++) {
    const point = (t: number, u: number, d: number): V => {
      const x = rim[i][0] * (1 - u) + rim[i + 1][0] * u
      const y = rim[i][1] * (1 - u) + rim[i + 1][1] * u
      return [
        0.19 + (x - 0.19) * t + 0.08 * sin(t * PI),
        1.87 + (y - 1.87) * t - 0.054 * sin(t * PI),
        d * (0.06 + 0.052 * sin(u * PI) + 0.034 * sin(t * PI)),
      ]
    }
    const n = 4
    for (let j = 0; j < n; j++) {
      const t = j / n,
        v = (j + 1) / n
      for (const d of sides)
        for (const u of [0, 0.5]) {
          b.quad(
            point(t, u, d),
            point(v, u, d),
            point(v, u + 0.5, d),
            point(t, u + 0.5, d),
            u ? 0xd4d1c0 : marble,
          )
        }
    }
    for (const u of [0, 0.5])
      b.quad(point(1, u, -1), point(1, u, 1), point(1, u + 0.5, 1), point(1, u + 0.5, -1), shadow)
  }
  const contour: [number, number, number, number][] = [
    [0.189, 1.74, 0.147, 0.11],
    [0.169, 1.94, 0.136, 0.116],
    [0.09, 2.06, 0.137, 0.103],
    [0.046, 2.163, 0.106, 0.094],
    [0.104, 2.236, 0.129, 0.084],
    [0.199, 2.296, 0.162, 0.059],
    [0.255, 2.328, 0.113, 0.018],
  ]
  let prev: V[] = []
  for (const [x, y, r, d] of contour) {
    const ring = Array.from(
      { length: 9 },
      (_, j): V => [x + r * cos((tau * j) / 9), y, d * sin((tau * j) / 9)],
    )
    if (prev.length) b.skin(prev, ring, marble)
    prev = ring
  }
  b.cap(prev, marble)
  b.rod([0.18, 1.91, 0], [0.45, 1.65, 0], 0.086, marble, 6)
  b.rod([0.45, 1.65, 0], [0.25, 1.45, 0], 0.049, shadow, 6)
  b.rod([0.26, 2.29, 0], [0.487, 2.24, 0], 0.037, marble, 6)
  b.rod([0.38, 2.24, 0], [0.45, 2.2, 0], 0.019, marble, 5)
}

export function tanKimSeng(b: Batch) {
  // Two fluted bowls, four Muses and sprays of water at the compass points.
  const enamel = 0x6ec1d2,
    shadow = 0x367fa1,
    bronze = 0x726151
  b.drum(0, 0, 0, 3.42, 0.17, limestone, 32, 3.32)
  b.drum(0, 0.17, 0, 3.03, 0.15, marble, 32, 2.99)
  b.drum(0, 0.32, 0, 2.68, 0.38, bronze, 32)
  b.drum(0, 0.7, 0, 2.72, 0.07, 0xe4cc9d, 32)
  b.drum(0, 0.77, 0, 2.58, 0.01, 0x67def6, 32)
  b.drum(0, 0.78, 0, 0.87, 0.43, enamel)
  function bowl(y: number, r: number) {
    b.drum(0, y, 0, r * 0.42, r * 0.37, shadow, 24, r)
    b.drum(0, y + r * 0.37, 0, r, r * 0.058, porcelain, 32)
    b.drum(0, y + r * 0.428, 0, r * 0.91, 0.02, 0x77d7ea, 24)
    for (let i = 0; i < 24; i++) {
      const x = r * cos((tau * i) / 24),
        z = r * sin((tau * i) / 24)
      b.rod([x * 0.44, y, z * 0.44], [x * 0.96, y + r * 0.36, z * 0.96], r * 0.036, enamel)
      if (i % 3 === 0) b.orb(x * 0.967, y + r * 0.369, z * 0.967, 0.086, 0.083, 0.086, porcelain, 5, 3)
    }
  }
  bowl(1.21, 1.67)
  b.drum(0, 1.91, 0, 0.65, 0.46, enamel, 16, 0.57)
  b.drum(0, 2.37, 0, 0.63, 0.107, shadow)
  b.drum(0, 2.47, 0, 0.39, 1.05, enamel)
  b.drum(0, 3.52, 0, 0.39, 0.28, shadow, 16, 0.28)
  bowl(3.8, 0.87)
  b.drum(0, 4.19, 0, 0.125, 0.88, enamel)
  b.drum(0, 4.42, 0, 0.17, 0.28, porcelain, 10, 0.24)
  b.drum(0, 4.7, 0, 0.24, 0.16, enamel, 10, 0.12)
  b.orb(0, 5.08, 0, 0.11, 0.12, 0.11, porcelain, 8, 3)
  for (let i = 0; i < 4; i++) {
    const a = (tau * i) / 4,
      x = cos(a),
      z = sin(a)
    b.drum(x * 0.45, 2.46, z * 0.45, 0.205, 0.63, porcelain, 7, 0.132)
    b.orb(x * 0.45, 3.136, z * 0.45, 0.188, 0.21, 0.187, porcelain, 7, 3)
    b.orb(x * 0.43, 3.37, z * 0.43, 0.14, 0.168, 0.14, ivory, 7, 3)
    b.rod([x * 0.44, 3.21, z * 0.44], [x * 0.675, 2.93, z * 0.675], 0.067, porcelain)
    b.orb(x * 0.662, 2.16, z * 0.662, 0.161, 0.238, 0.162, ivory, 7, 3)
    const spray = (t: number): V => [
      x * (0.73 + 1.53 * t),
      2.15 + 0.15 * t - 1.52 * t * t,
      z * (0.73 + 1.53 * t),
    ]
    for (let j = 0; j < 6; j++) b.rod(spray(j / 6), spray((j + 1) / 6), 0.025, 0xc6faff, 3)
  }
}
