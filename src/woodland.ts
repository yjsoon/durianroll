/** Street-scale roadside trees. Spend geometry on the first rows the
 * player drives past. Beyond those, vary the tint and width of two simple
 * volumes. Both passes are instanced and share the same ground position. */
import type { VisibleRows } from './visible-rows'
import * as T from 'three'
import { rainforestTree } from './forest-canopy'
import { Art, mat } from './art'
import { smooth } from './geo'
import type { Item } from './items'

const ico = new T.IcosahedronGeometry(0.5)
const stalk = new T.CylinderGeometry(0.38, 0.55, 1, 5, 1, true)
function tree(form: number) {
  if (form >= 5) return rainforestTree(form)
  const a = new Art()
  const forest = form === 1 || form === 2
  const dark = form === 2
  if (form === 3) {
    // Arching palm fronds. The narrow base also matches the near collision radius.
    a.add(stalk, 0x946440, 0, 0.418, 0, 0.097, 0.847, 0.097)
    for (let i = 0; i < 7; i++) {
      const angle = i * 2.399,
        y = i % 2 === 0 ? 0.863 : 0.815
      const x = Math.cos(angle),
        z = -Math.sin(angle)
      a.add(
        ico,
        i % 2 ? 0x578d2d : 0x80b933,
        x * 0.42,
        y,
        z * 0.42,
        1.12,
        0.17,
        0.49,
        angle,
        i % 2 ? 0.045 : 0.205,
      )
      a.add(ico, 0x478a38, x * 0.963, y - 0.064, z * 0.963, 0.59, 0.116, 0.369, angle, -0.52)
    }
    return a.geo()
  }
  if (form === 4) {
    a.add(stalk, 0x684629, 0, 0.31, 0, 0.138, 0.636, 0.138)
    a.add(ico, 0x58a241, 0, 0.712, 0, 2.42, 0.6, 2.27)
    return a.geo()
  }
  const wood = 0x855135
  a.add(stalk, wood, 0, 0.299, 0, 0.138, 0.612, 0.129)
  const h = forest ? 0.649 : 0.744
  const tint = dark ? 0x409045 : forest ? 0x5b9e36 : 0x79b82d
  a.add(ico, tint, 0, h, 0, 2.14, forest ? 0.67 : 0.489, 2.04, 0.53)
  const count = forest ? 3 : 4
  for (let j = 0; j < count; j++) {
    const angle = (j * Math.PI * 2) / count + 0.47
    const x = Math.cos(angle),
      z = -Math.sin(angle)
    const top = h - 0.107 - (j % 2) * 0.035
    a.add(stalk, wood, x * 0.287, top * 0.76, z * 0.287, 0.087, 0.328, 0.08, angle, -0.34)
    a.add(
      ico,
      j % 2 ? (dark ? 0x256844 : 0x438d34) : dark ? 0x368954 : 0x68a63c,
      x * 0.643,
      top + 0.05,
      z * 0.643,
      1.115,
      forest ? 0.456 : 0.315,
      1.29,
      angle,
    )
  }
  if (forest) {
    // The lower vegetation ties together the forest floor at eye level.
    a.add(ico, dark ? 0x296337 : 0x448839, 0.247, 0.131, -0.36, 1.31, 0.339, 1.46, 0.637)
    a.add(ico, dark ? 0x428347 : 0x5c9931, -0.486, 0.081, 0.133, 1.26, 0.214, 1.13, -0.184)
  }
  return a.geo()
}
const hues = [0xffffff, 0xeef5d8, 0xd0faff, 0xfff5c2, 0xdaf3e8, 0xfbf4de].map((rgb) => new T.Color(rgb))
type Obstacle = { item: Item; m: T.InstancedMesh; slot: number }
function batch(geo: T.BufferGeometry, material: T.Material, count: number) {
  const m = new T.InstancedMesh(geo, material, count)
  m.count = 0
  m.frustumCulled = false
  m.instanceMatrix.setUsage(T.DynamicDrawUsage)
  return m
}
export class Woodland {
  private models = new Map<number, T.InstancedMesh>()
  private shade = batch(
    new T.CircleGeometry(1, 8).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({ color: 0x143e2c, transparent: true, opacity: 0.26, depthWrite: false }),
    2600,
  )
  private tmp = new T.Object3D()
  constructor(private scene: T.Scene) {
    scene.add(this.shade)
  }
  begin() {
    this.shade.count = 0
    for (const m of this.models.values()) m.count = 0
  }
  draw(it: Item, distance: number, d: number, obstacles: Obstacle[]) {
    const [r, kind] = it.crown!
    const dense = kind >= 7,
      h = it.s
    const maxDistance = 268 + Math.min(100, d * 1.84)
    const fade = (1 - smooth(maxDistance - 91, maxDistance, distance)) * (1 - smooth(90, 150, d))
    if (fade < 0.045) return
    const seed = Math.abs(Math.round(it.x * 17 + it.z * 37))
    const form =
      kind === 9
        ? distance > 38 + (seed % 19) || d > 18
          ? 7
          : 5 + ((seed >> 2) % 2)
        : distance > 92 + (seed % 49) + d * 0.8 || d > 65
          ? 4
          : kind === 6
            ? 3
            : dense
              ? 1 + ((seed >> 2) % 2)
              : 0
    let mesh = this.models.get(form)
    if (!mesh) {
      mesh = batch(tree(form), mat, form === 4 ? 2800 : 1100)
      this.models.set(form, mesh)
      mesh.name = 'Roadside foliage ' + form
      this.scene.add(mesh)
    }
    if (mesh.count >= mesh.instanceMatrix.count) return
    const ob = this.tmp
    const radius = r * (dense ? 1.06 : 1)
    ob.position.set(it.x, -0.103, it.z)
    ob.rotation.set(0, it.yaw, 0)
    ob.scale.set(radius * fade, (h + 0.11) * fade, radius * fade)
    ob.updateMatrix()
    if (d < 60 && h > d * 0.37 && distance < 12 + d * 8 + h)
      obstacles.push({ item: it, m: mesh, slot: mesh.count })
    mesh.setColorAt(mesh.count, hues[seed % hues.length])
    mesh.setMatrixAt(mesh.count++, ob.matrix)
    if (this.shade.count < this.shade.instanceMatrix.count) {
      ob.position.set(it.x + 0.19 * radius, 0.026, it.z + 0.13 * radius)
      ob.scale.set(1.41 * radius * fade, 1, 1.19 * radius * fade)
      ob.updateMatrix()
      this.shade.setMatrixAt(this.shade.count++, ob.matrix)
    }
  }
  finish(batch?: VisibleRows) {
    for (const m of [...this.models.values(), this.shade]) {
      batch?.record(m)
      m.visible = !!m.count
      if (m.visible)
        for (const a of [m.instanceMatrix, m.instanceColor])
          if (a) {
            a.clearUpdateRanges()
            a.addUpdateRange(0, a.itemSize * m.count)
            a.needsUpdate = true
          }
    }
  }
}
