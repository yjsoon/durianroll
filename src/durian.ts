import type { Game } from './game'
import * as T from 'three'
import { Art, gem, pipe } from './art'
import { clamp, mulberry, smooth } from './geo'
const V = T.Vector3

// The dual of an icosphere gives every thorn its own irregular pentagon or
// hexagon. All neighbours share the same crease, including at the poles.
export function husk(hero: boolean, face: boolean, stalk = true) {
  const lattice = new T.IcosahedronGeometry(1, hero ? 3 : 1)
  const vertices = lattice.attributes.position
  const cells = new Map<string, { dir: T.Vector3; base: T.Vector3[] }>()
  const rand = mulberry(9094),
    art = new Art()
  const v = (idx: number) => new V().fromBufferAttribute(vertices, idx)
  const place = (u: T.Vector3, h = 0) => {
    const yaw = Math.atan2(u.x, u.z)
    const lobes = 0.012 * Math.sin(5 * yaw + u.y * 0.6) * (1 - u.y * u.y)
    const r = 0.413 + lobes + h
    return new V(u.x * r * (1 - u.y * 0.047), u.y * r * 1.04, u.z * r * (1 - u.y * 0.047))
  }
  for (let i = 0; i < vertices.count; i += 3) {
    const a = v(i),
      b = v(i + 1),
      c = v(i + 2)
    const mid = place(a.clone().add(b).add(c).normalize(), rand() * 0.012)
    for (const dir of [a, b, c]) {
      const key = dir
        .toArray()
        .map((a) => Math.round(a * 1000))
        .join(',')
      if (!cells.has(key)) cells.set(key, { dir, base: [] })
      cells.get(key)!.base.push(mid)
    }
  }
  const tri = (a: T.Vector3, b: T.Vector3, c: T.Vector3, base: number, tint: number) => {
    const n = b.clone().sub(a).cross(c.clone().sub(a)).normalize()
    const start = art.p.length / 3
    if (n.dot(a) < 0) n.negate()
    for (const point of [a, b, c]) {
      art.p.push(...point.toArray())
      art.n.push(...n.toArray())
      const col = new T.Color(base).lerp(new T.Color(tint), point === c ? 1 : 0.22)
      art.c.push(col.r, col.g, col.b)
    }
    art.i.push(start, start + 1, start + 2)
  }
  for (const { dir, base } of cells.values()) {
    const ux = new V(0, Math.abs(dir.y) > 0.96 ? 0 : 1, Math.abs(dir.y) > 0.96 ? 1 : 0).cross(dir).normalize()
    const uy = dir.clone().cross(ux)
    base.sort((a, b) => Math.atan2(a.dot(uy), a.dot(ux)) - Math.atan2(b.dot(uy), b.dot(ux)))
    const cheek = face && dir.z > 0.62 && Math.hypot(dir.x, dir.y * 1.38) < 0.79
    const tip = place(dir, cheek ? 0.008 : 0.069 + 0.047 * rand())
    tip.x += rand() * 0.021 - 0.01
    tip.y += rand() * 0.025 - 0.018
    const level = rand() + dir.y * 0.5
    const baseTone = level < 0.11 ? 0x397331 : level < 0.5 ? 0x589122 : 0x85a724
    const tipTone = level < 0.11 ? 0xaac42b : level < 0.5 ? 0xd8dd38 : 0xffdf4c
    for (let i = 0; i < base.length; i++) {
      const a = base[i],
        b = base[(i + 1) % base.length]
      tri(a, b, tip, baseTone, tipTone)
    }
  }
  lattice.dispose()
  if (!stalk) return art.geo()
  const stem = new T.CylinderGeometry(0.036, 0.066, 0.17, 9)
  art.add(stem, 0x81512a, 0.012, 0.488, 0, 1, 1, 1, 0, -0.2)
  art.add(pipe, 0x59331b, 0.062, 0.617, 0, 0.084, 0.164, 0.087, 0, -0.478)
  art.add(pipe, 0xa36a30, 0.066, 0.625, 0.004, 0.086, 0.139, 0.089, 0, -0.478)
  art.add(pipe, 0xf5c56d, 0.104, 0.697, 0.004, 0.069, 0.014, 0.07, 0, -0.478)
  if (hero) {
    // Folded leaf along the stem.
    const root = new V(0.05, 0.591, 0.013),
      tip = new V(-0.307, 0.62, 0.037),
      mid = new V(-0.106, 0.667, 0.036)
    for (const side of [-1, 1]) {
      const edge = new V(-0.121, 0.627 + side * 0.072, 0.045 - side * 0.075)
      tri(root, mid, edge, side === 1 ? 0x399346 : 0x166335, 0x6ab52a)
      tri(mid, tip, edge, side === 1 ? 0x70d338 : 0x18853a, 0x3eb33b)
    }
    art.add(pipe, 0xd4e976, -0.029, 0.632, 0.033, 0.009, 0.17, 0.01, 0, 1.16)
  }
  return art.geo()
}

