import * as T from 'three'
import { gold, white, teal, red, Art, gem } from './art'
import { clamp, mulberry, smooth, inPoly } from './geo'
import { heading } from './market'
import type { Item } from './game'
import type { View } from './view'

// Keep the mapped coastline on every keepsake. A cutaway sand edge and
// small pieces of the island's landscape remain visible from the side.
export function souvenir(v: Pick<View, 'map'>, t: Item) {
  const coast = v.map.data.land[t.idx!]
  let left = Infinity,
    right = -Infinity,
    top = Infinity,
    bottom = -Infinity
  for (let i = 0; i < coast.length; i += 2) {
    left = Math.min(left, coast[i])
    right = Math.max(right, coast[i])
    top = Math.min(top, coast[i + 1])
    bottom = Math.max(bottom, coast[i + 1])
  }
  const x = (left + right) / 2,
    z = (top + bottom) / 2
  const r = coast.map((q, i) => (q - (i % 2 ? z : x)) / t.s)
  const group = new T.Group()
  const texture = t.idx === 0 ? v.map.relief?.overview : null
  const land = texture ? 0xffffff : [0x84c637, 0x5bbe62, 0xa9d440, 0x52b375][(t.idx || 0) % 4]
  // Reuse the actual triangulated land instead of performing another
  // 5,000-vertex extrusion in the very frame that wins the game.
  const ground = v.map.land[t.idx!].geometry
  const cap = ground.clone()
  cap.userData = {}
  const p = cap.attributes.position,
    uv = cap.attributes.uv
  for (let j = 0; j < p.count; j++) {
    const u = p.getX(j),
      w = p.getZ(j)
    if (texture) uv.setXY(j, (u + 28170) / 57600, 1 - (w + 20940) / 38400)
    p.setXYZ(j, (u - x) / t.s, 0.068, (w - z) / t.s)
  }
  cap.computeBoundingSphere()
  cap.computeBoundingBox()
  group.add(
    new T.Mesh(cap, new T.MeshBasicMaterial({ map: texture ?? null, color: land, side: T.DoubleSide })),
  )
  const edge = new T.BufferGeometry()
  const n = r.length / 2
  const pos = new Float32Array(n * 6),
    colours = new Float32Array(n * 6),
    indices = new Uint16Array(n * 6)
  const soil = new T.Color(0xb7602c),
    sand = new T.Color(0xffdf73)
  for (let i = 0; i < n; i++) {
    const a = i * 2,
      b = (a + 2) % (n * 2)
    const j = i * 6
    pos[j] = pos[j + 3] = r[a]
    pos[j + 2] = pos[j + 5] = r[a + 1]
    pos[j + 4] = 0.068
    soil.toArray(colours, j)
    sand.toArray(colours, j + 3)
    indices[j] = indices[j + 3] = a
    indices[j + 1] = a + 1
    indices[j + 2] = indices[j + 4] = b + 1
    indices[j + 5] = b
  }
  edge.setAttribute('position', new T.BufferAttribute(pos, 3))
  edge.setAttribute('color', new T.BufferAttribute(colours, 3))
  edge.setIndex(new T.BufferAttribute(indices, 1))
  edge.computeVertexNormals()
  const underside = cap.clone()
  underside.translate(0, -0.068, 0)
  group.add(
    new T.Mesh(edge, new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide })),
    new T.Mesh(underside, new T.MeshBasicMaterial({ color: soil, side: T.DoubleSide })),
  )
  const points = Array.from({ length: r.length / 2 }, (_, i): [number, number] => [r[i * 2], r[i * 2 + 1]])
  const random = mulberry(572 + (t.idx || 0) * 41),
    a = new Art()
  const industrial = [2, 8, 9, 10, 14].includes(t.idx!)
  const city = t.idx === 0
  const lots = city ? 61 : industrial ? 13 : 10
  for (let i = 0, j = 0; i < 560 && j < lots; i++) {
    const u = ((random() - 0.5) * (right - left)) / t.s,
      w = ((random() - 0.5) * (bottom - top)) / t.s
    if (!inPoly(u, w, points)) continue
    const b = city ? 0.46 : 1,
      y = 0.066
    if (industrial && j % 4 !== 0) {
      if (j % 3 === 0) {
        a.cyl(0xf8f7d8, u, y + 0.044, w, 0.082, 0.087)
        a.cyl(0xcb5142, u, y + 0.068, w, 0.085, 0.014)
        a.cyl(0xcfd5c1, u, y + 0.092, w, 0.078, 0.008)
      } else {
        a.box(j % 2 ? 0xf95f41 : 0xffb441, u, y + 0.035, w, 0.104, 0.066, 0.076)
        a.box(0xfff8d9, u, y + 0.071, w, 0.108, 0.012, 0.078)
        if (j % 3 === 2) {
          a.cyl(0x9a504a, u, y + 0.103, w, 0.035, 0.11)
          a.cyl(white, u, y + 0.135, w, 0.036, 0.022)
        }
      }
    } else if ((city && j % 3 !== 0) || (t.idx === 4 && j < 4)) {
      const h = (0.08 + 0.173 * random()) * b
      a.box(j % 3 === 1 ? 0x5b9dba : 0xfff5dc, u, y + h * 0.5, w, b * 0.062, h, b * 0.083)
      a.box(j % 2 ? 0xfca02e : white, u, y + h, w, b * 0.064, b * 0.013, b * 0.085)
    } else {
      const height = (0.09 + random() * 0.079) * b
      a.add(gem, j % 2 ? 0x237f43 : 0x438637, u, y + height * 0.36, w, b * 0.112, height, b * 0.118)
      a.add(
        gem,
        j % 3 ? 0x73c12c : 0xa4d737,
        u - 0.013 * b,
        y + height * 0.76,
        w,
        b * 0.088,
        height * 0.65,
        b * 0.087,
      )
    }
    j++
  }
  group.add(a.mesh(false))
  return group
}
export const celebration = 5
const turn = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), heading)
const face = new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), Math.PI * 0.5)
const axis = new T.Vector3(0, 1, 0)
export class Finale {
  camera = new T.Vector3()
  orientation = new T.Quaternion()
  start = new T.Quaternion()
  face = new T.Quaternion()
  point = new T.Vector3()
  initial
  flecks = new T.Group()
  constructor(public view: View) {
    this.start.copy(view.shell.quaternion)
    this.camera.copy(view.camera.position)
    this.orientation.copy(view.camera.quaternion)
    this.initial = view.stickers
      .filter((b) => b.userData.item.k === -3)
      .map((obj) => ({ obj, p: obj.position.clone(), q: obj.quaternion.clone() }))
    const random = mulberry(3954)
    const geo = new T.OctahedronGeometry(1)
    const mats = [red, gold, white, teal, 0xff83a5, 0x67dfdf].map(
      (color) => new T.MeshBasicMaterial({ color }),
    )
    for (let i = 0; i < 130; i++) {
      const fleck = new T.Mesh(geo, mats[i % mats.length])
      fleck.rotation.set(random() * 3, random() * 3, random() * 3)
      fleck.userData = {
        x: random() * 3.6 - 1.8,
        y: random() * 3.2,
        z: random() * 0.85 - 0.25,
        delay: random() * 0.62,
        spin: random() * 6,
      }
      this.flecks.add(fleck)
    }
    view.scene.add(this.flecks)
  }
  pose(time: number) {
    const { game: g, shell, camera: cam } = this.view,
      d = g.visual
    const bob = Math.sin((time - 2) * 3.25)
    const turnUp = smooth(0.12, 2.16, time),
      reveal = smooth(0.1, 2.53, time)
    shell.scale.setScalar(d * (1 + 0.025 * bob * reveal))
    shell.position.y = d * (0.54 + (0.52 + 0.035 * bob) * reveal)
    shell.quaternion.slerpQuaternions(this.start, turn, turnUp)
    const inv = shell.quaternion.clone().invert()
    const presentation = smooth(0.58, 2.32, time)
    for (let i = 0; i < this.initial.length; i++) {
      const { obj, p, q } = this.initial[i]
      const center = obj.userData.item.idx === 0
      const angle = ((i + 0.5) * 2 * Math.PI) / 21 + Math.min(1.25, time) * 0.083 + time * 0.08
      const r = 0.886 + Math.sin(3 * angle + time) * 0.024
      this.point.set(r * Math.cos(angle), r * Math.sin(angle) + 0.045, -0.035)
      if (center) this.point.set(0, 0.629 + 0.014 * Math.sin(time * 6), 0.186)
      obj.position.lerpVectors(p, this.point.applyQuaternion(inv), presentation)
      this.face.copy(face)
      if (!center) this.face.multiply(new T.Quaternion().setFromAxisAngle(axis, angle + time * 0.54))
      obj.quaternion.slerpQuaternions(q, this.face.premultiply(inv), presentation)
      const scale = center ? 0.698 + 0.073 * Math.sin(Math.PI * clamp((time - 1.92) * 2, 0, 1)) : 0.171
      obj.scale.setScalar(T.MathUtils.lerp(obj.scale.x, scale, presentation))
    }
    const portrait = clamp((0.99 - cam.aspect) * 2.4, 0, 1)
    const dist = (2.91 - 0.68 * smooth(0.84, 3.26, time)) * (1 + portrait * 0.305)
    const target = this.point.copy(shell.position)
    target.y += d * 0.072
    cam.position.set(0, d * 0.133, d * dist).add(target)
    cam.lookAt(target)
    cam.position.lerp(this.camera, 1 - reveal)
    cam.quaternion.slerp(this.orientation, 1 - reveal)
    this.flecks.position.copy(shell.position)
    this.flecks.scale.setScalar(d)
    this.flecks.visible = time > 1.4
    if (this.flecks.visible)
      for (const f of this.flecks.children) {
        const { x, y, z, delay, spin } = f.userData
        const t = time - 1.4 - delay
        f.position.set(x + 0.11 * Math.sin(t * 3 + spin), y + 1.23 - 1.47 * t, z)
        f.rotation.z = spin + t * 4.25
        f.scale.setScalar(0.021)
        f.scale.y = 0.04
      }
  }
}
