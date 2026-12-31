import * as T from 'three'
import { Art, cream, white } from './art'

export const sandCrab = 154
export const sandCrabSpec = ['Ghost crab', 0.143, 'Catch me sideways!'] as const

// Positive X is the direction of travel. The crab faces +Z and sidesteps
// on four pairs of legs. All measurements are fractions of the foot span.
type P = [number, number, number]
const { sin, cos, PI } = Math
const sides = [-1, 1]
const orange = 0xff9227,
  mango = 0xffb340,
  papaya = 0xe95718,
  coral = 0xf33818,
  peach = 0xffdf94,
  ink = 0x301d2a
const round = new T.SphereGeometry(0.5, 10, 6)
const soft = new T.SphereGeometry(0.5, 8, 4)
const pebble = new T.IcosahedronGeometry(0.5)
const spot = new T.OctahedronGeometry(0.5)
const joint = new T.CylinderGeometry(0.39, 0.5, 1, 4)
const tip = new T.ConeGeometry(0.5, 1, 4)
const axis = new T.Vector3(0, 1, 0),
  vector = new T.Vector3(),
  q = new T.Quaternion(),
  angles = new T.Euler()

// The fine ends of the toes terminate exactly on the sand. The same
// sealed, tapered elements form the opening blades of both pincers.
function segment(a: Art, color: number, from: P, to: P, w: number, point = false) {
  const [x, y, z] = from
  vector.set(to[0] - x, to[1] - y, to[2] - z)
  const length = vector.length()
  angles.setFromQuaternion(q.setFromUnitVectors(axis, vector.normalize()), 'YXZ')
  a.add(
    point ? tip : joint,
    color,
    (x + to[0]) * 0.5,
    (y + to[1]) * 0.5,
    (z + to[2]) * 0.5,
    w,
    length,
    w,
    angles.y,
    angles.z,
    angles.x,
  )
}

function walk(a: Art, t: number, riding: boolean, body: number, side: number) {
  for (let i = 0; i < 4; i++) {
    const step = t + i * PI + (side < 0 ? PI : 0)
    const swing = cos(step)
    const hop = (riding ? 0.071 : 0.042) * Math.max(0, sin(step))
    const z = -0.243 + i * 0.126
    const toe: P = [side * [0.32, 0.476, 0.476, 0.39][i] + 0.024 * swing, hop, z]
    const knee: P = [
      side * [0.276, 0.354, 0.369, 0.292][i] + 0.015 * swing,
      body - 0.014 + hop * 0.43,
      z * 0.81,
    ]
    const hip: P = [side * 0.157, body - 0.025, z * 0.48]
    segment(a, i % 2 ? papaya : orange, hip, knee, 0.052)
    segment(a, i % 2 ? orange : mango, knee, toe, 0.056, true)
  }
}

function claw(a: Art, t: number, riding: boolean, body: number, side: number) {
  // The larger claw rises while its smaller partner is closing.
  const scale = side === 1 ? 1 : 0.82
  const rise = sin(t + side * 1.34)
  const gape = 0.019 + (0.5 + 0.5 * cos(t + side * 1.34)) * 0.037
  const x = 0.343 + 0.019 * rise,
    y = body + 0.039 + (riding ? 0.038 : 0.016) * rise
  const local = (u: number, h: number, v: number): P => [
    side * (x + scale * u),
    y + scale * h,
    0.154 + v * scale,
  ]
  const wrist = local(-0.079, -0.056, -0.034)
  segment(a, papaya, [side * 0.162, body - 0.052, 0.089], wrist, 0.061)
  segment(a, mango, wrist, local(-0.016, -0.011, 0.001), 0.062)
  a.add(soft, coral, ...local(0, 0, 0), 0.187 * scale, 0.149 * scale, 0.157 * scale, 0, side * 0.27)
  for (const d of sides) {
    // A short bulbous orange knuckle with a curved pale tip.
    const knuckle = local(d * (0.036 + gape * 0.7), 0.081, 0.023)
    const end = local(d * (gape - 0.01) - 0.005, 0.139 + d * 0.009, 0.061)
    a.add(
      pebble,
      d === 1 ? papaya : coral,
      ...local(d * (0.031 + gape * 0.55), 0.05, 0.018),
      0.091 * scale,
      0.129 * scale,
      0.116 * scale,
      0,
      -d * side * 0.31,
    )
    segment(a, d === 1 ? cream : peach, knuckle, end, 0.081 * scale, true)
  }
  a.add(spot, white, ...local(0.039, -0.001, 0.072), 0.037 * scale, 0.018 * scale, 0.011)
}

