// The ice cream uncle's motorcycle: a kick-start bike with an ice box bolted
// to its left, under a striped parasol. Replaces the art of prop 48 only.
//
// Drawn in metres and scaled to the prop's 2.24 m span. The bike faces -X,
// so its left side, where customers stand, is +Z.
import * as T from 'three'
import { cream, gold, ink, red, teal, white } from '../../art'
import { Body, side, type P } from '../../coachwork'

const { PI, sin, cos } = Math
export const span = 2.24
const pink = 0xff6f95,
  mint = 0x8fdcc0,
  steel = 0xc3d3d6,
  dull = 0x8199a3,
  wafer = 0xe0a24f,
  choc = 0x7a4129,
  pandan = 0x9ccf5a,
  crust = 0xc97a3c

const bikeZ = -0.27
const box = { x0: -0.42, x1: 0.58, y0: 0.37, y1: 0.98, z0: -0.13, z1: 0.43 }
const canopy = { x: 0.06, z: -0.22, r: 0.92, top: 2.17, rim: 1.79, hem: 1.68 }

const tyreShape = new T.TorusGeometry(1, 0.13, 5, 16),
  rimShape = new T.TorusGeometry(1, 0.1, 3, 16),
  ball = new T.SphereGeometry(0.5, 8, 5)
const drum = new T.CylinderGeometry(0.5, 0.5, 1, 12)
const disc = new T.CylinderGeometry(0.5, 0.5, 1, 8)

function parasol(b: Body, far: boolean) {
  // Sixteen alternating gores. The hem of each one hangs in a scallop.
  const gores = 16,
    cuts = far ? 1 : 3,
    n = gores * cuts
  const { x, z, r, top, rim, hem } = canopy
  const at = (i: number, d: number, y: number): P => {
    const a = (i * 2 * PI) / n
    return [x + d * sin(a), y, z + d * cos(a)]
  }
  const sag = (i: number) => sin(((i % cuts) * PI) / cuts)
  for (let i = 0; i < n; i++) {
    const fabric = Math.floor(i / cuts) % 2 ? cream : pink
    const shoulder = (k: number) => at(k, 0.55 * r, top - 0.115)
    const edge = (k: number) => at(k, r * 0.985, rim)
    const drop = (k: number, y = 0) => at(k, r, hem - 0.045 * sag(k) + y)
    b.face(fabric, [x, top, z], shoulder(i), shoulder(i + 1))
    b.face(fabric, shoulder(i), edge(i), edge(i + 1), shoulder(i + 1))
    b.face(fabric, edge(i), drop(i, 0.025), drop(i + 1, 0.025), edge(i + 1))
    b.face(far ? fabric : gold, drop(i, 0.025), drop(i), drop(i + 1), drop(i + 1, 0.025))
    if (!far && i % (2 * cuts) === 0) {
      b.tube([x, top - 0.02, z], at(i, r * 0.53, top - 0.135), 0.008, dull, 4)
      b.tube(at(i, r * 0.53, top - 0.135), at(i, r * 0.96, rim - 0.005), 0.008, dull, 4)
      b.tube([x, 1.62, z], at(i, r * 0.53, top - 0.135), 0.008, dull, 4)
    }
  }
  // Clamped between the bike and the box, leaning a little to the road side.
  b.tube([0.1, 0.33, -0.145], [x, top, z], 0.021, far ? dull : steel, far ? 4 : 8)
  if (far) return
  b.tube([x, 1.58, z], [x, 1.66, z], 0.036, teal, 8, true)
  b.tube([x, top - 0.03, z], [x, top + 0.028, z], 0.035, teal, 8, true)
  b.add(ball, gold, x, top + 0.034, z, 0.05, 0.03)
}

