import * as T from 'three'
import { mulberry } from './geo'
export const cream = 0xfff2d6,
  ink = 0x233c50,
  red = 0xef4940,
  teal = 0x148e88,
  gold = 0xffbd2e,
  white = 0xfffdf1
// The same cel ramp is sampled by the WebGL and portable renderers.
export const bands = Uint8Array.from([0, 0, 0, 0, 0, 0, 0, 0, 27, 27, 91, 91, 158, 158, 235, 255])
export const ramp = new T.DataTexture(bands, bands.length, 1, T.RedFormat)
ramp.magFilter = ramp.minFilter = T.NearestFilter
ramp.needsUpdate = true
export const mat: T.Material = new T.MeshToonMaterial({
  gradientMap: ramp,
  vertexColors: true,
  side: T.DoubleSide,
})
export const cube = new T.BoxGeometry(),
  gem = new T.DodecahedronGeometry(0.5, 0),
  orb = new T.SphereGeometry(0.5, 12, 8),
  pipe = new T.CylinderGeometry(0.5, 0.5, 1, 12),
  cone = new T.ConeGeometry(0.5, 1, 8)
const m = new T.Matrix4(),
  v = new T.Vector3(),
  col = new T.Color(),
  q = new T.Quaternion(),
  u = new T.Vector3(),
  e = new T.Euler()
