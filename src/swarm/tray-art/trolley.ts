// The hawker centre's tray-return trolley and the fixed counter it feeds.
// Both face local +Z. The trolley is prop 31: one unit is its 1.48 m span,
// and it keeps the old rack's outline and five colours.
import * as T from 'three'
import { Art, cream, ink, teal } from '../../art'
import { lettering, type Quad } from './lettering'

type V = [number, number, number]
const metal = 0xacc6cd,
  coral = 0xff7356
const tau = Math.PI * 2

// Flat-shaded faces, wound outwards. Backs are never seen, so both
// renderers may cull them like the shared boxes and cylinders.
class Faces {
  private p: number[] = []
  private c: number[] = []
  private n: number[] = []
  private i: number[] = []
  private tint = new T.Color()
  /** Enamel lettering takes light from above, so it stays bright on the
   * shaded side of a sign. */
  enamel = false
  face(color: number, ...points: V[]) {
    const start = this.p.length / 3
    const [a, b, c] = points.map((p) => new T.Vector3(...p))
    const normal = b.sub(a).cross(c.sub(a)).normalize()
    if (this.enamel) normal.set(0, 1, 0)
    this.tint.set(color)
    for (const p of points) {
      this.p.push(...p)
      this.n.push(normal.x, normal.y, normal.z)
      this.c.push(this.tint.r, this.tint.g, this.tint.b)
    }
    for (let j = 2; j < points.length; j++) this.i.push(start, start + j - 1, start + j)
  }
  link(a: V[], b: V[], color: number) {
    for (let j = 0; j < a.length; j++) {
      const k = (j + 1) % a.length
      this.face(color, a[j], a[k], b[k], b[j])
    }
  }
  geo() {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3))
    g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3))
    g.setIndex(this.i)
    g.userData.closed = true
    return g
  }
}
const made = (draw: (f: Faces) => void) => {
  const f = new Faces()
  draw(f)
  return f.geo()
}

// Unit trays and bowls. White vertices take the colour given to Art.add.
const slab = (w: number, y: number): V[] => [
  [-w, y, w],
  [w, y, w],
  [w, y, -w],
  [-w, y, -w],
]
function rounded(w: number, y: number, cut = 0.08): V[] {
  const s = w - cut
  return [
    [-s, y, w],
    [s, y, w],
    [w, y, s],
    [w, y, -s],
    [s, y, -w],
    [-s, y, -w],
    [-w, y, -s],
    [-w, y, s],
  ]
}
const circle = (r: number, y: number): V[] =>
  Array.from({ length: 8 }, (_, i) => {
    const t = (tau * (i + 0.5)) / 8
    return [r * Math.sin(t), y, r * Math.cos(t)]
  })
// Trays under another tray only show a sloping edge and a sliver of rim.
const buried = made((f) => {
  f.link(slab(0.45, 0), slab(0.5, 1), 0xffffff)
  f.face(0xffffff, ...slab(0.5, 1))
})
const tray = made((f) => {
  f.link(rounded(0.45, 0), rounded(0.5, 1), 0xffffff)
  f.link(rounded(0.5, 1), rounded(0.455, 1), 0xffffff)
  f.link(rounded(0.455, 1), rounded(0.42, 0.3), 0xc8c8c8)
  f.face(0xe6e6e6, ...rounded(0.42, 0.3))
})
const bowl = made((f) => {
  f.link(circle(0.27, 0), circle(0.5, 1), 0xffffff)
  f.link(circle(0.5, 1), circle(0.43, 1), 0xffffff)
  f.link(circle(0.43, 1), circle(0.3, 0.55), 0xc8c8c8)
  f.face(0xd8d8d8, ...circle(0.3, 0.55))
})
const cover = made((f) => {
  f.link(circle(0.27, 0), circle(0.5, 1), 0xffffff)
  f.face(0xffffff, ...circle(0.5, 1))
})
const caster = new T.CylinderGeometry(0.5, 0.5, 1, 8)

