// Hawker centre miniatures. One unit is the width of the dish or total
// drink height. Each serving has one palette and one instanced draw.
import * as T from 'three'
import { Art, white, cream, ink, gold } from './art'

type P = [number, number, number]
type Row = [y: number, radius: number, color: number]
const { PI, cos, sin } = Math
const tau = 2 * PI
const leaf = 0x368a46,
  mint = 0x77bd46,
  tomato = 0xef3d25,
  mango = 0xffa51f
const azure = 0x1498c7,
  aqua = 0x12bbae,
  steel = 0x97b3c6,
  glint = 0xd7f8ff,
  plum = 0xa42143
const ring = (n: number, f: (t: number, i: number) => P) =>
  Array.from({ length: n }, (_, i) => f((i * tau) / n, i))
function local(x: number, y: number, z: number, angle = 0, slope = 0) {
  const c = cos(angle),
    s = sin(angle)
  return (u: number, h: number, v: number): P => [x + u * c - v * s, y + h + v * slope, z + u * s + v * c]
}

class Serving extends Art {
  private tint = new T.Color()
  face(color: number, ...points: P[]) {
    const start = this.p.length / 3
    this.tint.setHex(color)
    for (const p of points) {
      this.p.push(...p)
      this.c.push(this.tint.r, this.tint.g, this.tint.b)
    }
    for (let i = 2; i < points.length; i++) this.i.push(start, start + i - 1, start + i)
  }
  link(a: P[], b: P[], color: number | number[]) {
    for (let i = 0; i < a.length; i++) {
      const j = (i + 1) % a.length
      this.face(typeof color === 'number' ? color : color[i % color.length], a[i], a[j], b[j], b[i])
    }
  }
  profile(rows: Row[], top: number, n = 24, aspect = 1) {
    let previous: P[] = []
    for (const [y, r, c] of rows) {
      const current = ring(n, (t) => [r * sin(t), y, r * cos(t) * aspect])
      if (previous.length) this.link(previous, current, c)
      else this.face(c, ...[...current].reverse())
      previous = current
    }
    this.face(top, ...previous)
  }
  disc(color: number, x: number, y: number, z: number, w: number, d = w, angle = 0, n = 10) {
    const p = local(x, y, z, angle)
    this.face(color, ...ring(n, (t) => p(w * sin(t), 0, d * cos(t))))
  }
  // A ring of bevelled segments with a common centreline.
  pipe(color: number | number[], path: P[], radius: number | number[], n = 6, caps = true) {
    let prev: P[] = []
    let axis = new T.Vector3(0, 1, 0)
    for (let j = 0; j < path.length; j++) {
      const point = new T.Vector3(...path[j])
      const dir = new T.Vector3(...path[Math.min(j + 1, path.length - 1)])
        .sub(new T.Vector3(...path[Math.max(0, j - 1)]))
        .normalize()
      if (Math.abs(axis.dot(dir)) > 0.975) axis.set(0, 0, 1)
      const up = new T.Vector3().crossVectors(axis, dir).normalize()
      axis = new T.Vector3().crossVectors(dir, up).normalize()
      const r = typeof radius === 'number' ? radius : radius[j]
      const current = ring(n, (t) =>
        point
          .clone()
          .addScaledVector(up, r * sin(t))
          .addScaledVector(axis, r * cos(t))
          .toArray(),
      )
      const tint = typeof color === 'number' ? color : color[Math.max(0, j - 1) % color.length]
      if (prev.length) this.link(prev, current, tint)
      else if (caps) this.face(tint, ...[...current].reverse())
      if (caps && j === path.length - 1) this.face(tint, ...current)
      prev = current
    }
  }
  // Little creased leaves sit proud of the food.
  sprig(x: number, y: number, z: number, r: number) {
    for (let i = 0; i < 3; i++) {
      const p = local(x, y, z, i * 2.21 + 0.45)
      const tip = p(r, 0.21 * r, 0),
        mid = p(r * 0.57, 0.29 * r, 0)
      this.face(leaf, p(0, 0, 0), p(0.48 * r, 0.07 * r, 0.39 * r), tip, mid)
      this.face(mint, p(0, 0, 0), mid, tip, p(0.56 * r, 0.13 * r, -0.36 * r))
    }
  }
  finish() {
    const g = this.geo()
    // Custom panels and Art primitives share a fresh, complete normal buffer.
    g.deleteAttribute('normal')
    g.computeVertexNormals()
    return g
  }
}

function plate(a: Serving, edge: number, aspect = 1) {
  a.profile(
    [
      [0, 0.277, steel],
      [0.016, 0.277, glint],
      [0.024, 0.355, 0xc4dfe6],
      [0.068, 0.499, glint],
      [0.087, 0.5, edge],
      [0.088, 0.476, white],
      [0.082, 0.457, edge],
      [0.042, 0.361, white],
    ],
    white,
    24,
    aspect,
  )
}

