import * as T from 'three'
import { gold, white, teal, red, polygon } from './art'
import { clamp, mulberry, smooth } from './geo'
import { heading } from './market'
import type { Item } from './game'
import type { View } from './view'

// Cut the map texture along the real coast. The relief's low-resolution
// overview stays loaded, so island souvenirs need no extra network requests.
export function souvenir(v: Pick<View, 'map'>, t: Item) {
  const coast = v.map.data.land[t.idx!]
  const xs = coast.filter((_, i) => i % 2 === 0),
    zs = coast.filter((_, i) => i % 2 === 1)
  const x = (Math.min(...xs) + Math.max(...xs)) / 2,
    z = (Math.min(...zs) + Math.max(...zs)) / 2
  const r = coast.map((value, i) => (value - (i % 2 ? z : x)) / t.s)
  const geo = polygon(r, 0.039)
  const { position: p, normal, uv } = geo.attributes
  const colors = new Float32Array(p.count * 3)
  const texture = t.idx === 0 ? v.map.relief?.overview : null
  const color = new T.Color()
  const top = texture ? 0xffffff : [0x91d954, 0x60c669, 0xb6d949, 0x3bb58b][(t.idx || 0) % 4]
  for (let i = 0; i < p.count; i++) {
    const face = Math.abs(normal.getY(i)) > 0.5
    color.set(face ? top : gold)
    colors.set([color.r, color.g, color.b], 3 * i)
    if (texture)
      uv.setXY(i, (x + t.s * p.getX(i) + 28170) / 57600, 1 - (z + t.s * p.getZ(i) + 20940) / 38400)
  }
  geo.setAttribute('color', new T.BufferAttribute(colors, 3))
  return new T.Mesh(
    geo,
    new T.MeshBasicMaterial({ map: texture ?? null, vertexColors: true, side: T.DoubleSide }),
  )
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
      const r = 0.89 + Math.sin(3 * angle + time) * 0.024
      this.point.set(r * Math.cos(angle), r * Math.sin(angle) + 0.045, -0.035)
      if (center) this.point.set(0, 0.629 + 0.014 * Math.sin(time * 6), 0.186)
      obj.position.lerpVectors(p, this.point.applyQuaternion(inv), presentation)
      this.face.copy(face)
      if (!center) this.face.multiply(new T.Quaternion().setFromAxisAngle(axis, angle + time * 0.54))
      obj.quaternion.slerpQuaternions(q, this.face.premultiply(inv), presentation)
      const scale = center ? 0.698 + 0.073 * Math.sin(Math.PI * clamp((time - 1.92) * 2, 0, 1)) : 0.147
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
