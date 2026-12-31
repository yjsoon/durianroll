import { sandCrab, crabModel } from './sand-crab'
import * as T from 'three'
import { Art, cream, white } from './art'
import { isCat, isBird, tuxedo, calico, seal, silver, macaque, villageDog, corgi } from './neighbours'
import { bird, pet, monkey } from './wildlife'

const amber = 0xff9c34,
  stripe = 0xc75620,
  shell = 0x955439,
  sable = 0x623624
const cocoa = 0x311f26,
  eye = 0x211b29,
  peach = 0xff9581
const form = new T.SphereGeometry(0.5, 16, 10),
  round = new T.SphereGeometry(0.5, 8, 6)
const small = new T.SphereGeometry(0.5, 8, 4),
  bead = new T.SphereGeometry(0.5, 6, 3)
type Knot = [number, number, number, number]

// Parallel rings give the otter a tapered rudder and the cat a hooked, banded tail.
function sweep(a: Art, colours: number[], path: Knot[], n = 8) {
  const p: number[] = [],
    idx: number[] = []
  const points = path.map(([x, y, z]) => new T.Vector3(x, y, z))
  let up = new T.Vector3(0, 0, 1)
  for (let i = 0; i < points.length; i++) {
    const tangent = points[Math.min(points.length - 1, i + 1)]
      .clone()
      .sub(points[Math.max(i - 1, 0)])
      .normalize()
    if (Math.abs(up.dot(tangent)) > 0.98) up.set(0, 1, 0)
    const right = new T.Vector3().crossVectors(tangent, up).normalize()
    up = new T.Vector3().crossVectors(right, tangent).normalize()
    for (let j = 0; j < n; j++) {
      const theta = (2 * Math.PI * j) / n,
        radius = path[i][3]
      const v = points[i]
        .clone()
        .addScaledVector(up, radius * Math.cos(theta))
        .addScaledVector(right, radius * Math.sin(theta))
      p.push(v.x, v.y, v.z)
      if (i) {
        const x = (i - 1) * n + j,
          y = (i - 1) * n + ((j + 1) % n)
        idx.push(x, y, x + n, y, y + n, x + n)
      }
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  if (colours.length === 1) return a.add(g, colours[0], 0, 0, 0)
  // Each band has its own vertex colours, with continuous normals at the seams.
  const strips = g.toNonIndexed(),
    c: number[] = []
  for (let i = 0; i < path.length - 1; i++) {
    const colour = new T.Color(colours[i])
    for (let j = 0; j < n * 6; j++) c.push(colour.r, colour.g, colour.b)
  }
  strips.setAttribute('color', new T.Float32BufferAttribute(c, 3))
  return a.add(strips, 0xffffff, 0, 0, 0)
}

// Small curved wedges conform to the forehead, cheeks and rib cage.
function marking(
  a: Art,
  origin: number[],
  radius: number[],
  axis: number,
  offset: number,
  width: number,
  start: number,
  end: number,
  n: number,
  taper = true,
) {
  const p: number[] = [],
    idx: number[] = []
  for (let j = 0; j <= n; j++) {
    const t = j / n,
      theta = start + (end - start) * t
    const w = width * (taper ? 1 - 0.91 * t * t : 0.08 + 0.92 * Math.sin(Math.PI * t))
    for (const side of [-1, 1]) {
      const q = offset + w * side,
        r = Math.sqrt(1 - q * q)
      const v =
        axis === 0
          ? [q, r * Math.cos(theta), r * Math.sin(theta)]
          : axis === 2
            ? [r * Math.sin(theta), r * Math.cos(theta), q]
            : [r * Math.cos(theta), q, r * Math.sin(theta)]
      for (let i = 0; i < 3; i++) p.push(origin[i] + v[i] * radius[i] * 1.017)
    }
    if (j) idx.push(2 * j - 2, 2 * j - 1, 2 * j, 2 * j, 2 * j - 1, 2 * j + 1)
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3))
  const normals = p.map((x, i) => (x - origin[i % 3]) / (radius[i % 3] * radius[i % 3]))
  g.setAttribute('normal', new T.Float32BufferAttribute(normals, 3))
  g.normalizeNormals()
  if ((axis === 0 && end > start) || (axis !== 0 && end < start)) idx.reverse()
  g.setIndex(idx)
  a.add(g, stripe, 0, 0, 0)
}

// Each set of paws has its own phase. The moving version can be baked into
// a short cycle and shared across instances. Omitting phase keeps the still pose.
type Position = [number, number, number]
type Gait = {
  cat: boolean
  phase: number
  carried: boolean
  spine: T.Matrix4
}
const { sin, cos, PI } = Math

// Multiply already assembled subparts about their natural pivot. All transforms
// are rigid, so fur bands, whiskers, eyes and other markings stay attached.
function pivot(centre: Position, shift: Position, yaw: number, roll: number, pitch: number) {
  const rotation = new T.Matrix4().makeRotationFromEuler(new T.Euler(roll, yaw, pitch, 'YXZ'))
  const t = new T.Vector3(...centre).applyMatrix4(rotation)
  return rotation.setPosition(
    centre[0] + shift[0] - t.x,
    centre[1] + shift[1] - t.y,
    centre[2] + shift[2] - t.z,
  )
}
function posePart(a: Art, first: number, matrix: T.Matrix4) {
  const v = new T.Vector3()
  for (let i = first; i < a.p.length; i += 3) {
    v.fromArray(a.p, i).applyMatrix4(matrix).toArray(a.p, i)
    v.fromArray(a.n, i).transformDirection(matrix).toArray(a.n, i)
  }
}

function gait(cat: boolean, phase: number, carried: boolean): Gait {
  // Body weight rocks from one diagonal to the other, with two rises per stride.
  const lift = cat ? 0.007 - 0.009 * cos(phase * 2 - 0.45) : 0.01 - 0.013 * cos(phase * 2 - 0.25)
  const spine = pivot(
    [0, cat ? 0.29 : 0.21, 0],
    [0, lift, (cat ? 0.015 : 0.022) * sin(phase - 0.75)],
    (cat ? 0.038 : 0.059) * sin(phase + 0.3),
    (cat ? 0.037 : 0.057) * cos(phase),
    (cat ? 0.031 : 0.061) * sin(phase * 2 - 0.6),
  )
  return { cat, phase, spine, carried }
}

function tail(path: Knot[], motion?: Gait) {
  if (!motion) return path
  const { phase, cat, spine } = motion
  const root = new T.Vector3(...path[0].slice(0, 3)).applyMatrix4(spine)
  const joint = root.clone(),
    last = root.clone()
  const turn = new T.Euler(0, 0, 0, 'YXZ')
  return path.map(([x, y, z, r], i): Knot => {
    if (!i) return [root.x, root.y, root.z, r]
    const f = i / (path.length - 1)
    const next = new T.Vector3(x, y, z).applyMatrix4(spine)
    const segment = new T.Vector3().subVectors(next, last)
    last.copy(next)
    // Ripple along the chain by rotating each link instead of stretching it.
    if (cat) {
      turn.set(0.39 * sin(phase - 1.9 * f), 0.28 * cos(phase - 2.1 * f), 0.137 * sin(phase * 2 - 2.1 * f))
      if (motion.carried) {
        // Lift the hook on a startle; the white tip flicks after the root.
        turn.z += f * (0.53 + 0.69 * sin(phase - 0.38 * f))
        turn.x += 0.38 * sin(phase * 2 - f) * f
      }
    } else {
      turn.set(0, 0.48 * sin(phase - 2.3 * f + 0.85), 0.039 * cos(phase * 2 - 2.5 * f))
    }
    segment.applyEuler(turn)
    if (!cat && joint.y + segment.y < r + 0.004) {
      // Let the soft tail drag along the road without sinking through it.
      const length = segment.length()
      segment.y = r + 0.004 - joint.y
      const scale =
        Math.sqrt(Math.max(0, length * length - segment.y ** 2)) / Math.hypot(segment.x, segment.z)
      segment.x *= scale
      segment.z *= scale
    }
    joint.add(segment)
    return [joint.x, joint.y, joint.z, r]
  })
}

function segment(a: Art, color: number, from: T.Vector3, to: T.Vector3, thickness: number, depth: number) {
  const v = new T.Vector3().subVectors(to, from)
  const length = v.length()
  const mid = new T.Vector3().lerpVectors(from, to, 0.5)
  const q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, -1, 0), v.normalize())
  const r = new T.Euler().setFromQuaternion(q, 'YXZ')
  a.add(round, color, mid.x, mid.y, mid.z, thickness, length + thickness * 0.68, depth, r.y, r.z, r.x)
}