function chickenRice(a: Serving) {
  plate(a, azure)
  // Soy sauce pools beside the moulded scoop of chicken stock rice.
  a.disc(0xbb6031, 0.102, 0.045, 0.081, 0.23, 0.207, 0, 14)
  const rice = local(-0.139, 0.045, -0.045)
  const layer = (y: number, r: number) => ring(16, (t) => rice(sin(t) * r, y, cos(t) * r))
  let prev = layer(0, 0.212)
  for (const [y, r, c] of [
    [0.106, 0.188, 0xffdc91],
    [0.165, 0.15, 0xffecb5],
    [0.188, 0.106, cream],
  ]) {
    const next = layer(y, r)
    a.link(prev, next, c)
    prev = next
  }
  a.face(cream, ...prev)
  for (let i = 0; i < 18; i++) {
    const angle = i * 2.4,
      r = 0.026 + 0.067 * ((i * 0.618) % 1)
    a.disc(
      i % 3 ? white : 0xf2d58a,
      -0.139 + r * cos(angle),
      0.235 + i * 0.00008,
      -0.045 + r * sin(angle),
      0.017,
      0.007,
      angle * 2,
      5,
    )
  }
  // Skin, pale poached chicken and one cut edge on each slice.
  for (let i = 0; i < 5; i++) {
    const width = 0.147 - 0.006 * Math.abs(i - 2) ** 2
    const p = local(0.13 + 0.013 * sin(i), 0.048, -0.072 + i * 0.075, 0.19 - 0.05 * i, -0.19)
    const footprint = (y: number, f: number) => ring(8, (t) => p(f * width * sin(t), y, f * 0.048 * cos(t)))
    const foot = footprint(0.004, 0.85),
      flesh = footprint(0.073, 0.99)
    const skin = footprint(0.089, 0.976),
      crest = footprint(0.116, 0.79)
    a.link(foot, flesh, 0xf1ae74)
    a.link(flesh, skin, 0xffdfb0)
    a.link(skin, crest, 0xfab458)
    a.face(i % 2 ? 0xffcf7f : 0xffe4a4, ...crest)
    a.face(
      0xfff1bd,
      p(-0.071, 0.118, -0.013),
      p(-0.05, 0.118, 0.007),
      p(0.052, 0.118, 0.009),
      p(0.083, 0.118, -0.009),
    )
  }
  // Three seeded cucumber slices at the back of the plate.
  for (let i = 0; i < 3; i++) {
    const p = local(-0.023 + i * 0.092, 0.069 + i * 0.019, -0.285 + i * 0.022, -0.37, -0.23)
    const slice = (h: number, r: number) => ring(12, (t) => p(sin(t) * r, h, cos(t) * r))
    const top = slice(0.024, 0.09)
    a.link(slice(0, 0.09), top, leaf)
    a.face(mint, ...top)
    a.face(0xcbe991, ...slice(0.026, 0.076))
    for (let j = 0; j < 3; j++)
      a.face(
        cream,
        ...ring(6, (t) =>
          p(
            0.043 * cos((j * tau) / 3) + 0.013 * sin(t),
            0.029,
            0.043 * sin((j * tau) / 3) + 0.017 * cos(t),
          ),
        ),
      )
  }
  // A red chilli sauce dish with a cream lip.
  const cup = (y: number, r: number) => ring(14, (t) => [-0.147 + r * sin(t), y, 0.266 + r * cos(t)])
  a.link(cup(0.05, 0.063), cup(0.13, 0.105), plum)
  a.link(cup(0.13, 0.105), cup(0.133, 0.094), white)
  a.face(tomato, ...cup(0.133, 0.094))
  for (let i = 0; i < 7; i++)
    a.disc(
      i % 2 ? gold : 0xff8154,
      -0.147 + 0.054 * cos(2.4 * i),
      0.135,
      0.266 + 0.045 * sin(2.4 * i),
      0.011,
      0.008,
      i,
      5,
    )
  a.sprig(0.096, 0.17, 0.112, 0.084)
  for (const [x, z] of [
    [0.149, 0.034],
    [0.211, 0.097],
    [0.106, 0.222],
    [0.175, 0.195],
  ])
    a.box(leaf, x, 0.172, z, 0.042, 0.009, 0.015, x * 21)
}

