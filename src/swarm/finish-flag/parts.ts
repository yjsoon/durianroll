import * as T from 'three'
import { Art, cream, cube, gold, ink, red, teal, white } from '../../art'

// Metres. The rail is x = 0, the road lies towards -X and cars drive to -Z.
export const post = 0.55,
  deck = 3.16,
  feet = 3.44
const skin = 0xd99a68,
  hair = 0x6d6478,
  vest = 0xff7a2e,
  trousers = 0x5a4296,
  tape = 0xfff6c9,
  bamboo = 0xd9a95a

const ball = new T.SphereGeometry(0.5, 8, 6),
  curl = new T.IcosahedronGeometry(0.5, 0),
  bead = new T.SphereGeometry(0.5, 6, 4),
  dot = new T.OctahedronGeometry(0.5),
  can = new T.CylinderGeometry(0.5, 0.5, 1, 7),
  // Thin enough that an open end never shows.
  wire = new T.CylinderGeometry(0.5, 0.5, 1, 5, 1, true)
const lathe = (points: number[][], sides: number) => {
  const g = new T.LatheGeometry(points.map(([r, y]) => new T.Vector2(r, y)), sides)
  // Both ends reach the axis, so Lite may skip the back faces.
  g.userData.closed = true
  return g
}
const mast = new T.CylinderGeometry(0.5, 0.5, 1, 8, 1, true)
const ring = (radius: number, tube: number, sides = 12, arc = Math.PI * 2) => {
  const g = new T.TorusGeometry(radius, tube, 3, sides, arc)
  g.userData.closed = true
  return g
}
const Y = new T.Vector3(0, 1, 0)
function rod(a: Art, color: number, p: number[], q: number[], width: number) {
  const from = new T.Vector3(...p),
    d = new T.Vector3(...q).sub(from),
    e = new T.Euler().setFromQuaternion(new T.Quaternion().setFromUnitVectors(Y, d.clone().normalize()), 'YXZ')
  from.addScaledVector(d, 0.5)
  a.add(wire, color, from.x, from.y, from.z, width, d.length(), width, e.y, e.z, e.x)
}

/** The mast, its round deck, a back rail and a red plastic stool. */
export function stand() {
  const a = new Art()
  a.cyl(ink, post, 0.1, 0, 0.56, 0.2)
    a.cyl(teal, post, 0.46, 0, 0.3, 0.52)
  a.cyl(gold, post, 0.74, 0, 0.34, 0.05)
  // Glazed diamonds on the foot, in the manner of old five-foot-way tiles.
  for (let i = 0; i < 8; i++) {
    const t = (i * Math.PI) / 4
    a.add(cube, i % 2 ? cream : 0xffb3a4, post + 0.143 * Math.sin(t), 0.46, 0.143 * Math.cos(t), 0.1, 0.1, 0.02, t, Math.PI / 4)
  }
  for (let i = 0; i < 6; i++) a.add(mast, i % 2 ? red : cream, post, 0.96 + i * 0.36, 0, 0.17, 0.36, 0.17)
  a.add(new T.CylinderGeometry(0.33, 0.085, 0.3, 10, 1, true), teal, post, 2.95, 0, 1)
  // Climbing pegs on the side away from the road.
  for (let i = 0; i < 6; i++) a.box(0x8fa6b8, post + 0.13, 0.98 + i * 0.32, 0, 0.12, 0.03, 0.2)
  a.cyl(red, post, deck - 0.045, 0, 0.8, 0.07)
  a.cyl(cream, post, deck - 0.01, 0, 0.74, 0.02)

  const rail = deck + 0.5
  a.add(ring(0.37, 0.016, 7, 2.5), gold, post, rail, 0, 1, 1, 1, 0, -1.25, Math.PI / 2)
  a.add(ring(0.37, 0.012, 7, 2.5), 0x8fa6b8, post, rail - 0.23, 0, 1, 1, 1, 0, -1.25, Math.PI / 2)
  const upright = (t: number) => [post + 0.37 * Math.cos(t), 0.37 * Math.sin(t)]
  for (const t of [-1.25, -0.42, 0.42, 1.25]) {
    const [x, z] = upright(t)
    rod(a, gold, [x, deck, z], [x, rail, z], 0.032)
  }
  // Iced kopi in a bag, tied to the rail for later.
  const [x, z] = upright(1.02)
  rod(a, red, [x, rail, z], [x + 0.01, rail - 0.1, z + 0.03], 0.012)
  a.add(bead, 0x9b5f36, x + 0.01, rail - 0.19, z + 0.03, 0.12, 0.15, 0.09)
  a.add(curl, 0xf0cfa4, x + 0.01, rail - 0.125, z + 0.03, 0.09, 0.05, 0.07)
  rod(a, 0xff8fb4, [x, rail - 0.12, z + 0.03], [x - 0.03, rail + 0.04, z + 0.05], 0.014)

  a.box(red, post, feet - 0.02, 0, 0.34, 0.04, 0.36)
  a.box(0xc93732, post, feet - 0.055, 0, 0.3, 0.04, 0.32)
  for (const u of [-1, 1])
    for (const v of [-1, 1]) rod(a, red, [post + u * 0.17, deck, v * 0.18], [post + u * 0.13, feet - 0.04, v * 0.14], 0.045)
  for (const s of [-1, 1]) {
    a.box(0xc93732, post, deck + 0.1, s * 0.165, 0.3, 0.025, 0.02)
    a.box(0xc93732, post + s * 0.155, deck + 0.1, 0, 0.02, 0.025, 0.32)
  }
  return a
}

