import * as T from 'three'
import type { Grounding } from './grounding'
import { hallFloor, heading } from './market'

const sn = Math.sin(heading),
  cs = Math.cos(heading)
const axis = new T.Vector3()
const up = new T.Vector3()
const inverse = new T.Matrix4()

// The handful of moving objects keep their own transforms. A normal
// attachment has one local box and one immutable set of mesh vertices.
// Read the original geometry, including when the GPU draws a batch.
interface Part {
  matrix: T.Matrix4
  node: T.Mesh
  box: T.Box3
  points: T.BufferAttribute
}
const shapes = new WeakMap<T.Object3D, Part[]>()
export function parts(root: T.Object3D) {
  let entries = shapes.get(root)
  if (entries) return entries
  const result: Part[] = []
  root.traverseVisible((node) => {
    if (!(node instanceof T.Mesh) || node instanceof T.InstancedMesh) return
    const g: T.BufferGeometry = node.geometry
    const points = g.attributes.position
    if (!points?.count || points.itemSize !== 3 || points instanceof T.InterleavedBufferAttribute) return
    if (!g.boundingBox) g.computeBoundingBox()
    const matrix = new T.Matrix4()
    for (let n: T.Object3D | null = node; n && n !== root; n = n.parent) {
      if (n.matrixAutoUpdate) n.updateMatrix()
      matrix.premultiply(n.matrix)
    }
    result.push({ matrix, node, points, box: g.boundingBox! })
  })
  shapes.set(root, result)
  return result
}

const parent = new T.Matrix4(),
  combined = new T.Matrix4()
/** Largest penetration in world metres. Test the OBB first, then the
 * real vertices, projecting the ground plane into each model's space.
 * Includes the matrix squash that the player sees at contact. */
function support(root: T.Object3D, shell: T.Group, ground: Grounding, limit: number) {
  if (!root.visible || !root.scale.x) return limit
  if (root.matrixAutoUpdate) root.updateMatrix()
  parent.multiplyMatrices(shell.matrix, root.matrix)
  const ramp = ground.ramp
  for (const part of parts(root)) {
    if (!part.node.visible) continue
    // A rider changes pose without moving its root on the shell.
    if (root.userData.rider && part.points !== part.node.geometry.attributes.position) {
      const g = part.node.geometry
      part.points = g.attributes.position as T.BufferAttribute
      if (!g.boundingBox) g.computeBoundingBox()
      part.box = g.boundingBox!
    }
    const m = combined.multiplyMatrices(parent, part.matrix).elements
    const { min, max } = part.box
    const x = m[12] - shell.position.x,
      z = m[14] - shell.position.z
    const floor = ground.floor + ground.slopeX * x + ground.slopeZ * z - m[13]
    const a = ground.slopeX * m[0] + ground.slopeZ * m[2] - m[1],
      b = ground.slopeX * m[4] + ground.slopeZ * m[6] - m[5],
      c = ground.slopeX * m[8] + ground.slopeZ * m[10] - m[9]
    const high =
      floor + a * (a > 0 ? max.x : min.x) + b * (b > 0 ? max.y : min.y) + c * (c > 0 ? max.z : min.z)
    const v = part.points.array
    if (ramp) {
      const distance = ground.hallU + x * sn - z * cs
      const rx = m[0] * sn - m[2] * cs,
        ry = m[4] * sn - m[6] * cs,
        rz = m[8] * sn - m[10] * cs
      const low =
        distance +
        rx * (rx < 0 ? max.x : min.x) +
        ry * (ry < 0 ? max.y : min.y) +
        rz * (rz < 0 ? max.z : min.z)
      const arch = hallFloor(ground.hallU)
      if (high + hallFloor(low) - arch + 0.031 <= limit) continue
      for (let j = 0; j < v.length; j += 3) {
        const u = distance + rx * v[j] + ry * v[j + 1] + rz * v[j + 2]
        const y = hallFloor(u) - arch + (u > 35 && u < 46 ? 0.031 : 0)
        limit = Math.max(limit, floor + y + a * v[j] + b * v[j + 1] + c * v[j + 2])
      }
    } else if (high > limit + 1e-8) {
      for (let j = 0; j < v.length; j += 3) {
        const below = floor + a * v[j] + b * v[j + 1] + c * v[j + 2]
        if (below > limit) limit = below
      }
    }
  }
  return limit
}

export class LoadContact {
  // The distance from the axis to the contact plane is also the rolling
  // radius. Use a ratio so a change of scale cannot reverse a spin.
  radius = 0.5
  lift = 0
  speed = 0
  private husk: T.Object3D | undefined
  private face: T.Object3D | undefined
  constructor(private shell: T.Group) {
    this.husk = shell.getObjectByName('husk')
    this.face = shell.getObjectByName('custard')
  }
  turn(dx: number, dz: number, d: number) {
    const l = Math.hypot(dx, dz)
    if (l > 0) {
      this.shell.rotateOnWorldAxis(axis.set(dz / l, 0, -dx / l), l / (d * this.radius))
      this.shell.quaternion.normalize()
    }
  }
  reset() {
    this.radius = 0.5
    this.lift = this.speed = 0
  }
  place(ground: Grounding, list: T.Object3D[], d: number, dt: number, wet: boolean) {
    if (wet) {
      this.reset()
      return
    }
    const shell = this.shell
    if (shell.matrixAutoUpdate) shell.updateMatrix()
    let penetration = 0
    // Teeth and stalk rotate too. Never leave the exposed face or the
    // end of the stem underground during an empty half-turn.
    const coat = this.husk
    if (coat) penetration = support(coat, shell, ground, penetration)
    for (const node of this.face?.children ?? [])
      if (node.visible) penetration = support(node, shell, ground, penetration)
    for (const piece of list) {
      if (piece.userData.flying) continue
      penetration = support(piece, shell, ground, penetration)
    }
    const required = Math.max(0, penetration / d)
    // Contact has a hard lower bound. Follow the trailing edge under
    // gravity instead of snapping downward when a long object clears.
    if (required >= this.lift || (dt <= 0 && !this.lift)) {
      this.lift = required
      this.speed = 0
    } else if (dt > 0) {
      this.speed = Math.min(this.speed + dt * 16, 3.8)
      this.lift = Math.max(required, this.lift - dt * this.speed)
      if (this.lift === required) this.speed = 0
    }
    this.radius = 0.5 + required
    shell.position.y += this.lift * d
    shell.matrix.setPosition(shell.position)
    shell.matrixWorldNeedsUpdate = true
    // An incoming piece is still free. It can glance off the floor
    // without jacking up the entire fruit before it settles.
    if (list.length) {
      let prepared = false
      for (const obj of list) {
        if (!obj.userData.flying) continue
        const offset = support(obj, shell, ground, 0)
        if (offset <= 0) continue
        if (!prepared) {
          inverse.copy(shell.matrix).invert()
          const q = inverse.elements
          up.set(q[4], q[5], q[6])
          prepared = true
        }
        obj.position.addScaledVector(up, offset)
      }
    }
    ground.shadow.material.opacity *= Math.max(0.57, 1 - 0.91 * this.lift)
  }
}
