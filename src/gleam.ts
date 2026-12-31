import * as T from 'three'
import { floorAt } from './actors'
import { canTake, type Game } from './game'
import { clamp } from './geo'
import type { Item } from './items'
import { firstGlint, firstGlintSize } from './swarm/first-glints'

const firstGap = 0.075

// Star points are geometry oriented to the camera. The floor, model and
// pickup radius never move.
export class Gleam {
  mesh: T.InstancedMesh
  dummy = new T.Object3D()
  private projection = new T.Matrix4()
  private frustum = new T.Frustum()
  private viewPoint = new T.Vector3()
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
    let first: Item | undefined
    if (g.count < 5) {
      cam.updateWorldMatrix(true, false)
      this.frustum.setFromProjectionMatrix(this.projection.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse))
      first = firstGlint(g, (it) => {
        const floor = floorAt(it), height = it.height ?? it.s
        return (
          this.frustum.containsPoint(ob.position.set(it.x, floor + height * 0.5, it.z)) &&
          this.frustum.containsPoint(ob.position.set(it.x, floor + height + firstGap, it.z))
        )
      })
    }
    let i = 0,
      trails = 0
    for (const it of g.items) {
      if (m.count >= 36) break
      i++
      if (it === first) {
        ob.position.set(it.x, floorAt(it) + (it.height ?? it.s) + firstGap, it.z)
        const depth = -this.viewPoint.copy(ob.position).applyMatrix4(cam.matrixWorldInverse).z
        // Limit the star's full height to 3% of the viewport even up close.
        const maxRadius = (0.03 * depth) / cam.projectionMatrix.elements[5]
        ob.scale.setScalar(firstGlintSize(it.s, t, g.steady, maxRadius))
        ob.quaternion.copy(cam.quaternion)
        ob.updateMatrix()
        m.setMatrixAt(m.count++, ob.matrix)
        continue
      }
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
      const trail = it.pavingY !== undefined
      // A few low glints just ahead of the husk, far less persistent
      // than the crown or a collection target. Do not spark all 6 items.
      if (trail && trails >= 4) continue
      const limit = trail ? Math.min(9, 5 + 2.3 * g.d) : Math.min(7.7, g.d * 6.6)
      if ((it.x - g.x) ** 2 + (it.z - g.z) ** 2 > limit * limit) continue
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
      // Stable phase even as the tile refreshes or the player turns.
      const phase = (t * 0.69 + (trail ? Math.abs(it.x * 0.41 + it.z * 0.79) : i * 0.3839)) % 1
      const duration = trail ? 0.263 : 0.462
      if (phase > duration) continue
      if (trail) trails++
      const f = Math.sin((phase / duration) * Math.PI)
      const size = (trail ? clamp(it.s * 0.321, 0.036, 0.066) : clamp(it.s * 0.296, 0.029, 0.072)) * f
      const top = trail ? (it.height ?? it.s) + 0.068 + 0.12 * phase : it.s * (1.2 + 0.33 * phase)
      ob.position.set(it.x + 0.24 * it.s, floorAt(it) + top, it.z)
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