function wheel(b: Body, x: number, z: number, r: number, far: boolean) {
  if (far) {
    b.add(disc, ink, x, r, z, 2 * r, 0.07, 2 * r, 0, 0, PI / 2)
    b.add(disc, steel, x, r, z, 1.3 * r, 0.09, 1.3 * r, 0, 0, PI / 2)
    return
  }
  const tyre = r / 1.13
  b.add(tyreShape, ink, x, r, z, tyre, tyre, tyre * 1.1)
  b.add(rimShape, steel, x, r, z, tyre * 0.82, tyre * 0.82, tyre * 0.8)
  b.add(disc, dull, x, r, z, 0.3 * r, 0.11, 0.3 * r, 0, 0, PI / 2)
  for (let i = 0; i < 5; i++) b.box(steel, x, r, z, 0.011, 1.6 * r, 0.011, 0, (i * PI) / 5)
}

function mudguard(b: Body, x: number, r: number, from: number, to: number, color: number) {
  const steps = 7
  const at = (i: number, z: number, lift = 0): P => {
    const a = from + ((to - from) * i) / steps
    return [x + (r + lift) * sin(a), 0.28 + (r + lift) * cos(a), bikeZ + z]
  }
  for (let i = 0; i < steps; i++) {
    b.face(color, at(i, -0.05, 0.018), at(i, 0.05, 0.018), at(i + 1, 0.05, 0.018), at(i + 1, -0.05, 0.018))
    for (const s of [-1, 1])
      b.face(color, at(i, s * 0.05, 0.018), at(i + 1, s * 0.05, 0.018), at(i + 1, s * 0.06, -0.02), at(i, s * 0.06, -0.02))
  }
}

function bike(b: Body) {
  const z = bikeZ
  const front = -0.59,
    rear = 0.58
  wheel(b, front, z, 0.28, false)
  wheel(b, rear, z, 0.28, false)
  mudguard(b, front, 0.3, -1.15, 1.35, teal)
  mudguard(b, rear, 0.3, -1.1, 1.5, teal)
  for (const s of [-1, 1]) {
    b.tube([front, 0.28, z + 0.075 * s], [-0.455, 0.82, z + 0.06 * s], 0.017, steel, 6)
    b.tube([rear, 0.28, z + 0.075 * s], [0.4, 0.63, z + 0.085 * s], 0.019, dull, 6)
    b.tube([rear, 0.28, z + 0.07 * s], [0.06, 0.29, z + 0.06 * s], 0.017, dull, 5)
    // The leg shield wraps back from the fork on both sides.
    const f = (u: number, h: number): P => [u, h, z + 0.17 * s]
    b.face(cream, [-0.42, 0.8, z], [-0.36, 0.77, z + 0.15 * s], [-0.25, 0.37, z + 0.17 * s], [-0.33, 0.36, z])
    b.face(teal, [-0.36, 0.77, z + 0.15 * s], [-0.325, 0.76, z + 0.16 * s], f(-0.215, 0.37), f(-0.25, 0.37))
  }
  // Step-through spine, engine and a well-worn seat.
  b.tube([-0.43, 0.76, z], [-0.2, 0.47, z], 0.048, teal, 7)
  b.tube([-0.2, 0.47, z], [0.16, 0.5, z], 0.052, teal, 7)
  b.box(dull, -0.03, 0.31, z, 0.25, 0.17, 0.17)
  b.cyl(steel, -0.01, 0.31, z - 0.1, 0.17, 0.04, 0.17, PI / 2)
  for (let i = 0; i < 4; i++) b.box(steel, -0.175 - 0.028 * i, 0.34, z, 0.012, 0.13, 0.14, 0, 0.12)
  b.box(teal, 0.28, 0.63, z, 0.42, 0.13, 0.17)
  b.box(teal, 0.56, 0.65, z, 0.24, 0.09, 0.15, 0, 0.12)
  b.box(ink, 0.32, 0.725, z, 0.55, 0.07, 0.22)
  b.box(0x3d5568, 0.31, 0.765, z, 0.47, 0.025, 0.185)
  b.tube([0.12, 0.23, z - 0.13], [0.78, 0.3, z - 0.13], 0.032, steel, 7, true)
  b.box(ink, -0.05, 0.235, z - 0.02, 0.05, 0.025, 0.4)
  // Handlebar, lamp, mirrors and tail light.
  b.tube([-0.455, 0.8, z], [-0.43, 0.94, z], 0.03, teal, 7)
  for (const s of [-1, 1]) {
    b.tube([-0.43, 0.94, z], [-0.38, 0.985, z + 0.17 * s], 0.014, steel, 5)
    b.tube([-0.38, 0.985, z + 0.17 * s], [-0.33, 0.98, z + 0.28 * s], 0.021, ink, 6, true)
    b.tube([-0.39, 0.98, z + 0.15 * s], [-0.41, 1.13, z + 0.2 * s], 0.007, dull, 4)
    b.cyl(ink, -0.41, 1.16, z + 0.2 * s, 0.1, 0.022, 0.08, 0)
  }
  b.add(ball, teal, -0.49, 0.9, z, 0.19, 0.17, 0.17)
  b.add(ball, 0xfff3b0, -0.545, 0.9, z, 0.1, 0.12, 0.13)
  b.box(red, 0.8, 0.61, z, 0.05, 0.06, 0.12)
  b.box(gold, 0.79, 0.555, z, 0.03, 0.03, 0.18)
  // A bakery crate of rainbow loaves rides on the carrier.
  b.box(dull, 0.7, 0.71, z, 0.26, 0.02, 0.24)
  for (const s of [-1, 1]) {
    b.box(red, 0.7, 0.79, z + 0.135 * s, 0.32, 0.13, 0.015)
    b.box(red, 0.7 + 0.155 * s, 0.79, z, 0.015, 0.13, 0.27)
    b.box(cream, 0.7, 0.79, z + 0.144 * s, 0.24, 0.03, 0.004)
  }
  for (let i = 0; i < 6; i++) {
    const v = z + (i % 2 ? 0.063 : -0.063),
      u = 0.605 + Math.floor(i / 2) * 0.095
    b.box(crust, u, 0.8, v, 0.088, 0.13, 0.118)
    b.box(swirl[i % 3], u, 0.867, v, 0.066, 0.008, 0.094)
  }
}