const cocoa = 0x38202b,
  black = 0x21172a,
  butter = 0xfff7bf,
  tongue = 0xff755b
const kinds = ['smile', 'bite', 'wow', 'laugh', 'ouch', 'dizzy', 'star', 'rush', 'wink', 'sleep'] as const
type Mood = (typeof kinds)[number]

// Round-ended ink strokes. Everything on the face is geometry, including
// the changing eyelids. This works on the lightweight renderer as well.
function ink(a: Art, points: number[][], width: number, z: number, color = black) {
  let last: number[] | undefined
  for (const point of points) {
    const [x, y] = point
    a.sphere(color, x, y, z, width, width, width * 0.57)
    if (last) {
      const u = last[0],
        v = last[1]
      a.add(
        pipe,
        color,
        (x + u) * 0.5,
        (y + v) * 0.5,
        z,
        width,
        Math.hypot(x - u, y - v),
        width * 0.57,
        0,
        Math.atan2(u - x, y - v),
      )
    }
    last = point
  }
}
function eye(a: Art, k: Mood, side: number) {
  const x = side * 0.129,
    y = 0.034,
    z = 0.554
  if (k === 'dizzy') {
    const spiral = Array.from({ length: 22 }, (_, i) => {
      const r = 0.008 + i * 0.00242,
        t = i * 0.49
      return [x + side * r * Math.cos(t), y + r * Math.sin(t)]
    })
    ink(a, spiral, 0.0155, z)
  } else if (k === 'ouch') {
    ink(
      a,
      [
        [x + side * 0.038, y + 0.043],
        [x - side * 0.035, y - 0.004],
        [x + side * 0.039, y - 0.027],
      ],
      0.023,
      z,
    )
  } else if (k === 'sleep') {
    ink(
      a,
      [
        [x - 0.037, y - 0.007],
        [x - 0.021, y - 0.024],
        [x, y - 0.03],
        [x + 0.024, y - 0.023],
        [x + 0.037, y - 0.007],
      ],
      0.018,
      z,
    )
  } else if (k === 'laugh' || (k === 'wink' && side > 0)) {
    ink(
      a,
      [
        [x - 0.038, y - 0.011],
        [x - 0.024, y + 0.013],
        [x, y + 0.027],
        [x + 0.022, y + 0.016],
        [x + 0.036, y - 0.011],
      ],
      0.022,
      z,
    )
  } else {
    const wide = k === 'wow' || k === 'star'
    const size = wide ? 0.11 : 0.084
    a.sphere(black, x, y, z, size, wide ? 0.129 : 0.113, 0.039)
    a.sphere(0x784031, x, y - 0.029, z + 0.011, size * 0.72, 0.044, 0.016)
    if (k === 'star') {
      a.add(gem, 0xffed62, x, y + 0.006, z + 0.021, 0.093, 0.032, 0.02)
      a.add(gem, 0xffec56, x, y + 0.006, z + 0.021, 0.035, 0.104, 0.021)
      a.sphere(0xfffceb, x - 0.002, y + 0.006, z + 0.03, 0.031)
    } else {
      a.sphere(0xfffcdf, x - 0.012, y + 0.024, z + 0.018, wide ? 0.035 : 0.029, 0.033, 0.012)
      a.sphere(0xffdc99, x + 0.017, y - 0.02, z + 0.019, 0.013, 0.013, 0.01)
    }
    if (k === 'rush')
      ink(
        a,
        [
          [x + side * 0.052, y + 0.067],
          [x - side * 0.032, y + 0.034],
        ],
        0.023,
        z + 0.017,
      )
    if (k === 'wow')
      ink(
        a,
        [
          [x + side * 0.026, y + 0.082],
          [x, y + 0.097],
          [x - side * 0.024, y + 0.099],
        ],
        0.014,
        z,
        cocoa,
      )
  }
}
function mouth(a: Art, k: Mood) {
  const z = 0.572
  if (k === 'smile' || k === 'wink' || k === 'sleep') {
    ink(
      a,
      [
        [-0.052, -0.044],
        [-0.041, -0.059],
        [-0.024, -0.065],
        [-0.009, -0.058],
        [0, -0.047],
        [0.014, -0.062],
        [0.032, -0.065],
        [0.049, -0.049],
      ],
      0.017,
      z,
      cocoa,
    )
    if (k === 'wink') a.sphere(tongue, 0.022, -0.074, z - 0.004, 0.04, 0.044, 0.01)
  } else if (k === 'wow' || k === 'ouch') {
    a.sphere(cocoa, 0, -0.067, z, k === 'wow' ? 0.071 : 0.107, k === 'wow' ? 0.097 : 0.066, 0.024)
    a.sphere(tongue, 0.001, -0.087, z + 0.011, k === 'wow' ? 0.042 : 0.065, 0.029, 0.006)
  } else if (k === 'dizzy') {
    ink(
      a,
      [
        [-0.07, -0.08],
        [-0.035, -0.049],
        [0, -0.079],
        [0.034, -0.052],
        [0.062, -0.07],
      ],
      0.019,
      z,
      cocoa,
    )
  } else {
    const w = k === 'bite' ? 0.138 : 0.169
    a.sphere(cocoa, 0, -0.059, z, w, 0.121, 0.025)
    a.sphere(0xcb3f45, 0, -0.086, z + 0.011, w * 0.72, 0.06, 0.008)
    a.sphere(tongue, 0, -0.089, z + 0.016, w * 0.6, 0.047, 0.009)
    a.sphere(0xfffded, -0.008, -0.019, z + 0.011, w * 0.63, 0.025, 0.007)
  }
}
export function durian() {
  const shell = new T.Group()
  const head = new T.Group()
  head.name = 'custard'
  head.rotation.set(-0.19, -(Math.PI - 0.662), 0.064, 'YXZ')
  const peel = new Art()
  peel.add(husk(true, false, false), 0xffffff, 0, 0, 0)
  const coat = peel.mesh()
  coat.name = 'husk'
  const mask = new Art()
  const oval = new T.SphereGeometry(0.5, 40, 24)
  mask.add(oval, 0x818f19, 0, -0.006, 0.411, 0.687, 0.515, 0.195)
  mask.add(oval, 0xffb643, 0, -0.005, 0.433, 0.65, 0.488, 0.201)
  mask.add(oval, 0xffec6b, 0, 0.002, 0.443, 0.626, 0.466, 0.225)
  for (const sign of [-1, 1]) {
    mask.sphere(0xff9355, sign * 0.202, -0.051, 0.532, 0.105, 0.049, 0.018)
    mask.sphere(0xffc067, sign * 0.212 - 0.009, -0.041, 0.541, 0.041, 0.012, 0.006)
    for (let j = 0; j < 2; j++)
      mask.sphere(0xe95d3b, sign * (0.186 + j * 0.023), -0.057, 0.542, 0.009, 0.014, 0.006)
  }
  const face = mask.mesh(false)
  face.name = 'cheeks'
  head.add(face)
  // The face scales inside its own plane so the eyes never slide onto
  // the thorns. Keep the leaf and stalk free of the facial animation.

  const leaf = new Art()
  leaf.add(new T.CylinderGeometry(0.039, 0.061, 0.183, 10), 0x74401f, 0.016, 0.485, 0, 1, 1, 1, 0, -0.22)
  leaf.add(pipe, 0x542913, 0.064, 0.618, 0.002, 0.088, 0.165, 0.088, 0, -0.44)
  leaf.add(pipe, 0xb46a2c, 0.065, 0.624, 0.008, 0.091, 0.145, 0.083, 0, -0.44)
  leaf.add(pipe, 0xffd082, 0.103, 0.696, 0.007, 0.066, 0.012, 0.072, 0, -0.44)
  leaf.add(gem, 0x2c8133, -0.105, 0.629, -0.004, 0.36, 0.147, 0.092, 0.12, 0.26)
  leaf.add(gem, 0x7bd739, -0.109, 0.652, 0.014, 0.35, 0.096, 0.089, 0.12, 0.23)
  leaf.add(pipe, 0xd4e976, -0.071, 0.643, 0.058, 0.011, 0.247, 0.012, 0, 1.32)
  const stem = leaf.mesh()
  stem.name = 'stem'
  head.add(stem)
  for (const k of kinds) {
    const a = new Art(),
      b = new Art()
    for (const s of [-1, 1]) eye(a, k, s)
    mouth(b, k)
    const eyes = a.mesh(false),
      lips = b.mesh(false)
    eyes.name = 'eyes-' + k
    lips.name = 'mouth-' + k
    eyes.visible = lips.visible = k === 'smile'
    head.add(eyes, lips)
  }
  shell.add(head, coat)
  return shell
}