function laksa(a: Serving, prawnMee = false) {
  const soup = prawnMee ? 0xad5225 : 0xff8b29,
    side = prawnMee ? 0xdd4630 : aqua
  a.profile(
    [
      [0, 0.183, steel],
      [0.038, 0.2, white],
      [0.075, 0.257, side],
      [0.173, 0.384, prawnMee ? 0xad2d23 : 0x0e96a5],
      [0.317, 0.469, side],
      [0.343, 0.479, cream],
      [0.377, 0.489, side],
      [0.392, 0.498, white],
      [0.394, 0.462, white],
      [0.342, 0.44, cream],
    ],
    0xe66727,
    24,
  )
  a.disc(soup, 0, 0.344, 0, 0.417, 0.417, 0, 20)
  // Thick strands of rice noodle curve up through the broth.
  for (let i = 0; i < 5; i++) {
    const path: P[] = []
    for (let j = 0; j <= 7; j++) {
      const t = i * 1.35 + j * 0.34,
        r = 0.207 + 0.057 * cos(2 * t + i * 4) + 0.024 * i
      path.push([r * cos(t), 0.355 + 0.011 * sin(2 * t - i), r * sin(t)])
    }
    a.pipe(prawnMee ? gold : 0xffe3a2, path, 0.014, 5, false)
  }
  // Two curled, striped prawns with flared tails.
  for (const [x, z, yaw] of [
    [-0.128, 0.166, -0.9],
    [0.188, -0.106, 2.27],
  ]) {
    const p = local(x, 0.396, z, yaw),
      path: P[] = []
    for (let i = 0; i <= 10; i++) {
      const t = -1.3 + i * 0.43
      path.push(p(0.103 * cos(t), 0.021 * sin(i * 0.42), 0.106 * sin(t)))
    }
    a.pipe(
      [0xff8054, 0xffc59d, 0xfa5b30, 0xff8e65],
      path,
      [0.046, 0.067, 0.069, 0.067, 0.064, 0.059, 0.054, 0.049, 0.039, 0.03, 0.021],
      7,
    )
    const tip = path[10]
    a.face(tomato, tip, p(-0.162, 0.03, -0.029), p(-0.149, 0.043, -0.071), p(-0.115, 0.024, -0.083))
    a.face(0xff8650, tip, p(-0.115, 0.024, -0.083), p(-0.062, 0.035, -0.091), p(-0.043, 0.027, -0.05))
  }
  if (prawnMee) {
    for (let k = 0; k < 4; k++) {
      const x = -0.22 + 0.047 * k
      a.box(0xe7aa8d, x, 0.384, -0.166, 0.084, 0.043, 0.162, -0.43, 0.079, k * 0.201)
      a.box(0xffd1b8, x, 0.403, -0.166, 0.057, 0.014, 0.111, -0.43, 0.079, k * 0.201)
    }
    for (let i = 0; i < 7; i++) {
      const t = i * 2.4
      a.sprig(0.328 * cos(t), 0.387, 0.304 * sin(t), 0.101)
    }
    for (let j = 0; j < 2; j++)
      a.pipe(
        ink,
        [
          [0.057, 0.417, 0.115],
          [0.138 + 0.032 * j, 0.507, 0.167],
          [0.375 + 0.062 * j, 0.639, 0.276],
        ],
        0.012,
        5,
      )
    return
  }
  // A halved egg with a proud orange yolk.
  const egg = local(-0.169, 0.39, -0.151, 0.38, -0.28)
  const oval = (y: number, r: number) => ring(14, (t) => egg(0.161 * sin(t) * r, y, 0.12 * cos(t) * r))
  a.link(oval(-0.046, 0.69), oval(0.026, 1), cream)
  a.face(white, ...oval(0.026, 1))
  const yolk = (h: number, r: number) => ring(12, (t) => egg(-0.023 + sin(t) * r, h, cos(t) * r))
  a.link(yolk(0.028, 0.081), yolk(0.054, 0.07), 0xff932a)
  a.face(gold, ...yolk(0.054, 0.07))
  a.face(0xffffa1, ...ring(7, (t) => egg(-0.043 + 0.026 * sin(t), 0.056, -0.03 + 0.011 * cos(t))))
  for (const [x, z] of [
    [0.183, 0.19],
    [0.271, 0.081],
    [-0.321, 0.027],
  ]) {
    a.box(0xd57725, x, 0.388, z, 0.098, 0.078, 0.113, 0.43, 0.09)
    a.box(0xffbf4d, x, 0.426, z, 0.087, 0.012, 0.101, 0.43, 0.09)
    a.box(0xef8b2e, x + 0.009, 0.437, z, 0.045, 0.006, 0.042, 0.53)
  }
  a.sprig(0.018, 0.446, 0.036, 0.096)
  for (let i = 0; i < 12; i++) {
    const t = i * 2.4
    a.box(i % 2 ? leaf : mint, 0.301 * cos(t), 0.367, 0.31 * sin(t), 0.041, 0.009, 0.012, t)
  }
}