// Limb lengths, shared with the pose.
export const upperArm = 0.185,
  foreArm = 0.185,
  thigh = 0.135,
  shin = 0.135,
  shoulder = [0, 0.262, 0.145],
  neck = 0.3,
  ankle = 0.075,
  stance = 0.08
export const flag = { fly: 0.98, hoist: 0.7, low: 0.42, columns: 10, rows: 7 }
// Every part is modelled at its joint, facing -X. Limbs grow along +Y.
export const bones = ['torso', 'head', 'armL', 'foreL', 'armR', 'foreR', 'thighL', 'shinL', 'thighR', 'shinR', 'shoes', 'stick'] as const
export type Bone = (typeof bones)[number]

function torso(a: Art) {
  a.add(lathe([[0, -0.07], [0.09, -0.06], [0.142, 0], [0.145, 0.05], [0, 0.07]], 10), trousers, 0, 0, 0, 0.98, 1, 1.05)
  const body = [[0, -0.03], [0.15, -0.012], [0.153, 0.08], [0.142, 0.17], [0.128, 0.24], [0.09, 0.295], [0, 0.31]]
  a.add(lathe(body, 10), vest, 0, 0, 0, 0.98, 1, 1.06)
  // Reflective tape: a hoop, and braces down the back.
  a.add(new T.CylinderGeometry(0.5, 0.5, 1, 10, 1, true), tape, 0, 0.082, 0, 0.314, 0.042, 0.34)
  for (const s of [-1, 1]) {
    a.box(tape, 0.137, 0.17, s * 0.072, 0.016, 0.15, 0.036, 0, 0.12)
    a.add(bead, teal, 0, shoulder[1] - 0.01, s * 0.125, 0.12, 0.12, 0.09)
  }
  a.box(ink, -0.149, 0.09, 0, 0.012, 0.2, 0.01, 0, -0.06)
  // Kopitiam towel, one end longer than the other.
  a.add(ring(0.092, 0.032, 9), white, 0, 0.298, 0, 1, 1, 1, 0, 0.12, Math.PI / 2)
  for (const s of [-1, 1]) {
    const y = s > 0 ? 0.185 : 0.205
    a.box(white, -0.13, y, s * 0.052, 0.022, s > 0 ? 0.2 : 0.16, 0.066, s * 0.36, -0.13)
    for (const d of [0, 0.022]) a.box(red, -0.139, y - 0.06 + d, s * 0.055, 0.022, 0.01, 0.068, s * 0.36, -0.13)
  }
  // Walkie-talkie on the hip that drivers see.
  a.box(ink, 0.03, 0.02, 0.17, 0.06, 0.1, 0.035)
  rod(a, ink, [0.05, 0.06, 0.17], [0.05, 0.145, 0.17], 0.014)
  a.box(gold, 0.03, 0.04, 0.189, 0.035, 0.02, 0.006)
}

function head(a: Art) {
  a.add(wire, skin, 0, 0, 0, 0.1, 0.08, 0.1)
  a.add(new T.SphereGeometry(0.5, 11, 7), skin, 0, 0.145, 0, 0.29, 0.27, 0.3)
  a.add(bead, skin, -0.147, 0.11, 0, 0.045, 0.042, 0.048)
  for (const s of [-1, 1]) {
    a.add(bead, skin, 0.005, 0.135, s * 0.15, 0.05, 0.07, 0.03)
    a.add(dot, gold, 0.005, 0.092, s * 0.158, 0.026)
    a.add(bead, ink, -0.137, 0.14, s * 0.056, 0.034, 0.056, 0.04)
    a.add(dot, white, -0.153, 0.152, s * 0.054, 0.016)
    a.add(bead, 0xee8268, -0.114, 0.1, s * 0.092, 0.03, 0.036, 0.05)
    // Round spectacles.
    a.add(ring(0.043, 0.0066, 9), red, -0.153, 0.142, s * 0.06, 1, 1, 1, Math.PI / 2 + s * 0.3)
    rod(a, red, [-0.137, 0.148, s * 0.1], [-0.01, 0.148, s * 0.152], 0.011)
    rod(a, 0x8c2f32, [-0.134, 0.07, 0], [-0.121, 0.09, s * 0.052], 0.016)
  }
  a.box(red, -0.16, 0.146, 0, 0.01, 0.01, 0.032)
  // A fresh perm: curls wherever the face and visor are not.
  a.add(bead, hair, 0.022, 0.172, 0, 0.27, 0.25, 0.3)
  for (let i = 0; i < 28; i++) {
    const y = 0.97 - i * 0.049,
      t = i * 2.399963,
      r = Math.sqrt(1 - y * y),
      x = r * Math.cos(t),
      z = r * Math.sin(t)
    if (x < (y > 0.55 ? -0.72 : y > 0.1 ? -0.2 : 0.22)) continue
    a.add(curl, i % 3 ? hair : 0x85798f, x * 0.133, 0.16 + y * 0.125, z * 0.14, 0.112, 0.105, 0.112, t, i)
  }
  // Sun visor, kept on at night out of habit.
  a.add(new T.CylinderGeometry(0.5, 0.5, 1, 10, 1, true), teal, -0.004, 0.232, 0, 0.286, 0.048, 0.302, 0, 0.12)
  const brim = new T.CylinderGeometry(0.5, 0.5, 1, 7, 1, false, Math.PI, Math.PI)
  a.add(brim, teal, -0.06, 0.222, 0, 0.4, 0.014, 0.31, 0, 0.04)
  a.add(dot, gold, -0.153, 0.25, 0, 0.022, 0.036, 0.036)
}

