import * as T from 'three'
import { Art, mat } from './art'
import { smooth } from './geo'
import type { Game } from './game'
import type { ForestData } from './forest'

// Common Grass Yellow butterflies above wild ixora. One instanced
// draw for the whole flight, only alive close to a flowering verge.
function wings() {
  const a = new Art()
  const tint = new T.Color()
  // Wing vertices lie on y = |x|. Varying the horizontal and vertical
  // scales folds the two wings together about the thorax.
  for (const side of [-1, 1]) {
    const first = a.p.length / 3
    const shape = [
      [0, 0],
      [0.078, -0.054],
      [0.088, -0.029],
      [0.066, 0.005],
      [0.06, 0.034],
      [0.031, 0.052],
      [0, 0.036],
    ]
    for (const [x, z] of shape) {
      for (const outer of [0, 1]) {
        const u = x * (outer ? 1 : 0.81),
          v = z * (outer ? 1 : 0.86)
        a.p.push(u * side, u, v)
        a.n.push(-side * 0.7071, 0.7071, 0)
        tint.set(outer ? 0x3d3029 : 0xffea19)
        a.c.push(tint.r, tint.g, tint.b)
      }
    }
    for (let j = first + 2; j < first + 12; j += 2) {
      if (side === 1) a.i.push(first, j + 2, j, j, j + 2, j + 1, j + 1, j + 2, j + 3)
      else a.i.push(first, j, j + 2, j, j + 1, j + 2, j + 1, j + 3, j + 2)
    }
  }
  a.box(0x4e311b, 0, 0, 0, 0.013, 0.016, 0.072)
  return a.geo()
}
type Patch = { x: number; z: number; seed: number }

export class Pollinators {
  private mesh = new T.InstancedMesh(wings(), mat, 28)
  private pose = new T.Object3D()
  private patches = new Map<string, Patch[]>()
  private visible: Patch[] = []
  private lastX = Infinity
  private lastZ = Infinity
  constructor(root: T.Group) {
    this.mesh.name = 'Common Grass Yellow'
    this.mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    this.mesh.frustumCulled = false
    this.mesh.visible = false
    root.add(this.mesh)
  }
  add(key: string, rows: NonNullable<ForestData['blooms']>) {
    const [west, north] = key.split('_').map((n) => Number(n) * 2048)
    this.patches.set(
      key,
      rows.map(([u, v]) => ({
        x: west + u * 0.1,
        z: north + v * 0.1,
        seed: Math.abs((u * 7 + v * 13) % 283),
      })),
    )
    this.lastX = Infinity
  }
  remove(key: string) {
    if (this.patches.delete(key)) this.lastX = Infinity
  }
  update(g: Game) {
    const mesh = this.mesh
    mesh.visible = false
    if (g.d > 9 || !this.patches.size) return
    const { x, z, streetTime: t } = g
    if (Math.abs(x - this.lastX) > 6 || Math.abs(z - this.lastZ) > 6) {
      this.lastX = x
      this.lastZ = z
      this.visible.length = 0
      for (const entries of this.patches.values())
        for (const p of entries) {
          if (Math.abs(x - p.x) < 35 && Math.abs(z - p.z) < 35) this.visible.push(p)
        }
    }
    let count = 0
    for (const p of this.visible) {
      const gap = Math.hypot(x - p.x, z - p.z)
      if (gap > 28) continue
      // The nearest group lifts and fans out as the player approaches.
      const lift = 1 - smooth(g.d * 0.5 + 1.15, g.d * 0.5 + 5.7, gap)
      const size = 1.48 * (1 - smooth(19, 28, gap)) * (1 - smooth(6, 9, g.d))
      for (let j = 0; j < 2 + (p.seed % 2) && count < mesh.instanceMatrix.count; j++) {
        const phase = p.seed + j * 2.4
        const theta = t * (1.28 + 0.2 * j) + phase
        const dx = Math.cos(theta),
          dz = Math.sin(theta * 1.84 + phase)
        const drift = 0.71 + lift * 1.58
        const y =
          0.97 + lift * (1.52 + j * 0.47) + 0.246 * Math.cos(theta * 2.41) + 0.123 * Math.sin(6.57 * theta)
        const flap = 0.68 + 0.59 * Math.sin(t * (32.7 + j * 4.27) + phase)
        const a = this.pose
        a.position.set(p.x + dx * drift, y, p.z + dz * drift)
        a.rotation.set(
          0.17 * Math.sin(theta * 2.77),
          Math.atan2(Math.sin(theta), -1.84 * Math.cos(theta * 1.84 + phase)),
          0.32 * dx,
          'YXZ',
        )
        a.scale.set(size * Math.cos(flap), size * Math.sin(flap), size)
        a.updateMatrix()
        mesh.setMatrixAt(count++, a.matrix)
      }
    }
    mesh.count = count
    mesh.visible = count > 0
    if (count) mesh.instanceMatrix.needsUpdate = true
  }
}
