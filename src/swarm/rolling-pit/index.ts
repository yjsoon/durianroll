import * as T from 'three'
import { mat } from '../../art'
import * as part from './parts'
import { bend, circuit, fitted, lift, middle, radius, straight } from './parts'

/** Length of one wheel change. The two tyres swap places each time. */
export const period = 8
const { sin, cos, min, max, PI, floor, sqrt } = Math
const ease = (a: number, b: number, t: number) => {
  t = min(1, max(0, (t - a) / (b - a)))
  return t * t * (3 - 2 * t)
}
const mix = (a: number, b: number, t: number) => a + (b - a) * t

let made: ReturnType<typeof stock> | undefined
/** Geometry and materials shared by every pit box. */
function stock() {
  const light = new T.MeshBasicMaterial({ vertexColors: true })
  const flat = (color: number, opacity: number, vertexColors: boolean) =>
    new T.MeshBasicMaterial({ color, opacity, vertexColors, transparent: true, depthWrite: false })
  return {
    fixed: part.fixed(),
    beam: part.beam(),
    lever: part.lever(),
    gun: part.wheelGun(),
    cat: part.catHead(),
    tyre: part.tyre(),
    trim: part.trim(),
    torso: part.torso(),
    helmet: part.helmet(),
    bone: part.bone(),
    glove: part.glove(),
    boot: part.boot(),
    lamps: part.lamps(),
    pool: part.pool(),
    spark: part.spark(),
    shade: part.shade(),
    light,
    glint: new T.MeshBasicMaterial(),
    glow: flat(0xffffff, 1, true),
    dark: flat(0x07101f, 0.36, false),
  }
}

type Rig = {
  beam: T.Mesh
  lever: T.Mesh
  gun: T.Mesh
  cat: T.Mesh
  tyre: T.InstancedMesh
  trim: T.InstancedMesh
  torso: T.InstancedMesh
  helmet: T.InstancedMesh
  bone: T.InstancedMesh
  glove: T.InstancedMesh
  boot: T.InstancedMesh
  glint: T.InstancedMesh
  shade: T.InstancedMesh
  still: boolean
}
const rigs = new WeakMap<T.Object3D, Rig>()

const shell = [0xb9e04c, 0xffc23d, 0x58d8b4, 0xff9560]
const size = [1, 1.04, 0.95, 1]
const bounds = new T.Sphere(new T.Vector3(0, 1.1, 0), 3.4)

