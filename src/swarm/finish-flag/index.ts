import * as T from 'three'
import { cream, mat } from '../../art'
import {
  ankle,
  bones,
  feet,
  figure,
  flag,
  foreArm,
  neck,
  post,
  shin,
  shoulder,
  stance,
  stand,
  thigh,
  upperArm,
  type Bone,
} from './parts'

/** Seconds for one sweep out and back, and for the whole performance. */
export const period = 1.6,
  loop = period * 4
const black = 0x15171d
// Reduced motion holds this moment: stick upright, cloth wide open to the cars.
const still = 0.06 * period

// Each check has its own corners, so both renderers paint a hard edge.
const across = 3,
  down = 2,
  columns = flag.columns * across,
  rows = flag.rows * down,
  stride = rows + 1
type Rig = {
  spans: ReturnType<typeof figure>['spans']
  rest: Float32Array
  normals: Float32Array
  body: T.BufferGeometry
  cloth: T.BufferGeometry
  shown: number
}
const rigs = new WeakMap<T.Object3D, Rig>()

// Scratch space shared by every marshal. Nothing is allocated per frame.
const pose = Object.fromEntries(bones.map((b) => [b, new T.Matrix4()])) as Record<Bone, T.Matrix4>
const grid = new Float32Array((columns + 1) * stride * 3),
  facing = new Float32Array(grid.length)
const vec = () => new T.Vector3()
const from = vec(),
  to = vec(),
  joint = vec(),
  pole = vec(),
  ax = vec(),
  ay = vec(),
  az = vec(),
  grip = vec()
const turn = new T.Matrix4(),
  euler = new T.Euler()

const corner = (g: T.BufferGeometry, visit: (at: number, node: number, dark: boolean) => void) => {
  let at = 0
  for (let c = 0; c < flag.columns; c++)
    for (let r = 0; r < flag.rows; r++)
      for (let i = 0; i <= across; i++)
        for (let j = 0; j <= down; j++) visit(at++ * 3, ((c * across + i) * stride + r * down + j) * 3, (c + r) % 2 === 0)
  return g
}
function banner() {
  const g = new T.BufferGeometry(),
    count = flag.columns * flag.rows * (across + 1) * (down + 1)
  for (const name of ['position', 'normal', 'color'])
    g.setAttribute(name, new T.BufferAttribute(new Float32Array(count * 3), 3))
  const index: number[] = []
  for (let k = 0; k < count; k += (across + 1) * (down + 1))
    for (let i = 0; i < across; i++)
      for (let j = 0; j < down; j++) {
        const a = k + i * (down + 1) + j,
          b = a + down + 1
        index.push(a, b, a + 1, b, b + 1, a + 1)
      }
  g.setIndex(index)
  const color = new T.Color(),
    paint = g.attributes.color.array as Float32Array
  return corner(g, (at, _, dark) => color.set(dark ? black : cream).toArray(paint, at))
}
function moving(g: T.BufferGeometry) {
  for (const name of ['position', 'normal']) (g.attributes[name] as T.BufferAttribute).setUsage(T.DynamicDrawUsage)
  // Covers every pose, so culling never needs the moving vertices.
  g.boundingSphere = new T.Sphere(new T.Vector3(post - 0.3, feet + 1, 0.2), 1.75)
  return g
}

/**
 * A volunteer on a post beside the right-hand rail. Metres, ground at y = 0,
 * rail at x = 0, road towards -X and cars driving to -Z. Each call owns its
 * geometry and shares the game's cel material.
 */
export function marshal(): T.Group {
  const root = new T.Group()
  root.name = 'Finish marshal'
  const { geometry, spans } = figure(),
    body = moving(geometry),
    cloth = moving(banner())
  const support = stand().mesh()
  support.name = 'Marshal post'
  root.add(support)
  for (const [name, g] of [
    ['Marshal', body],
    ['Chequered cloth', cloth],
  ] as const) {
    const m = new T.Mesh(g, mat)
    m.name = name
    root.add(m)
  }
  rigs.set(root, {
    spans,
    rest: (body.attributes.position.array as Float32Array).slice(),
    normals: (body.attributes.normal.array as Float32Array).slice(),
    body,
    cloth,
    shown: NaN,
  })
  wave(root, 0, false)
  return root
}

