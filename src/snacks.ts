// Artwork for small pickups. Each model shares the same vertex-colour material
// as the streets, so a packet or cup still costs just one instanced draw.
import { Art, white, cream, ink } from './art'

type P = [number, number, number]
type Loop = P[]
const { sin, cos, PI, abs } = Math
const tau = PI * 2
const pink = 0xff3170,
  cherry = 0xe82748,
  mango = 0xffba16
const sky = 0xacf4fa,
  silver = 0xb5d0df,
  steel = 0x68899f
const linear = (x: number) => (x <= 10 ? x / 3294.6 : ((x / 255 + 0.055) / 1.055) ** 2.4)
const ring = (n: number, point: (angle: number, i: number) => P) =>
  Array.from({ length: n }, (_, i) => point((i * tau) / n, i))

class Food extends Art {
  // Keep different colour panels separate so their edges stay crisp.
  panel(c: number, ...points: P[]) {
    const start = this.p.length / 3
    const r = linear(c >> 16),
      g = linear((c >> 8) & 255),
      b = linear(c & 255)
    for (const p of points) {
      this.p.push(...p)
      this.c.push(r, g, b)
      this.n.push(0, 0, 0)
    }
    for (let i = 2; i < points.length; i++) this.i.push(start, start + i - 1, start + i)
  }

  bridge(a: Loop, b: Loop, c: number | ((i: number) => number)) {
    for (let i = 0; i < a.length; i++) {
      const j = (i + 1) % a.length
      this.panel(typeof c === 'number' ? c : c(i), a[i], a[j], b[j], b[i])
    }
  }

  // A radial cross-section [height, radius, colour from previous section].
  turn(n: number, rows: [number, number, number][], top?: number) {
    let last: Loop | undefined
    for (const [y, r, c] of rows) {
      const next = ring(n, (u) => [sin(u) * r, y, cos(u) * r])
      if (last) this.bridge(last, next, c)
      else this.panel(c, ...next.slice().reverse())
      last = next
    }
    this.panel(top ?? rows[rows.length - 1][2], ...last!)
  }

  stamp(c: number, center: P, points: Loop) {
    for (let i = 0; i < points.length; i++)
      this.panel(c, center, points[i], points[(i + 1) % points.length])
  }

  disc(c: number, x: number, y: number, z: number, rx: number, rz: number, n = 10) {
    this.panel(c, ...ring(n, (t) => [x + rx * sin(t), y, z + rz * cos(t)]))
  }
}

function sweet(a: Food) {
  // Pinched foil at both ends, with spiral stripes and crinkled gold hems.
  const middle = (x: number, r: number) =>
    ring(16, (t) => [x, 0.195 + r * cos(t - 1.9 * x), r * sin(t - 1.9 * x)])
  let last = middle(-0.3, 0.055)
  for (const [x, r] of [
    [-0.235, 0.139],
    [-0.145, 0.182],
    [0, 0.195],
    [0.145, 0.182],
    [0.235, 0.139],
    [0.3, 0.055],
  ]) {
    const next = middle(x, r)
    a.bridge(last, next, (i) => [white, 0xff6a97, pink, 0xee185c][i % 4])
    last = next
  }
  for (const s of [-1, 1]) {
    const flare = (d: number, radius: number) =>
      ring(12, (u, i) => {
        const pleat = 1 + (i % 2 ? -0.27 : 0.05)
        const twist = u + d * s * 2.7
        return [
          s * (d - (i % 2 ? 0.022 : 0)),
          0.195 + radius * cos(twist) * pleat,
          radius * sin(twist) * pleat,
        ]
      })
    const neck = flare(0.3, 0.071),
      fold = flare(0.431, 0.143),
      seam = flare(0.45, 0.152),
      edge = flare(0.5, 0.179)
    a.bridge(neck, fold, (i) => (i % 2 ? 0xffac0d : 0xffdb34))
    a.bridge(fold, seam, cream)
    a.bridge(seam, edge, (i) => (i % 2 ? 0xff8317 : mango))
    a.panel(0xff8721, ...neck)
  }
}