export function mood(g: Game, time: number): Mood {
  const hit = g.elapsed - g.lastHit,
    ate = g.elapsed - g.lastPickup,
    find = g.elapsed - g.lastFind
  if (g.won || g.showcase > 0) return 'star'
  if (g.cableRide) {
    const r = g.cableRide
    if (g.elapsed - r.missed < 0.451) return 'ouch'
    if (r.lift > 0.62) return 'wow'
    if (g.elapsed - r.last < 0.34 && r.streak % 5 === 0) return 'star'
    if (r.streak > 2 && g.elapsed - r.last < 0.26) return 'laugh'
  }
  if (hit < 0.29) return 'ouch'
  if (g.flick.drawing) return g.flick.fill < 1 ? 'rush' : 'wink'
  if (g.elapsed - g.flick.scored < 0.72) return 'laugh'
  if (g.elapsed - g.play.scored < 1.13) return 'star'
  if (g.elapsed - g.play.kicked < 0.74) return 'wow'
  if (g.elapsed - g.slide.thrill < 0.87) return 'laugh'
  if (hit < 0.98 && g.hitPower > 0.51) return 'dizzy'
  if (g.elapsed - g.second.won < 1) return 'star'
  if (g.kopiLeft > 5.15) return 'star'
  if (g.elapsed - g.lastSite < 1.35 || (g.sea && find < 1.3)) return 'star'
  if (find < 0.24) return 'wow'
  if (find < 0.84) return g.findsRevision % 3 === 1 ? 'wink' : 'laugh'
  if (g.traction.falling > 0.47) return 'wow'
  if (g.traction.power > 0.34 && g.elapsed - g.traction.landing < 0.19) return 'bite'
  if (g.boosting || g.traction.skid > 0.66) return 'rush'
  if (ate < 0.27) return g.count % 5 === 0 ? 'wow' : 'bite'
  if (g.chain >= 4 && ate < 1) return 'laugh'
  if (!g.moving && time % 10 > 8) return 'sleep'
  if (time % 6.38 > 5.89) return 'wink'
  return 'smile'
}

