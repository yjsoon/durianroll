import * as T from 'three'
import { Art, cream, white } from './art'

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

function tabby(a: Art) {
  const body = [-0.046, 0.291, 0],
    torso = [0.335, 0.204, 0.202]
  a.add(form, amber, -0.046, 0.291, 0, 0.67, 0.408, 0.404)
  a.add(round, white, 0.064, 0.192, 0, 0.476, 0.239, 0.305, 0, 0.19)
  a.add(round, white, 0.205, 0.327, 0, 0.237, 0.305, 0.308, 0, 0.28)
  for (const dx of [-0.57, -0.18, 0.19]) marking(a, body, torso, 0, dx, 0.105, -1.58, 1.58, 12, false)
  sweep(
    a,
    [amber, amber, stripe, amber, amber, stripe, amber, stripe, amber, white, white, white],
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
  )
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
  // Turquoise collar, brass bell and dark bell slot.
  a.add(
    new T.CylinderGeometry(0.168, 0.17, 0.055, 16, 1, true),
    0x009281,
    0.189,
    0.346,
    0,
    1,
    1,
    1,
    0,
    -0.45,
  )
  a.add(new T.TorusGeometry(0.025, 0.008, 4, 8), 0xffb715, 0.341, 0.287, 0, 1, 1, 1, 1.1)
  a.add(round, 0xffb715, 0.353, 0.23, 0, 0.101, 0.106, 0.105)
  a.add(bead, cocoa, 0.401, 0.222, 0, 0.012, 0.022, 0.021)
  a.add(bead, white, 0.383, 0.262, 0.015, 0.023)
}

function lutra(a: Art) {
  a.add(form, shell, -0.02, 0.208, 0, 0.637, 0.311, 0.336, 0, 0.14)
  a.add(round, shell, 0.208, 0.288, 0, 0.32, 0.402, 0.285, 0, -0.46)
  a.add(round, 0xffddad, 0.286, 0.275, 0, 0.2, 0.332, 0.245, 0, -0.44)
  sweep(
    a,
    [shell],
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
    10,
  )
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

function face(cat: boolean) {
  const a = new Art()
  const fur = cat ? amber : shell
  a.add(form, fur, 0, 0, 0, 0.45, 0.404, 0.534)
  a.add(round, cat ? white : 0xffe4ba, 0.078, -0.085, 0, 0.295, 0.221, 0.419)
  for (const s of [-1, 1]) {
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
      for (const h of [-0.19, 0.025])
        marking(a, [0, 0, 0], [0.225, 0.202, 0.267], 1, h, 0.074, 2.12 * s, 0.99 * s, 6)
    } else {
      a.add(round, sable, -0.074, 0.068, 0.219 * s, 0.118, 0.121, 0.097)
      a.add(small, 0xd18465, -0.032, 0.071, 0.235 * s, 0.047, 0.074, 0.053)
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
  if (cat)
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

export function animal(k: number): T.BufferGeometry {
  const a = new Art(),
    cat = k === 9
  if (cat) tabby(a)
  else lutra(a)
  a.add(
    face(cat),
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
  return a.geo()
}