function cooler(a: Serving, bandung: boolean) {
  const body = bandung ? 0xff689b : 0xb7df6b,
    syrup = bandung ? 0xde2f75 : 0x75b957
  const foam = bandung ? 0xffacc8 : 0xe4f697,
    straw = bandung ? 0xf0204f : 0x009977
  a.profile(
    [
      [0, 0.187, steel],
      [0.031, 0.204, 0x98c8d2],
      [0.068, 0.211, glint],
      [0.154, 0.216, syrup],
      [0.652, 0.253, body],
      [0.687, 0.261, foam],
      [0.708, 0.271, glint],
      [0.733, 0.27, 0xb3dee3],
      [0.734, 0.246, white],
      [0.708, 0.239, 0x76b1bd],
    ],
    foam,
    16,
  )
  // Faceted glass reflections and a fluted base, using opaque colours.
  for (let j = 0; j < 16; j++) {
    const k = (tau * j) / 16
    const edge = (t: number, y: number, r: number): P => [r * sin(t), y, r * cos(t)]
    a.face(
      j % 2 ? glint : 0x9cc8d9,
      edge(k, 0.039, 0.208),
      edge(k + 0.16, 0.039, 0.208),
      edge(k + 0.16, 0.12, 0.217),
      edge(k, 0.12, 0.217),
    )
    if (j % 4 === 0) {
      a.face(
        bandung ? 0xffcce0 : 0xe4ffa7,
        edge(k, 0.148, 0.22),
        edge(k + 0.15, 0.148, 0.22),
        edge(k + 0.15, 0.617, 0.258),
        edge(k, 0.642, 0.258),
      )
      a.face(
        white,
        edge(k - 0.147, 0.357, 0.236),
        edge(k - 0.067, 0.391, 0.239),
        edge(k - 0.072, 0.629, 0.256),
        edge(k - 0.149, 0.63, 0.256),
      )
    }
  }
  if (bandung) {
    const handle: P[] = []
    for (let j = 0; j < 9; j++) {
      const t = -PI / 2 + (j * PI) / 8
      handle.push([0.217 + 0.158 * cos(t), 0.384 + 0.19 * sin(t), 0])
    }
    a.pipe([0xb1dce3, 0x9ed2de, 0xc8eff2, 0xdff8fa], handle, 0.038, 7)
  }
  const ice = bandung ? 0xffdfeb : 0xf5ffd1
  for (const [x, z, r] of [
    [0.12, -0.105, 0.62],
    [-0.036, -0.143, -0.43],
    [-0.151, 0.034, 0.51],
    [0.04, 0.135, 0.74],
    [0.147, 0.064, 0.18],
  ]) {
    a.box(ice, x, 0.714, z, 0.119, 0.083, 0.112, r, 0.21, -0.13)
    a.box(white, x - 0.012, 0.758, z - 0.033, 0.067, 0.007, 0.035, r, 0.21, -0.13)
  }
  for (let i = 0; i < 8; i++)
    a.disc(white, 0.215 * cos((i * tau) / 8), 0.712, 0.216 * sin((i * tau) / 8), 0.016, 0.014, 0, 7)
  // Contrasting striped straw with a dark, hollow end.
  const axis = (t: number): P => [-0.053 - 0.11 * t, 0.679 + 0.311 * t, -0.041 + 0.043 * t]
  const r = 0.026
  a.pipe([straw, white, straw, white, straw], [0, 0.33, 0.46, 0.65, 0.78, 1].map(axis), r, 9)
  const [x, y, z] = axis(1)
  a.face(
    ink,
    ...ring(9, (t) => [
      x + 0.018 * sin(t),
      y + 0.002 + 0.00635 * sin(t) - 0.0025 * cos(t),
      z + 0.018 * cos(t),
    ]),
  )
  if (!bandung) {
    // Lemon cross-section on the lip, with a narrow white pith and eight wedges.
    const p = (x: number, y: number, z: number): P => [
      0.214 + x * 0.86 - z * 0.51,
      0.732 + y,
      0.106 + x * 0.51 + z * 0.86,
    ]
    const wheel = (r: number, z: number) => ring(16, (t) => p(r * cos(t), r * sin(t), z))
    a.link(wheel(0.158, -0.022), wheel(0.158, 0.022), 0xffbf24)
    for (const s of [-1, 1]) {
      a.face(gold, ...wheel(0.158, 0.022 * s))
      a.face(0xffffcc, ...wheel(0.139, 0.023 * s))
      for (let j = 0; j < 8; j++) {
        const start = (j * PI) / 4
        const q = (r: number, t: number) => p(r * cos(start + t), r * sin(start + t), 0.024 * s)
        a.face(
          j % 2 ? 0xffdc24 : 0xffed66,
          q(0.017, 0.39),
          q(0.122, 0.057),
          q(0.129, 0.39),
          q(0.122, 0.729),
        )
      }
    }
  }
}

