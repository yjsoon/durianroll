import * as T from 'three'
import { floorAt } from './actors'
import { canTake, type Game } from './game'
import { clamp } from './geo'

// A short, intermittent glint over eligible food. Star points are geometry
// oriented to the camera. The floor, model and pickup radius never move.
export class Gleam {
  mesh: T.InstancedMesh
  dummy = new T.Object3D()
  constructor() {
    const points: number[] = []
    for (let i = 0; i < 8; i++) {
      points.push(0, 0, 0)
      for (let k = i; k <= i + 1; k++) {
        const a = (k * Math.PI) / 4,
          r = k % 2 ? 0.205 : 1
        points.push(Math.cos(a) * r * 0.77, Math.sin(a) * r, 0)
      }
    }
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(points, 3))
    geo.computeVertexNormals()
    this.mesh = new T.InstancedMesh(geo, new T.MeshBasicMaterial({ color: 0xfffaab, side: T.DoubleSide }), 36)
    this.mesh.frustumCulled = false
    this.mesh.count = 0
  }
  update(g: Game, cam: T.Camera, t: number) {
    const m = this.mesh,
      ob = this.dummy
    m.count = 0
    const target = g.second.target
    if (target && Number.isFinite(g.second.ready) && g.eligible(target)) {
      const y = floorAt(target) + (target.height ?? target.s) + (target.lift ?? 0)
      const width = Math.min(target.s, g.visual * 0.38)
      for (let k = 0; k < 5; k++) {
        const a = t * 3.6 + k * Math.PI * 0.4
        ob.position.set(
          target.x + width * 0.67 * Math.cos(a),
          y + width * (0.29 + 0.14 * Math.sin(1.7 * a)),
          target.z + width * 0.67 * Math.sin(a),
        )
        ob.scale.setScalar(width * (0.24 + 0.09 * Math.sin(t * 9 + k)))
        ob.quaternion.copy(cam.quaternion)
        ob.rotateZ(a * 0.25)
        ob.updateMatrix()
        m.setMatrixAt(m.count++, ob.matrix)
      }
    }
    m.visible = g.d < 4.75 || m.count > 0
    if (g.d >= 4.75) {
      if (m.visible) m.instanceMatrix.needsUpdate = true
      return
    }
    let i = 0
    for (const it of g.items) {
      if (m.count >= 36) break
      i++
      if (
        it.k < 0 ||
        it.motion ||
        it.lift ||
        it.s > 0.6 ||
        it.s < 0.082 ||
        !!it.indoor !== g.indoors ||
        !canTake(g.d, it.s) ||
        g.taken.has(it.id)
      )
        continue
      const distance = Math.hypot(it.x - g.x, it.z - g.z)
      if (distance > Math.min(7.7, g.d * 6.6)) continue
      if (it.k === 58) {
        // A little crown of sparks marks the one special cup.
        for (let j = 0; j < 4 && m.count < 36; j++) {
          const angle = t * 3 + j * Math.PI * 0.5
          ob.position.set(
            it.x + Math.sin(angle) * 0.12,
            floorAt(it) + 0.17 + 0.071 * Math.sin(angle * 2 + t * 3),
            it.z + Math.cos(angle) * 0.12,
          )
          ob.scale.setScalar(0.041 + 0.012 * Math.cos(angle * 3))
          ob.quaternion.copy(cam.quaternion)
          ob.rotateZ(angle * 0.69)
          ob.updateMatrix()
          m.setMatrixAt(m.count++, ob.matrix)
        }
        continue
      }
      const phase = (t * 0.69 + i * 0.3839) % 1
      if (phase > 0.462) continue
      const f = Math.sin((phase / 0.462) * Math.PI)
      const size = clamp(it.s * 0.296, 0.029, 0.072) * f
      ob.position.set(it.x + 0.24 * it.s, floorAt(it) + it.s * (1.2 + 0.33 * phase), it.z)
      ob.scale.setScalar(size)
      ob.quaternion.copy(cam.quaternion)
      ob.rotateZ(phase * 1.34 - 0.29)
      ob.updateMatrix()
      m.setMatrixAt(m.count++, ob.matrix)
    }
    m.instanceMatrix.needsUpdate = true
    m.visible = m.count > 0
  }
}
