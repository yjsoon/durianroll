import * as T from 'three'
import { Batch } from './landmarks'
import { stencil } from './stencil'
import { erpName, type Gantry } from './erp'
import type { Sightline } from './sightline'
import type { Game } from './game'

const aluminium = 0xe8edef,
  steel = 0x84939d,
  black = 0x172438,
  yellow = 0xffbf23
const models = new Map<number, T.BufferGeometry>()
const miniatures = new Map<number, T.BufferGeometry>()
// Two steel uprights, triangulated catwalk, transponders, a blue panel
// and a matrix display. "FREE" is a joke about durians, never a toll quote.
export function erpModel(gate?: Gantry, normal = true): T.BufferGeometry {
  const key = gate?.idx ?? -1,
    cache = normal ? miniatures : models
  const found = cache.get(key)
  if (found) return found
  const span = gate?.span ?? 15.2,
    half = span * 0.5,
    y = gate?.clearance ?? 6
  if (normal) {
    const s = 1 / (gate?.s ?? 16),
      geo = erpModel(gate, false).clone().scale(s, s, s)
    cache.set(key, geo)
    return geo
  }
  const b = new Batch()
  for (const x of [-half, half]) {
    b.box(x, 0, 0, 0.72, 0.56, 0.91, steel)
    b.box(x, 0.56, 0, 0.47, y + 0.57, 0.63, aluminium)
    for (let k = 0; k < 7; k++) b.box(x, 0.5 + 0.21 * k, 0, 0.49, 0.21, 0.67, k % 2 ? black : yellow)
    b.box(x, y - 0.32, 0, 0.72, 0.4, 1.2, steel)
    b.box(x, y + 1.12, 0, 0.42, 0.78, 0.48, steel)
    b.box(x, y + 1.9, 0, 0.32, 0.55, 0.32, aluminium)
  }
  const bays = Math.max(6, Math.round(span / 1.31))
  for (const side of [-1, 1]) {
    const z = 0.46 * side
    for (const v of [0, 1.08]) b.box(0, y + v, z, span + 0.6, 0.16, 0.16, aluminium)
    for (let j = 0; j < bays; j++) {
      const x = (j * span) / bays - half
      b.rod(
        [x, y + (j % 2 ? 0.07 : 1.16), z],
        [x + span / bays, y + (j % 2 ? 1.16 : 0.07), z],
        0.085,
        aluminium,
      )
    }
    b.box(0, y + 1.25, z, span + 0.46, 0.065, 0.078, steel)
    b.box(0, y + 1.64, z, span + 0.46, 0.06, 0.066, aluminium)
    for (let j = 0; j <= bays; j += 2)
      b.box((j * span) / bays - half, y + 1.15, z, 0.064, 0.54, 0.067, aluminium)
    const w = Math.min(span * 0.43, 3.56)
    b.box(-side * w * 0.52, y + 0.12, 0.606 * side, w, 1.64, 0.19, aluminium)
    b.box(-side * w * 0.52, y + 0.2, 0.713 * side, w - 0.16, 1.48, 0.047, 0x1154bf)
    stencil(
      b,
      'ERP',
      (u, v) => [side * (u - w * 0.52), y + 0.94 + v, 0.75 * side],
      w - 0.28,
      1.02,
      0xffffff,
      0.157,
    )
    b.box(side * w * 0.56, y + 0.16, 0.614 * side, w * 1.08, 1.55, 0.21, black)
    stencil(
      b,
      'FREE',
      (u, v) => [side * (u + w * 0.56), y + 0.97 + v, 0.73 * side],
      w - 0.06,
      0.74,
      yellow,
      0.127,
    )
    for (const x of [-0.5, 0, 0.5])
      b.box((x + 0.56) * w * side, y + 0.28, side * 0.727, 0.09, 0.09, 0.025, 0x37f794)
  }
  const lanes = Math.max(2, Math.round(span / 3.63))
  for (let j = 0; j < lanes; j++) {
    const x = ((j + 0.5) * span) / lanes - half
    b.box(x, y + 0.03, 0, 0.25, 0.15, 1.64, steel)
    b.box(x, y + 1.12, 0, 0.73, 0.1, 1.06, steel)
    for (const side of [-1, 1]) {
      b.box(x, y, side * 0.7, 0.49, 0.25, 0.31, aluminium)
      b.box(x, y + 0.045, side * 0.865, 0.28, 0.15, 0.04, black)
      b.box(x, y + 0.063, side * 0.896, 0.094, 0.094, 0.025, 0x6fbfdd)
    }
  }
  const geo = (b.build(erpName).children[0] as T.Mesh).geometry
  cache.set(key, geo)
  return geo
}

export class GantryView {
  root = new T.Group()
  private visible = new Map<number, T.Mesh>()
  private material = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })
  constructor(scene: T.Scene) {
    scene.add(this.root)
  }
  update(g: Game, floor: (x: number, z: number) => number) {
    this.root.visible = !g.indoors && !g.tunnel && !g.sea && g.visual < 750
    if (!this.root.visible) return
    for (const m of this.visible.values()) m.visible = false
    for (const o of g.gantries) {
      if (g.taken.has(o.id) || Math.hypot(o.x - g.x, o.z - g.z) > Math.max(235, g.visual * 4.5) + o.r)
        continue
      let mesh = this.visible.get(o.idx)
      if (!mesh) {
        mesh = new T.Mesh(erpModel(o, false), this.material)
        mesh.castShadow = mesh.receiveShadow = true
        mesh.rotation.y = o.yaw
        this.visible.set(o.idx, mesh)
        this.root.add(mesh)
      }
      mesh.position.set(o.x, floor(o.x, o.z) + 0.04, o.z)
      mesh.visible = true
    }
  }
  cover(s: Sightline) {
    if (this.root.visible) for (const m of this.visible.values()) if (m.visible) s.use(m)
  }
}