const pose = new T.Quaternion(),
  local = new T.Quaternion(),
  euler = new T.Euler()
export class Expression {
  head: T.Object3D
  eyes: T.Object3D
  mouth: T.Object3D
  stem: T.Object3D
  cheeks: T.Object3D
  current: Mood = 'smile'
  phase = 0
  constructor(public shell: T.Group) {
    this.head = shell.getObjectByName('custard')!
    this.cheeks = this.head.getObjectByName('cheeks')!
    this.eyes = this.head.getObjectByName('eyes-smile')!
    this.mouth = this.head.getObjectByName('mouth-smile')!
    this.stem = this.head.getObjectByName('stem')!
  }
  update(g: Game, camera: T.PerspectiveCamera, time: number, dt: number, tilt = 0) {
    const next = mood(g, time)
    if (next !== this.current) {
      this.eyes.visible = this.mouth.visible = false
      this.current = next
      this.eyes = this.head.getObjectByName('eyes-' + next)!
      this.mouth = this.head.getObjectByName('mouth-' + next)!
      this.eyes.visible = this.mouth.visible = true
    }
    const loaded = smooth(0.75, 4.25, g.d)
    const span = 1 - loaded * 0.122
    this.cheeks.scale.set(span, span, 1)
    this.cheeks.position.z = this.eyes.position.z = this.mouth.position.z = loaded * 0.012
    const blink = clamp(Math.abs(((time + 0.35) % 3.87) - 1.935) * 15, 0.09, 1)
    const eat = g.elapsed - g.lastPickup
    const punch = Math.max(0, 1 - (g.elapsed - g.lastHit) / 0.78) * g.hitPower
    const speed = clamp(Math.hypot(g.vx, g.vz) / g.visual, 0, 2.6)
    this.phase += dt * (speed * 3.1 + 0.23)
    const swoop = Math.sin(this.phase)
    const side = (g.vx * Math.cos(g.yaw) + g.vz * Math.sin(g.yaw)) / Math.max(Math.hypot(g.vx, g.vz), 0.4)
    const swing = Math.min(1, speed) + 0.35
    const laugh = next === 'laugh' || next === 'star'
    this.eyes.scale.y = next === 'smile' || next === 'bite' ? blink : 1
    this.eyes.position.y = (1 - this.eyes.scale.y) * 0.025 + 0.004 * Math.sin(2.35 * time)
    this.eyes.position.x = side * 0.012 + Math.sin(time * 0.95) * 0.007
    this.mouth.scale.y =
      next === 'bite' ? 0.55 + 0.63 * smooth(0.24, 0.03, eat) : laugh ? 0.97 + 0.12 * Math.sin(12 * time) : 1
    this.mouth.position.y = -(1 - this.mouth.scale.y) * 0.06
    this.eyes.scale.x = this.mouth.scale.x = span
    this.eyes.scale.y *= span
    this.mouth.scale.y *= span
    this.eyes.position.y *= span
    this.mouth.position.y *= span
    this.stem.rotation.z =
      g.traction.lean * 0.31 -
      0.19 * g.traction.brake +
      0.063 * Math.sin(this.phase * 1.46) * swing +
      0.061 * Math.sin(time * 2.37)
    // The soft centre swivels within the rind. The spines and all attached
    // objects keep the full physical rotation of the rolling body.
    pose.copy(camera.quaternion)
    const shake = punch * Math.sin((g.elapsed - g.lastHit) * 31)
    euler.set(
      -0.135 + swoop * 0.142 * swing + shake * 0.15,
      side * 0.31 + 0.151 * Math.sin(this.phase * 0.6) + g.hitSide * punch * 0.42,
      tilt +
        g.traction.lean * 0.166 -
        0.16 * side +
        0.117 * Math.cos(this.phase * 0.84) * swing +
        shake * 0.22,
      'YXZ',
    )
    pose.multiply(local.setFromEuler(euler))
    this.head.quaternion.copy(this.shell.quaternion).invert().multiply(pose)
  }
}
