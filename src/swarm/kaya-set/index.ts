// Kaya set: toast, curry puff, the kopitiam plate and two kopi vessels.
// One unit is the item's span in specs. Near and far versions are built from
// the same measurements, so an item keeps its outline as it gets closer.
import type * as T from 'three'
import { ink, red, white } from '../../art'
import { Body, type P } from '../../coachwork'

export type Row = [y: number, radius: number, color: number]
type Place = (x: number, y: number, z: number) => P
const { PI, cos, sin } = Math
const tau = PI * 2

const glaze = 0xf3fbf6,
  shade = 0xc4dfe6,
  jade = 0x0d9c86
const kaya = 0x8fae1f,
  kayaDark = 0x6d8a12,
  butter = 0xffe45c
const crust = 0xa65320,
  toasted = 0xd98534,
  crumb = 0xf8cf86
const pastry = 0xf6a127,
  brown = 0xc9661a,
  curry = 0xf08a12
const milk = 0xffe9bf,
  caramel = 0xc67a3c,
  coffee = 0x5a2812,
  glass = 0xd7f5fb,
  glassDark = 0x93c3d2
const gilt = 0xffb51c,
  giltDark = 0xe48a0c,
  giltLight = 0xffdf6a

/** Shared kopitiam plate. A broad glazed band survives at 20 pixels, where
 * two hairlines used to blur to white. Dishes rest at 0.042, as before. */
export const plateRows = (edge: number, far = false): Row[] =>
  far
    ? [
        [0, 0.28, shade],
        [0.09, 0.5, glaze],
        [0.088, 0.43, edge],
        [0.05, 0.37, shade],
      ]
    : [
        [0, 0.262, shade],
        [0.018, 0.27, glaze],
        [0.026, 0.36, shade],
        [0.074, 0.5, glaze],
        [0.092, 0.494, edge],
        [0.086, 0.446, edge],
        [0.042, 0.368, 0xdcebe8],
      ]

export class Tableware extends Body {
  ring(n: number, y: number, r: number, aspect = 1, x = 0, z = 0): P[] {
    return Array.from({ length: n }, (_, i): P => {
      const t = (i * tau) / n
      return [x + r * cos(t), y, z + r * sin(t) * aspect]
    })
  }
  /** Turn a radial section. Each row colours the wall leading up to it. */
  lathe(rows: Row[], top: number, n: number, aspect = 1, base = true) {
    let last: P[] | undefined
    for (const [y, r, tint] of rows) {
      const next = this.ring(n, y, r, aspect)
      if (last) this.connect(last, next, tint)
      else if (base) this.face(tint, ...next)
      last = next
    }
    this.face(top, ...last!.reverse())
  }
  plate(edge: number, aspect = 1, far = false) {
    this.lathe(plateRows(edge, far), white, far ? 10 : 20, aspect, !far)
  }
  /** A bent tube, such as a cup handle. Ends sit inside the vessel wall. */
  bend(path: P[], r: number, tint: number, n = 5) {
    for (let i = 1; i < path.length; i++) this.tube(path[i - 1], path[i], r, tint, n)
  }
  /** Three-sided crumb: large enough to catch a cel-shaded edge. */
  crumb(tint: number, [x, y, z]: P, r: number, turn: number) {
    const p = [0, 1, 2].map((i): P => {
      const t = turn + (i * tau) / 3
      return [x + r * cos(t), y, z + r * 0.8 * sin(t)]
    })
    const peak: P = [x + r * 0.2 * cos(turn), y + r * 0.95, z]
    for (let i = 0; i < 3; i++) this.face(tint, p[i], peak, p[(i + 1) % 3])
  }
}

function place(x: number, y: number, z: number, yaw: number, slope = 0): Place {
  const c = cos(yaw),
    s = sin(yaw)
  return (u, h, v) => [x + u * c - v * s, y + h + u * slope, z + u * s + v * c]
}
const slab = (p: Place, y: number, w: number, d: number, bevel: number): P[] =>
  (
    [
      [-w + bevel, -d],
      [w - bevel, -d],
      [w, -d + bevel],
      [w, d - bevel],
      [w - bevel, d],
      [-w + bevel, d],
      [-w, d - bevel],
      [-w, -d + bevel],
    ] as const
  ).map(([u, v]) => p(u, y, v))