function legs(a: Art, { cat, phase, spine, carried }: Gait) {
  const stride = cat ? 0.44 : 0.39
  const stance = cat ? 0.59 : 0.54
  for (const side of [-1, 1])
    for (const fore of [false, true]) {
      // Four-beat lateral walk for the tabby, nearly diagonal trot for the otter.
      const clock = phase / (2 * PI) + (side > 0 ? 0.5 : 0) - (fore ? (cat ? 0.24 : 0.415) : 0)
      const t = clock - Math.floor(clock)
      const swing = Math.max(0, (t - stance) / (1 - stance))
      // Aboard the fruit there is no stance phase. Curl the toes and
      // paddle the paws through the air when the ground drops away.
      const kick = 2 * PI * t
      const reach = carried
        ? (fore ? 0.074 : -0.036) + (cat ? 0.115 : 0.082) * cos(kick)
        : stride * (stance / 2 - t + swing * swing * (3 - 2 * swing))
      const lift = carried ? 0.76 + 0.7 * sin(kick) : sin(PI * swing) ** 2
      const bend = carried ? 0.42 * sin(kick - 1.12) : -0.53 * lift * sin(2 * PI * swing)
      const x = (cat ? (fore ? 0.218 : -0.196) : fore ? 0.19 : -0.201) + reach
      const y = (cat ? 0.051 : 0.04) + lift * (cat ? 0.073 : 0.061)
      const z = side * ((cat ? 0.115 : 0.127) + lift * 0.018)

      const hip = new T.Vector3(
        cat ? (fore ? 0.177 : -0.231) : fore ? 0.171 : -0.214,
        cat ? 0.296 : 0.204,
        side * (fore ? 0.103 : 0.111),
      ).applyMatrix4(spine)
      const ankle = new T.Vector3(
        x - (cat ? 0.031 : 0.018) * cos(bend),
        y + (cat ? 0.032 : 0.018) - (cat ? 0.031 : 0.018) * sin(bend),
        z,
      )
      // Intersect the two limb lengths in the sagittal plane. Elbows bend
      // backwards and knees forwards while the paw stays planted in stance.
      const upper = cat ? 0.143 : 0.105
      const lower = cat ? 0.137 : 0.096
      const axis = new T.Vector3().subVectors(ankle, hip)
      const length = axis.length()
      const along = (upper * upper - lower * lower + length * length) / (2 * length)
      const normal = new T.Vector3(-axis.y, axis.x, 0).normalize()
      const bow = Math.sqrt(Math.max(0, upper * upper - along * along))
      const joint = hip
        .clone()
        .addScaledVector(axis, along / length)
        .addScaledVector(normal, fore ? -bow : bow)
      const color = cat ? amber : fore ? sable : shell
      segment(
        a,
        color,
        hip,
        joint,
        cat ? (fore ? 0.143 : 0.197) : fore ? 0.113 : 0.158,
        cat ? (fore ? 0.14 : 0.177) : fore ? 0.107 : 0.141,
      )
      segment(a, color, joint, ankle, cat ? 0.121 : 0.097, cat ? 0.125 : 0.096)
      if (cat) {
        a.add(small, white, ankle.x, ankle.y, ankle.z, 0.137, 0.129, 0.134, 0, bend * 0.5)
        a.add(round, white, x, y, z, 0.169, 0.102, 0.143, 0, bend)
      } else {
        a.add(small, sable, x, y, z, 0.156, 0.08, 0.102, 0, bend)
        for (const toe of [-1, 0, 1]) {
          const dx = 0.05 - 0.008 * Math.abs(toe)
          a.add(
            bead,
            0x4d2c22,
            x + dx * cos(bend) + 0.013 * sin(bend),
            y + dx * sin(bend) - 0.013 * cos(bend),
            z + toe * 0.032,
            0.063,
            0.047,
            0.039,
            0,
            bend,
          )
        }
      }
    }
}