/** A stack with small hand-placed offsets; only its top tray is hollow. */
function pile(a: Art, colors: number[], x: number, y: number, z: number, w: number, d: number, h: number) {
  colors.forEach((color, i) => {
    const slip = ((i * 7) % 5) - 2
    a.add(
      i === colors.length - 1 ? tray : buried,
      color,
      x + slip * w * 0.006,
      y + i * h * 1.12,
      z - slip * d * 0.005,
      w,
      h,
      d,
      slip * 0.012,
    )
  })
}
function crockery(a: Art, count: number, x: number, y: number, z: number, w: number) {
  for (let i = 0; i < count; i++)
    a.add(i === count - 1 ? bowl : cover, i % 2 ? metal : cream, x, y + i * w * 0.2, z, w, w * 0.42, w)
}

type Plane = (u: number, v: number) => V
const flat = (f: Faces, at: Plane, color: number, quads: Quad[], x = 0, y = 0) => {
  for (const q of quads)
    f.face(
      color,
      at(x + q[0], y + q[1]),
      at(x + q[2], y + q[3]),
      at(x + q[4], y + q[5]),
      at(x + q[6], y + q[7]),
    )
}
const block = (x: number, y: number, w: number, h: number): Quad => [
  x - w / 2,
  y - h / 2,
  x + w / 2,
  y - h / 2,
  x + w / 2,
  y + h / 2,
  x - w / 2,
  y + h / 2,
]
// A bowl on a tray, with two wisps of steam.
function meal(f: Faces, at: Plane, x: number, y: number, s: number, dish: number, steam: number) {
  flat(f, at, coral, [block(0, -0.36 * s, s, 0.14 * s)], x, y)
  flat(f, at, dish, [[-0.2 * s, -0.24 * s, 0.2 * s, -0.24 * s, 0.38 * s, 0.1 * s, -0.38 * s, 0.1 * s]], x, y)
  for (const d of [-0.22, -0.01, 0.2])
    flat(
      f,
      at,
      steam,
      [
        [
          d * s - 0.05 * s,
          0.2 * s,
          d * s + 0.05 * s,
          0.2 * s,
          d * s + 0.12 * s,
          0.46 * s,
          d * s + 0.02 * s,
          0.46 * s,
        ],
      ],
      x,
      y,
    )
}
// An arrow dropping into an open slot: put it back here.
function putBack(f: Faces, at: Plane, x: number, y: number, s: number) {
  flat(f, at, coral, [block(0, 0.27 * s, 0.24 * s, 0.4 * s)], x, y)
  f.face(coral, at(x - 0.34 * s, y + 0.1 * s), at(x, y - 0.26 * s), at(x + 0.34 * s, y + 0.1 * s))
  flat(
    f,
    at,
    cream,
    [
      block(0, -0.42 * s, s, 0.12 * s),
      block(-0.44 * s, -0.25 * s, 0.12 * s, 0.24 * s),
      block(0.44 * s, -0.25 * s, 0.12 * s, 0.24 * s),
    ],
    x,
    y,
  )
}