export function crew(): T.Group {
  const kit = (made ??= stock())
  const root = new T.Group()
  root.name = 'Pit crew'
  const solid = (g: T.BufferGeometry, m: T.Material = mat) => {
    const mesh = new T.Mesh(g, m)
    mesh.receiveShadow = m === mat
    root.add(mesh)
    return mesh
  }
  const many = (g: T.BufferGeometry, n: number, m: T.Material = mat) => {
    const mesh = new T.InstancedMesh(g, m, n)
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.receiveShadow = m === mat
    // Every pose stays in the bay, so the cull bounds never need refreshing.
    mesh.boundingSphere = bounds.clone()
    root.add(mesh)
    return mesh
  }
  solid(kit.fixed)
  solid(kit.lamps, kit.light)
  const pool = solid(kit.pool, kit.glow)
  pool.renderOrder = 1
  const rig: Rig = {
    beam: solid(kit.beam),
    lever: solid(kit.lever),
    gun: solid(kit.gun),
    cat: solid(kit.cat),
    tyre: many(kit.tyre, 6),
    trim: many(kit.trim, 6),
    torso: many(kit.torso, 4),
    helmet: many(kit.helmet, 4),
    bone: many(kit.bone, 32),
    glove: many(kit.glove, 8),
    boot: many(kit.boot, 8),
    glint: many(kit.spark, 8, kit.glint),
    shade: many(kit.shade, 10, kit.dark),
    still: false,
  }
  rig.shade.renderOrder = 2
  rig.lever.position.set(1.45, 0.2, 1.12)
  rig.cat.position.set(-1.57, 1.14, -1.02)

  const hue = new T.Color()
  for (let i = 0; i < 6; i++)
    rig.trim.setColorAt(i, hue.set([0xffd03f, 0xff6f61, 0x6fe3ff, 0xffd03f, 0xff6f61, 0x6fe3ff][i]))
  for (let i = 0; i < 4; i++) rig.helmet.setColorAt(i, hue.set(shell[i]))
  for (let i = 0; i < 32; i++) rig.bone.setColorAt(i, hue.set(i % 8 < 4 ? 0xf7ecd2 : 0x3b5c88))
  for (let i = 0; i < 8; i++) rig.glint.setColorAt(i, hue.set(i ? 0xffc963 : 0xffffff))
  for (const [i, [x, y, z]] of part.spares.entries()) {
    m.makeRotationX(i * 0.5).setPosition(x, y, z)
    rig.tyre.setMatrixAt(i + 2, m)
    rig.trim.setMatrixAt(i + 2, m)
  }
  const blot = (i: number, x: number, z: number, w: number, d: number) =>
    rig.shade.setMatrixAt(i, m.makeScale(w, 1, d).setPosition(x, 0.03, z))
  blot(2, 0.2, 0, 1.05, 0.72)
  blot(3, 1.45, 2.17, 0.62, 0.55)
  blot(4, middle, -2.13, 0.62, 0.55)
  blot(5, middle, 2.13, 0.62, 0.55)
  blot(6, -1.58, -1.2, 0.8, 1.35)
  blot(7, -1.58, 1.15, 0.75, 1.85)
  blot(8, 1.48, 0.6, 0.6, 1.55)
  blot(9, -1.75, 0, 0.45, 0.62)
  rigs.set(root, rig)
  pose(rig, 0, false)
  return root
}

// Scratch values keep work() free of per-frame allocation.
const m = new T.Matrix4(),
  frame = new T.Matrix4(),
  q = new T.Quaternion(),
  e = new T.Euler(0, 0, 0, 'YZX'),
  one = new T.Vector3(1, 1, 1),
  s = new T.Vector3(),
  from = new T.Vector3(),
  joint = new T.Vector3(),
  end = new T.Vector3(),
  dir = new T.Vector3(),
  pole = new T.Vector3(),
  ax = new T.Vector3(),
  az = new T.Vector3(),
  tint = new T.Color()
const hands = [new T.Vector3(), new T.Vector3()],
  feet = [new T.Vector3(), new T.Vector3()]
const rolling = [
  { x: 0, y: 0, z: 0 },
  { x: 0, y: 0, z: 0 },
]

/** Distance round the oval at this age. Age 0 is freshly fitted. */
function travelled(age: number) {
  const first = straight / 2 + (PI * bend) / 2,
    second = first + PI * bend + straight
  if (age < 6.9) return first * ease(5.3, 6.7, age)
  if (age < 13.4) return mix(first, second, ease(7, 10.4, age))
  return mix(second, circuit, ease(13.4, 15.1, age))
}