function tabby(a: Art, k: number, motion?: Gait) {
  const body = [-0.046, 0.291, 0],
    torso = [0.335, 0.204, 0.202]
  a.add(form, amber, -0.046, 0.291, 0, 0.67, 0.408, 0.404)
  a.add(round, white, 0.064, 0.192, 0, 0.476, 0.239, 0.305, 0, 0.19)
  a.add(round, white, 0.205, 0.327, 0, 0.237, 0.305, 0.308, 0, 0.28)
  if (k === 9 || k === silver) {
    for (const dx of [-0.57, -0.18, 0.19]) marking(a, body, torso, 0, dx, 0.105, -1.58, 1.58, 12, false)
  } else if (k === calico) {
    // Asymmetrical saddle and flank patches stand proud of the white coat.
    a.add(round, 0xed8a29, -0.195, 0.376, 0.039, 0.379, 0.26, 0.34, 0.22, -0.32)
    a.add(round, 0x373044, 0.055, 0.387, -0.094, 0.267, 0.195, 0.247, 0.29, -0.1)
    a.add(round, 0x413343, -0.251, 0.31, 0.122, 0.187, 0.217, 0.167, -0.2, 0.18)
    a.add(round, 0xea8031, 0.053, 0.364, 0.143, 0.165, 0.208, 0.158, 0.21, 0.14)
    a.add(round, 0xed8a29, -0.178, 0.308, -0.142, 0.19, 0.172, 0.136)
  }
  if (motion) posePart(a, 0, motion.spine)
  sweep(
    a,
    [amber, amber, stripe, amber, amber, stripe, amber, stripe, amber, white, white, white],
    tail(
      [
        [-0.267, 0.34, 0, 0.075],
        [-0.379, 0.357, 0.005, 0.065],
        [-0.445, 0.408, 0.016, 0.061],
        [-0.474, 0.473, 0.028, 0.056],
        [-0.477, 0.515, 0.04, 0.053],
        [-0.467, 0.569, 0.057, 0.051],
        [-0.437, 0.62, 0.068, 0.051],
        [-0.39, 0.648, 0.075, 0.05],
        [-0.331, 0.652, 0.076, 0.049],
        [-0.283, 0.637, 0.071, 0.048],
        [-0.25, 0.61, 0.061, 0.044],
        [-0.233, 0.586, 0.053, 0.029],
        [-0.227, 0.574, 0.05, 0.002],
      ],
      motion,
    ),
  )
  if (motion) legs(a, motion)
  else
    for (const s of [-1, 1]) {
      const front = 0.177 + 0.035 * s,
        back = -0.231 - 0.047 * s
      a.add(round, amber, back, 0.202, 0.114 * s, 0.219, 0.32, 0.178, 0, -0.14)
      a.add(round, amber, front, 0.186, 0.104 * s, 0.154, 0.313, 0.137, 0, -0.15 * s)
      for (const x of [back, front]) {
        a.add(small, white, x + 0.018, 0.075, 0.115 * s, 0.141, 0.132, 0.137)
        a.add(round, white, x + 0.044, 0.051, 0.115 * s, 0.169, 0.102, 0.143)
      }
    }
  const collar = a.p.length
  // Turquoise collar, brass bell and dark bell slot.
  a.add(new T.CylinderGeometry(0.168, 0.17, 0.055, 16, 1, true), 0x009281, 0.189, 0.346, 0, 1, 1, 1, 0, -0.45)
  const bell = a.p.length
  a.add(new T.TorusGeometry(0.025, 0.008, 4, 8), 0xffb715, 0.341, 0.287, 0, 1, 1, 1, 1.1)
  a.add(round, 0xffb715, 0.353, 0.23, 0, 0.101, 0.106, 0.105)
  a.add(bead, cocoa, 0.401, 0.222, 0, 0.012, 0.022, 0.021)
  a.add(bead, white, 0.383, 0.262, 0.015, 0.023)
  if (motion) {
    posePart(
      a,
      bell,
      pivot([0.341, 0.287, 0], [0, 0, 0], 0, 0.22 * sin(motion.phase), 0.19 * sin(motion.phase * 2 - 0.5)),
    )
    posePart(a, collar, motion.spine)
  }
}