function kayaToast(a: Serving) {
  plate(a, aqua, 0.787)
  // Two individually toasted triangles with a butter and pandan kaya seam.
  for (const s of [-1, 1]) {
    const p = local(0.113 * s, 0.047, -0.018 * s, s > 0 ? -0.19 : PI - 0.19)
    const points = [
      [-0.08, -0.224],
      [0.202, -0.075],
      [0.22, -0.036],
      [0.191, 0.005],
      [-0.084, 0.225],
      [-0.104, 0.193],
      [-0.105, -0.193],
    ]
    const edge = (y: number, f: number) => points.map(([x, z]) => p(f * x, y, f * z))
    let prev = edge(0, 0.96)
    a.face(0xaa5a29, ...prev)
    for (const [h, r, tint] of [
      [0.026, 1, 0xb25f2c],
      [0.063, 1, 0xeab56a],
      [0.074, 0.987, 0x995022],
      [0.099, 0.965, 0x91ae32],
      [0.126, 0.913, 0xffd831],
      [0.136, 0.995, 0xa1511d],
      [0.181, 1, 0xe59b4a],
      [0.198, 0.97, 0xab5422],
      [0.2, 0.89, 0xe39d50],
    ]) {
      const next = edge(h, r)
      a.link(prev, next, tint)
      prev = next
    }
    a.face(0xf6bc63, ...prev)
    // Toasted grill streaks and small crumb marks.
    for (let j = -2; j <= 2; j++) {
      const z = 0.056 * j
      const width = 0.153 - 0.049 * Math.abs(j)
      a.face(
        0xd67938,
        p(-0.074, 0.202, z - 0.007),
        p(width, 0.202, z - 0.024),
        p(width + 0.003, 0.202, z - 0.011),
        p(-0.065, 0.202, z + 0.009),
      )
    }
    for (let j = 0; j < 16; j++) {
      const x = -0.052 + 0.007 * j,
        z = 0.12 * sin(3.87 * j) * (1 - 0.028 * j)
      a.face(
        j % 3 ? 0xef9d4c : 0xffda91,
        ...ring(6, (t) => p(x + 0.012 * cos(t), 0.203, z + 0.008 * sin(t))),
      )
    }
  }
  for (const s of [-1, 1]) {
    const pad = local(0.35 * s, 0.065, 0)
    a.face(0xe49a45, pad(-0.007, 0.008, 0), pad(0.017, 0.009, 0.006), pad(0.011, 0.011, 0.033))
    a.face(0xe49a45, pad(-0.022, 0.009, -0.045), pad(-0.012, 0.008, -0.015), pad(-0.044, 0.009, -0.037))
  }
}

function dimSum(a: Serving) {
  const bamboo = 0xe4a34d,
    honey = 0xfacc77,
    bark = 0xad622b
  a.profile(
    [
      [0, 0.437, bark],
      [0.024, 0.476, bamboo],
      [0.073, 0.476, honey],
      [0.084, 0.465, bark],
      [0.21, 0.467, bamboo],
      [0.219, 0.479, bark],
      [0.268, 0.481, honey],
      [0.278, 0.5, bamboo],
      [0.306, 0.5, 0xf0b75f],
      [0.307, 0.449, 0xffdb8d],
      [0.121, 0.441, bark],
    ],
    0xad7b35,
    20,
  )
  for (let j = 0; j < 16; j++) {
    const k = 0.039 + (j * tau) / 16
    const at = (delta: number, y: number): P => [0.47 * cos(k + delta), y, 0.47 * sin(k + delta)]
    a.face(j % 2 ? honey : 0xcf8034, at(0, 0.117), at(0.28, 0.124), at(0.28, 0.13), at(0, 0.123))
    if (j % 4 === 0) {
      a.face(bark, at(-0.029, 0.09), at(0.034, 0.09), at(0.034, 0.212), at(-0.029, 0.212))
      a.face(0xffde85, at(-0.013, 0.119), at(0.013, 0.119), at(0.013, 0.179), at(-0.013, 0.179))
    }
  }
  a.disc(0x52944c, 0, 0.126, 0, 0.415, 0.408, 0.21, 16)
  for (const s of [-1, 1]) {
    const p = local(-0.18 * s, 0.134, 0.17 * s, 0.38)
    // Open pleated wrappers, pork filling and a few bright beads of roe.
    const low = ring(16, (t) => p(0.105 * sin(t), 0, 0.105 * cos(t)))
    const mid = ring(16, (t, i) =>
      p((i % 2 ? 0.166 : 0.138) * sin(t), 0.135, (i % 2 ? 0.166 : 0.138) * cos(t)),
    )
    const high = ring(16, (t, i) =>
      p((i % 2 ? 0.176 : 0.137) * sin(t), 0.212 + 0.017 * cos(i * 2.8), (i % 2 ? 0.176 : 0.137) * cos(t)),
    )
    const meat = ring(16, (t) => p(0.109 * sin(t), 0.23, 0.109 * cos(t)))
    a.link(low, mid, 0xe89b25)
    a.link(mid, high, [gold, 0xffdc48])
    a.link(high, meat, 0xfff195)
    a.face(0xf6b47b, ...meat)
    for (let j = 0; j < 5; j++) {
      const t = j * 2.4
      const cap = (height: number, r: number) =>
        ring(6, (q) => p(0.041 * cos(t) + r * cos(q), height, 0.044 * sin(t) + r * sin(q)))
      const peak = cap(0.266, 0.019)
      a.link(cap(0.227, 0.033), peak, j % 2 ? tomato : 0xff7820)
      a.face(mango, ...peak)
    }
    // Plump translucent prawn dumplings with folded white ridges.
    const q = local(0.171 * s, 0.135, 0.163 * s, s * 0.44)
    const base = ring(12, (t) => q(0.18 * sin(t), 0, 0.151 * cos(t)))
    const belly = ring(12, (t) => q(0.194 * sin(t), 0.136, 0.154 * cos(t)))
    const upper = ring(12, (t) => q(0.151 * sin(t), 0.218, 0.096 * cos(t)))
    const peak = ring(12, (t) => q(0.108 * sin(t), 0.247, 0.023 * cos(t)))
    a.link(base, belly, 0xffcba5)
    a.link(belly, upper, 0xffead3)
    a.link(upper, peak, [white, cream])
    a.face(white, ...peak)
    for (let j = -2; j <= 2; j++) {
      const x = 0.055 * j
      a.pipe(
        white,
        [
          q(x, 0.16, 0.131 - 0.012 * j * j),
          q(x * 0.92, 0.229, 0.072),
          q(x * 0.79, 0.263, 0),
          q(x * 0.77, 0.222, -0.062),
        ],
        0.013,
        4,
        false,
      )
    }
  }
}

