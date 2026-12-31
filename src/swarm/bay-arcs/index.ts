/** Anderson Bridge dressed for the night race. Local metres: road along -Z,
 * right +X, ground at y=0. The road itself belongs to the circuit. Sources for
 * the proportions are listed in tools/swarm/bay-arcs/README.md. */
import * as T from 'three'
import { Art, cream, ink, white } from '../../art'

const length = 70,
  // Twenty bays give the 204 ft girder its cross girders at 10 ft centres.
  bays = 20,
  bay = 62.2 / bays,
  girder = 7.9,
  rail = 11.35,
  portal = 33
const steel = 0xdce6e6,
  granite = 0xd8cab2,
  joint = 0xa89a88,
  paving = 0x8d9298
const amber = 0xffa62e,
  lamp = 0xffe2a0
const sides = [-1, 1]
const { PI, sin, cos, atan2, hypot } = Math

const lit = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide, toneMapped: false })
const haze = new T.MeshBasicMaterial({
  vertexColors: true,
  side: T.DoubleSide,
  toneMapped: false,
  transparent: true,
  depthWrite: false,
  // Otherwise Three draws transparent double-sided meshes twice.
  forceSinglePass: true,
  polygonOffset: true,
  polygonOffsetFactor: -1,
  polygonOffsetUnits: -2,
})

// Flat strips and bars, for lines too fine to need four sides.
const flat = new T.PlaneGeometry(),
  bar = new T.PlaneGeometry().rotateY(PI / 2)
// Members whose ends are buried in a joint need only their four long faces.
const beamX = new T.BoxGeometry(),
  beamY = beamX.clone(),
  beamZ = beamX.clone()
for (const [g, axis] of [
  [beamX, 0],
  [beamY, 1],
  [beamZ, 2],
] as const)
  g.setIndex(Array.from(g.index!.array).filter((_, i) => Math.floor(i / 12) !== axis))

/** Translucent amber in flat steps, so both renderers show the same cel bands. */
class Glow {
  p: number[] = []
  c: number[] = []
  private tint = new T.Color(amber)
  tri(alpha: number, ...points: number[]) {
    this.p.push(...points)
    for (let i = 0; i < 3; i++) this.c.push(this.tint.r, this.tint.g, this.tint.b, alpha)
  }
  quad(alpha: number, a: number[], b: number[], c: number[], d: number[]) {
    this.tri(alpha, ...a, ...b, ...c)
    this.tri(alpha, ...a, ...c, ...d)
  }
  /** A lamp's halo, facing along the road. */
  halo(x: number, y: number, z: number, r: number) {
    for (const [size, alpha] of [
      [r, 0.16],
      [r * 0.55, 0.3],
    ])
      for (let i = 0; i < 6; i++) {
        const a = (i * PI) / 3,
          b = a + PI / 3
        this.tri(
          alpha,
          x, y, z,
          x + size * cos(a), y + size * sin(a), z,
          x + size * cos(b), y + size * sin(b), z,
        )
      }
  }
  /** Uplight fading up a face, from (x, z) to (u, v). */
  wash(x: number, z: number, u: number, v: number, y: number, top: number) {
    let low = y
    for (const [f, alpha] of [
      [0.24, 0.72],
      [0.54, 0.42],
      [1, 0.17],
    ]) {
      const high = y + (top - y) * f
      this.quad(alpha, [x, low, z], [u, low, v], [u, high, v], [x, high, z])
      low = high
    }
  }
  mesh() {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(this.c, 4))
    return new T.Mesh(g, haze)
  }
}

/** Centre line of the bowstring's upper chord. */
const chord = (z: number) => 1.3 + 7.5 * (1 - (z / (bay * bays * 0.5)) ** 2)

/** A member in the vertical plane at x. */
function member(
  a: Art,
  color: number,
  x: number,
  y: number,
  z: number,
  v: number,
  w: number,
  thick: number,
  deep: number,
) {
  const dy = v - y,
    dz = w - z
  a.add(
    thick ? beamZ : bar, color,
    x, (y + v) / 2, (z + w) / 2,
    thick || 1, deep, hypot(dy, dz), 0, 0, -atan2(dy, dz),
  )
}