export const signHeight = 0.812
// The market parks trolleys side-on to the aisle, with local -X towards the
// entrance. Swivel the board so an arriving player reads it on approach,
// not just when level with it. Its ends stay over the counter top.
export const signTurn = -0.61
const along = (u: number, n = 0): [number, number] => [
  u * Math.cos(signTurn) + n * Math.sin(signTurn),
  n * Math.cos(signTurn) - u * Math.sin(signTurn),
]
const sign = made((f) => {
  for (const s of [1, -1]) {
    // Lettered on both sides, for the way out and for riding on the husk.
    const layer =
      (lift: number): Plane =>
      (u, v) => [s * u, signHeight + v, s * (0.011 + lift)]
    flat(f, layer(0.002), teal, [block(0, 0, 0.632, 0.204)])
    const paint = layer(0.004)
    f.enamel = true
    flat(f, paint, cream, lettering('TRAY RETURN', 0.57, 0.064, 0.0125), 0, 0.056)
    flat(f, paint, cream, lettering('归还托盘', 0.37, 0.09, 0.0078, 0.12), 0, -0.043)
    meal(f, paint, -0.25, -0.043, 0.078, cream, cream)
    putBack(f, paint, 0.25, -0.043, 0.078)
    f.enamel = false
  }
})
const trim = made((f) => {
  for (const s of [1, -1]) {
    // A row of kopitiam tiles along the counter edge.
    const edge: Plane = (u, v) => [s * u, 0.6 + v, s * 0.207]
    for (let i = 0; i < 11; i++) flat(f, edge, i % 2 ? cream : coral, [block((i - 5) * 0.06, 0, 0.06, 0.032)])
    // Each end panel carries the same hot meal, on a cream enamel plate.
    const end: Plane = (u, v) => [s * 0.3275, 0.36 + v, -s * u]
    flat(f, end, cream, [block(0, 0, 0.29, 0.3)])
    const art: Plane = (u, v) => [s * 0.3295, 0.36 + v, -s * u]
    meal(f, art, 0, 0, 0.23, teal, ink)
    for (const x of [-1, 1])
      for (const z of [-1, 1]) {
        const hub: Plane = (u, v) => [0.275 * x + s * u, 0.053 + v, 0.165 * z + s * 0.022]
        if (s === z) flat(f, hub, metal, [[0, -0.026, 0.026, 0, 0, 0.026, -0.026, 0]])
      }
  }
})

function frame(a: Art) {
  a.box(metal, 0, 0.116, 0, 0.65, 0.028, 0.402)
  a.box(metal, 0, 0.6, 0, 0.66, 0.032, 0.41)
  for (const s of [-1, 1]) a.box(teal, s * 0.312, 0.357, 0, 0.028, 0.456, 0.396)
  a.box(ink, 0, signHeight, 0, 0.656, 0.226, 0.022, signTurn)
  for (const s of [-1, 1]) {
    const [x, z] = along(0.24 * s)
    a.box(ink, x, 0.66, z, 0.026, 0.09, 0.02, signTurn)
  }
}

/** Prop 31. The distant version keeps the outline and the big colours. */
export function trolley(far = false) {
  const a = new Art()
  frame(a)
  if (far) {
    for (const s of [-1, 1]) {
      const [x, z] = along(0, s * 0.007),
        [u, v] = along(0, s * 0.009)
      a.box(ink, 0.275 * s, 0.053, 0, 0.09, 0.1, 0.37)
      a.box(teal, x, signHeight, z, 0.632, 0.204, 0.014, signTurn)
      a.box(cream, u, signHeight + 0.056, v, 0.5, 0.03, 0.014, signTurn)
      a.box(cream, u, signHeight - 0.043, v, 0.34, 0.055, 0.014, signTurn)
    }
    a.box(coral, -0.147, 0.23, 0, 0.27, 0.2, 0.36)
    a.box(cream, 0.147, 0.215, 0, 0.27, 0.17, 0.36)
    a.box(teal, 0, 0.42, 0, 0.54, 0.11, 0.35)
    a.box(coral, -0.135, 0.63, 0.075, 0.3, 0.028, 0.2)
    return a.geo()
  }
  for (const x of [-1, 1]) {
    for (const z of [-1, 1])
      a.add(caster, ink, 0.275 * x, 0.053, 0.165 * z, 0.1, 0.042, 0.1, 0, 0, Math.PI / 2)
    a.box(ink, 0.23 * x, 0.648, -0.19, 0.022, 0.066, 0.02)
  }
  // Push bar on the stall side.
  a.box(ink, 0, 0.676, -0.19, 0.52, 0.024, 0.026)
  a.box(metal, 0, 0.366, 0, 0.6, 0.018, 0.39)
  pile(a, [coral, coral, coral, coral, coral, coral], -0.146, 0.132, 0, 0.27, 0.36, 0.027)
  pile(a, [cream, cream, teal, teal, cream], 0.146, 0.132, 0, 0.27, 0.36, 0.027)
  pile(a, [teal, teal, coral, cream], -0.146, 0.377, 0, 0.27, 0.36, 0.027)
  crockery(a, 2, 0.082, 0.377, 0.095, 0.124)
  crockery(a, 3, 0.214, 0.377, 0.095, 0.124)
  // The last table's tray, waiting on the counter.
  a.add(tray, coral, -0.135, 0.617, 0.075, 0.32, 0.028, 0.215, 0.05)
  a.add(bowl, cream, -0.185, 0.627, 0.07, 0.115, 0.052, 0.115)
  a.add(cover, teal, -0.07, 0.627, 0.05, 0.06, 0.066, 0.06)
  for (const s of [-1, 1]) a.box(ink, -0.075, 0.63, 0.125 + s * 0.008, 0.12, 0.007, 0.006, s * 0.05)
  crockery(a, 2, 0.225, 0.617, -0.06, 0.12)
  a.add(trim, 0xffffff, 0, 0, 0)
  a.add(sign, 0xffffff, 0, 0, 0, 1, 1, 1, signTurn)
  return a.geo()
}

