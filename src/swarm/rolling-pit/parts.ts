import * as T from 'three'
import { Art as Base, gem } from '../../art'

// Practice hub at z = 0. Fitted tyres sit at x = fitted, then drop to the
// front straight of an oval that is exactly four tyre turns long.
export const radius = 0.34,
  bend = 0.82,
  middle = 0.1,
  fitted = 1.15,
  straight = 4 * Math.PI * radius - Math.PI * bend,
  lift = 0.1
export const circuit = 2 * straight + 2 * Math.PI * bend

const suit = 0xf7ecd2,
  navy = 0x2a4468,
  coral = 0xff6a4d,
  sun = 0xffc53a,
  steel = 0xb8c9d6,
  rubber = 0x39404e
// Lighter round shapes than the shared ones. The crew is seen from the track.
const ball = new T.SphereGeometry(0.5, 8, 5),
  can = new T.CylinderGeometry(0.5, 0.5, 1, 8)
class Art extends Base {
  sphere(color: number, x: number, y: number, z: number, w: number, h = w, d = w) {
    return this.add(ball, color, x, y, z, w, h, d)
  }
  cyl(color: number, x: number, y: number, z: number, w: number, h: number, d = w, rx = 0) {
    return this.add(can, color, x, y, z, w, h, d, 0, 0, rx)
  }
}
const spike = new T.ConeGeometry(0.5, 1, 5, 1, true).translate(0, 0.5, 0)
const Y = new T.Vector3(0, 1, 0)
const rod = (a: Art, color: number, p: number[], q: number[], w: number) => {
  const from = new T.Vector3(...p),
    d = new T.Vector3(...q).sub(from),
    e = new T.Euler().setFromQuaternion(new T.Quaternion().setFromUnitVectors(Y, d.clone().normalize()), 'YXZ')
  from.addScaledVector(d, 0.5)
  a.add(can, color, from.x, from.y, from.z, w, d.length(), w, e.y, e.z, e.x)
}

/** Rubber and wheel barrel, axle along X, centred. */
export function tyre() {
  const a = new Art(),
    w = 0.15
  const profile = [
    [0.2, -w * 0.8],
    [0.3, -w],
    [radius, -w * 0.7],
    [radius, w * 0.7],
    [0.3, w],
    [0.2, w * 0.8],
  ].map(([r, y]) => new T.Vector2(r, y))
  a.add(new T.LatheGeometry(profile, 16).rotateZ(-Math.PI / 2), rubber, 0, 0, 0)
  a.add(new T.CylinderGeometry(0.5, 0.5, 1, 12), 0x66738a, 0, 0, 0, 0.41, 0.2, 0.41, 0, Math.PI / 2)
  return a.geo()
}
/** Sidewall stripes and spokes. White, so the instance colour sets the set. */
export function trim() {
  const a = new Art()
  for (const side of [-1, 1]) {
    const face = (side * Math.PI) / 2
    // Three broken arcs make the rolling easy to read from a distance.
    for (let i = 0; i < 3; i++)
      a.add(
        new T.RingGeometry(0.23, 0.275, 5, 1, (i * Math.PI * 2) / 3, 1.5).rotateY(face),
        0xffffff,
        side * 0.156,
        0,
        0,
      )
    for (let i = 0; i < 5; i++) {
      const t = (i * Math.PI * 2) / 5
      a.add(
        new T.PlaneGeometry(0.05, 0.18).rotateY(face),
        0xffffff,
        side * 0.112,
        0.1 * Math.cos(t),
        0.1 * Math.sin(t),
        1, 1, 1, 0, 0, t,
      )
    }
    a.box(0xffffff, side * 0.125, 0, 0, 0.09, 0.075, 0.075)
  }
  return a.geo()
}

/** Hip at the origin, facing +X. */
export function torso() {
  const a = new Art()
  a.sphere(navy, 0, 0.02, 0, 0.27, 0.25, 0.33)
  a.add(new T.CylinderGeometry(0.5, 0.42, 1, 8, 1, true), suit, 0, 0.24, 0, 0.29, 0.38, 0.4)
  a.sphere(suit, 0, 0.42, 0, 0.29, 0.17, 0.42)
  a.cyl(coral, 0, 0.07, 0, 0.285, 0.055, 0.365)
  a.cyl(sun, 0, 0.29, 0, 0.302, 0.05, 0.412)
  a.box(sun, 0.145, 0.07, 0, 0.03, 0.055, 0.08)
  for (const z of [-1, 1]) a.sphere(navy, 0, 0.42, z * 0.185, 0.17, 0.15, 0.13)
  a.box(navy, -0.16, 0.26, 0, 0.07, 0.17, 0.17)
  a.box(coral, -0.2, 0.3, 0.04, 0.02, 0.03, 0.05)
  a.cyl(navy, 0, 0.5, 0, 0.13, 0.08)
  return a.geo()
}