function tissue(a: Food) {
  const aqua = 0x12c5d8,
    teal = 0x0685aa,
    blue = 0x046ba3
  // Squared-off oval section of a soft pocket pack.
  const section = (y: number, w: number, d: number) =>
    ring(16, (t) => {
      const square = (u: number) => Math.sign(u) * Math.pow(abs(u), 0.41)
      return [w * square(sin(t)), y, d * square(cos(t))]
    })
  const base = section(0, 0.391, 0.236),
    edge = section(0.042, 0.443, 0.304)
  const belt = section(0.148, 0.45, 0.304),
    upper = section(0.219, 0.435, 0.29),
    lid = section(0.255, 0.382, 0.244)
  a.panel(teal, ...base.slice().reverse())
  a.bridge(base, edge, blue)
  a.bridge(edge, belt, aqua)
  a.bridge(belt, upper, teal)
  a.bridge(upper, lid, aqua)
  a.panel(0x42e1eb, ...lid)
  for (const s of [-1, 1]) {
    // Serrated sealed ends.
    for (let i = 0; i < 10; i++) {
      const z = -0.259 + 0.0518 * i
      const lip = (k: number): P => [
        s * (i % 2 === k ? 0.5 : 0.485),
        0.114 + (i % 2 === k ? 0 : 0.019),
        z + k * 0.0518,
      ]
      a.panel(i % 2 ? sky : 0x7cd6ed, [s * 0.35, 0.115, z], lip(0), lip(1), [s * 0.35, 0.115, z + 0.0518])
    }
    // High-contrast floral roundels on the long faces.
    const side = (x: number, y: number): P => [x, y, s * (0.315 - 0.075 * y)]
    for (let i = 0; i < 5; i++) {
      const u = (tau * i) / 5
      a.panel(
        white,
        side(0, 0.128),
        side(0.101 * sin(u - 0.54), 0.128 + 0.072 * cos(u - 0.54)),
        side(0.138 * sin(u), 0.128 + 0.098 * cos(u)),
        side(0.101 * sin(u + 0.54), 0.128 + 0.072 * cos(u + 0.54)),
      )
    }
    a.panel(pink, ...ring(8, (t) => [0.045 * sin(t), 0.128 + 0.038 * cos(t), s * 0.32]))
    // Flower motifs on each end of the top.
    for (let i = 0; i < 5; i++) {
      const u = (tau * i) / 5
      a.disc(white, 0.292 * s + 0.043 * sin(u), 0.257, 0.106 * s + 0.043 * cos(u), 0.031, 0.031, 6)
    }
    a.disc(mango, 0.292 * s, 0.259, 0.106 * s, 0.03, 0.03, 8)
  }
  a.disc(white, 0, 0.257, 0, 0.27, 0.156, 16)
  a.disc(pink, 0, 0.26, 0, 0.238, 0.126, 16)
  a.disc(0x8b245d, 0, 0.264, 0, 0.186, 0.06, 12)
  // Two curled sheets. The overhang is folded back toward the player.
  const folds = [
    [-0.167, 0.383, -0.053],
    [-0.119, 0.464, -0.029],
    [-0.034, 0.423, 0.022],
    [0.039, 0.506, -0.053],
    [0.133, 0.45, -0.015],
    [0.182, 0.394, 0.041],
  ]
  const front: Loop = [],
    rear: Loop = [],
    foot: Loop = []
  for (const [x, y, z] of folds) {
    front.push([x, y, z])
    rear.push([x + 0.018, y - 0.082, z + 0.11])
    foot.push([x * 0.75, 0.259, z * 0.46])
  }
  for (let i = 0; i < front.length - 1; i++) {
    a.panel(i % 2 ? 0xe0f4ff : white, foot[i], foot[i + 1], front[i + 1], front[i])
    a.panel(i % 2 ? white : 0xc0e3ff, front[i], front[i + 1], rear[i + 1], rear[i])
  }
}

// Project the label onto the faces of a twelve-sided drink container.
function wrap(r: number, x: number) {
  const d = abs(x)
  return d < r * 0.5 ? r - d * 0.26794919 : r * 1.3660254 - d
}