// Thin crisp bread, kaya, a cold slab of butter, bread. The fillings are
// thicker than life and stand proud, so all four stripes read from above.
const half = 0.225,
  deep = 0.118
function finger(b: Tableware, p: Place, far: boolean) {
  const slices: [y: number, w: number, d: number, tint: number][] = far
    ? [
        [0.055, half, deep, toasted],
        [0.092, half + 0.012, deep + 0.012, kaya],
        [0.134, half + 0.004, deep + 0.004, butter],
        [0.186, half, deep, toasted],
      ]
    : [
        [0.05, half, deep, toasted],
        [0.058, half + 0.014, deep + 0.014, kayaDark],
        [0.09, half + 0.016, deep + 0.016, kaya],
        [0.094, half + 0.004, deep + 0.004, butter],
        [0.134, half + 0.006, deep + 0.006, butter],
        [0.14, half, deep, crust],
        [0.182, half, deep, crumb],
        [0.194, half - 0.012, deep - 0.012, crust],
      ]
  // Four corners are enough at a distance; the near slice is chamfered.
  const layer = (y: number, w: number, d: number): P[] =>
    far
      ? [p(-w, y, -d), p(w, y, -d), p(w, y, d), p(-w, y, d)]
      : slab(p, y, w, d, 0.026)
  let last = layer(0, half - 0.01, deep - 0.01)
  if (!far) b.face(crust, ...last)
  for (const [y, w, d, tint] of slices) {
    const next = layer(y, w, d)
    b.connect(last, next, tint)
    last = next
  }
  if (far) {
    b.face(toasted, ...last.reverse())
    return
  }
  const inset = layer(0.196, half - 0.042, deep - 0.036)
  b.connect(last, inset, crust)
  b.face(toasted, ...inset.reverse())
  // Two long golden patches and a few dark blisters from the charcoal grill.
  for (const [u, v, w, d, tint] of [
    [-0.075, -0.024, 0.082, 0.028, 0xf5b04f],
    [0.085, 0.026, 0.07, 0.026, 0xf5b04f],
    [0.09, -0.04, 0.02, 0.014, crust],
    [-0.02, 0.045, 0.024, 0.014, crust],
    [-0.135, 0.038, 0.017, 0.013, crust],
  ])
    b.face(tint, p(u - w, 0.199, v), p(u - w * 0.4, 0.199, v + d), p(u + w, 0.199, v + d * 0.3), p(u + w * 0.4, 0.199, v - d))
  // Kaya squeezed over the lower slice.
  for (const [s, u, w, drop] of [
    [1, -0.09, 0.04, 0.05],
    [1, 0.11, 0.028, 0.032],
    [-1, 0.05, 0.042, 0.046],
  ]) {
    const v = s * (deep + 0.02)
    b.face(kaya, p(u - w, 0.086, v), p(u + w, 0.086, v), p(u + w * 0.62, 0.066 - drop * 0.6, v), p(u, 0.058 - drop, v), p(u - w * 0.62, 0.066 - drop * 0.6, v))
  }
}

export function kayaToast(far = false): T.BufferGeometry {
  const b = new Tableware()
  b.plate(jade, 0.84, far)
  finger(b, place(-0.03, 0.046, -0.142, 0.07), far)
  finger(b, place(0.025, 0.046, 0.136, -0.09), far)
  // The third one straddles both, with its cut face turned out.
  finger(b, place(0, 0.244, 0, 0.92), far)
  if (!far)
    for (const [i, [x, z, r]] of [
      [0.315, 0.04, 0.034],
      [0.352, -0.075, 0.022],
      [0.29, -0.035, 0.021],
      [-0.318, 0.05, 0.031],
      [-0.345, -0.05, 0.02],
      [-0.27, 0.205, 0.024],
      [0.275, -0.215, 0.027],
      [0.05, 0.29, 0.02],
    ].entries())
      b.crumb(i % 3 ? toasted : crust, [x, 0.044, z], r, i * 1.7)
  return b.geo()
}