function truss(a: Art, l: Art, g: Glow, s: number) {
  const x = s * girder,
    inner = s * (girder - 0.33)
  a.box(steel, x, 0.5, 0, 0.62, 0.5, bay * bays + 0.7)
  a.box(white, x, 0.78, 0, 0.8, 0.07, bay * bays + 0.7)
  for (let i = 0; i <= bays; i++) {
    const z = (i - bays / 2) * bay,
      y = chord(z)
    a.add(beamY, white, x, (y + 0.5) / 2, z, 0.34, y - 0.5, 0.3)
    // Lamps at the panel points and the light they throw on each hanger.
    l.box(lamp, inner, y - 0.33, z, 0.13, 0.2, 0.2)
    g.halo(inner, y - 0.33, z + 0.12, 0.52)
    if (i && i < bays) {
      const near = s * (girder - 0.2),
        far = s * (girder + 0.17)
      g.wash(near, z - 0.15, near, z + 0.15, 0.84, y - 0.3)
      for (const d of sides) g.wash(near, z + d * 0.18, far, z + d * 0.18, 0.84, y - 0.3)
    }
    if (i === bays) continue
    const w = z + bay,
      v = chord(w)
    member(a, white, x, y, z, v, w + 0.04, 0.5, 0.42)
    member(a, steel, x, y + 0.23, z, v + 0.23, w + 0.04, 0.7, 0.08)
    // Pratt diagonals fall towards midspan.
    if (i < bays / 2) member(a, steel, x, y, z, 0.7, w, 0.16, 0.17)
    else member(a, steel, x, 0.7, z, v, w, 0.16, 0.17)
    // Unbroken amber lines on both faces of the bow, with a soft edge road-side.
    for (const d of sides) member(l, amber, s * (girder - d * 0.28), y - 0.15, z, v - 0.15, w, 0, 0.14)
    g.quad(0.22, [inner, y, z], [inner, v, w], [inner, v - 0.62, w], [inner, y - 0.62, z])
  }
}

/** Arched lattice ties overhead, only where the bows are tall enough. */
function tie(a: Art, l: Art, z: number) {
  const top = chord(z),
    n = 8
  const at = (i: number): [number, number, number] => {
    const x = -girder + (i * girder * 2) / n,
      rise = 1 - (x / girder) ** 2
    return [x, top - 1.15 + 1.25 * rise, top + 0.1 + 0.6 * rise]
  }
  const beam = (to: Art, color: number, x: number, y: number, u: number, v: number, h: number, d: number) =>
    to.add(
      d ? beamX : flat, color,
      (x + u) / 2, (y + v) / 2, z,
      hypot(u - x, v - y) + 0.03, h, d || 1, 0, atan2(v - y, u - x),
    )
  for (let i = 0; i < n; i++) {
    const [x, y, h] = at(i),
      [u, v, k] = at(i + 1)
    beam(a, white, x, y, u, v, 0.2, 0.3)
    beam(a, white, x, h, u, k, 0.17, 0.3)
    if (i % 2) beam(a, steel, x, h, u, v, 0.1, 0.12)
    else beam(a, steel, x, y, u, k, 0.1, 0.12)
    beam(l, amber, x, y - 0.13, u, v - 0.13, 0.08, 0)
  }
}

/** Cast-iron lattice railing, posts at the girder's bay spacing. */
function railing(a: Art, l: Art, x: number, base: number, reach: number, posts: number) {
  const s = Math.sign(x),
    top = base + 1.08,
    step = reach / posts
  a.box(white, x, top, 0, 0.15, 0.1, reach)
  a.box(steel, x, base + 0.14, 0, 0.09, 0.08, reach)
  // The light line sits under the handrail and runs the full length.
  l.box(amber, x, top - 0.09, 0, 0.12, 0.08, reach)
  const z0 = -reach / 2,
    low = base + 0.18,
    high = top - 0.12,
    cells = 3,
    w = step / cells
  const angle = atan2(high - low, w),
    span = hypot(high - low, w) - 0.06
  for (let i = 0; i <= posts; i++) {
    const z = Math.min(reach / 2 - 0.08, Math.max(z0 + 0.08, z0 + i * step))
    a.box(white, x, base + 0.6, z, 0.16, 1.2, 0.16)
    if (i === posts) continue
    for (let j = 0; j < cells; j++)
      for (const d of sides)
        a.add(
          bar, white,
          x + d * 0.012, (low + high) / 2, z0 + i * step + (j + 0.5) * w,
          1, 0.055, span, 0, 0, d * angle,
        )
  }
}