const swirl = [pink, 0xffe28a, pandan]
/** A rainbow loaf in its brown crust. The cut face, marbled in three soft
 * colours, looks towards the customer. */
function loaf(b: Body, x: number, y: number, z: number, length: number, first: number) {
  b.box(crust, x, y + 0.07, z, 0.14, 0.14, length)
  const f = side(1, z + length / 2)
  for (let j = 0; j < 3; j++) {
    const u = x + (j - 1) * 0.04
    b.face(
      swirl[(first + j) % 3],
      f(u - 0.02, y + 0.012, 0.002),
      f(u + 0.02, y + 0.012, 0.002),
      f(u + 0.02 + (j < 2 ? 0.014 : 0), y + 0.128, 0.002),
      f(u - 0.02 + (j > 0 ? 0.014 : 0), y + 0.128, 0.002),
    )
  }
}

/** One ice cream sandwich, cone, cup or wafer, drawn on the box in paint. */
function picture(b: Body, kind: number, x: number, y: number) {
  const f = side(1, box.z1)
  const dab = (color: number, u: number, v: number, w: number, h: number, e = 0.007) =>
    b.rect(f, color, x + u, y + v, w, h, e)
  const scoop = (color: number, u: number, v: number, r: number) =>
    b.face(
      color,
      ...Array.from({ length: 8 }, (_, i): P => {
        const a = PI / 8 + (i * PI) / 4
        return f(x + u + r * cos(a), y + v + r * sin(a), 0.007)
      }),
    )
  b.rect(f, [pink, teal, gold, pink][kind], x, y, 0.21, 0.31, 0.003)
  b.rect(f, cream, x, y, 0.182, 0.282, 0.005)
  if (kind === 0) {
    b.face(wafer, f(x - 0.05, y, 0.006), f(x, y - 0.12, 0.006), f(x + 0.05, y, 0.006))
    b.stroke(f, crust, x - 0.03, y - 0.01, x + 0.012, y - 0.09, 0.008, 0.008)
    b.stroke(f, crust, x + 0.03, y - 0.01, x - 0.012, y - 0.09, 0.008, 0.008)
    scoop(pink, 0, 0.045, 0.062)
    scoop(red, 0.012, 0.112, 0.017)
  } else if (kind === 1) {
    // A thick block hugged by a folded slice of rainbow bread.
    dab(crust, 0, -0.012, 0.15, 0.168, 0.006)
    for (let j = 0; j < 3; j++) dab(swirl[j], (j - 1) * 0.043, -0.02, 0.043, 0.148)
    dab(choc, 0, 0.048, 0.12, 0.085, 0.009)
    dab(0xa35d3d, 0, 0.081, 0.12, 0.02, 0.011)
  } else if (kind === 2) {
    for (const s of [-1, 1]) dab(wafer, 0.05 * s, 0, 0.026, 0.2)
    dab(pandan, 0, 0.004, 0.074, 0.18)
    dab(0xc6e59a, -0.02, 0.004, 0.016, 0.18, 0.009)
  } else {
    b.face(teal, f(x - 0.04, y - 0.11, 0.007), f(x + 0.04, y - 0.11, 0.007), f(x + 0.06, y, 0.007), f(x - 0.06, y, 0.007))
    scoop(0xffd36a, -0.026, 0.03, 0.043)
    scoop(choc, 0.03, 0.034, 0.041)
    b.stroke(f, wafer, x + 0.02, y + 0.05, x + 0.062, y + 0.122, 0.017, 0.009)
  }
}

