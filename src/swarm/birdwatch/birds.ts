import * as T from 'three'
import { Art } from '../../art'
import { mynah } from '../../neighbours'
import { loft, vane, type Ring } from './shapes'

// One unit is one nominal bird length. +X is forward and the feet meet y = 0.
// Clocks, joints and swing angles match bird() in wildlife.ts. Only the shapes
// hung from those joints differ, so every caller keeps its timing and contacts.
// The one addition is a neck stretch that grows with a peck.
type Pt = [number, number, number]
const { sin, cos, PI } = Math
const sides = [-1, 1] as const
const oval = new T.SphereGeometry(0.5, 8, 6)
const skull = new T.SphereGeometry(0.5, 10, 7)
const bead = new T.SphereGeometry(0.5, 6, 4)
const glint = new T.OctahedronGeometry(0.5)
const tuft = new T.ConeGeometry(0.5, 1, 5)
const crumb = new T.IcosahedronGeometry(0.5)
const feather = vane([[0, -0.3], [0.35, -0.5], [0.82, -0.4], [1, 0], [0.82, 0.4], [0.35, 0.5], [0, 0.3]])
const patch = vane([[-0.5, -0.34], [-0.36, -0.5], [0.36, -0.5], [0.5, -0.34], [0.5, 0.34], [0.36, 0.5], [-0.36, 0.5], [-0.5, 0.34]])
const limb = loft([[0, 0, 0.5, 0.5, 0xffffff], [1, 0, 0.36, 0.36, 0xffffff]], 5)

const black = 0x25222d, ash = 0x464452, slate = 0x5a5968, chalk = 0xfffdf1
const blue = 0x5d6b88, pearl = 0xa9b4c8, belly = 0xb9c3d3, green = 0x1c9a80, violet = 0x8f5a9c, band = 0x33344a

const pigeonBody = loft([
  [-0.335, 0.05, 0.03, 0.055, pearl], [-0.265, 0.04, 0.074, 0.098, pearl, belly],
  [-0.255, 0.039, 0.079, 0.103, chalk, belly], [-0.165, 0.018, 0.125, 0.139, chalk, belly],
  [-0.155, 0.016, 0.129, 0.142, pearl, belly], [-0.03, -0.012, 0.171, 0.172, pearl, belly],
  [0.09, -0.008, 0.183, 0.177, pearl, belly], [0.185, 0.022, 0.157, 0.155, blue, 0x8290aa],
  [0.25, 0.055, 0.098, 0.103, blue], [0.276, 0.072, 0.03, 0.035, blue],
], 12)
const mynaBody = loft([
  [-0.335, 0.026, 0.03, 0.045, ash, chalk], [-0.26, 0.022, 0.071, 0.081, ash, chalk],
  [-0.175, 0.012, 0.107, 0.114, ash, chalk], [-0.165, 0.01, 0.11, 0.117, ash, slate],
  [-0.04, -0.008, 0.142, 0.145, ash, slate], [0.085, 0.005, 0.149, 0.149, ash, slate],
  [0.175, 0.036, 0.126, 0.127, ash, slate], [0.237, 0.069, 0.077, 0.081, black, slate],
  [0.259, 0.084, 0.025, 0.028, black],
], 12)
// The iridescent bib and nape turn with the skull. Their lowest ring stays
// inside the breast when the head bobs, looks round or reaches for a crumb.
const pigeonNeck = loft([
  [0.105, 0.03, 0.1, 0.1, violet], [0.152, 0.086, 0.122, 0.121, violet],
  [0.183, 0.137, 0.099, 0.1, violet], [0.187, 0.146, 0.096, 0.097, green],
  [0.207, 0.194, 0.079, 0.079, green], [0.211, 0.203, 0.077, 0.077, blue],
  [0.219, 0.25, 0.065, 0.064, blue],
], 10)
const mynaNeck = loft([
  [0.105, 0.034, 0.09, 0.09, black], [0.151, 0.085, 0.112, 0.111, black],
  [0.186, 0.15, 0.096, 0.096, black], [0.209, 0.224, 0.082, 0.081, black],
], 10)
const pigeonBill = loft([
  [0.075, -0.006, 0.027, 0.026, 0x4a4456], [0.12, -0.012, 0.02, 0.018, 0x4a4456],
  [0.157, -0.021, 0.017, 0.013, 0x4a4456], [0.176, -0.039, 0.004, 0.004, 0x4a4456],
], 6)
const mynaBill = loft([
  [0.078, -0.006, 0.042, 0.038, 0xffc62c, 0xf5a31b], [0.148, -0.013, 0.034, 0.028, 0xffc62c, 0xf5a31b],
  [0.212, -0.027, 0.021, 0.017, 0xffd23f, 0xf5a31b], [0.248, -0.044, 0.004, 0.004, 0xffd23f],
], 6)

