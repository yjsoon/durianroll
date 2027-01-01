/** Street-scale trees and park meadows. Spend geometry on the closest
 * rows and keep the same ground position across instanced passes. */
import { growInstances, uploadInstances } from './instance-storage'
import type { VisibleRows } from './visible-rows'
import * as T from 'three'
import type { Greenery } from './groves'
import { parkCanopy, parkForm, parkGrass } from './park-canopy'
import { rainforestTree } from './forest-canopy'
import { Art, mat, standIn } from './art'
import { smooth } from './geo'
import type { Item } from './items'

const ico = new T.IcosahedronGeometry(0.5)
const stalk = new T.CylinderGeometry(0.38, 0.55, 1, 5, 1, true)
const roadside = new Map<number, T.BufferGeometry>()
function tree(form: number) {
  if (form >= 10) return parkCanopy(form)
  if (form >= 5) return rainforestTree(form)
  let geo = roadside.get(form)
  if (!geo) roadside.set(form, (geo = buildTree(form)))
  return geo
}
export function* warmRoadside() {
  for (const form of [0, 1, 3, 4]) {
    if (roadside.has(form)) continue
    tree(form)
    yield
  }
}
function buildTree(form: number) {
  const a = new Art()
  const forest = form === 1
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
  const tint = forest ? 0x5b9e36 : 0x79b82d
  a.add(ico, tint, 0, h, 0, 2.14, forest ? 0.67 : 0.489, 2.04, 0.53)
  const count = forest ? 3 : 4
  for (let j = 0; j < count; j++) {
    const angle = (j * Math.PI * 2) / count + 0.47
    const x = Math.cos(angle),
      z = -Math.sin(angle)
    const top = h - 0.107 - (j % 2) * 0.035
    // Anchor the fork inside the trunk. The crown radius and trunk
    // height scale separately on the instance, so join in local space.
    const base = forest ? 0.31 : 0.38
    const run = 0.564
    a.add(
      stalk,
      wood,
      x * run * 0.5,
      (top + base) * 0.5,
      z * run * 0.5,
      0.087,
      Math.hypot(top - base, run),
      0.08,
      angle,
      -Math.atan2(run, top - base),
    )
    a.add(
      ico,
      j % 2 ? 0x438d34 : 0x68a63c,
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
    a.add(ico, 0x448839, 0.247, 0.131, -0.36, 1.31, 0.339, 1.46, 0.637)
    a.add(ico, 0x5c9931, -0.486, 0.081, 0.133, 1.26, 0.214, 1.13, -0.184)
  }
  return a.geo()
}
const hues = [0xffffff, 0xeef5d8, 0xd0faff, 0xfff5c2, 0xdaf3e8, 0xfbf4de].map((rgb) => new T.Color(rgb))
// Sunlit and shaded forest instances use identical geometry. Tint the
// darker ones per instance so the middle rain-tree tier fits the budget.
const shaded = hues.map((t) => t.clone().multiply(new T.Color(0xb8dfff)))
type Obstacle = { item: Item; m: T.InstancedMesh; slot: number }
function batch(geo: T.BufferGeometry, material: T.Material, count: number) {
  const m = new T.InstancedMesh(geo, material, count)
  m.count = 0
  m.frustumCulled = false
  m.instanceMatrix.setUsage(T.DynamicDrawUsage)
  return m
}
export class Woodland {
  meadow?: Greenery
  private models = new Map<number, T.InstancedMesh>()
  private shade = batch(
    new T.CircleGeometry(1, 8).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({ color: 0x143e2c, transparent: true, opacity: 0.26, depthWrite: false }),
    512,
  )
  private tmp = new T.Object3D()
  constructor(private scene: T.Scene) {
    scene.add(this.shade, standIn(mat, true))
  }
  begin() {
    this.shade.count = 0
    for (const m of this.models.values()) m.count = 0
  }
  // Soft verges need no gameplay items or camera obstacles. Both batches
  // reuse the same instancing and frustum selection as the tree crowns.
  grass(x: number, z: number, d: number) {
    if (!this.meadow || d >= 17) return
    const amount = 1 - smooth(9, 17, d)
    const reach = 74
    const ob = this.tmp
    for (let i = Math.floor((x - reach) / 256); i <= Math.floor((x + reach) / 256); i++) {
      for (let j = Math.floor((z - reach) / 256); j <= Math.floor((z + reach) / 256); j++) {
        const pts = this.meadow[i + '_' + j]
        if (!pts) continue
        for (let k = 0; k < pts.length; k += 2) {
          const u = i * 256 + pts[k],
            v = j * 256 + pts[k + 1]
          const gap = (u - x) ** 2 + (v - z) ** 2
          if (gap > reach ** 2) continue
          const seed = Math.abs(u * 179 + v * 223 + u * v * 3)
          const scale = amount * (1 - smooth(44 ** 2, reach ** 2, gap)) * (0.81 + (seed % 17) * 0.032)
          if (scale < 0.08) continue
          const flowers = (seed >> 3) % 7 < 2,
            key = flowers ? -2 : -1
          let mesh = this.models.get(key)
          if (!mesh) {
            mesh = batch(parkGrass(flowers), mat, 64)
            this.models.set(key, mesh)
            mesh.name = flowers ? 'Park wildflowers' : 'Park grass'
            this.scene.add(mesh)
          }
          if (mesh.count >= mesh.instanceMatrix.count) growInstances(mesh)
          ob.rotation.set(0, (seed % 157) * 0.04, 0)
          ob.position.set(u, -0.059, v)
          ob.scale.set(scale, scale, scale)
          ob.updateMatrix()
          mesh.setMatrixAt(mesh.count++, ob.matrix)
        }
      }
    }
  }
  draw(it: Item, distance: number, d: number, obstacles: Obstacle[]) {
    const [r, kind] = it.crown!
    const park = kind >= 10,
      dense = !park && kind >= 7,
      h = it.s
    const maxDistance = 268 + Math.min(100, d * 1.84)
    const fade = (1 - smooth(maxDistance - 91, maxDistance, distance)) * (1 - smooth(90, 150, d))
    if (fade < 0.045) return
    const seed = Math.abs(Math.round(it.x * 17 + it.z * 37))
    // Fly Around SG's verge and courtyard code 0 is a rain tree.
    // Share park geometry and keys up close. Distant roadside trees
    // still draw in a single mixed batch.
    const distant = distance > 92 + (seed % 49) + d * 0.8 || d > 65
    const form = park
      ? parkForm(kind, distance, d, seed)
      : kind === 9
        ? distance > 38 + (seed % 19) || d > 18
          ? 7
          : 5 + ((seed >> 2) % 2)
        : distant
          ? 4
          : kind === 0
            ? Math.min(20, parkForm(10, distance, d, seed))
            : kind === 6
              ? 3
              : dense
                ? 1
                : 0
    let mesh = this.models.get(form)
    if (!mesh) {
      const count = form === 4 || form === 30 ? 512 : park && form < 20 ? 32 : 128
      mesh = batch(tree(form), mat, count)
      this.models.set(form, mesh)
      mesh.name = (form >= 10 ? 'Park foliage ' : 'Roadside foliage ') + form
      this.scene.add(mesh)
    }
    if (mesh.count >= mesh.instanceMatrix.count) growInstances(mesh)
    const ob = this.tmp
    const radius = r * (dense ? 1.06 : 1)
    ob.position.set(it.x, -0.103, it.z)
    ob.rotation.set(0, it.yaw, 0)
    ob.scale.set(radius * fade, (h + 0.11) * fade, radius * fade)
    ob.updateMatrix()
    if (d < 60 && h > d * 0.37 && distance < 12 + d * 8 + h)
      obstacles.push({ item: it, m: mesh, slot: mesh.count })
    const colours = form === 1 && (seed >> 2) & 1 ? shaded : hues
    mesh.setColorAt(mesh.count, colours[seed % colours.length])
    mesh.setMatrixAt(mesh.count++, ob.matrix)
    if (this.shade.count >= this.shade.instanceMatrix.count) growInstances(this.shade)
    ob.position.set(it.x + 0.19 * radius, 0.026, it.z + 0.13 * radius)
    ob.scale.set(1.41 * radius * fade, 1, 1.19 * radius * fade)
    ob.updateMatrix()
    this.shade.setMatrixAt(this.shade.count++, ob.matrix)
  }
  finish(batch?: VisibleRows) {
    for (const m of [...this.models.values(), this.shade]) {
      batch?.record(m)
      m.visible = !!m.count
      uploadInstances(m)
    }
  }
}