function tray(a: Serving) {
  const shape = (y: number, w: number, d: number, r: number) => {
    const corners: P[] = []
    for (let i = 0; i < 4; i++) {
      const x = (i === 0 || i === 3 ? 1 : -1) * (w - r),
        z = (i < 2 ? 1 : -1) * (d - r)
      for (let j = 0; j < 4; j++) {
        const angle = ((i + j / 3) * PI) / 2
        corners.push([x + r * cos(angle), y, z + r * sin(angle)])
      }
    }
    return corners
  }
  const low = shape(0, 0.45, 0.298, 0.034),
    rim = shape(0.046, 0.499, 0.342, 0.055)
  const lip = shape(0.058, 0.5, 0.342, 0.055),
    inset = shape(0.059, 0.474, 0.318, 0.046),
    well = shape(0.016, 0.446, 0.289, 0.043)
  a.face(plum, ...low)
  a.link(low, rim, 0xc21e38)
  a.link(rim, lip, 0xf7343d)
  a.link(lip, inset, 0xff6353)
  a.link(inset, well, 0xbf1830)
  a.face(0xeb313e, ...well)
  for (let j = -5; j <= 5; j++) a.box(0xf14042, 0, 0.017, 0.048 * j, 0.82, 0.003, 0.009)
  // Folded serviette with a mint woven border.
  a.box(0xe9eadd, -0.049, 0.023, 0.013, 0.412, 0.014, 0.332, -0.099)
  a.box(white, -0.043, 0.034, 0.012, 0.395, 0.008, 0.325, -0.098)
  for (const x of [-0.21, -0.196, 0.126, 0.14])
    a.box(aqua, x, 0.039, 0.012 + 0.1 * (x + 0.043), 0.006, 0.002, 0.321, -0.098)
  const p = local(-0.014, 0.046, -0.164, -0.093)
  // Matching lacquered chopsticks with gold rings close to their ends.
  for (const s of [-1, 1]) {
    const q = (x: number) => p(x, 0, 0.028 * s + x * 0.013 * s)
    a.pipe(
      [0x592517, gold, 0xb62f29, gold, 0x792923, 0x94281f],
      [-0.333, 0.19, 0.202, 0.229, 0.24, 0.267, 0.33].map(q),
      [0.006, 0.012, 0.012, 0.012, 0.012, 0.012, 0.012],
      8,
    )
  }
  // Glazed soup spoon with sloping handle and a hollow bowl.
  const spoon = local(-0.107, 0.037, 0.004, 0.17)
  const bowl = (y: number, w: number, d: number) =>
    ring(14, (t) => spoon(-0.089 + w * sin(t), y, d * cos(t)))
  const lowBowl = bowl(0.002, 0.057, 0.036),
    edge = bowl(0.056, 0.109, 0.073)
  a.face(0x9ac6d2, ...lowBowl)
  a.link(lowBowl, edge, 0xc5e6ec)
  a.link(edge, bowl(0.061, 0.103, 0.066), white)
  a.link(bowl(0.061, 0.103, 0.066), bowl(0.017, 0.043, 0.029), 0xe8fcff)
  a.face(white, ...bowl(0.017, 0.043, 0.029))
  const handle = (x: number, y: number, w: number): P[] => [
    spoon(x, y - 0.015, -w),
    spoon(x, y - 0.015, w),
    spoon(x, y, w),
    spoon(x, y, -w),
  ]
  let prev = handle(-0.005, 0.057, 0.039)
  for (const [x, y, w] of [
    [0.056, 0.082, 0.026],
    [0.226, 0.119, 0.029],
    [0.264, 0.124, 0.038],
    [0.28, 0.122, 0.024],
  ]) {
    const next = handle(x, y, w)
    a.link(prev, next, [0x9abdc9, glint, white, glint])
    prev = next
  }
  a.face(white, ...prev)
  // A four-tined metal fork, set beside the spoon.
  const fork = local(0.045, 0.048, 0.18, -0.123)
  const strip = (l: number, r: number, z: number, w: number, color: number) => {
    const lo = [fork(l, -0.01, z - w), fork(r, -0.01, z - w), fork(r, -0.01, z + w), fork(l, -0.01, z + w)]
    const hi = [fork(l, 0, z - w), fork(r, 0, z - w), fork(r, 0, z + w), fork(l, 0, z + w)]
    a.link(lo, hi, steel)
    a.face(color, ...hi)
    a.face(steel, ...lo)
  }
  strip(-0.118, 0.151, 0, 0.017, 0xc6dbe4)
  strip(0.151, 0.268, 0, 0.023, glint)
  strip(-0.162, -0.118, 0, 0.039, 0xc6dbe4)
  for (const z of [-0.033, -0.011, 0.011, 0.033]) strip(-0.249, -0.162, z, 0.0059, glint)
}

