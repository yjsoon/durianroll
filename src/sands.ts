import * as T from 'three'
import { clamp, smooth, mulberry } from './geo'
import { white, gold, teal, red } from './art'
import type { View } from './view'
import { bayfront } from './bayfront'
import { heading } from './market'
const up = new T.Vector3(0, 1, 0)
const face = new T.Vector3(0.91, 0, 0.413).normalize()
const front = new T.Vector3(0.287, 0.953, 0.13).normalize()
const look = new T.Quaternion().setFromEuler(
  new T.Euler(-0.037, Math.atan2(face.x, face.z) + heading - 0.08, -0.08, 'YXZ'),
)
export const shotSeconds = 6.4
// Close-up at Bayfront, then pull back alongside the actual collected model.
// The object stays parented to the rotating shell after the camera releases.
export class SandsShot {
  initial: T.Quaternion
  target: T.Vector3
  origin = new T.Vector3()
  start = new T.Vector3()
  q = new T.Quaternion()
  targetQ = new T.Quaternion().setFromUnitVectors(up, new T.Vector3(0.097, 0.994, 0.01).normalize())
  quay: T.Mesh
  flecks = new T.Group()
  constructor(
    public view: View,
    public hotel: T.Group,
  ) {
    const { game: g, shell } = view
    this.initial = shell.quaternion.clone()
    const it = g.special.find((i) => i.id === 'LMarina Bay Sands')!
    this.start.set(it.x, view.map.relief?.at(it.x, it.z) || 0, it.z)
    this.target = front.clone().multiplyScalar(0.509)
    hotel.userData.original = 0.329
    hotel.userData.d = g.visual
    hotel.userData.finalPos = this.target.clone().applyQuaternion(look.clone().invert())
    hotel.userData.finalRot = look.clone().invert().multiply(this.targetQ)
    const rand = mulberry(9110)
    const conf = new T.OctahedronGeometry(1)
    const mats = [gold, white, red, teal, 0xff7d9b].map((color) => new T.MeshBasicMaterial({ color }))
    for (let i = 0; i < 76; i++) {
      const m = new T.Mesh(conf, mats[i % 5])
      m.userData.speed = 0.22 + rand() * 0.32
      m.userData.delay = rand() * 0.48
      m.userData.y = 0.31 + rand() * 0.35
      m.rotation.set(rand() * 3, rand() * 4, rand() * 5)
      this.flecks.add(m)
    }
    this.quay = bayfront(view.map.relief)
    view.scene.add(this.flecks, this.quay)
  }
  pose(remaining: number) {
    const { camera: cam, shell } = this.view
    const d = shell.scale.x,
      t = shotSeconds - remaining
    const travel = smooth(1.52, 4.31, t),
      reveal = smooth(1, 4.75, t)
    const inv = this.q.copy(shell.quaternion)
    shell.quaternion.slerpQuaternions(this.initial, look, smooth(1.14, 4.51, t))
    inv.copy(shell.quaternion).invert()
    // Roll the fruit into frame from the bay side of the hotel. The
    // collision point can be on *any* side. Keep it clear of the lens
    // during the close-up, then ease back to its simulated position.
    const chase = smooth(1.02, 3.41, t)
    shell.position.x = T.MathUtils.lerp(this.start.x - d * 0.85, shell.position.x, chase)
    shell.position.z = T.MathUtils.lerp(this.start.z + d * 0.79, shell.position.z, chase)
    this.view.shadow.position.x = shell.position.x
    this.view.shadow.position.z = shell.position.z
    const point = this.origin.copy(this.start)
    const dest = this.target.clone().multiplyScalar(d).add(shell.position)
    point.lerp(dest, travel)
    point.y +=
      d * (Math.sin(travel * Math.PI) * 0.301 + Math.sin(clamp((t - 4.32) / 0.53, 0, 1) * Math.PI) * 0.036)
    point.x += d * Math.sin(travel * Math.PI) * 0.127
    this.hotel.position.copy(point).sub(shell.position).applyQuaternion(inv).divideScalar(d)
    this.hotel.quaternion.identity().slerp(this.targetQ, travel).premultiply(inv)
    const spin = Math.sin(Math.PI * travel) * 0.56
    this.hotel.rotateY(spin)
    this.hotel.scale.setScalar(T.MathUtils.lerp(340 / d, 0.329, travel))
    const portrait = clamp((0.91 - cam.aspect) * 2.6, 0, 1)
    const focus = point.clone()
    focus.y += 108 + 55 * travel
    focus.lerp(shell.position.clone().addScaledVector(up, d * 0.089), smooth(2.62, 5.48, t) * 0.947)
    const dist = T.MathUtils.lerp(368 - 38 * smooth(0, 1.42, t), 1.75 * d, reveal) * (1 + 0.39 * portrait)
    const angle =
      0.731 + 0.479 * smooth(0, 1.83, t) + 0.382 * Math.sin(reveal * Math.PI) - 0.097 * smooth(4.4, 6.4, t)
    const pitch =
      0.493 - 0.153 * smooth(0, 1.6, t) + 0.252 * Math.sin(reveal * Math.PI) - 0.169 * smooth(3, 5.7, t)
    cam.position.set(
      focus.x + dist * Math.cos(pitch) * Math.sin(angle),
      focus.y + dist * Math.sin(pitch),
      focus.z + dist * Math.cos(pitch) * Math.cos(angle),
    )
    cam.lookAt(focus)
    cam.near = 2 + d * 0.014 * reveal
    this.flecks.visible = t > 3.72
    if (this.flecks.visible) {
      for (let i = 0; i < this.flecks.children.length; i++) {
        const m = this.flecks.children[i]
        const f = Math.max(0, t - 3.84 - m.userData.delay)
        const r = m.userData.speed * f * d
        const s = clamp(f * 9, 0, 1) * (1 - smooth(1.4, 2.09, f)) * d * 0.009
        m.position.set(
          dest.x + Math.cos(i * 2.399) * r,
          dest.y + d * (m.userData.y * f - 0.31 * f * f),
          dest.z + Math.sin(i * 2.399) * r,
        )
        m.scale.set(s, s * 2, s * 0.71)
        m.rotation.z = i + f * 4
      }
    }
  }
  release() {
    this.hotel.userData.released = true
    this.hotel.position.copy(this.hotel.userData.finalPos)
    this.hotel.quaternion.copy(this.hotel.userData.finalRot)
    this.quay.removeFromParent()
    this.quay.geometry.dispose()
    for (const part of this.quay.children)
      if (part instanceof T.InstancedMesh) {
        part.dispose()
        part.geometry.dispose()
      }
    this.flecks.removeFromParent()
    const used = new Set<T.Material>()
    for (const c of this.flecks.children) if (c instanceof T.Mesh) used.add(c.material)
    for (const m of used) m.dispose()
    ;(this.flecks.children[0] as T.Mesh).geometry.dispose()
  }
}