// Half-moon pastry lying on its flat side, with one corner torn off. `a`
// runs along the fold from -90 to 90 degrees and `t` around the body. The
// cut leans back so its filling faces the chase camera.
const tear = 0.72
function shell(a: number, t: number, scale = 1): P {
  const r = cos(a) * scale,
    up = cos(t)
  return [
    0.43 * sin(a) - (a >= tear && up > 0 ? 0.1 * scale * up : 0),
    0.075 + (up > 0 ? 0.27 * cos(a) ** 0.72 * scale : 0.06) * up,
    -0.24 + cos(a) * 0.24 + 0.24 * r * sin(t),
  ]
}

export function curryPuff(far = false): T.BufferGeometry {
  const b = new Tableware()
  const around = far ? 6 : 10
  const cuts = far
    ? [-1.15, -0.5, 0, tear]
    : [-1.36, -1.06, -0.74, -0.42, -0.1, 0.22, 0.5, tear]
  // A six-sided dome is lower than a ten-sided one. Lift it to match.
  const loop = (a: number, scale = 1) =>
    Array.from({ length: around }, (_, i): P => {
      const [x, y, z] = shell(a, ((i + 0.5) * tau) / around, scale)
      return [x, far ? y * 1.12 : y, z]
    })
  // Egg-washed on top, deep brown where it sat in the oil.
  const tones = far
    ? [0xffbd43, pastry, brown, brown, pastry, 0xffbd43]
    : [0xffcb57, 0xffb435, pastry, 0xdf7f1c, brown, brown, 0xdf7f1c, pastry, 0xffb435, 0xffcb57]
  let last = loop(cuts[0])
  const point: P = [-0.43, 0.075, -0.24]
  for (let i = 0; i < around; i++) b.face(tones[i], point, last[(i + 1) % around], last[i])
  for (const a of cuts.slice(1)) {
    const next = loop(a)
    // Vertex i sits half a step on, so face i spans the tone boundary.
    b.connect(next, last, tones.slice(1).concat(tones[0]))
    last = next
  }
  // Brown edge, pale flaky layers, then potato curry.
  const flaky = loop(tear, 0.86),
    fill = loop(tear, 0.7)
  b.connect(flaky, last, 0xffe3a0)
  if (!far) b.connect(fill, flaky, [brown, 0xffd07a])
  if (far) {
    // One bulging facet stands in for the potato at a distance.
    const heap: P = [0.335, 0.14, -0.05]
    for (let i = 0; i < around; i++) b.face(curry, heap, flaky[(i + 1) % around], flaky[i])
  } else b.face(curry, ...fill)
  // Rope crimp: fat twists around the curved edge.
  const steps = far ? 6 : 17
  let rope: P[] | undefined
  for (let i = 0; i <= steps; i++) {
    const u = -PI / 2 + ((tear + PI / 2) * i) / steps
    const r = far ? 0.06 : (i % 2 ? 0.088 : 0.054) * (0.72 + 0.28 * cos(u))
    const n = far ? 4 : 5
    const next = Array.from({ length: n }, (_, j): P => {
      const t = (j * tau) / n
      const v = u + (far ? 0 : 0.075 * cos(t))
      return [
        (0.425 + r * sin(t)) * sin(v),
        0.07 + r * 0.75 * cos(t),
        -0.24 + (0.505 + r * sin(t)) * cos(v),
      ]
    })
    if (rope) b.connect(next, rope, i % 2 ? 0xffd368 : 0xeb921f)
    rope = next
  }
  b.face(0xffe3a0, ...rope!)
  if (far) return fit(b)
  // Potato, carrot, a wedge of egg and a curry leaf spill from the tear.
  const [x, y, z] = [0.246, 0.165, -0.06]
  b.box(0xffdf5e, x - 0.012, y + 0.05, z - 0.045, 0.09, 0.085, 0.085, 0.5, 0.35)
  b.box(0xffc93a, x + 0.045, y - 0.062, z + 0.075, 0.1, 0.085, 0.09, -0.3, -0.2)
  b.box(0xf4611f, x + 0.012, y + 0.018, z + 0.05, 0.075, 0.06, 0.068, 0.9, 0.3)
  b.box(white, x + 0.045, y - 0.056, z - 0.058, 0.085, 0.085, 0.115, 0.2, 0.25)
  b.box(0xffb000, x + 0.078, y - 0.044, z - 0.055, 0.04, 0.05, 0.065, 0.2, 0.25)
  b.box(0x4f8a24, x + 0.046, y - 0.012, z + 0.004, 0.036, 0.034, 0.07, -0.4, 0.4)
  // Flakes cling to the broken lip and gather right under it. Loose ones
  // further out would hover once the puff is stuck to the husk.
  for (const [i, [cx, cy, cz, r]] of [
    [0.315, 0.012, 0.085, 0.042],
    [0.325, 0.012, -0.075, 0.036],
    [0.262, 0.012, 0.16, 0.034],
    [0.252, 0.262, 0.0, 0.034],
    [0.272, 0.205, 0.075, 0.028],
  ].entries())
    b.crumb([0xffc93a, 0xffd368, brown, 0xffe3a0, 0xffd368][i], [cx, cy, cz], r, i * 2.1)
  // Fried blisters on the crown.
  for (const [a, t, r] of [
    [-0.72, 0.18, 0.026],
    [-0.28, -0.36, 0.03],
    [0.05, 0.3, 0.024],
    [0.3, -0.28, 0.022],
  ]) {
    const at = (da: number, dt: number): P => {
      const [px, py, pz] = shell(a + da, t + dt)
      return [px, py + 0.008, pz]
    }
    b.face(brown, at(-r * 2, 0), at(0, r * 5), at(r * 2.4, 0), at(0, -r * 5))
  }
  return fit(b)
}