/** Points a limb along `from` to `to`, with its front towards `pole`. */
function aim(bone: Bone, from: T.Vector3, to: T.Vector3, pole: T.Vector3) {
  ay.subVectors(to, from).normalize()
  ax.copy(pole).addScaledVector(ay, -pole.dot(ay)).normalize().negate()
  az.crossVectors(ax, ay)
  pose[bone].makeBasis(ax, ay, az).setPosition(from)
}
/** Two-bone reach. The joint bends towards `pole`. */
function reach(upper: Bone, lower: Bone, a: number, b: number) {
  ay.subVectors(to, from)
  const d = Math.min(ay.length(), a + b - 0.001)
  ay.normalize()
  to.copy(from).addScaledVector(ay, d)
  const along = (a * a - b * b + d * d) / (2 * d)
  ax.copy(pole).addScaledVector(ay, -pole.dot(ay)).normalize()
  joint.copy(from).addScaledVector(ay, along).addScaledVector(ax, Math.sqrt(Math.max(0, a * a - along * along)))
  aim(upper, from, joint, pole)
  aim(lower, joint, to, pole)
}

/**
 * Poses the marshal at any time. A pure function of the clock, so pausing,
 * seeking and replaying need no state. `steady` holds one composed pose.
 */
export function wave(root: T.Group, seconds: number, steady: boolean): void {
  const rig = rigs.get(root)
  if (!rig) return
  const now = steady ? still : ((seconds % loop) + loop) % loop
  if (rig.shown === now) return
  rig.shown = now
  const beat = (now / period) * Math.PI * 2
  // Quick through the middle, with a short hang at each end.
  const phase = beat + 0.17 * Math.sin(2 * beat)
  move(phase, beat)
  drape(phase)
  skin(rig)
}

function move(phase: number, beat: number) {
  const s = Math.sin(phase)
  // She dips at the middle of every sweep and rises at both ends.
  const dip = 0.5 + 0.5 * Math.cos(2 * phase)
  const hip = feet + ankle + 0.246 - 0.03 * dip,
    sway = 0.022 * s
  pose.torso
    .makeRotationFromEuler(euler.set(0.05 * Math.sin(phase + 0.6), 0.13 * s, 0.04 + 0.085 * s, 'YXZ'))
    .setPosition(post - sway, hip, 0)
  // Her chest faces the road. Her face turns to the cars, then follows them.
  const look = 0.72 + 0.34 * Math.sin(beat / 4 + 0.6)
  turn.makeRotationFromEuler(euler.set(-0.05 * s, look, 0.02 - 0.07 * Math.sin(2 * phase - 0.5), 'YXZ')).setPosition(0, neck, 0)
  pose.head.multiplyMatrices(pose.torso, turn)

  // Arm first, then the wrist brings the stick round after it.
  from.set(shoulder[0], shoulder[1], shoulder[2]).applyMatrix4(pose.torso)
  const lift = -0.36 + 0.46 * Math.sin(phase + 0.28)
  grip.set(from.x - 0.335 * Math.sin(lift), from.y + 0.335 * Math.cos(lift), 0.27)
  pole.set(0.7, -0.35, 0.6)
  to.copy(grip)
  reach('armL', 'foreL', upperArm, foreArm)
  // The hand holds the stick wherever the arm could reach.
  grip.copy(to)
  pose.stick
    .makeRotationFromEuler(euler.set(tilt(phase), 0, lean(phase), 'ZXY'))
    .setPosition(grip)

  from.set(shoulder[0], shoulder[1], -shoulder[2]).applyMatrix4(pose.torso)
  const cheer = 0.5 + 0.5 * Math.cos(2 * phase - 0.7)
  to.set(from.x - 0.2 - 0.05 * cheer, from.y + 0.1 + 0.15 * cheer, -0.24)
  pole.set(0.2, -1, -0.5)
  reach('armR', 'foreR', upperArm, foreArm)

  pose.shoes.makeTranslation(post, feet, 0)
  for (const side of [1, -1] as const) {
    from.set(0, 0, side * 0.068).applyMatrix4(pose.torso)
    to.set(post, feet + ankle, side * stance)
    pole.set(-1, 0, side * 0.25)
    if (side > 0) reach('thighL', 'shinL', thigh, shin)
    else reach('thighR', 'shinR', thigh, shin)
  }
}
/** Stick angle from vertical, positive towards the road, and its lean to the cars. */
const lean = (phase: number) => 0.02 + 0.56 * Math.sin(phase)
const tilt = (phase: number) => 0.13 + 0.07 * Math.sin(2 * phase)