export class Art {
  private closed = true
  private done = 0
  p: number[] = []
  c: number[] = []
  n: number[] = []
  i: number[] = []
  add(
    g: T.BufferGeometry,
    color: number,
    x: number,
    y: number,
    z: number,
    w = 1,
    h = w,
    d = w,
    ry = 0,
    rz = 0,
    rx = 0,
  ) {
    if (
      !g.userData.closed &&
      ![
        'BoxGeometry',
        'CylinderGeometry',
        'ConeGeometry',
        'DodecahedronGeometry',
        'IcosahedronGeometry',
        'SphereGeometry',
        'OctahedronGeometry',
      ].includes(g.type)
    )
      this.closed = false
    this.done += g.attributes.position.count
    m.compose(v.set(x, y, z), q.setFromEuler(e.set(rx, ry, rz, 'YXZ')), u.set(w, h, d))
    const b = this.p.length / 3,
      a = g.attributes.position,
      N = g.attributes.normal,
      colors = g.attributes.color
    col.set(color)
    for (let j = 0; j < a.count; j++) {
      v.fromBufferAttribute(a, j).applyMatrix4(m)
      this.p.push(v.x, v.y, v.z)
      v.fromBufferAttribute(N, j)
      v.x /= w
      v.y /= h
      v.z /= d
      v.normalize().applyQuaternion(q)
      this.n.push(v.x, v.y, v.z)
      if (colors) this.c.push(colors.getX(j) * col.r, colors.getY(j) * col.g, colors.getZ(j) * col.b)
      else this.c.push(col.r, col.g, col.b)
    }
    if (g.index) for (let j = 0; j < g.index.count; j++) this.i.push(b + g.index.getX(j))
    else for (let j = 0; j < a.count; j++) this.i.push(b + j)
    return this
  }
  box(
    color: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    ry = 0,
    rz = 0,
    rx = 0,
  ) {
    if (rz || rx || w <= 0 || h <= 0 || d <= 0) return this.add(cube, color, x, y, z, w, h, d, ry, rz, rx)
    // Fascias, railings and balconies are all vertical, with flat normals.
    // Rotate one normal per face, leaving the cube vertex/UV order intact.
    const c = Math.cos(ry),
      s = Math.sin(ry)
    const p = cube.attributes.position.array,
      n = cube.attributes.normal.array
    const offset = this.p.length / 3
    this.done += 24
    col.set(color)
    for (let k = 0; k < 72; k += 12) {
      const nx = n[k] * c + n[k + 2] * s,
        nz = n[k + 2] * c - n[k] * s,
        ny = n[k + 1]
      for (let j = k; j < k + 12; j += 3) {
        const dx = p[j] * w,
          dz = p[j + 2] * d
        this.p.push(x + c * dx + s * dz, y + h * p[j + 1], z + c * dz - s * dx)
        this.n.push(nx, ny, nz)
        this.c.push(col.r, col.g, col.b)
      }
      const i = offset + k / 3
      this.i.push(i, i + 2, i + 1, i + 2, i + 3, i + 1)
    }
    return this
  }
  // Thin paint, asphalt and foam only need an upward-facing rectangle.
  ground(
    color: number,
    x: number,
    y: number,
    z: number,
    length: number,
    width: number,
    yaw = 0,
    grade = 0,
  ) {
    const c = Math.cos(yaw),
      s = Math.sin(yaw)
    const ax = c * length * 0.5,
      az = -s * length * 0.5,
      bx = s * width * 0.5,
      bz = c * width * 0.5
    const i = this.p.length / 3,
      dh = grade * length * 0.5
    this.p.push(
      x - ax - bx,
      y - dh,
      z - az - bz,
      x - ax + bx,
      y - dh,
      z - az + bz,
      x + ax - bx,
      y + dh,
      z + az - bz,
      x + ax + bx,
      y + dh,
      z + az + bz,
    )
    col.set(color)
    for (let j = 0; j < 4; j++) {
      this.c.push(col.r, col.g, col.b)
      this.n.push(0, 1, 0)
    }
    this.i.push(i, i + 1, i + 2, i + 2, i + 1, i + 3)
    this.closed = false
    return this
  }
  sphere(color: number, x: number, y: number, z: number, w: number, h = w, d = w) {
    return this.add(orb, color, x, y, z, w, h, d)
  }
  cyl(color: number, x: number, y: number, z: number, w: number, h: number, d = w, rx = 0) {
    return this.add(pipe, color, x, y, z, w, h, d, 0, 0, rx)
  }
  geo(details?: Art) {
    // A building's walls come first so their window UVs stay contiguous.
    // Write both parts directly into the final buffers. Large market
    // frontages previously grew four JS arrays again before uploading.
    const g = new T.BufferGeometry()
    const attribute = (name: string, key: 'p' | 'c' | 'n') => {
      const a = this[key],
        b = details?.[key]
      const values = new Float32Array(a.length + (b?.length ?? 0))
      values.set(a)
      if (b) values.set(b, a.length)
      g.setAttribute(name, new T.BufferAttribute(values, 3))
    }
    attribute('position', 'p')
    attribute('color', 'c')
    attribute('normal', 'n')
    if (details) {
      const offset = this.p.length / 3
      const Index = offset + details.p.length / 3 > 65535 ? Uint32Array : Uint16Array
      const indices = new Index(this.i.length + details.i.length)
      indices.set(this.i)
      for (let j = 0; j < details.i.length; j++) indices[j + this.i.length] = offset + details.i[j]
      g.setIndex(new T.BufferAttribute(indices, 1))
    } else g.setIndex(this.i)
    const closed = (a: Art) => a.closed && a.p.length === a.done * 3
    g.userData.closed = closed(this) && (!details || closed(details))
    return g
  }
  mesh(shadow = true) {
    const a = new T.Mesh(this.geo(), mat)
    a.castShadow = shadow
    a.receiveShadow = true
    return a
  }
}
export function label(
  parent: T.Object3D,
  text: string,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  bg: string,
  color: string,
  angle = 0,
) {
  const c = document.createElement('canvas')
  c.width = Math.min(2048, Math.ceil((132 * w) / h))
  c.height = 132
  const t = c.getContext('2d')!
  t.fillStyle = bg
  t.fillRect(0, 0, c.width, c.height)
  t.fillStyle = color
  t.textAlign = 'center'
  t.textBaseline = 'middle'
  t.font = '900 98px "Nunito",sans-serif'
  t.fillText(text, c.width / 2, 70, c.width * 0.93)
  const map = new T.CanvasTexture(c)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  const mesh = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map }))
  mesh.position.set(x, y, z)
  mesh.rotation.y = angle
  parent.add(mesh)
}
export function tree(palm = false) {
  const a = new Art(),
    rand = mulberry(844)
  const V = T.Vector3
  const branch = (p: T.Vector3, b: T.Vector3, r1: number, r2: number, c: number) => {
    const d = b.clone().sub(p),
      m = p.clone().lerp(b, 0.5)
    const g = new T.CylinderGeometry(r2, r1, d.length(), 7)
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new V(0, 1, 0), d.normalize()))
    a.add(g, c, m.x, m.y, m.z)
  }
  if (palm) {
    let last = new V(0, 0, 0)
    for (let i = 0; i < 16; i++) {
      const y = (i + 1) * 0.043,
        u = i * 0.004,
        v = 0.018 * Math.sin(i * 0.29),
        next = new V(u, y, v)
      const r = 0.026 - 0.00068 * i
      branch(last, next, r * 1.12, r * 0.89, [0x775235, 0x96684a, 0xb58352][i % 3])
      last = next
    }
    const crown = last
    for (let j = 0; j < 13; j++) {
      const yaw = j * 2.4,
        h = 0.1 + 0.018 * j,
        span = 0.43 - 0.015 * j
      const fn = (t: number, off = 0, dy = 0) =>
        new V(
          crown.x + Math.cos(yaw) * t * span + Math.sin(yaw) * off,
          crown.y + t * h * 2 - t * t * (0.38 - 0.008 * j) + dy,
          crown.z + Math.sin(yaw) * t * span - Math.cos(yaw) * off,
        )
      const c = [0x207849, 0x309242, 0x78b93a, 0x9bcc36][Math.floor(j / 3.5)]
      for (let i = 0; i < 9; i++) {
        const t = i / 9,
          p = fn(t),
          b = fn(t + 0.125),
          w = 0.025 + 0.048 * Math.sin(t * Math.PI)
        for (const sign of [-1, 1]) {
          const end = fn(t + 0.225, sign * w, -0.04 - rand() * 0.023)
          const geom = new T.BufferGeometry().setFromPoints([p, b, end])
          geom.computeVertexNormals()
          a.add(geom, c, 0, 0, 0)
        }
      }
    }
    for (let j = 0; j < 5; j++)
      a.add(
        gem,
        0xbb8124,
        crown.x + 0.038 * Math.cos(j * 2.4),
        crown.y - 0.028,
        crown.z + 0.04 * Math.sin(j * 2.4),
        0.043,
        0.054,
        0.04,
      )
  } else {
    const base = new V(0.008, 0.285, -0.014),
      fork = new V(-0.022, 0.42, 0.03)
    branch(new V(), base, 0.042, 0.024, 0x775144)
    branch(base, fork, 0.027, 0.014, 0x725042)
    for (let i = 0; i < 5; i++)
      branch(
        new V(0.092 * Math.cos(1.25 * i), 0, 0.092 * Math.sin(1.25 * i)),
        new V(0, 0.121, 0),
        0.026,
        0.02,
        0x805037,
      )
    for (let j = 0; j < 11; j++) {
      const k = j * 2.4,
        dx = Math.cos(k),
        dz = Math.sin(k),
        y = 0.55 + 0.25 * rand(),
        r = 0.22 + rand() * 0.155 - (y - 0.55) * 0.48
      const turn = new V(dx * r * 0.46, 0.407 + rand() * 0.124, dz * r * 0.47),
        tip = new V(dx * r, y, dz * r)
      branch(j % 2 ? fork : base, turn, 0.019, 0.013, 0x7b5139)
      branch(turn, tip, 0.014, 0.004, 0x86563d)
      branch(turn, new V(tip.x + 0.086, tip.y + 0.046, tip.z - 0.078), 0.011, 0.004, 0x744330)
      for (let l = 0; l < 5; l++) {
        const t = 2.4 * l + j,
          rad = l ? 0.099 : 0,
          z = tip.z + Math.sin(t) * rad,
          x = tip.x + Math.cos(t) * rad
        const vol = 0.145 + rand() * 0.124
        const tint = [0x236e50, 0x298453, 0x499e3e, 0x69b443, 0x93c935, 0xb5db50][
          Math.min(5, Math.floor((y - 0.55) * 14 + l * 0.53))
        ]
        a.add(gem, tint, x, y + l * 0.017, z, vol * 1.26, vol * 0.87, vol * 1.13, t, 0.27 * Math.sin(j))
      }
    }
    a.add(gem, 0x8ac837, 0, 0.806, 0, 0.4, 0.269, 0.387)
    a.add(gem, 0x9fd345, 0.03, 0.878, 0.087, 0.26, 0.21, 0.295)
  }
  return a.geo()
}

export function polygon(r: number[], height = 0) {
  const path: T.Vector2[] = []
  for (let i = 0; i < r.length; i += 2) path.push(new T.Vector2(r[i], -r[i + 1]))
  const s = new T.Shape(path)
  const g = height
    ? new T.ExtrudeGeometry(s, { depth: height, bevelEnabled: false })
    : new T.ShapeGeometry(s)
  return g.rotateX(-Math.PI / 2)
}