function lutra(a: Art, motion?: Gait) {
  a.add(form, shell, -0.02, 0.208, 0, 0.637, 0.311, 0.336, 0, 0.14)
  a.add(round, shell, 0.208, 0.288, 0, 0.32, 0.402, 0.285, 0, -0.46)
  a.add(round, 0xffddad, 0.286, 0.275, 0, 0.2, 0.332, 0.245, 0, -0.44)
  if (motion) posePart(a, 0, motion.spine)
  sweep(
    a,
    [shell],
    tail(
      [
        [-0.196, 0.209, 0.004, 0.104],
        [-0.304, 0.173, 0.008, 0.098],
        [-0.387, 0.14, 0.02, 0.08],
        [-0.471, 0.089, 0.043, 0.063],
        [-0.553, 0.054, 0.069, 0.044],
        [-0.628, 0.031, 0.077, 0.028],
        [-0.693, 0.025, 0.055, 0.019],
        [-0.735, 0.026, 0.017, 0.006],
        [-0.745, 0.028, 0.009, 0.001],
      ],
      motion,
    ),
    10,
  )
  if (motion) legs(a, motion)
  else
    for (const s of [-1, 1]) {
      const f = 0.171 + 0.026 * s,
        b = -0.214 - 0.034 * s
      a.add(round, shell, b, 0.132, s * 0.108, 0.181, 0.198, 0.144, 0, 0.37)
      a.add(round, sable, f, 0.122, s * 0.121, 0.113, 0.189, 0.109, 0, -0.3 * s)
      for (const x of [b, f]) {
        a.add(small, sable, x + 0.017, 0.04, 0.127 * s, 0.156, 0.08, 0.102)
        for (const toe of [-1, 0, 1])
          a.add(
            bead,
            0x4d2c22,
            x + 0.067 - 0.008 * Math.abs(toe),
            0.027,
            0.127 * s + 0.032 * toe,
            0.063,
            0.047,
            0.039,
          )
      }
    }
}

