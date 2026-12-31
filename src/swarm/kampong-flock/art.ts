import * as T from 'three'
import { Art, mat } from '../../art'
import type { KampongFlock } from './flock'

const ochre = 0xde8738, straw = 0xffca58, cream = 0xffe39a, mahogany = 0x98452e
const bill = new T.ConeGeometry(0.5, 1, 5)
const oval = new T.SphereGeometry(0.5, 8, 5)
const detail = new T.SphereGeometry(0.5, 6, 4)

function body(chick: boolean) {
  const a = new Art()
  a.add(oval, chick ? straw : mahogany, 0, 0.32, -0.04, chick ? 0.35 : 0.39, 0.36, 0.54)
  a.add(oval, chick ? cream : 0xde8c47, 0, 0.31, 0.123, 0.31, 0.30, 0.28)
  if (!chick) {
    for (let i = -1; i <= 1; i++) {
      a.add(detail, i ? 0x743e34 : 0x512f33, i * 0.057, 0.41, -0.271,
        0.12, 0.11, 0.32, i * 0.21, 0, 0.56)
    }
  }
  for (const s of [-1, 1]) {
    a.add(detail, chick ? 0xf4ad44 : 0xb8663c, s * 0.151, 0.326, -0.047, 0.137, 0.192, 0.35, s * -0.15, 0, 0.16)
    if (!chick) a.add(detail, 0xedaa68, s * 0.195, 0.34, -0.027, 0.049, 0.108, 0.234, 0, 0, 0.17)
  }
  return a.geo()
}

function head(chick: boolean) {
  const a = new Art()
  a.add(detail, chick ? straw : 0xd37b42, 0, 0.09, 0.079, 0.247, 0.28, 0.255, 0, 0, 0.37)
  a.add(oval, chick ? cream : 0xc8793b, 0, 0.197, 0.143, chick ? 0.289 : 0.224, chick ? 0.24 : 0.196, 0.241)
  a.add(bill, chick ? 0xeb863a : 0xebaa54, 0, 0.169, 0.271, chick ? 0.117 : 0.095, 0.116, 0.071, 0, 0, Math.PI / 2)
  for (const s of [-1, 1]) {
    const e = s * (chick ? 0.126 : 0.098)
    a.add(detail, 0x3a2825, e, 0.211, 0.189, 0.047, 0.062, 0.059)
    a.add(detail, 0xfff8db, e + s * 0.018, 0.222, 0.204, 0.019)
    if (!chick) a.add(detail, 0xcf4a40, s * 0.032, 0.118, 0.214, 0.08, 0.101, 0.062)
  }
  if (!chick) {
    a.add(detail, 0xda4b43, 0, 0.292, 0.127, 0.069, 0.088, 0.188)
    a.add(detail, 0xee624d, 0, 0.314, 0.176, 0.065, 0.081, 0.079)
    a.add(detail, 0xe45042, 0, 0.318, 0.117, 0.052, 0.092, 0.07)
  }
  return a.geo()
}

function foot() {
  const a = new Art()
  a.box(ochre, 0, 0.091, 0, 0.036, 0.17, 0.041, 0, 0, 0.17)
  for (let i = -1; i <= 1; i++) a.box(ochre, i * 0.025, 0.02, 0.038, 0.024, 0.025, 0.094, i * 0.43)
  return a.geo()
}

export class FlockArt {
  private batches?: T.InstancedMesh[]
  private pose = new T.Object3D()

  draw(flock: KampongFlock, scene: T.Scene, floor: (x: number, z: number) => number) {
    if (!flock.active.length) {
      for (const mesh of this.batches ?? []) mesh.visible = false
      return
    }
    if (!this.batches) {
      const shade = new T.MeshBasicMaterial({ color: 0x4a4431, opacity: 0.23, transparent: true, depthWrite: false })
      const disk = new T.CircleGeometry(0.5, 10).rotateX(-Math.PI / 2)
      this.batches = [body(false), head(false), body(true), head(true), foot(), disk].map((geo, i) => {
        const mesh = new T.InstancedMesh(geo, i === 5 ? shade : mat, [2, 2, 7, 7, 18, 9][i])
        mesh.name = 'Kampong flock'
        mesh.frustumCulled = false // Only the two small, nearby patches can submit.
        mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
        scene.add(mesh)
        return mesh
      })
    }
    const [henBody, henHead, chickBody, chickHead, legs, shades] = this.batches
    const o = this.pose
    for (const mesh of this.batches) mesh.count = 0
    for (const { birds } of flock.active) {
      for (let i = 0; i < birds.length; i++) {
        const b = birds[i], scale = i ? 0.53 + (i % 3) * 0.025 : 1
        const y = floor(b.x, b.z) + 0.014
        const pace = Math.min(1, Math.hypot(b.vx, b.vz) * 1.85)
        const bob = Math.abs(Math.sin(b.gait)) * pace * 0.046
        const body = i ? chickBody : henBody, head = i ? chickHead : henHead
        const c = Math.cos(b.yaw), s = Math.sin(b.yaw)

        o.scale.setScalar(scale)
        o.rotation.set(b.peck * 0.07, b.yaw, 0.07 * Math.sin(b.gait) * pace, 'YXZ')
        o.position.set(b.x, y + bob * scale, b.z)
        o.updateMatrix()
        body.setMatrixAt(body.count++, o.matrix)
        o.rotation.set(b.peck * 1.38 + Math.sin(b.gait * 2) * pace * 0.09, b.yaw, 0, 'YXZ')
        o.position.set(b.x + s * 0.08 * scale, y + (0.34 + bob - b.peck * 0.01) * scale, b.z + c * 0.08 * scale)
        o.updateMatrix()
        head.setMatrixAt(head.count++, o.matrix)
        for (const side of [-1, 1]) {
          const leg = Math.sin(b.gait) * side
          const swing = leg * pace * 0.116
          o.rotation.set(leg * pace * 0.28, b.yaw, 0, 'YXZ')
          o.position.set(b.x + (side * c * 0.10 + s * swing) * scale,
            y + Math.max(0, Math.cos(b.gait) * side) * pace * 0.075 * scale,
            b.z + (-side * s * 0.10 + c * swing) * scale)
          o.updateMatrix()
          legs.setMatrixAt(legs.count++, o.matrix)
        }
        o.rotation.set(0, b.yaw, 0, 'YXZ')
        o.scale.set(scale * 0.52, 1, scale * 0.69)
        o.position.set(b.x, y - 0.006, b.z)
        o.updateMatrix()
        shades.setMatrixAt(shades.count++, o.matrix)
      }
    }
    for (const mesh of this.batches) {
      mesh.visible = mesh.count > 0
      mesh.instanceMatrix.needsUpdate = mesh.visible
    }
  }
}