// Tail fans open aboard the fruit. The last strip is a square-cut white tip
// on a myna and a dark terminal band on a pigeon.
function rectrices(end: number, tip: number) {
  const edge = (x: number, half: number): [number, number][] =>
    [-1, -0.6, -0.2, 0.2, 0.6, 1].map((f) => [x + 0.018 * f * f, half * f])
  const at = end + tip
  return {
    fan: vane([[-0.18, -0.24], [at + 0.018, -0.44], ...edge(at, 0.44), [-0.18, 0.24]]),
    tip: vane([[at + 0.03, -0.43], ...edge(end, 0.5), [at + 0.03, 0.43], [at + 0.012, 0]]),
  }
}
const pigeonTail = rectrices(-0.565, 0.075), mynaTail = rectrices(-0.585, 0.062)

const v = new T.Vector3(), w = new T.Vector3(), q = new T.Quaternion()
const r = new T.Euler(), m = new T.Matrix4(), xAxis = new T.Vector3(1, 0, 0)
function turn(a: Art, start: number, [x, y, z]: Pt, yaw: number, pitch: number, roll = 0) {
  m.makeRotationFromEuler(r.set(roll, yaw, pitch, 'YXZ'))
  for (let j = start; j < a.p.length; j += 3) {
    v.set(a.p[j] - x, a.p[j + 1] - y, a.p[j + 2] - z).applyMatrix4(m)
    a.p[j] = v.x + x
    a.p[j + 1] = v.y + y
    a.p[j + 2] = v.z + z
    v.fromArray(a.n, j).transformDirection(m).toArray(a.n, j)
  }
}
function bone(a: Art, colour: number, from: Pt, to: Pt, width: number) {
  w.set(to[0] - from[0], to[1] - from[1], to[2] - from[2])
  const l = w.length()
  r.setFromQuaternion(q.setFromUnitVectors(xAxis, w.normalize()), 'YXZ')
  a.add(limb, colour, ...from, l, width, width, r.y, r.z, r.x)
}

/** Build one wing flat in XZ about its shoulder. `open` slides the same
 * feathers from a folded flank to a full span, keeping the vertex order. */
function wing(a: Art, myna: boolean, s: number, [ox, oy, oz]: Pt, open: number) {
  const mix = (a: number, b: number) => a + (b - a) * open
  // `out` runs from shoulder to wingtip. `sweep` is measured back from it.
  const lay = (g: T.BufferGeometry, c: number, x: number, y: number, out: number, sweep: number, l: number, t: number, wide: number) =>
    a.add(g, c, ox + x, oy + y, oz + s * out, l, t, wide, Math.atan2(-s * cos(sweep), -sin(sweep)))
  const long = myna ? 0.9 : 1
  const coat = myna ? ash : pearl, quill = myna ? black : 0x565d76
  a.add(oval, coat, ox + mix(-0.125, -0.055), oy + mix(0.008, 0), oz + s * mix(0.082, 0.17), mix(0.43, 0.2), mix(0.078, 0.052), mix(0.205, 0.4) * (myna ? 0.92 : 1))
  // Secondaries and tertials close over the primaries on the ground.
  for (let j = 0; j < 3; j++)
    lay(feather, myna ? 0x33313e : j ? pearl : 0x9aa6bd, mix(-0.13, -0.05), mix(0.026 - 0.006 * j, 0.004 * j), mix(0.038 + 0.05 * j, 0.06 + 0.092 * j),
      mix(1.53, 1.5 - 0.11 * j), mix(0.27 - 0.022 * j, 0.25), 0.03, mix(0.085, 0.142))
  for (let j = 0; j < 5; j++)
    lay(feather, quill, mix(-0.17, -0.012 - 0.018 * j), mix(0.012 - 0.003 * j, 0.004 * j), mix(0.048 + 0.022 * j, 0.33 - 0.026 * j),
      mix(1.545, 0.1 + 0.25 * j), mix(0.33 - 0.027 * j, 0.37 - 0.012 * j) * long, 0.021, mix(0.062, 0.108))
  if (myna)
    // White primary bases: a flank patch on foot, a broad flash in flight.
    lay(patch, chalk, mix(-0.215, -0.085), mix(0.04, 0.006), mix(0.112, 0.355), mix(1.32, 0.95), mix(0.165, 0.15), mix(0.03, 0.05), mix(0.082, 0.21))
  else
    for (const j of [0, 1])
      lay(patch, band, mix(-0.2 - 0.088 * j, -0.13 - 0.062 * j), mix(0.044 - 0.008 * j, 0.018), mix(0.108 - 0.008 * j, 0.175), mix(0.3, 0.05),
        mix(0.168 - 0.02 * j, 0.29 - 0.03 * j), 0.022, mix(0.04, 0.034))
}