/** Neck at the origin. The spiky shell takes the instance colour. */
export function helmet() {
  const a = new Art()
  a.add(new T.SphereGeometry(0.5, 10, 7), 0xffffff, 0, 0.17, 0, 0.36, 0.36, 0.35)
  a.sphere(navy, 0.045, 0.165, 0, 0.32, 0.17, 0.31)
  // Two square highlights read as eyes on the dark visor.
  for (const z of [-1, 1]) a.box(0xffffff, 0.196, 0.175, z * 0.052, 0.02, 0.055, 0.034, -z * 0.3)
  a.box(0xffffff, 0.115, 0.055, 0, 0.09, 0.05, 0.16)
  for (let i = 0; i < 30; i++) {
    const y = 0.98 - i * 0.047,
      t = i * 2.399963,
      r = Math.sqrt(1 - y * y)
    const n = new T.Vector3(r * Math.cos(t), y, r * Math.sin(t))
    if (n.x > 0.25 && n.y < 0.62) continue
    const e = new T.Euler().setFromQuaternion(new T.Quaternion().setFromUnitVectors(Y, n), 'YXZ')
    a.add(spike, 0xffffff, n.x * 0.165, 0.17 + n.y * 0.165, n.z * 0.165, 0.1, 0.075, 0.1, e.y, e.z, e.x)
  }
  // A durian stalk and leaf mark the crown.
  a.cyl(0x9a6a3c, 0, 0.385, 0, 0.05, 0.1)
  a.add(gem, 0xffffff, -0.05, 0.42, 0.02, 0.13, 0.03, 0.07, 0.5, 0.35)
  return a.geo()
}

/** A unit bone from the origin to +Y. The next bone, glove or boot caps its end. */
export function bone() {
  const a = new Art()
  a.add(new T.CylinderGeometry(0.43, 0.5, 1, 6, 1, true), 0xffffff, 0, 0.5, 0)
  const joint = new T.SphereGeometry(0.5, 6, 3)
  a.add(joint, 0xffffff, 0, 0, 0, 1, 0.32, 1)
  return a.geo()
}
export function glove() {
  const a = new Art(),
    ball = new T.SphereGeometry(0.5, 7, 4)
  a.add(ball, coral, 0, 0, 0, 0.13, 0.12, 0.12)
  a.add(ball, coral, 0.035, 0.045, 0, 0.055, 0.09, 0.055)
  return a.geo()
}
export function boot() {
  const a = new Art()
  a.add(ball, coral, 0.055, -0.01, 0, 0.27, 0.13, 0.14)
  a.box(suit, 0.045, -0.07, 0, 0.22, 0.035, 0.11)
  return a.geo()
}

/** The tip touches the origin and points along +X. */
export function wheelGun() {
  const a = new Art()
  rod(a, steel, [0, 0, 0], [-0.13, 0, 0], 0.09)
  rod(a, sun, [-0.11, 0, 0], [-0.41, 0, 0], 0.17)
  rod(a, coral, [-0.17, 0, 0], [-0.21, 0, 0], 0.19)
  rod(a, navy, [-0.4, 0, 0], [-0.45, 0, 0], 0.15)
  a.box(navy, -0.36, -0.13, 0, 0.075, 0.18, 0.065)
  a.box(coral, -0.36, -0.24, 0, 0.14, 0.07, 0.1)
  return a.geo()
}

/** Jack handle: pivot at the origin, grip at (0, 0, 0.85). */
export function lever() {
  const a = new Art()
  rod(a, steel, [0, 0, 0], [0, 0, 0.84], 0.05)
  rod(a, navy, [-0.17, 0, 0.85], [0.17, 0, 0.85], 0.065)
  a.box(sun, 0, 0, 0.12, 0.1, 0.09, 0.2)
  return a.geo()
}