function eye(a: Art, t: number, body: number, side: number) {
  const x = side * 0.102 + 0.007 * sin(t)
  const y = body + 0.137 + 0.006 * sin(t + side)
  const z = 0.144
  segment(a, orange, [side * 0.092, body + 0.027, 0.097], [x, y, z], 0.041)
  a.add(soft, cream, x, y, z, 0.099, 0.106, 0.096)
  a.add(soft, ink, x - side * 0.005, y + 0.002, z + 0.024, 0.086, 0.098, 0.079)
  a.add(pebble, white, x - 0.016, y + 0.022, z + 0.059, 0.031)
  a.add(spot, peach, x + 0.012, y - 0.015, z + 0.057, 0.013)
}

function closeUp(t: number, riding: boolean) {
  const a = new Art()
  const h = 0.125 + 0.006 * cos(2 * t)
  // Rounded shield with a pale skirt, freckles and blush on each cheek.
  a.add(soft, peach, 0, h - 0.028, 0.006, 0.477, 0.145, 0.339)
  a.add(round, orange, 0, h + 0.001, -0.011, 0.503, 0.179, 0.368)
  for (const side of sides) {
    walk(a, t, riding, h, side)
    claw(a, t, riding, h, side)
    eye(a, t, h, side)
    a.add(pebble, 0xff6750, side * 0.11, h + 0.016, 0.148, 0.071, 0.034, 0.022, side * 0.37)
    for (const [x, y, z, w] of [
      [0.123, 0.074, -0.041, 0.053],
      [0.165, 0.058, -0.074, 0.029],
      [0.083, 0.066, -0.104, 0.033],
    ])
      a.add(spot, peach, side * x, h + y, z, w, 0.019, w * 0.78, 0, -side * 0.33, 0.23)
    segment(a, ink, [0, h + 0.004, 0.176], [side * 0.031, h + 0.018, 0.171], 0.013)
  }
  return a.geo()
}

// Only the silhouette and two black eye dots survive at a few pixels.
function distant() {
  const a = new Art()
  a.add(pebble, orange, 0, 0.137, 0, 0.554, 0.228, 0.422)
  for (const s of sides) {
    a.add(pebble, coral, 0.353 * s, 0.182, 0.158, 0.198, 0.17, 0.141)
    a.add(spot, mango, 0.105 * s, 0.211, 0.087, 0.064, 0.133, 0.056)
    a.add(spot, ink, 0.105 * s, 0.257, 0.112, 0.104)
    for (const k of [-1, 1]) {
      a.add(spot, mango, 0.286 * s, 0.112, 0.097 * k, 0.35, 0.077, 0.116, 0, s * 0.25)
      a.add(spot, papaya, 0.437 * s, 0.0945 * cos(0.674), 0.15 * k, 0.082, 0.189, 0.086, 0, s * 0.674)
    }
  }
  return a.geo()
}

// Retain the neutral model, one distant mesh, four scuttle poses and the
// rider's shared 18-pose cycle. A phase is an angle in radians.
export const scuttleFrames = 4
const poses = new Map<number, T.BufferGeometry>()
export function crabModel(phase?: number, carried = false, far = false) {
  if (phase === undefined && carried) phase = 0
  const n = carried ? 18 : scuttleFrames
  const step = phase === undefined ? 0 : ((Math.round((phase * n) / (2 * PI)) % n) + n) % n
  const key = far ? -2 : phase === undefined ? -1 : step + (carried ? scuttleFrames : 0)
  let model = poses.get(key)
  if (!model) {
    model = far ? distant() : closeUp(phase === undefined ? 0.76 : (2 * PI * step) / n, carried)
    model.computeBoundingBox()
    model.computeBoundingSphere()
    poses.set(key, model)
  }
  return model
}