function face(cat: boolean, k: number, motion?: Gait) {
  const a = new Art()
  const fur = cat ? amber : shell
  a.add(form, fur, 0, 0, 0, 0.45, 0.404, 0.534)
  a.add(round, cat ? white : 0xffe4ba, 0.078, -0.085, 0, 0.295, 0.221, 0.419)
  for (const s of [-1, 1]) {
    const ear = a.p.length
    if (cat) {
      sweep(
        a,
        [amber],
        [
          [-0.026, 0.092, 0.138 * s, 0.113],
          [-0.032, 0.154, 0.171 * s, 0.09],
          [-0.035, 0.213, 0.196 * s, 0.057],
          [-0.035, 0.27, 0.207 * s, 0.017],
          [-0.035, 0.276, 0.207 * s, 0.002],
        ],
      )
      sweep(
        a,
        [peach],
        [
          [0.058, 0.13, 0.161 * s, 0.04],
          [0.045, 0.168, 0.18 * s, 0.034],
          [0.021, 0.21, 0.196 * s, 0.019],
          [-0.005, 0.24, 0.2 * s, 0.003],
        ],
        6,
      )
      if (motion) {
        const twitch = 0.115 * sin(motion.phase * 2 - 0.4 * s) - 0.08
        posePart(
          a,
          ear,
          pivot([-0.02, 0.108, 0.146 * s], [0, 0, 0], 0, 0.088 * s * cos(motion.phase + 0.3 * s), -twitch),
        )
      }
      if (k === calico || k === seal) {
        const mask = k === seal ? 0x563b3c : s > 0 ? 0xff9939 : 0x332c3e
        a.add(round, mask, 0.093, 0.042, 0.129 * s, 0.26, 0.246, 0.222, -0.28 * s, 0.18)
        if (k === seal) a.add(round, mask, 0.158, 0.025, 0, 0.196, 0.254, 0.34)
      }
      if (k === 9 || k === silver)
        for (const h of [-0.19, 0.025])
          marking(a, [0, 0, 0], [0.225, 0.202, 0.267], 1, h, 0.074, 2.12 * s, 0.99 * s, 6)
    } else {
      a.add(round, sable, -0.074, 0.068, 0.219 * s, 0.118, 0.121, 0.097)
      a.add(small, 0xd18465, -0.032, 0.071, 0.235 * s, 0.047, 0.074, 0.053)
      if (motion) {
        const dip = 0.012 * sin(motion.phase * 2 + 0.3 * s)
        posePart(
          a,
          ear,
          pivot([-0.082, 0.047, 0.2 * s], [0, dip, 0], 0.1 * s * cos(motion.phase), 0.12 * s, 0),
        )
      }
      a.add(small, 0xf6bd86, 0.155, 0.094, 0.121 * s, 0.039, 0.033, 0.067, -0.5 * s, 0.05, -0.13 * s)
    }
    // Glassy pupils, honey irises and little twin catchlights.
    a.add(round, eye, 0.19, 0.027, 0.112 * s, 0.083, 0.097, 0.09)
    a.add(small, 0x8f4e25, 0.211, 0.006, 0.123 * s, 0.028, 0.045, 0.056, -0.43 * s)
    a.add(small, eye, 0.214, 0.036, 0.124 * s, 0.047, 0.067, 0.071, -0.4 * s)
    a.add(bead, 0xffffff, 0.233, 0.055, 0.128 * s + 0.01, 0.032)
    a.add(bead, 0xffffff, 0.23, 0.014, 0.128 * s - 0.009, 0.016)
    a.add(small, cat ? 0xff997a : 0xd98268, 0.158, -0.032, 0.178 * s, 0.033, 0.03, 0.061, -0.69 * s)
    // Paired muzzle pads and tapered whiskers.
    a.add(round, cat ? white : cream, 0.212, -0.057, 0.056 * s, 0.126, 0.118, 0.155)
    for (const dy of [-1, 0, 1]) {
      const y = -0.064 + dy * 0.017
      sweep(
        a,
        [cat ? 0x67352a : cream],
        [
          [0.244, y, 0.105 * s, 0.0054],
          [0.236, y + dy * 0.014, 0.205 * s, 0.0045],
          [0.205, y + dy * 0.044 - 0.004, 0.318 * s, 0.001],
        ],
        4,
      )
    }
    sweep(
      a,
      [cocoa],
      [
        [0.258, -0.067, 0, 0.007],
        [0.266, -0.083, 0.019 * s, 0.007],
        [0.267, -0.087, 0.037 * s, 0.006],
        [0.27, -0.076, 0.058 * s, 0.003],
      ],
      5,
    )
  }
  if (cat && k === tuxedo) {
    a.add(round, white, 0.201, -0.016, 0, 0.09, 0.126, 0.126)
    a.add(round, white, 0.209, 0.039, 0, 0.054, 0.073, 0.067)
  }
  if (cat && (k === 9 || k === silver))
    for (const i of [-1, 0, 1])
      marking(
        a,
        [0, 0, 0],
        [0.225, 0.202, 0.267],
        2,
        0.24 * i,
        0.076,
        -1.16,
        i === 0 ? 1.17 : 0.96,
        10,
        false,
      )
  a.add(
    small,
    cat ? 0xc54855 : 0x311e1d,
    0.263,
    -0.027,
    0,
    cat ? 0.054 : 0.076,
    cat ? 0.043 : 0.065,
    cat ? 0.082 : 0.11,
  )
  a.add(bead, cat ? 0xffb7b0 : 0xc08d6c, 0.289, -0.016, 0.012, 0.016)
  sweep(
    a,
    [cocoa],
    [
      [0.26, -0.044, 0, 0.006],
      [0.258, -0.069, 0, 0.006],
    ],
    5,
  )
  return a.geo()
}