// The torn corner leaves the pastry off-centre. Fill the item's span again
// and set its lowest point on the floor.
function fit(b: Tableware) {
  let floor = Infinity
  for (let i = 1; i < b.p.length; i += 3) floor = Math.min(floor, b.p[i])
  for (let i = 0; i < b.p.length; i += 3) {
    b.p[i] = (b.p[i] + 0.052) * 1.07
    b.p[i + 1] = (b.p[i + 1] - floor) * 1.07
    b.p[i + 2] = (b.p[i + 2] - 0.01) * 1.07
  }
  return b.geo()
}

/** Iced kopi in the thick handled glass used by drinks stalls. Condensed
 * milk stays pale at the bottom and mixes to black at the top. */
export function kopiPeng(far = false): T.BufferGeometry {
  const b = new Tableware()
  b.lathe(
    far
      ? [
          [0, 0.2, glassDark],
          [0.07, 0.214, glass],
          [0.2, 0.226, milk],
          [0.38, 0.242, caramel],
          [0.64, 0.266, coffee],
          [0.74, 0.286, glass],
        ]
      : [
          [0, 0.2, glassDark],
          [0.03, 0.216, glassDark],
          [0.075, 0.214, glass],
          [0.18, 0.224, milk],
          [0.27, 0.232, 0xe8b373],
          [0.4, 0.244, caramel],
          [0.51, 0.254, 0x8c4a22],
          [0.65, 0.266, coffee],
          [0.67, 0.284, glassDark],
          [0.735, 0.29, glass],
          [0.74, 0.25, white],
          [0.695, 0.244, glassDark],
        ],
    0x7a3c1c,
    far ? 7 : 12,
  )
  // D-shaped handle, open enough to see the floor through it.
  b.bend(
    far
      ? [[0.24, 0.58, 0], [0.42, 0.52, 0], [0.4, 0.26, 0], [0.22, 0.2, 0]]
      : [[0.25, 0.59, 0], [0.37, 0.6, 0], [0.435, 0.52, 0], [0.43, 0.36, 0], [0.36, 0.25, 0], [0.21, 0.22, 0]],
    0.034,
    glass,
    far ? 3 : 6,
  )
  const straw = (t: number): P => [-0.06 - 0.13 * t, 0.62 + 0.36 * t, 0.05 - 0.02 * t]
  if (far) {
    b.box(milk, 0.09, 0.755, -0.05, 0.17, 0.1, 0.17, 0.5)
    b.tube(straw(0.2), straw(1), 0.034, red, 4, true)
    return b.geo()
  }
  for (const [x, z, yaw, h] of [
    [0.115, -0.055, 0.4, 0.735],
    [-0.055, -0.135, -0.35, 0.715],
    [0.055, 0.125, 0.75, 0.72],
    [-0.15, 0.0, 0.2, 0.705],
  ]) {
    b.box(0xffdda6, x, h, z, 0.135, 0.095, 0.13, yaw, 0.16, -0.12)
    b.box(white, x - 0.012, h + 0.05, z - 0.02, 0.075, 0.008, 0.05, yaw, 0.16, -0.12)
  }
  // Reflections on alternate panels read as glass without transparency.
  const side = (i: number, f: number, y: number): P => {
    const t = ((i + f) * tau) / 12
    const wall = (0.2145 + (y - 0.075) * 0.0895) * cos(PI / 12)
    const r = (wall + 0.007) / cos((f - 0.5) * (tau / 12))
    return [r * cos(t), y, r * sin(t)]
  }
  for (const i of [2, 5, 8]) {
    b.face(white, side(i, 0.2, 0.3), side(i, 0.2, 0.62), side(i, 0.46, 0.62), side(i, 0.46, 0.24))
    b.face(glass, side(i, 0.62, 0.42), side(i, 0.62, 0.62), side(i, 0.76, 0.62), side(i, 0.76, 0.38))
  }
  for (let i = 0; i < 5; i++) b.tube(straw(i / 5), straw((i + 1) / 5), 0.03, i % 2 ? white : red, 6)
  const [x, y, z] = straw(1)
  b.face(ink, ...b.ring(6, y + 0.001, 0.027, 1, x, z).reverse())
  return b.geo()
}