// Banana-leaf liner, four steamed rice cakes, generous chai poh and a
// sharp sambal on the side. Tiny bamboo forks are tucked under the rim.
function chweeKueh(a: Serving) {
  plate(a, 0xb82826, 0.883)
  const verts: P[] = [
    [-0.409, 0.076, -0.157],
    [-0.29, 0.079, -0.282],
    [0.278, 0.076, -0.29],
    [0.429, 0.087, -0.119],
    [0.387, 0.072, 0.153],
    [0.267, 0.077, 0.294],
    [-0.287, 0.076, 0.302],
    [-0.403, 0.073, 0.19],
  ]
  a.face(0x3e8c40, ...verts.reverse())
  for (let j = -3; j <= 3; j++) a.box(0x65ab4b, 0, 0.079, 0.071 * j, 0.633, 0.004, 0.007, -0.045)
  for (const s of [-1, 1])
    for (const q of [-1, 1]) {
      const p = local(s * 0.163, 0.081, q * 0.135, 0.07 * q)
      const edge = (h: number, r: number) => ring(13, (t) => p(r * sin(t), h, 0.882 * r * cos(t)))
      a.link(edge(0, 0.123), edge(0.078, 0.153), 0xeadebd)
      a.link(edge(0.078, 0.153), edge(0.09, 0.147), white)
      a.link(edge(0.09, 0.147), edge(0.079, 0.086), 0xfff6d3)
      a.face(0xa4531b, ...edge(0.08, 0.094))
      for (let i = 0; i < 16; i++) {
        const v = Math.sqrt((i + 0.1) / 16) * 0.091,
          t = i * 2.29 + q
        const [x, y, z] = p(v * sin(t), 0.115 - v * 0.231, v * 0.82 * cos(t))
        a.box(
          [0x834117, 0xa3541e, 0xcc7e2d, 0xe2a849, 0xb55925][i % 5],
          x,
          y,
          z,
          0.048,
          0.021,
          0.032,
          i * 2,
          0.22 * sin(t),
        )
      }
    }
  a.disc(0xac1f12, 0.354, 0.095, 0.014, 0.066, 0.108, -0.05)
  for (let j = 0; j < 6; j++)
    a.disc(
      j % 2 ? gold : tomato,
      0.36 + sin(j * 4) * 0.04,
      0.097,
      0.012 + 0.066 * cos(j * 4),
      0.013,
      0.009,
      0,
      6,
    )
  for (const sign of [-1, 1]) {
    a.pipe(
      0xdb9e5e,
      [
        [-0.318, 0.101, 0.252],
        [-0.01, 0.112, 0.279],
        [0.213, 0.125, 0.313 + sign * 0.023],
      ],
      [0.007, 0.008, 0.002],
      4,
    )
  }
}