function limb(a: Art, color: number, length: number, bottom: number, top: number) {
  a.add(new T.CylinderGeometry(top / 2, bottom / 2, 1, 6, 1, true), color, 0, length / 2, 0, 1, length, 1)
}
function hand(a: Art, y: number) {
  a.add(bead, white, 0, y, 0, 0.082, 0.085, 0.07)
}

const build: Record<Bone, (a: Art) => void> = {
  torso,
  head,
  armL: (a) => arm(a),
  armR: (a) => arm(a),
  foreL: (a) => fore(a),
  foreR: (a) => {
    fore(a)
    // Four spread fingers and a thumb.
    hand(a, foreArm + 0.02)
    for (let i = 0; i < 4; i++) {
      const t = (i - 1.5) * 0.28
      rod(a, white, [0, foreArm + 0.03, Math.sin(t) * 0.03], [0, foreArm + 0.03 + Math.cos(t) * 0.07, Math.sin(t) * 0.09], 0.022)
    }
    rod(a, white, [0, foreArm + 0.01, 0.02], [-0.03, foreArm + 0.045, 0.062], 0.024)
  },
  thighL: (a) => leg(a),
  thighR: (a) => leg(a),
  shinL: (a) => calf(a),
  shinR: (a) => calf(a),
  shoes(a) {
    for (const s of [-1, 1]) {
      const z = s * stance
      a.add(ball, white, -0.032, 0.05, z, 0.19, 0.085, 0.1)
      a.box(teal, -0.034, 0.018, z, 0.18, 0.036, 0.092)
      a.add(bead, white, 0.01, 0.075, z, 0.09, 0.07, 0.085)
    }
  },
  stick(a) {
    const top = flag.low + flag.hoist
    a.add(wire, bamboo, 0, top / 2 - 0.06, 0, 0.029, top + 0.12, 0.029)
    for (let i = 0; i < 5; i++) a.add(wire, 0xa8763a, 0, 0.12 + i * 0.075, 0, 0.036, 0.014, 0.036)
    a.add(can, red, 0, -0.1, 0, 0.038, 0.05, 0.038)
    a.add(dot, gold, 0, top + 0.025, 0, 0.06, 0.075, 0.06)
    hand(a, 0)
    for (let i = 0; i < 4; i++) a.box(white, -0.03, -0.033 + i * 0.022, 0.01, 0.04, 0.018, 0.06)
  },
}
function arm(a: Art) {
  a.add(bead, teal, 0, 0, 0, 0.108)
  limb(a, teal, 0.1, 0.105, 0.115)
  a.add(can, cream, 0, 0.1, 0, 0.118, 0.014, 0.118)
  limb(a, skin, upperArm, 0.07, 0.064)
  a.add(bead, skin, 0, upperArm, 0, 0.068)
}
function fore(a: Art) {
  limb(a, skin, foreArm, 0.064, 0.052)
  a.add(can, red, 0, foreArm - 0.035, 0, 0.066, 0.022, 0.066)
}
function leg(a: Art) {
  a.add(bead, trousers, 0, 0, 0, 0.133)
  limb(a, trousers, thigh, 0.13, 0.112)
  a.add(bead, trousers, 0, thigh, 0, 0.116)
  // Scattered blossoms on the good trousers.
  for (let i = 0; i < 5; i++) {
    const t = i * 2.4
    a.add(dot, i % 2 ? gold : 0xff8fb4, 0.057 * Math.cos(t), 0.02 + i * 0.024, 0.057 * Math.sin(t), 0.026)
  }
}
function calf(a: Art) {
  limb(a, trousers, 0.095, 0.112, 0.125)
  a.add(can, gold, 0, 0.095, 0, 0.126, 0.012, 0.126)
  limb(a, skin, shin, 0.06, 0.055)
}

/** Rest geometry for the whole marshal, with the vertices each bone moves. */
export function figure() {
  const a = new Art(),
    spans: { bone: Bone; from: number; to: number }[] = []
  for (const bone of bones) {
    const from = a.p.length
    build[bone](a)
    spans.push({ bone, from, to: a.p.length })
  }
  return { geometry: a.geo(), spans }
}