/** The part of the practice hub that the jack raises. */
export function beam() {
  const a = new Art()
  rod(a, steel, [1.1, radius, 0], [1.46, radius, 0], 0.11)
  a.cyl(navy, 1.35, radius, 0, 0.34, 0.05, 0.34)
  a.box(sun, 1.45, radius, 0.21, 0.13, 0.12, 0.88)
  for (const z of [-0.16, 0.5]) a.box(navy, 1.45, radius, z, 0.18, 0.18, 0.1)
  // The jack saddle and ram travel with it.
  a.cyl(coral, 1.45, 0.265, 0.5, 0.17, 0.035)
  a.cyl(steel, 1.45, 0.18, 0.5, 0.09, 0.17)
  return a.geo()
}

export function catHead() {
  const a = new Art(),
    ginger = 0xf39a45
  a.sphere(ginger, 0, 0.08, 0, 0.21, 0.19, 0.23)
  a.sphere(suit, 0.075, 0.05, 0, 0.1, 0.075, 0.11)
  a.add(gem, 0xe9656c, 0.125, 0.07, 0, 0.025, 0.02, 0.03)
  for (const z of [-1, 1]) {
    a.add(spike, ginger, 0, 0.145, z * 0.065, 0.09, 0.1, 0.08, 0, 0, z * 0.25)
    a.sphere(0x22303c, 0.095, 0.1, z * 0.052, 0.025, 0.045, 0.035)
    a.sphere(coral, -0.005, 0.085, z * 0.117, 0.11, 0.12, 0.05)
  }
  a.add(new T.TorusGeometry(0.122, 0.014, 4, 9, Math.PI).rotateY(Math.PI / 2), navy, -0.005, 0.1, 0)
  return a.geo()
}