export function cityBird(kind: number, phase?: number, riding = false, peck = 0, fanOut?: number) {
  const a = new Art(), t = phase ?? 0.31, myna = kind === mynah
  const h = 0.313 + (phase === undefined ? 0 : 0.016 * (1 - cos(2 * t)))
  const X = 0.211, Y = h + 0.242
  const arc = phase === undefined ? 0 : sin(t)
  const foot = myna ? 0xffb52b : 0xe65f73, claw = myna ? 0x8a5a24 : 0x7c3d52
  for (const s of sides) {
    const knee: Pt = [0.028 + s * arc * 0.059, h - 0.139, s * 0.064]
    const toe: Pt = [s * arc * 0.095, 0.024 + (riding ? 0.044 : 0.028) * Math.max(0, s * cos(t)), s * 0.066]
    bone(a, myna ? slate : belly, [0.018 + s * arc * 0.03, h - 0.07, s * 0.062], [knee[0], knee[1] - 0.012, knee[2]], myna ? 0.088 : 0.105)
    bone(a, foot, knee, toe, myna ? 0.036 : 0.038)
    // Three toes forward, one back. The last third of each is a dark claw.
    for (const f of [-1, 0, 1, 2]) {
      const back = f === 2, l = back ? -0.068 : f ? 0.094 : 0.116, z = back ? 0 : 0.043 * f
      const bend: Pt = [toe[0] + l * 0.7, toe[1] - 0.009, toe[2] + z * 0.8]
      bone(a, foot, toe, bend, 0.028)
      bone(a, claw, bend, [toe[0] + l, toe[1] - 0.015, toe[2] + z], 0.016)
    }
  }
  const breast = a.p.length
  a.add(myna ? mynaBody : pigeonBody, 0xffffff, 0, h, 0)
  const tail = a.p.length, spread = riding ? 0.36 : 0.19
  const { fan, tip } = myna ? mynaTail : pigeonTail
  a.add(fan, myna ? black : 0x8d99b1, 0, h + 0.052, 0, 1, 0.044, spread)
  a.add(tip, myna ? chalk : band, 0, h + 0.052, 0, 1, 0.034, spread)
  turn(a, tail, [-0.232, h + 0.062, 0], arc * 0.091, 0.054 * cos(2 * t) + (riding ? 0 : 0.1))
  for (const s of sides) {
    const shoulder: Pt = [0.087, h + 0.107, s * 0.133], k = a.p.length
    if (fanOut !== undefined) {
      wing(a, myna, s, shoulder, 0.72 + 0.28 * fanOut)
      turn(a, k, shoulder, -s * (1 - fanOut) * 0.8, 0, s * (0.76 - 1.86 * fanOut))
      continue
    }
    const flap = riding ? 0.54 + 0.46 * sin(t * 2 + s * 0.085) : 0.017 * (1 + sin(t * 2))
    const open = riding ? flap : 0
    wing(a, myna, s, shoulder, open)
    // Lay the folded wing along the flank, tips meeting over the rump.
    turn(a, k, shoulder, -s * 0.2 * (1 - open), 0, s * (PI / 2 - 0.3 * (1 - open)))
    turn(a, k, shoulder, s * flap * 0.75, -flap * 0.56, -s * flap * 1.76)
  }
  const head = a.p.length
  a.add(myna ? mynaNeck : pigeonNeck, 0xffffff, 0, h, 0)
  if (myna) a.add(skull, black, X + 0.013, Y + 0.004, 0, 0.226, 0.192, 0.182, 0, -0.06)
  else a.add(skull, blue, X + 0.018, Y + 0.004, 0, 0.19, 0.17, 0.158, 0, -0.1)
  a.add(myna ? mynaBill : pigeonBill, 0xffffff, X, Y, 0)
  if (myna)
    // A short tuft over the nostrils, never a cockatoo crest.
    for (let j = 0; j < 3; j++) {
      const z = 0.021 * (j - 1)
      a.add(tuft, black, X + 0.069 - 0.012 * (j % 2), Y + 0.092, z, 0.05, 0.084, 0.034, 0, -0.12)
    }
  else a.add(oval, chalk, X + 0.106, Y + 0.013, 0, 0.044, 0.034, 0.046, 0, -0.25)
  for (const s of sides) {
    const z = s * (myna ? 0.077 : 0.067), x = X + (myna ? 0.061 : 0.054), y = Y + 0.021
    a.add(bead, myna ? 0xffef8a : 0xf0692f, x, y, z, 0.053, 0.053, 0.03, -0.3 * s)
    a.add(bead, 0x17151f, x + 0.004, y, z + s * 0.009, 0.029, 0.03, 0.024, -0.3 * s)
    a.add(glint, 0xffffff, x + 0.011, y + 0.01, z + s * 0.021, 0.013)
  }
  turn(a, head, [X, h + 0.13, 0], 0.19 * sin(t + 0.4), 0.13 * cos(2 * t + 0.85) + (riding ? 0.19 : 0), 0.048 * sin(t))
  if (peck) {
    peck *= myna ? 0.83 : 0.86
    turn(a, head, [X, h + 0.124, 0], 0, -peck * 0.91)
    // Stretch the neck as well: a true-sized bill is too short to reach
    // the crumbs from these joints. The breast's own bow aims it straight down.
    const stretch = peck * (myna ? 0.061 : 0.121)
    for (let j = head; j < a.p.length; j += 3) {
      a.p[j] += stretch * 0.59
      a.p[j + 1] -= stretch * 0.81
    }
    turn(a, breast, [0, h - 0.12, 0], 0, -peck * 0.73)
  }
  return a.geo()
}