function kopi(a: Food) {
  const coffee = 0x733219,
    caramel = 0xbf6736
  a.turn(
    12,
    [
      [0, 0.197, coffee],
      [0.207, 0.236, caramel],
      [0.211, 0.25, 0xe1442b],
      [0.24, 0.254, cherry],
      [0.449, 0.28, cream],
      [0.48, 0.284, cherry],
      [0.483, 0.271, coffee],
      [0.665, 0.295, caramel],
      [0.674, 0.333, 0xaed5de],
      [0.718, 0.333, white],
      [0.739, 0.307, 0xe6fbff],
      [0.739, 0.263, white],
      [0.716, 0.252, 0xb0ddea],
    ],
    coffee,
  )
  // Twin cream and vermilion coffee-bean medallions.
  for (const side of [1, -1]) {
    const badge = (x: number, y: number, d = 0): P => [
      x,
      0.345 + y,
      side * (wrap(0.271 + 0.129 * y, x) + d),
    ]
    a.stamp(
      cherry,
      badge(0, 0),
      ring(12, (t) => badge(0.113 * sin(t), 0.095 * cos(t))),
    )
    a.stamp(
      white,
      badge(0, 0, 0.004),
      ring(10, (t) => badge(0.049 * sin(t) + 0.031 * cos(t), 0.067 * cos(t), 0.004)),
    )
    a.panel(coffee, badge(-0.033, -0.062, 0.007), badge(0.017, 0.001, 0.007), badge(-0.009, 0.002, 0.007))
    a.panel(coffee, badge(0.033, 0.062, 0.007), badge(-0.009, 0.002, 0.007), badge(0.017, 0.001, 0.007))
  }
  // Draw the ice over the coffee to avoid alpha sorting in instanced draws.
  for (const [x, z, yaw] of [
    [-0.12, -0.07, 0.38],
    [-0.077, 0.114, -0.28],
    [0.12, -0.083, -0.7],
    [0.077, 0.132, 0.61],
  ]) {
    a.box(0xf3b569, x, 0.716, z, 0.117, 0.033, 0.115, yaw, 0, 0.14)
    a.panel(
      cream,
      [x - 0.039, 0.736, z - 0.031],
      [x - 0.022, 0.736, z - 0.031],
      [x - 0.022, 0.736, z + 0.031],
      [x - 0.039, 0.736, z + 0.031],
    )
  }
  const tube = (y: number, r = 0.028) =>
    ring(6, (t) => [0.035 + 0.35 * (y - 0.71) + sin(t) * r, y, cos(t) * r])
  for (let i = 0; i < 7; i++)
    a.bridge(tube(0.712 + 0.041 * i), tube(0.753 + 0.041 * i), i % 2 ? white : cherry)
  a.bridge(tube(0.999), tube(0.999, 0.017), white)
  a.panel(0x612242, ...tube(0.999, 0.017))
}

function puff(a: Food) {
  // A convex pastry along a half moon. One side is folded flat, the other
  // pinched in overlapping pleats along the outer curve.
  const crust = 0xfb9624
  const half = (angle: number, t: number): P => {
    const r = cos(angle)
    return [0.464 * sin(angle), 0.195 + 0.193 * r * cos(t), -0.205 + r * (0.253 + 0.263 * sin(t))]
  }
  const cross = (j: number) => ring(10, (t) => half((j / 14 - 0.5) * PI, t))
  const tones = [
    0xffb836, 0xf69b16, 0xe77b13, 0xcb6113, 0xc45910, 0xdb680d, 0xf38213, 0xf5a01a, 0xffad28, 0xffc33c,
  ]
  for (let j = 1; j < 13; j++) a.bridge(cross(j), cross(j + 1), (i) => tones[i])
  for (const s of [-1, 1]) {
    const end = cross(s < 0 ? 1 : 13)
    for (let j = 0; j < 10; j++) a.panel(crust, [0.464 * s, 0.195, -0.205], end[j], end[(j + 1) % 10])
  }
  let last: Loop | undefined
  for (let i = 0; i <= 24; i++) {
    const u = PI * (i / 24 - 0.5),
      radius = (i % 2 ? 0.074 : 0.053) * (0.66 + 0.34 * cos(u))
    const next = ring(5, (t) => {
      const angle = u + 0.068 * cos(t)
      return [
        (0.45 + radius * sin(t)) * sin(angle),
        0.192 + radius * cos(t),
        -0.205 + (0.505 + radius * sin(t)) * cos(angle),
      ]
    })
    if (last)
      a.bridge(last, next, (j) => (j <= 1 ? (i % 2 ? 0xffe17d : 0xffbb37) : i % 2 ? crust : 0xd97618))
    else a.panel(crust, ...next)
    last = next
  }
  a.panel(crust, ...last!)
  // Small toasted blisters in the flaky crust.
  for (const [u, t, r] of [
    [-0.45, -0.48, 0.017],
    [0.28, 0.04, 0.022],
    [0.08, 0.47, 0.013],
    [-0.1, -0.58, 0.013],
    [0.55, -0.61, 0.017],
    [-0.69, 0.21, 0.011],
    [0.4, 0.32, 0.018],
    [-0.21, 0.26, 0.022],
  ]) {
    const [x, y, z] = half(u, t)
    a.disc(0xc8691c, x, y + 0.003, z, r * 1.24, r * 0.71, 6)
  }
}