export const counterSize = { length: 3.72, depth: 0.36, height: 0.92 }
/**
 * The fixed return counter under the hall's TRAY RETURN wall sign, in
 * metres. Kept as an Art part so the hall adds it to an existing draw.
 */
export function returnCounter() {
  const a = new Art()
  const { length, depth, height } = counterSize
  const bays = 4,
    pitch = (length - 0.08) / bays
  a.box(ink, 0, 0.05, -0.02, length - 0.06, 0.1, depth - 0.06)
  a.box(teal, 0, 0.13, 0, length, 0.07, depth)
  a.box(teal, 0, 0.475, -depth / 2 + 0.02, length - 0.04, 0.66, 0.04)
  a.box(metal, 0, height - 0.03, 0, length + 0.03, 0.06, depth)
  for (let i = 0; i <= bays; i++) a.box(teal, (i - bays / 2) * pitch, 0.47, 0, 0.08, 0.64, depth - 0.02)
  const tiles = made((f) => {
    const face =
      (lift: number): Plane =>
      (u, v) => [u, v, depth / 2 + lift]
    for (let i = 0; i < 31; i++)
      flat(f, face(0.002), i % 2 ? cream : coral, [block((i - 15) * 0.12, height - 0.1, 0.12, 0.08)])
    for (let i = 0; i < bays; i++) {
      const x = (i - 1.5) * pitch
      if (i === 1 || i === 2) {
        flat(f, face(-0.016), cream, [block(x, 0.46, pitch - 0.08, 0.56)])
        if (i === 1) meal(f, face(-0.012), x, 0.46, 0.42, teal, ink)
        else {
          flat(f, face(-0.012), teal, [block(x, 0.46, 0.56, 0.48)])
          putBack(f, face(-0.008), x, 0.47, 0.36)
        }
      }
    }
  })
  a.add(tiles, 0xffffff, 0, 0, 0)
  const rack = [coral, coral, coral, teal, teal, cream, cream]
  for (const s of [-1, 1]) {
    const x = s * 1.5 * pitch
    pile(a, s < 0 ? rack : [cream, cream, coral, coral, coral, teal, teal], x, 0.17, 0.01, 0.5, 0.3, 0.042)
    pile(a, s < 0 ? [teal, teal, coral] : [coral, cream, cream], x - s * 0.13, height, 0, 0.45, 0.3, 0.036)
    crockery(a, 4, x + s * 0.23, height, 0.02, 0.17)
  }
  a.add(tray, coral, 0.02, height, 0, 0.46, 0.036, 0.31, 0.06)
  a.add(bowl, cream, -0.06, height + 0.012, 0.01, 0.18, 0.08, 0.18)
  a.add(cover, teal, 0.13, height + 0.012, -0.03, 0.085, 0.1, 0.085)
  return a.geo()
}
