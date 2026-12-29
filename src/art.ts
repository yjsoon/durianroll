import * as T from 'three'
import { mulberry } from './geo'
export const cream = 0xfff2d6,
  ink = 0x233c50,
  red = 0xef4940,
  teal = 0x148e88,
  gold = 0xffbd2e,
  white = 0xfffdf1
export const mat = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })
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
    return this.add(cube, color, x, y, z, w, h, d, ry, rz, rx)
  }
  sphere(color: number, x: number, y: number, z: number, w: number, h = w, d = w) {
    return this.add(orb, color, x, y, z, w, h, d)
  }
  cyl(color: number, x: number, y: number, z: number, w: number, h: number, d = w, rx = 0) {
    return this.add(pipe, color, x, y, z, w, h, d, 0, 0, rx)
  }
  geo() {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3))
    g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3))
    g.setIndex(this.i)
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
export function ball() {
  const g = new T.Group(),
    a = new Art()
  const base = new T.SphereGeometry(0.5, 52, 34)
  a.add(base, 0x05c5b3, 0, 0, 0)
  const flower = new Art()
  for (let i = 0; i < 5; i++) {
    const k = i * Math.PI * 0.4
    flower.add(orb, white, 0.079 * Math.sin(k), 0.079 * Math.cos(k), 0.476, 0.104, 0.163, 0.079, 0, -k)
    flower.add(orb, 0xff6865, 0.079 * Math.sin(k), 0.079 * Math.cos(k), 0.489, 0.084, 0.141, 0.071, 0, -k)
  }
  flower.sphere(0xffcb2b, 0, 0, 0.524, 0.113, 0.113, 0.066)
  const f = flower.geo()
  for (let i = 0; i < 6; i++) {
    const yaw = (i * Math.PI) / 3
    a.add(f, 0xffffff, 0, 0, 0, 1, 1, 1, yaw, 0, i % 2 ? 0.21 : -0.21)
    for (const sign of [-1, 1]) {
      const l = yaw + 0.52
      const small = new Art()
      small.sphere(0xffc53b, 0, 0, 0.49, 0.116, 0.116, 0.062)
      small.sphere(cream, 0.075, 0.075, 0.49, 0.044)
      small.sphere(cream, -0.075, -0.075, 0.49, 0.044)
      a.add(small.geo(), 0xffffff, 0, 0, 0, 1, 1, 1, l, 0, 0.46 * sign)
      if (i % 2) a.add(f, 0xffffff, 0, 0, 0, 0.74, 0.74, 1, l, 0, 0.98 * sign)
    }
  }
  for (const sign of [-1, 1]) a.add(f, 0xffffff, 0, 0, 0, 1, 1, 1, 0, 0, (Math.PI / 2) * sign)
  g.add(a.mesh())
  return g
}
export function tree(palm = false) {
  const a = new Art(),
    r = mulberry(481)
  a.cyl(0x8e6144, 0, 0.28, 0, 0.047, 0.56)
  if (palm) {
    for (let j = 0; j < 12; j++) {
      const k = (j * Math.PI) / 6
      for (let i = 0; i < 5; i++) {
        const d = 0.04 + i * 0.062
        a.box(
          [0x258554, 0x75bb35, 0x37a253][j % 3],
          Math.cos(k) * d,
          0.58 + Math.sin(i * 0.74) * 0.084 - (j % 2) * 0.06,
          Math.sin(k) * d,
          0.085,
          0.024,
          0.094 - i * 0.013,
          -k,
          0.71 - i * 0.37,
        )
      }
    }
  } else {
    for (let i = 0; i < 12; i++) {
      const k = i * 2.4,
        h = r() * 0.24 + 0.55,
        b = 0.25 - (h - 0.55) * 0.64
      const x = Math.cos(k) * b,
        z = Math.sin(k) * b
      a.add(pipe, 0x895b44, x * 0.5, 0.44, z * 0.5, 0.025, 0.33, 0.025, -k, -0.73)
      a.add(
        gem,
        [0x308f5c, 0x50ad4b, 0x79c945, 0xa0d83e][Math.floor((h - 0.55) / 0.06)],
        x,
        h,
        z,
        0.34 + r() * 0.15,
        0.28 + r() * 0.18,
        0.4,
        k,
      )
    }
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