function soda(a: Food) {
  const orange = 0xff661d,
    orangeLight = 0xffac14,
    cola = 0xed3920
  a.turn(12, [
    [0, 0.211, steel],
    [0.021, 0.235, silver],
    [0.056, 0.247, white],
    [0.116, 0.278, cola],
    [0.843, 0.278, orange],
    [0.916, 0.242, cola],
    [0.937, 0.246, steel],
    [0.949, 0.264, white],
    [0.99, 0.264, silver],
    [1, 0.25, white],
    [1, 0.218, 0xedfbff],
    [0.979, 0.205, steel],
    [0.979, 0.184, silver],
  ])
  // Wrap the label around the can, including the citrus-soda wave.
  const band = (h: number) =>
    ring(12, (t) => [0.281 * sin(t), h + 0.126 * sin(2 * t + 0.26), 0.281 * cos(t)])
  a.bridge(band(0.302), band(0.391), orangeLight)
  a.bridge(band(0.391), band(0.545), white)
  a.bridge(band(0.545), band(0.589), 0x038e8a)
  for (const s of [-1, 1]) {
    const logo = (x: number, y: number, d = 0): P => [x, 0.484 + y, s * (wrap(0.287, x) + d)]
    a.stamp(
      0x069983,
      logo(0, 0),
      ring(12, (t) => logo(0.164 * sin(t), 0.164 * cos(t))),
    )
    a.stamp(
      cream,
      logo(0, 0, 0.005),
      ring(12, (t) => logo(0.142 * sin(t), 0.142 * cos(t), 0.005)),
    )
    for (let j = 0; j < 6; j++) {
      const u = (j * tau) / 6
      a.panel(
        mango,
        logo(0.018 * sin(u), 0.018 * cos(u), 0.009),
        logo(0.119 * sin(u - 0.431), 0.119 * cos(u - 0.431), 0.009),
        logo(0.132 * sin(u), 0.132 * cos(u), 0.009),
        logo(0.119 * sin(u + 0.431), 0.119 * cos(u + 0.431), 0.009),
      )
    }
    a.panel(
      0x397d28,
      logo(-0.033, 0.146, 0.012),
      logo(-0.112, 0.214, 0.012),
      logo(-0.174, 0.221, 0.012),
      logo(-0.141, 0.158, 0.012),
    )
    a.panel(0x83c937, logo(-0.033, 0.146, 0.012), logo(-0.112, 0.214, 0.012), logo(-0.174, 0.221, 0.012))
  }
  a.disc(ink, 0, 0.981, 0.106, 0.093, 0.068)
  a.disc(white, 0, 0.989, -0.045, 0.076, 0.118)
  a.disc(steel, 0, 0.99, -0.083, 0.043, 0.047, 8)
  a.disc(silver, 0, 0.991, 0.022, 0.025, 0.022, 8)
}

function dragon(a: Food) {
  // Magenta skin with three whorls of curved, green-tipped bracts.
  a.turn(12, [
    [0, 0.095, 0x8e154d],
    [0.053, 0.196, 0xe91c61],
    [0.172, 0.296, 0xfe1c6c],
    [0.34, 0.35, 0xff277a],
    [0.52, 0.339, 0xfc2177],
    [0.68, 0.281, 0xff4684],
    [0.784, 0.182, 0xfa3572],
    [0.824, 0.098, 0xce1650],
  ])
  for (const [n, base, r, bow, length] of [
    [6, 0.055, 0.183, 0.224, 0.255],
    [7, 0.217, 0.277, 0.193, 0.269],
    [7, 0.398, 0.297, 0.141, 0.298],
    [6, 0.588, 0.24, 0.102, 0.317],
    [4, 0.716, 0.081, 0.125, 0.294],
  ]) {
    for (let j = 0; j < n; j++) {
      const u = ((j + 0.5) * tau) / n + base * 4.2
      const blade = (t: number, side = 0, fold = 0): P => {
        const h = base + t * length
        const angle = u + 0.245 * t
        const radius = r + bow * (0.58 * sin(t * 1.74) + 0.42 * t * t) - fold
        return [radius * sin(angle) + side * cos(angle), h, radius * cos(angle) - side * sin(angle)]
      }
      const width = n === 4 ? 0.073 : 0.111
      const start = blade(0)
      const m = blade(0.51),
        left = blade(0.51, -width, 0.041),
        right = blade(0.51, width, 0.041)
      const mid = blade(0.7),
        l = blade(0.7, -width * 0.7, 0.025),
        q = blade(0.7, width * 0.7, 0.025)
      const tip = blade(0.945 + 0.045 * sin(j))
      a.panel(0xe91053, start, left, m)
      a.panel(0xff6190, start, m, right)
      a.panel(0x75a421, left, l, mid, m)
      a.panel(0xc0d534, m, mid, q, right)
      a.panel(0x2a932f, l, tip, mid)
      a.panel(0x99da29, q, mid, tip)
    }
  }
}

export function snack(k: number): ReturnType<Art['geo']> {
  const a = new Food()
  ;[sweet, tissue, kopi, puff, soda, dragon][k](a)
  const g = a.geo()
  g.computeVertexNormals()
  return g
}