const farPatch = vane([[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]])
const farHead = (rings: Ring[]) => loft(rings, 5)
const farPigeonHead = farHead([[0.13, 0.36, 0.13, 0.13, violet], [0.187, 0.455, 0.1, 0.1, green], [0.23, 0.56, 0.09, 0.085, blue], [0.26, 0.62, 0.035, 0.035, blue]])
const farMynaHead = farHead([[0.13, 0.37, 0.12, 0.12, black], [0.19, 0.46, 0.1, 0.1, black], [0.235, 0.565, 0.105, 0.095, black], [0.27, 0.64, 0.04, 0.035, black]])

/** One shared instance beyond the existing 12 m switch. */
export function distantCityBird(kind: number) {
  const a = new Art(), myna = kind === mynah
  a.add(crumb, myna ? ash : pearl, -0.045, 0.305, 0, 0.58, myna ? 0.3 : 0.36, myna ? 0.31 : 0.36, 0, 0.07)
  a.add(myna ? farMynaHead : farPigeonHead, 0xffffff, 0, 0, 0)
  a.add(glint, myna ? 0xffc62c : 0x4a4456, 0.345, 0.545, 0, myna ? 0.2 : 0.15, myna ? 0.075 : 0.055, myna ? 0.07 : 0.05, 0, -0.15)
  a.add(farPatch, myna ? black : 0x8d99b1, -0.36, 0.35, 0, 0.36, 0.05, 0.19, 0, 0.1)
  a.add(farPatch, myna ? chalk : band, -0.545, 0.331, 0, 0.09, 0.056, 0.2, 0, 0.1)
  for (const s of sides)
    a.add(farPatch, myna ? chalk : band, -0.13, 0.315, s * (myna ? 0.145 : 0.165), myna ? 0.13 : 0.07, 0.05, myna ? 0.085 : 0.15, 0, -0.2, s * 1.35)
  a.box(myna ? 0xffb52b : 0xe65f73, 0.01, 0.09, 0, 0.04, 0.18, 0.13)
  return a.geo()
}