export function animal(k: number, phase?: number, carried = false): T.BufferGeometry {
  if (k === sandCrab) return crabModel(phase, carried)
  if (k === macaque) return monkey(phase, carried)
  if (isBird(k)) return bird(k, phase, carried)
  if (k === villageDog || k === corgi) return pet(k, phase, carried)
  const a = new Art(),
    cat = isCat(k),
    motion = phase === undefined ? undefined : gait(cat, phase, carried)
  if (cat) tabby(a, k, motion)
  else lutra(a, motion)
  const head = a.p.length
  a.add(
    face(cat, k, motion),
    0xffffff,
    cat ? 0.232 : 0.303,
    cat ? 0.534 : 0.396,
    0,
    cat ? 1 : 0.815,
    cat ? 1 : 0.705,
    cat ? 1 : 0.843,
    cat ? -0.14 : 0.09,
    cat ? 0.115 : 0.23,
    cat ? -0.047 : 0.046,
  )
  if (motion) {
    // The neck absorbs most of the torso bounce and looks ahead.
    const t = motion.phase
    const centre: Position = cat ? [0.232, 0.534, 0] : [0.303, 0.396, 0]
    posePart(
      a,
      head,
      pivot(
        centre,
        [cat ? 0.007 : 0.015, (cat ? -0.011 : -0.019) - 0.012 * cos(t * 2 - 0.99), 0.017 * sin(t - 0.71)],
        (cat ? 0.1 : -0.068) + 0.044 * sin(t - 0.25),
        0.036 * cos(t - 0.5),
        (cat ? -0.071 : -0.135) + 0.039 * sin(t * 2 - 0.85),
      ),
    )
  }
  if (k !== 9 && cat) {
    // Make calico patches stick to vertex IDs. Projecting markings
    // from a moving paw or ear on each frame makes the colours crawl.
    const coat = motion && coats.get(k)
    if (coat && coat.length === a.c.length) a.c = coat
    else {
      dye(a, k, head)
      if (motion) coats.set(k, a.c)
    }
  }
  return a.geo()
}