// A slightly oversized cup keeps the power-up readable from across the aisle.
function enlarge(b: Tableware, start: number) {
  for (let i = start; i < b.p.length; i += 3) {
    b.p[i] *= 1.1
    b.p[i + 1] = 0.05 + (b.p[i + 1] - 0.05) * 1.12
    b.p[i + 2] *= 1.1
  }
}

/** Golden kopi: the squat, thick-lipped porcelain cup on its saucer. */
export function goldenCup(far = false): T.BufferGeometry {
  const b = new Tableware()
  const n = far ? 8 : 16
  b.lathe(
    far
      ? [
          [0, 0.26, giltDark],
          [0.09, 0.5, gilt],
          [0.055, 0.34, gilt],
        ]
      : [
          [0, 0.24, giltDark],
          [0.02, 0.26, giltDark],
          [0.075, 0.49, gilt],
          [0.093, 0.5, giltLight],
          [0.09, 0.46, giltLight],
          [0.056, 0.34, gilt],
        ],
    giltLight,
    n,
    1,
    !far,
  )
  const start = b.p.length
  const cup: Row[] = far
    ? [
        [0.05, 0.16, giltDark],
        [0.27, 0.27, gilt],
        [0.48, 0.3, gilt],
        [0.535, 0.302, white],
        [0.51, 0.24, white],
      ]
    : [
        [0.05, 0.158, giltDark],
        [0.085, 0.165, giltDark],
        [0.115, 0.15, giltDark],
        [0.19, 0.232, gilt],
        [0.3, 0.276, gilt],
        [0.44, 0.288, gilt],
        [0.5, 0.306, giltLight],
        [0.535, 0.302, white],
        [0.535, 0.256, white],
        [0.48, 0.244, milk],
      ]
  // The saucer hides the foot.
  b.lathe(cup, far ? coffee : 0xb8692c, n, 1, false)
  if (far) {
    b.bend([[0.27, 0.45, 0], [0.43, 0.43, 0], [0.4, 0.27, 0], [0.22, 0.21, 0]], 0.036, gilt, 3)
    enlarge(b, start)
    return b.geo()
  }
  // Black kopi inside a caramel ring, with one curved highlight.
  b.face(coffee, ...b.ring(14, 0.483, 0.208).reverse())
  const arc = (t: number, r: number): P => [r * cos(t), 0.486, r * sin(t)]
  for (let i = 0; i < 3; i++) {
    const t = 3.5 + i * 0.3
    b.face(milk, arc(t, 0.13), arc(t, 0.17), arc(t + 0.3, 0.17), arc(t + 0.3, 0.13))
  }
  b.bend([[0.27, 0.45, 0], [0.38, 0.465, 0], [0.44, 0.4, 0], [0.42, 0.3, 0], [0.34, 0.235, 0], [0.23, 0.22, 0]], 0.036, gilt, 6)
  // Peony and leaves on both faces, in the usual kopitiam green.
  for (const s of [-1, 1]) {
    const on = (u: number, y: number, lift = 0): P => {
      const r = 0.283 + (y - 0.36) * 0.09 + lift
      return [s * r * sin(u), y, s * r * cos(u)]
    }
    for (const q of [-1, 1]) {
      b.face(jade, on(q * 0.2, 0.33, 0.008), on(q * 0.42, 0.4, 0.008), on(q * 0.7, 0.35, 0.008), on(q * 0.42, 0.295, 0.008))
    }
    for (let i = 0; i < 5; i++) {
      const a = (i * tau) / 5
      const petal = (r: number, da: number) => on((r * sin(a + da)) / 0.283, 0.355 + r * cos(a + da), 0.014)
      b.face(white, petal(0, 0), petal(0.07, -0.55), petal(0.092, 0), petal(0.07, 0.55))
    }
    b.face(red, ...[0, 1, 2, 3, 4].map((i) => on((0.027 * sin((i * tau) / 5)) / 0.283, 0.355 + 0.027 * cos((i * tau) / 5), 0.019)))
  }
  enlarge(b, start)
  // Teaspoon resting in the saucer.
  const spoon = place(-0.02, 0.098, 0.385, 0.14)
  const strip = (u: number, v: number, w: number): P[] => [spoon(u, 0, -w), spoon(v, 0.012, -w * 0.7), spoon(v, 0.012, w * 0.7), spoon(u, 0, w)]
  b.face(0xf4fbff, ...strip(-0.06, 0.3, 0.017))
  b.face(0xf4fbff, ...Array.from({ length: 8 }, (_, i) => spoon(-0.12 + 0.078 * cos((i * tau) / 8), 0.002, 0.048 * sin((i * tau) / 8))))
  b.face(glassDark, ...Array.from({ length: 6 }, (_, i) => spoon(-0.12 + 0.048 * cos((i * tau) / 6), 0.005, 0.028 * sin((i * tau) / 6))))
  return b.geo()
}

const builders = new Map<number, (far?: boolean) => T.BufferGeometry>([
  [2, kopiPeng],
  [3, curryPuff],
  [25, kayaToast],
  [58, goldenCup],
])
/** Kinds in props.specs drawn by this module. The caller owns the cache, so
 * the floor, tables, stalls, husk and collection share one geometry. */
export const kayaSet = (k: number, far = false) => builders.get(k)?.(far)

/** The base for a distant plated dish, matching its near rim. */
const rims: Record<number, number> = { 22: 0x1498c7, 42: 0xb82826, 43: 0x368a46 }
export const farPlate = (k: number) => {
  if (!(k in rims)) return
  const b = new Tableware()
  b.plate(rims[k], k === 42 ? 0.883 : 1, true)
  if (k === 42) b.face(0x3e8c40, ...b.ring(8, 0.08, 0.4, 0.7).reverse())
  return b.geo()
}