/** Rusticated granite footway arch with a fluted pier beside the road. */
function gateway(a: Art, l: Art, g: Glow, s: number, end: number) {
  const z = end * portal,
    inside = 7.85,
    outside = 10.65,
    left = 8.45,
    right = 10.2,
    spring = 3.1,
    mid = (left + right) / 2,
    r = (right - left) / 2
  for (const [x, w] of [
    [inside, 1.2],
    [outside, 0.9],
  ]) {
    // Recessed joints between the blocks give the rustication its shadow lines.
    a.box(joint, s * x, 3, z, w - 0.12, 5.9, 2.58)
    for (let i = 0; i < 6; i++) a.box(granite, s * x, 0.62 + i * 0.93, z, w, 0.84, 2.7)
    a.box(cream, s * x, 0.15, z, w + 0.18, 0.3, 2.9)
    for (const d of sides) {
      const f = z + d * 1.39
      g.wash(s * (x - w / 2), f, s * (x + w / 2), f, 0.3, 5.7)
    }
  }
  // Flutes on the taller pier's road face.
  a.box(granite, s * inside, 6.95, z, 1.1, 1.5, 2.3)
  for (let i = -2; i <= 2; i++) a.box(joint, s * (inside - 0.55), 6.95, z + i * 0.4, 0.05, 1.05, 0.15)
  a.box(cream, s * inside, 7.78, z, 1.4, 0.2, 2.7)
  a.box(cream, s * inside, 7.98, z, 1, 0.2, 2.1)
  g.wash(s * 7.22, z - 1.35, s * 7.22, z + 1.35, 0.3, 5.7)

  const wall = new T.Shape()
  wall.moveTo(left, 5.75)
  wall.lineTo(left, spring)
  for (let i = 1; i < 8; i++) wall.lineTo(mid - r * cos((i * PI) / 8), spring + r * sin((i * PI) / 8))
  wall.lineTo(right, spring)
  wall.lineTo(right, 5.75)
  const face = new T.ExtrudeGeometry(wall, { depth: 2.4, bevelEnabled: false }).translate(0, 0, -1.2)
  // Half a turn keeps the winding outward on the left-hand footway.
  a.add(face, granite, 0, 0, z, 1, 1, 1, s < 0 ? PI : 0)
  face.dispose()
  for (let i = 0; i < 7; i++) {
    const t = ((i + 0.5) * PI) / 7,
      key = i === 3 ? 0.12 : 0
    a.box(
      i % 2 ? cream : granite,
      s * (mid - (r + 0.17) * cos(t)), spring + (r + 0.17) * sin(t), z,
      0.47, 0.34 + key, 2.76 + key, 0, s * (PI / 2 - t),
    )
  }
  a.box(cream, s * 9.18, 5.92, z, 3.9, 0.28, 2.96)
  a.box(granite, s * 9.75, 6.35, z, 2.6, 0.6, 2.3)
  a.box(cream, s * 9.75, 6.83, z, 2.8, 0.34, 2.6)
  // The original gas-lamp brackets, now race amber.
  for (const d of sides) {
    const f = z + d * 1.55
    a.box(ink, s * mid, 5.22, f, 0.4, 0.09, 0.4)
    l.box(lamp, s * mid, 4.94, f, 0.27, 0.46, 0.27)
    a.box(ink, s * mid, 4.68, f, 0.32, 0.07, 0.32)
    g.halo(s * mid, 4.94, f + d * 0.16, 0.8)
  }
}

export function anderson(): T.Group {
  const a = new Art(),
    l = new Art(),
    g = new Glow()
  for (const s of sides) {
    a.box(paving, s * 7.9, 0.13, 0, 1.3, 0.26, length)
    a.box(paving, s * 10.02, 0.09, 0, 2.94, 0.18, length)
    truss(a, l, g, s)
    railing(a, l, s * rail, 0.18, length, 22)
    railing(a, l, s * 7.48, 0.26, bay * bays, bays)
    for (const end of sides) gateway(a, l, g, s, end)
  }
  for (let i = -2; i <= 2; i++) tie(a, l, i * 2 * bay)

  const root = new T.Group()
  root.name = 'Anderson Bridge night race'
  const body = a.mesh(false)
  body.name = 'Anderson steel and granite'
  const lines = l.geo()
  lines.deleteAttribute('normal')
  const lights = new T.Mesh(lines, lit)
  lights.name = 'Anderson amber lines'
  const glow = g.mesh()
  glow.name = 'Anderson glow'
  glow.renderOrder = 1
  root.add(body, lights, glow)
  return root
}