function roll(rig: Rig, i: number, age: number, jack: number, steady: boolean) {
  const d = travelled(age),
    half = straight / 2,
    arc = PI * bend
  let x = middle + bend,
    z = -d,
    yaw = 0
  if (d > half + arc * 2 + straight) z = circuit - d
  else if (d > half + arc + straight) {
    yaw = PI + (d - half - arc - straight) / bend
    x = middle + bend * cos(yaw)
    z = half - bend * sin(yaw)
  } else if (d > half + arc) {
    yaw = PI
    x = middle - bend
    z = -half + (d - half - arc)
  } else if (d > half) {
    yaw = (d - half) / bend
    x = middle + bend * cos(yaw)
    z = -half - bend * sin(yaw)
  }
  const speed = steady ? 0 : min(1, (travelled(age + 0.02) - travelled(age - 0.02)) / 0.05)
  const turning = sin(yaw) ** 2
  // Lean into each bend, and wobble a little on the back straight.
  const lean = speed * (0.26 * turning + 0.07 * sin(age * 7) * (1 - turning))
  const on = max(1 - ease(4.9, 5.3, age), ease(15.1, 15.55, age))
  x = mix(x, fitted, on)
  let y = on * lift * jack
  // A small hop when a helper catches it.
  if (!steady) y += 0.05 * max(0, sin((age - 6.6) * PI * 2.5)) * (age > 6.6 && age < 7 ? 1 : 0)
  const at = rolling[i]
  at.x = x - radius * sin(lean) * cos(yaw)
  // A leaning tyre stands on the edge of its tread, 0.105 m from the centre.
  at.y = y + radius * cos(lean) + 0.105 * Math.abs(sin(lean))
  at.z = z + radius * sin(lean) * sin(yaw)
  // The oval is four whole turns, so a refitted tyre wraps without a jump.
  q.setFromEuler(e.set((-d * PI * 8) / circuit, yaw, lean))
  rig.tyre.setMatrixAt(i, m.compose(from.set(at.x, at.y, at.z), q, one))
  rig.trim.setMatrixAt(i, m)
  rig.shade.setMatrixAt(i, m.makeRotationY(yaw).scale(s.set(0.42, 1, 0.66)).setPosition(x, 0.031, z))
}

function segment(rig: Rig, i: number, a: T.Vector3, b: T.Vector3, width: number, forward: T.Vector3) {
  dir.subVectors(b, a)
  const length = dir.length()
  dir.divideScalar(length)
  az.crossVectors(forward, dir).normalize()
  ax.crossVectors(dir, az)
  m.makeBasis(ax.multiplyScalar(width), dir.multiplyScalar(length), az.multiplyScalar(width)).setPosition(a)
  rig.bone.setMatrixAt(i, m)
}

/** Two bones from `from` towards `end`. Moves `end` within reach. */
function limb(rig: Rig, i: number, upper: number, lower: number, width: number) {
  dir.subVectors(end, from)
  const reach = min(dir.length(), (upper + lower) * 0.995)
  dir.normalize()
  end.copy(from).addScaledVector(dir, reach)
  const along = (upper * upper - lower * lower + reach * reach) / (2 * reach)
  pole.addScaledVector(dir, -pole.dot(dir)).normalize()
  joint
    .copy(from)
    .addScaledVector(dir, along)
    .addScaledVector(pole, sqrt(max(0, upper * upper - along * along)))
  segment(rig, i, from, joint, width, pole)
  segment(rig, i + 1, joint, end, width * 0.86, pole)
}

function person(
  rig: Rig, i: number,
  x: number, z: number, yaw: number,
  hip: number, lean: number, look: number, nod: number,
) {
  const k = size[i],
    fx = cos(yaw),
    fz = -sin(yaw)
  // One matrix places the hips, shoulders and neck.
  frame.compose(from.set(x, hip, z), q.setFromEuler(e.set(0, yaw, -lean)), s.setScalar(k))
  rig.torso.setMatrixAt(i, frame)
  from.set(0.01, 0.51, 0).applyMatrix4(frame)
  q.setFromEuler(e.set(0, yaw + look, nod))
  rig.helmet.setMatrixAt(i, m.compose(from, q, s))
  for (let side = 0; side < 2; side++) {
    const w = side ? 1 : -1
    from.set(0, 0.41, w * 0.2).applyMatrix4(frame)
    end.copy(hands[side])
    // Elbows drop out and back.
    pole.set(-fx * 0.5 - fz * w * 0.7, -0.75, -fz * 0.5 + fx * w * 0.7)
    limb(rig, i * 8 + side * 2, 0.3 * k, 0.29 * k, 0.14)
    q.setFromEuler(e.set(0, yaw, 0))
    rig.glove.setMatrixAt(i * 2 + side, m.compose(end, q, one))

    from.set(0, 0, w * 0.1).applyMatrix4(frame)
    end.copy(feet[side])
    pole.set(fx - fz * w * 0.15, end.y > 0.12 ? -1 : 0.15, fz + fx * w * 0.15)
    limb(rig, i * 8 + 4 + side * 2, 0.4 * k, 0.4 * k, 0.185)
    q.setFromEuler(e.set(0, yaw, end.y > 0.12 ? -0.9 : 0))
    rig.boot.setMatrixAt(i * 2 + side, m.compose(end, q, one))
  }
}