function iceBox(b: Body, far: boolean) {
  const { x0, x1, y0, y1, z0, z1 } = box
  const x = (x0 + x1) / 2,
    z = (z0 + z1) / 2,
    w = x1 - x0,
    d = z1 - z0
  b.box(mint, x, (y0 + y1) / 2, z, w, y1 - y0, d)
  b.box(steel, x, y1 + 0.012, z, w + 0.03, 0.034, d + 0.012)
  b.box(cream, x, y0 + 0.045, z, w + 0.008, 0.09, d + 0.006)
  wheel(b, 0.2, 0.33, 0.17, far)
  if (far) {
    for (let i = 0; i < 4; i++) b.box([pink, teal, gold, pink][i], x + (i - 1.5) * 0.236, 0.69, z1, 0.2, 0.3, 0.012)
    b.box(pink, 0.02, 1.05, 0.17, 0.24, 0.09, 0.16)
    b.box(crust, 0.415, 1.075, -0.03, 0.29, 0.14, 0.16)
    b.box(pink, 0.415, 1.075, 0.052, 0.25, 0.115, 0.008)
    return
  }
  // Frame rails tie the box to the bike.
  for (const u of [-0.3, 0.46]) b.tube([u, 0.345, bikeZ], [u, 0.345, z1 - 0.03], 0.018, ink, 5)
  b.tube([x0 + 0.02, 0.345, z1 - 0.05], [x1 - 0.02, 0.345, z1 - 0.05], 0.018, ink, 5)
  for (const u of [x0, x1]) for (const v of [z0, z1]) b.box(steel, u, (y0 + y1) / 2, v, 0.03, y1 - y0, 0.022)
  for (let i = 0; i < 4; i++) picture(b, i, x + (i - 1.5) * 0.236, 0.69)
  // Candy stripes along the bottom band.
  const f = side(1, z1 + 0.003)
  for (let i = 0; i < 12; i++) {
    const u = x0 + 0.05 + i * 0.078
    b.face(pink, f(u, y0 + 0.01, 0.002), f(u + 0.036, y0 + 0.01, 0.002), f(u + 0.058, y0 + 0.08, 0.002), f(u + 0.022, y0 + 0.08, 0.002))
  }
  // On top: two lids, the cutting board and today's block, half sliced.
  const top = y1 + 0.029
  for (const u of [-0.27, 0.42]) {
    b.box(dull, u, top + 0.004, 0.245, 0.27, 0.01, 0.31)
    b.box(white, u, top + 0.012, 0.245, 0.24, 0.016, 0.28)
    b.box(ink, u, top + 0.03, 0.33, 0.1, 0.022, 0.02)
  }
  b.box(wafer, 0.075, top + 0.01, 0.2, 0.36, 0.02, 0.34)
  for (let j = 0; j < 3; j++) b.box([pink, cream, choc][j], 0.12, top + 0.038 + j * 0.032, 0.2, 0.2, 0.032, 0.14)
  for (let i = 0; i < 2; i++)
    for (let j = 0; j < 3; j++)
      b.box([pink, cream, choc][j], -0.018 - i * 0.05, top + 0.038 + j * 0.032, 0.205 + i * 0.012, 0.03, 0.032, 0.14, 0, 0.1 + i * 0.14)
  b.box(steel, 0.1, top + 0.03, 0.33, 0.17, 0.008, 0.032, 0.1)
  b.box(ink, 0.22, top + 0.032, 0.318, 0.09, 0.02, 0.024, 0.1)
  loaf(b, 0.34, top, -0.03, 0.17, 0)
  loaf(b, 0.49, top, -0.025, 0.17, 1)
  // A tin of wafers and a stack of cups along the back edge.
  b.add(drum, red, -0.33, top + 0.075, 0, 0.15, 0.15, 0.15)
  b.add(drum, cream, -0.33, top + 0.07, 0, 0.154, 0.045, 0.154)
  for (let i = 0; i < 5; i++) b.box(wafer, -0.375 + i * 0.022, top + 0.155, 0, 0.013, 0.08, 0.085, 0, 0.05 * (i - 2))
  b.add(drum, white, -0.17, top + 0.06, 0, 0.075, 0.12, 0.075)
  b.add(drum, teal, -0.17, top + 0.085, 0, 0.08, 0.018, 0.08)
  // The bell you hear before you see him.
  b.tube([-0.4, top, 0.375], [-0.4, top + 0.2, 0.375], 0.01, dull, 5)
  b.tube([-0.4, top + 0.2, 0.375], [-0.32, top + 0.2, 0.375], 0.01, dull, 5)
  b.add(ball, gold, -0.32, top + 0.152, 0.375, 0.075, 0.075)
  b.cyl(gold, -0.32, top + 0.124, 0.375, 0.1, 0.022)
  b.add(ball, ink, -0.32, top + 0.108, 0.375, 0.03)
}

/** Prop 48, standing on the ground at the origin. `far` is the 40 m version. */
export function iceCreamCart(far = false) {
  const b = new Body()
  parasol(b, far)
  iceBox(b, far)
  if (far) {
    for (const x of [-0.59, 0.58]) wheel(b, x, bikeZ, 0.28, true)
    b.box(teal, 0.1, 0.52, bikeZ, 1, 0.22, 0.13)
    b.box(cream, -0.35, 0.62, bikeZ, 0.09, 0.4, 0.3, 0, 0.2)
    b.box(ink, 0.32, 0.72, bikeZ, 0.55, 0.09, 0.2)
    b.box(ink, -0.37, 0.98, bikeZ, 0.05, 0.05, 0.54)
    b.box(red, 0.7, 0.8, bikeZ, 0.31, 0.14, 0.26)
  } else bike(b)
  const g = b.geo()
  g.scale(1 / span, 1 / span, 1 / span)
  return g
}