function nasiLemak(a: Serving) {
  plate(a, leaf)
  // Coconut rice with a pandan tip, fried egg, ikan bilis, peanuts,
  // cucumber slices and a spoonful of sambal.
  const center = local(-0.082, 0.055, -0.104, 0.19)
  let prev = ring(20, (t) => center(0.249 * sin(t), 0, 0.234 * cos(t)))
  for (let i = 1; i <= 5; i++) {
    const theta = i * 0.293
    const row = ring(20, (t) =>
      center(0.247 * sin(t) * cos(theta), 0.209 * sin(theta), 0.235 * cos(t) * cos(theta)),
    )
    a.link(prev, row, [0xebd4a6, 0xffedc1, 0xfdf3d5, white, white][i - 1])
    prev = row
  }
  a.face(white, ...prev)
  a.face(leaf, center(-0.037, 0.203, 0), center(0.037, 0.203, 0), center(0.113, 0.371, -0.014))
  a.face(mint, center(-0.037, 0.203, 0), center(0.037, 0.203, 0), center(-0.068, 0.32, -0.074))
  for (let i = 0; i < 18; i++) {
    const f = (i / 18) * 1.1,
      t = i * 2.43
    const [x, y, z] = center(0.247 * sin(t) * sin(f), 0.21 * cos(f), 0.235 * cos(t) * sin(f))
    a.disc(i % 2 ? 0xede3bf : 0xfff8da, x, y + 0.006, z, 0.018, 0.009, t, 5)
  }
  const egg = local(0.217, 0.095, -0.104, 0.45, -0.147)
  const edge = ring(20, (t, i) =>
    egg((0.155 + 0.021 * sin(i * 4)) * sin(t), 0, (0.19 + 0.018 * cos(i * 5)) * cos(t)),
  )
  a.link(
    edge.map(([x, y, z]) => [x, y - 0.022, z]),
    edge,
    0xda903c,
  )
  a.face(white, ...edge)
  const dome = ring(12, (t) => egg(0.087 * sin(t), 0.039, 0.087 * cos(t)))
  a.link(
    ring(12, (t) => egg(0.109 * sin(t), 0.001, 0.109 * cos(t))),
    dome,
    0xfaa523,
  )
  a.face(gold, ...dome)
  a.face(0xffff9f, ...ring(8, (t) => egg(-0.033 + 0.027 * sin(t), 0.041, -0.031 + 0.012 * cos(t))))
  for (let i = 0; i < 3; i++) {
    const x = -0.317 + 0.077 * i,
      z = 0.123 + 0.069 * i,
      h = 0.093 + 0.018 * i
    a.disc(0x236d35, x, h, z, 0.106, 0.083, i * 0.3)
    a.disc(0xbad967, x, h + 0.003, z, 0.093, 0.073, i * 0.3)
    for (const b of [-1, 1]) a.disc(0xf4f2b1, x + 0.039 * b, h + 0.006, z, 0.031, 0.012, 0.46, 7)
  }
  a.disc(0xbd3519, 0.202, 0.096, 0.174, 0.131, 0.137, 0.41, 14)
  for (let i = 0; i < 10; i++) {
    const x = 0.199 + 0.081 * sin(i * 2.57),
      z = 0.172 + 0.077 * cos(i * 2.57)
    a.disc(i % 2 ? 0xed4e21 : 0x8a2912, x, 0.107, z, 0.039, 0.031, i * 0.8)
    a.disc(0xffb332, x, 0.108, z, 0.009, 0.011, i, 6)
  }
  for (let i = 0; i < 13; i++) {
    const h = 0.081 + i * 0.002,
      x = 0.009 + 0.054 * cos(i * 1.73),
      z = 0.28 + sin(i * 2.42) * 0.088
    a.disc(i % 2 ? 0xb7682b : 0xdf9445, x, h, z, 0.035, 0.019, i * 2.3, 7)
    a.box(i % 2 ? 0xb78c5d : 0x7d4324, x + 0.047, h + 0.026, z - 0.057, 0.073, 0.014, 0.012, i * 3.75, 0.3)
  }
}

export function hawkerFood(index: number): T.BufferGeometry {
  const a = new Serving()
  switch (index) {
    case 0:
      chickenRice(a)
      break
    case 1:
      laksa(a)
      break
    case 2:
      cooler(a, true)
      break
    case 3:
      kayaToast(a)
      break
    case 4:
      dimSum(a)
      break
    case 5:
      cooler(a, false)
      break
    case 6:
      tray(a)
      break
    case 7:
      chweeKueh(a)
      break
    case 8:
      nasiLemak(a)
      break
    case 9:
      laksa(a, true)
      break
    default:
      throw new RangeError('Unsupported hawker serving ' + index)
  }
  return a.finish()
}