/** Which way to turn from yaw to face a point, up to a comfortable limit. */
const turn = (x: number, z: number, yaw: number, at: { x: number; z: number }) => {
  const a = Math.atan2(z - at.z, at.x - x) - yaw
  return min(1, max(-1, Math.atan2(sin(a), cos(a))))
}
const gaze = { x: 0, z: 0 }

function pose(rig: Rig, seconds: number, steady: boolean) {
  const wrap = (n: number, d: number) => n - floor(n / d) * d
  const age = wrap(seconds, period * 2),
    t = wrap(age, period)

  // The jack drops for the finish, then climbs in three pumps.
  let jack = 1 - ease(1.4, 1.8, t),
    pump = 0
  for (let i = 0; i < 3; i++) {
    const start = 2.9 + i * 0.42
    jack += ease(start, start + 0.21, t) / 3
    pump += ease(start, start + 0.21, t) * (1 - ease(start + 0.21, start + 0.42, t))
  }
  rig.beam.position.y = lift * jack
  const lever = 1.05 - 0.42 * pump - 0.12 * ease(1.3, 1.4, t) * (1 - ease(1.7, 1.9, t))
  rig.lever.rotation.x = -lever

  roll(rig, 0, age, jack, steady)
  roll(rig, 1, wrap(age + period, period * 2), jack, steady)
  // Everyone watches the tyre that left the hub last.
  const newest = age < 5.3 || age >= 13.3 ? 1 : 0,
    now = rolling[newest],
    last = rolling[1 - newest],
    follow = t < 5.3 ? 1 : ease(5.3, 5.9, t)
  gaze.x = mix(last.x, now.x, follow)
  gaze.z = mix(last.z, now.z, follow)
  rig.cat.rotation.y = turn(-1.57, -1.02, 0, gaze)

  // Gunner. The gun meets the nut, backs off for the tyre, or goes up to cheer.
  const busy = max(
    1 - ease(1.05, 1.3, t),
    ease(3.5, 3.9, t) * (1 - ease(4.75, 4.95, t)),
    ease(7.55, 7.75, t),
  )
  const buzz = !steady && (t < 1 || (t > 4 && t < 4.7) || t > 7.8)
  const cheer = ease(1.2, 1.5, t) * (1 - ease(2.2, 2.6, t))
  const shake = buzz ? 0.006 * sin(seconds * 97) : 0
  const gx = mix(mix(0.7, fitted - 0.17, busy), 0.42, cheer),
    gy = mix(mix(0.5, radius + lift * jack, busy), 1.62 + 0.05 * sin(t * 12), cheer) + shake,
    gz = mix(mix(0.3, 0, busy), 0.37, cheer),
    tilt = (cheer * PI) / 2
  rig.gun.position.set(gx, gy, gz)
  rig.gun.rotation.z = tilt
  hands[1].set(gx - 0.36 * cos(tilt) + 0.12 * sin(tilt), gy - 0.36 * sin(tilt) - 0.12 * cos(tilt), gz)
  hands[0].set(mix(gx - 0.17, 0.5, cheer), mix(gy + 0.06, 0.58, cheer), mix(gz - 0.06, -0.2, cheer))
  feet[0].set(0.52, 0.09, -0.26)
  feet[1].set(-0.2, 0.2, 0.14)
  person(rig, 0, 0.22, 0, 0, 0.48, mix(0.5, 0.18, cheer) + shake, 0, mix(-0.12, 0.3, cheer))

  // Jack operator, facing the hub along -Z.
  const reachY = 0.2 + 0.85 * sin(lever),
    reachZ = 1.12 + 0.85 * cos(lever)
  for (let i = 0; i < 2; i++) {
    const w = i ? 1 : -1,
      up = i ? cheer : 0
    hands[i].set(1.45 + w * mix(0.12, 0.3, up), mix(reachY + 0.03, 1.62 + 0.06 * sin(t * 12), up), mix(reachZ, 2.02, up))
    feet[i].set(1.45 + w * 0.15, 0.09, 2.2)
  }
  person(
    rig, 1, 1.45, 2.2, PI / 2,
    0.8 - 0.1 * pump, 0.42 + 0.25 * pump - 0.3 * cheer,
    0.6 * turn(1.45, 2.2, PI / 2, gaze), -0.15 * (1 - cheer),
  )

  // Two helpers catch each tyre on the bends and send it round again.
  for (let i = 0; i < 2; i++) {
    const out = i ? 1 : -1,
      yaw = (out * PI) / 2,
      z = out * 2.17
    const near = (o: { x: number; z: number }) =>
      1 - ease(0.15, 0.85, Math.hypot(o.x - middle, o.z - out * (straight / 2 + bend)))
    const a = near(rolling[0]),
      b = near(rolling[1]),
      hold = max(a, b),
      o = rolling[a > b ? 0 : 1],
      joy = cheer * (1 - hold),
      bob = 0.018 * sin(seconds * PI + i * 2)
    for (let j = 0; j < 2; j++) {
      // The right hand is on +X for the helper facing -Z, and -X for the other.
      const w = (j ? 1 : -1) * out
      hands[j].set(
        mix(middle + w * mix(0.27, 0.32, joy), o.x + w * 0.13, hold),
        mix(mix(0.83 + bob, 1.68 + 0.07 * sin(t * 12 + i), joy), o.y + 0.35, hold),
        mix(z - out * 0.14, o.z, hold),
      )
      feet[j].set(middle + w * 0.16, 0.09, z)
    }
    person(
      rig, i + 2, middle, z, yaw,
      mix(0.83, 0.74, hold) + bob * (1 - hold), mix(0.06, 0.52, hold),
      turn(middle, z, yaw, gaze), mix(0.05, -0.25, hold),
    )
  }

  // Status lamp: amber while the tyre is loose, green when it is safe to go.
  const ready = t > 1.05 && t < 2.9
  rig.glint.setColorAt(0, tint.set(ready ? 0x6dffa6 : 0xffa62e))
  rig.glint.setMatrixAt(0, m.makeScale(0.13, 0.16, 0.13).setPosition(1.6, 0.72, -0.01))
  const flash = buzz ? 0.13 + 0.05 * sin(seconds * 61) : 0
  rig.glint.setMatrixAt(1, m.makeScale(flash * 0.5, flash, flash).setPosition(gx - 0.01, gy, gz))
  for (let i = 0; i < 6; i++) {
    const p = wrap(seconds * 2.5 + i / 6, 1),
      a = i * 2.4 + 0.5,
      k = buzz ? 0.09 * (1 - p) : 0
    rig.glint.setMatrixAt(
      i + 2,
      m.makeScale(k, k, k).setPosition(gx - 0.03 - 0.22 * p, max(0.05, gy + 0.62 * p * sin(a) + 0.35 * p - 0.4 * p * p), gz + 0.75 * p * cos(a)),
    )
  }

  for (const mesh of [rig.tyre, rig.trim, rig.torso, rig.helmet, rig.bone, rig.glove, rig.boot, rig.glint, rig.shade])
    mesh.instanceMatrix.needsUpdate = true
  rig.glint.instanceColor!.needsUpdate = true
}

/**
 * Pose the crew at a time in seconds. The same time always gives the same
 * pose. With `steady` the crew holds one readable moment, without sparks.
 */
export function work(root: T.Group, seconds: number, steady: boolean): void {
  const rig = rigs.get(root)
  if (!rig) throw new Error('work() needs a group made by crew()')
  if (steady && rig.still) return
  rig.still = steady
  pose(rig, steady ? 4.5 : seconds, steady)
}