// Recolour the baked coat, keeping pads, whiskers, catchlights, socks
// and ear linings intact. Every marking follows its mesh at every pose.
const coats = new Map<number, number[]>()
function dye(a: Art, k: number, head: number) {
  const [fur, bands, iris, collar] =
    k === tuxedo
      ? [0x302f3e, 0x393449, 0x85cf65, 0xe63a4f]
      : k === calico
        ? [0xfff9ef, 0xe88023, 0x87bd53, 0x3f75d9]
        : k === seal
          ? [0xf6e1b9, 0x593d3b, 0x55c6ff, 0x9e59d5]
          : [0xbac6d4, 0x495167, 0x95d739, 0xf33f70]
  const ink = new T.Color()
  for (let j = 0; j < a.c.length; j += 3) {
    const c = ink.fromArray(a.c, j).getHex()
    let paint = c
    if (c === amber) {
      const x = a.p[j],
        y = a.p[j + 1],
        z = a.p[j + 2]
      paint = fur
      if (k === calico && j >= head && y > 0.636) paint = z > 0 ? 0xe7802d : 0x3f3340
      if (k === calico && j < head && x < -0.34) paint = 0x423441
      if (k === seal && (j >= head ? y > 0.667 : x < -0.344 || y < 0.18)) paint = bands
    } else if (c === stripe) paint = bands
    else if (c === 0x8f4e25) paint = iris
    else if (c === 0x009281) paint = collar
    if (paint !== c) ink.setHex(paint).toArray(a.c, j)
  }
}