// Every thread keeps its length: the cloth is integrated outwards from the
// stick. It streams behind the sweep, then rolls round towards the cars when
// the sweep turns. The free edge hears about the turn last, which folds it.
function drape(phase: number) {
  const a = lean(phase),
    b = tilt(phase),
    sin = Math.sin(a),
    cos = Math.cos(a)
  const dx = -sin * Math.cos(b),
    dy = cos * Math.cos(b),
    dz = Math.sin(b)
  const step = flag.fly / columns
  const calm = 0.5 - 0.5 * Math.cos(2 * phase)
  for (let r = 0; r <= rows; r++) {
    const v = r / rows,
      h = flag.low + flag.hoist * v
    let x = grip.x + dx * h,
      y = grip.y + dy * h,
      z = grip.z + dz * h
    for (let c = 0; c <= columns; c++) {
      const at = (c * stride + r) * 3
      grid[at] = x
      grid[at + 1] = y
      grid[at + 2] = z
      const u = (c + 0.5) / columns
      const flow = Math.tanh(2 * Math.cos(phase - 0.35 - 1.05 * u + 0.3 * (v - 0.5))) / Math.tanh(2)
      const roll =
        (Math.PI / 2) * (1 - flow) + (0.25 + 0.6 * u) * Math.sin(8.4 * u - 4 * phase + 1.7 * v)
      const e = Math.cos(roll)
      let fx = e * cos,
        fy = e * sin - (0.12 + 0.3 * u + 0.22 * calm * u),
        fz = Math.sin(roll)
      const f = step / Math.hypot(fx, fy, fz)
      x += fx * f
      y += fy * f
      z += fz * f
    }
  }
  for (let c = 0; c <= columns; c++)
    for (let r = 0; r <= rows; r++) {
      const l = (Math.max(0, c - 1) * stride + r) * 3,
        m = (Math.min(columns, c + 1) * stride + r) * 3,
        p = (c * stride + Math.max(0, r - 1)) * 3,
        q = (c * stride + Math.min(rows, r + 1)) * 3
      ax.set(grid[m] - grid[l], grid[m + 1] - grid[l + 1], grid[m + 2] - grid[l + 2])
      ay.set(grid[q] - grid[p], grid[q + 1] - grid[p + 1], grid[q + 2] - grid[p + 2])
      az.crossVectors(ax, ay).normalize().toArray(facing, (c * stride + r) * 3)
    }
}

function skin({ spans, rest, normals, body, cloth }: Rig) {
  const P = body.attributes.position.array as Float32Array,
    N = body.attributes.normal.array as Float32Array
  for (const { bone, from, to } of spans) {
    const e = pose[bone].elements
    for (let i = from; i < to; i += 3) {
      const x = rest[i],
        y = rest[i + 1],
        z = rest[i + 2],
        u = normals[i],
        v = normals[i + 1],
        w = normals[i + 2]
      for (let k = 0; k < 3; k++) {
        P[i + k] = e[k] * x + e[k + 4] * y + e[k + 8] * z + e[k + 12]
        N[i + k] = e[k] * u + e[k + 4] * v + e[k + 8] * w
      }
    }
  }
  const C = cloth.attributes.position.array as Float32Array,
    D = cloth.attributes.normal.array as Float32Array
  corner(cloth, (at, node) => {
    for (let k = 0; k < 3; k++) {
      C[at + k] = grid[node + k]
      D[at + k] = facing[node + k]
    }
  })
  for (const g of [body, cloth])
    for (const name of ['position', 'normal']) g.attributes[name].needsUpdate = true
}