/** Everything that never moves: paint, hub stand, jack, trolleys, rack, lamp. */
export function fixed() {
  const a = new Art()
  for (const x of [-1.96, 1.96]) a.ground(sun, x, 0.012, 0, 0.06, 4.94)
  for (const z of [-2.44, 2.44]) a.ground(sun, 0, 0.012, z, 3.86, 0.06)
  for (const z of [-0.2, 0.2]) a.ground(suit, fitted, 0.012, z * 2.1, 0.5, 0.05)

  // Hub stand
  a.box(navy, 1.5, 0.05, 0.03, 0.44, 0.08, 0.58)
  for (const z of [-0.2, 0.18]) a.box(navy, 1.6, 0.32, z, 0.07, 0.5, 0.07)
  a.box(coral, 1.6, 0.6, -0.01, 0.1, 0.07, 0.5)

  // Trolley jack
  a.box(coral, 1.45, 0.13, 0.8, 0.22, 0.11, 0.78)
  a.box(navy, 1.45, 0.2, 1.05, 0.15, 0.09, 0.2)
  for (const z of [0.5, 1.12])
    for (const x of [1.31, 1.59]) a.cyl(rubber, x, 0.07, z, 0.14, 0.06, 0.14, Math.PI / 2)

  // Tool trolley, with one drawer left open
  const x = -1.6,
    z = -1.2
  for (const dx of [-0.17, 0.17])
    for (const dz of [-0.36, 0.36]) a.cyl(rubber, x + dx, 0.07, z + dz, 0.14, 0.06, 0.14, Math.PI / 2)
  a.box(coral, x, 0.5, z, 0.48, 0.72, 0.94)
  a.box(navy, x, 0.88, z, 0.54, 0.06, 1)
  for (let i = 0; i < 4; i++) {
    const open = i === 2 ? 0.17 : 0
    a.box(suit, x + 0.25 + open / 2, 0.25 + i * 0.165, z, 0.03 + open, 0.13, 0.84)
    a.box(navy, x + 0.275 + open, 0.27 + i * 0.165, z, 0.03, 0.03, 0.5)
  }
  for (let i = 0; i < 5; i++) a.box([steel, sun, steel, 0x35b7a5, steel][i], x + 0.35, 0.655, z - 0.3 + i * 0.15, 0.1, 0.05, 0.05)
  // Spanners on a pegboard
  a.box(navy, x - 0.23, 1.2, z, 0.05, 0.58, 0.94)
  for (let i = 0; i < 4; i++) {
    const h = 0.34 - i * 0.045,
      at = z - 0.33 + i * 0.13
    a.box(steel, x - 0.19, 1.22, at, 0.03, h, 0.035)
    for (const end of [-1, 1]) a.box(steel, x - 0.19, 1.22 + (end * h) / 2, at, 0.035, 0.07, 0.07, 0, 0, Math.PI / 4)
  }
  a.add(new T.TorusGeometry(0.1, 0.025, 4, 10).rotateY(Math.PI / 2), sun, x - 0.18, 1.24, z + 0.28)

  // The pit cat, with ear defenders on
  const ginger = 0xf39a45
  a.sphere(ginger, x + 0.03, 1.03, z + 0.18, 0.22, 0.28, 0.23)
  a.sphere(suit, x + 0.11, 1.03, z + 0.18, 0.1, 0.19, 0.13)
  for (const dz of [-0.055, 0.055]) a.sphere(suit, x + 0.14, 0.93, z + 0.18 + dz, 0.09, 0.06, 0.06)
  rod(a, ginger, [x - 0.03, 0.94, z + 0.27], [x + 0.2, 0.94, z + 0.41], 0.055)
  rod(a, suit, [x + 0.2, 0.94, z + 0.41], [x + 0.29, 0.86, z + 0.41], 0.055)

  // Tyre trolley
  for (const dx of [-0.17, 0.17])
    for (const dz of [-0.62, 0.62]) a.cyl(rubber, x + dx, 0.07, 1.15 + dz, 0.14, 0.06, 0.14, Math.PI / 2)
  for (const y of [0.17, 0.93]) {
    a.box(0x35b7a5, x, y, 1.15, 0.5, 0.06, 1.5)
    for (const dx of [-0.2, 0.2]) a.box(suit, x + dx, y + 0.06, 1.15, 0.05, 0.08, 1.46)
  }
  for (const dx of [-0.22, 0.22])
    for (const dz of [-0.74, 0.74]) a.box(navy, x + dx, 0.86, 1.15 + dz, 0.05, 1.4, 0.05)
  for (const dz of [-0.74, 0.74]) a.box(navy, x, 1.56, 1.15 + dz, 0.49, 0.05, 0.05)

  // Lamp bar over the back lane
  a.box(navy, -1.85, 0.06, 0, 0.26, 0.12, 0.42)
  a.cyl(navy, -1.85, 1.2, 0, 0.09, 2.3)
  rod(a, navy, [-1.85, 1.95, 0], [-1.42, 2.38, 0], 0.06)
  rod(a, navy, [-1.85, 2.33, 0], [-1.4, 2.42, 0], 0.07)
  a.box(navy, -1.35, 2.43, 0, 0.24, 0.09, 2.5)
  return a.geo()
}
/** Centres of the four spare tyres in their trolley. */
export const spares = [
  [-1.6, 0.6, 0.79],
  [-1.6, 0.6, 1.51],
  [-1.6, 1.36, 0.79],
  [-1.6, 1.36, 1.51],
]

export function lamps() {
  const a = new Art()
  a.box(0xe9f6ff, -1.33, 2.375, 0, 0.17, 0.035, 2.42)
  a.box(0x8ff3ff, -1.34, 0.825, -1.2, 0.025, 0.035, 0.9)
  a.box(0x8ff3ff, -1.34, 0.93, 1.15, 0.025, 0.03, 1.42)
  a.box(0xffd873, 1.655, 0.6, -0.01, 0.02, 0.04, 0.44)
  return a.geo()
}

/** Two flat steps of light on the ground, cut like the cel ramp. */
export function pool() {
  const p: number[] = [],
    c: number[] = [],
    index: number[] = []
  const disc = (x: number, z: number, w: number, d: number, y: number, hue: number[]) => {
    const n = 20,
      base = p.length / 3
    p.push(x, y, z)
    c.push(...hue)
    for (let i = 0; i < n; i++) {
      const t = (i / n) * Math.PI * 2
      p.push(x + w * Math.cos(t), y, z + d * Math.sin(t))
      c.push(...hue)
      index.push(base, base + 1 + ((i + 1) % n), base + 1 + i)
    }
  }
  disc(-0.15, 0, 1.75, 2.35, 0.018, [0.35, 0.62, 1, 0.13])
  disc(-0.4, 0, 1.2, 1.7, 0.024, [0.62, 0.85, 1, 0.17])
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(c, 4))
  g.setIndex(index)
  return g
}
export const spark = () => new T.OctahedronGeometry(0.5)
export const shade = () => new T.CircleGeometry(0.5, 14).rotateX(-Math.PI / 2)
