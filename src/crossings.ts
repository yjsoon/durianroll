import * as T from 'three'
import { Art, cream, white, ink, standIn } from './art'
import { featuredSpan, distantSpan } from './bridge-art'
import { Batch } from './landmarks'
import { stencil } from './stencil'
import { schoolBand, timerModel, walkCountdown, WalkSignals, zebraModel } from './walk-signals'
import { beacon, crossing, lampState, overhead, overpasses, signal, type Overpass } from './wayfinding'
import type { Item } from './items'
import type { Game } from './game'
import type { Sightline } from './sightline'

const casing = 0x27303d,
  grey = 0x50616a
const lens = [0xff4023, 0xffbf1a, 0x29ed91]
export const streetSpecs = [
  ['Traffic light', 3.85, 'Green means go!'],
  ['Crossing signal', 2.84, 'Press for green man.'],
  ['Overhead bridge', 39, 'No need to climb!'],
] as const

export function poleModel(k: number, lit: boolean, timer = false, school = false, coarse = false) {
  if (k === beacon) return zebraModel(lit, coarse, school)
  const ped = k === crossing,
    h = ped ? 2.84 : 3.85,
    a = new Art()
  a.cyl(grey, 0, h * 0.5, 0, 0.114, h)
  if (coarse) {
    a.box(casing, 0, ped ? 2.428 : 3.191, 0.215, 0.54, ped ? 0.831 : 1.277, 0.263)
    const geo = a.geo()
    return geo.scale(1 / h, 1 / h, 1 / h)
  }
  if (timer && ped) timerModel(a)
  if (school) schoolBand(a, ped ? 2.465 : 2.95)
  a.cyl(0x263943, 0, 0.22, 0, 0.238, 0.44)
  a.cyl(0xf9eaac, 0, 0.51, 0, 0.12, 0.14)
  a.cyl(0x1d2e38, 0, 0.67, 0, 0.12, 0.18)
  a.box(ink, 0, 1.06, 0.102, 0.175, 0.256, 0.174)
  a.box(0xffc43d, 0, 1.06, 0.194, 0.142, 0.19, 0.044)
  a.cyl(0x213c42, 0, 1.06, 0.23, 0.092, 0.038, 0.092, Math.PI / 2)
  const bottom = ped ? 2.025 : 2.56
  a.box(cream, 0, (bottom + h) * 0.5, 0.133, ped ? 0.537 : 0.58, h - bottom, 0.116)
  a.box(casing, 0, (bottom + h) * 0.5, 0.206, ped ? 0.486 : 0.53, h - bottom - 0.058, 0.105)
  for (let i = 0; i < 3; i++) {
    if (ped && i === 1) continue
    const y = lensY(ped, i)
    a.cyl(0x101c25, 0, y, 0.3, 0.322, 0.15, 0.322, Math.PI / 2)
    a.cyl(
      lit && i === 2 ? lens[i] : [0x682122, 0x5d4425, 0x1a443f][i],
      0,
      y,
      0.379,
      0.262,
      0.022,
      0.262,
      Math.PI / 2,
    )
    a.box(casing, 0, y + 0.158, 0.36, 0.338, 0.03, 0.226)
  }
  const geo = a.geo()
  geo.scale(1 / h, 1 / h, 1 / h)
  return geo
}
const lensY = (ped: boolean, i: number) => (ped ? 2.616 - i * 0.18 : 3.59 - i * 0.39)

// The body and the coloured lens are separate so all moving lights share
// a single instanced draw, including the portable Canvas renderer.
export class Lamps {
  hidden = new Set<string>()
  private walk: WalkSignals
  private mesh = new T.InstancedMesh(
    new T.CircleGeometry(0.131, 12),
    new T.MeshBasicMaterial({ side: T.DoubleSide }),
    720,
  )
  private ob = new T.Object3D()
  private color = new T.Color()
  constructor(scene: T.Scene) {
    this.walk = new WalkSignals(scene)
    this.mesh.count = 0
    this.mesh.frustumCulled = false
    this.mesh.setColorAt(0, this.color) // Its shader depends on having colours.
    scene.add(this.mesh)
  }
  update(g: Game) {
    const mesh = this.mesh,
      ob = this.ob
    mesh.count = 0
    this.walk.begin()
    if (!g.indoors && g.d < 63 && !g.won) {
      for (const p of g.items) {
        if (
          (p.k !== signal && p.k !== crossing && p.k !== beacon) ||
          g.taken.has(p.id) ||
          this.hidden.has(p.id)
        )
          continue
        const gap = Math.hypot(p.x - g.x, p.z - g.z)
        if (gap > 142) continue
        const ped = p.k === crossing
        const state = lampState(p.yaw, g.streetTime, ped)
        if (p.k !== signal) {
          this.walk.show(p, g, state, g.streetTime, gap)
          if (p.k === beacon || (gap <= 39 && g.d <= 13)) continue
          if (state === 0 && walkCountdown(p.yaw, g.streetTime)) continue
        }
        ob.position.set(
          p.x + Math.sin(p.yaw) * 0.397,
          lensY(ped, state) + 0.039,
          p.z + Math.cos(p.yaw) * 0.397,
        )
        ob.rotation.set(0, p.yaw, 0)
        ob.updateMatrix()
        mesh.setColorAt(mesh.count, this.color.setHex(lens[state]))
        mesh.setMatrixAt(mesh.count++, ob.matrix)
        if (mesh.count >= 720) break
      }
    }
    this.walk.end()
    mesh.visible = !!mesh.count
    if (mesh.count) {
      mesh.instanceMatrix.needsUpdate = true
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    }
  }
}
const bridgeCache = new Map<number, T.BufferGeometry>()
const blossom = [0xde347c, 0xe23273, 0xf45b43, 0xd65eaa],
  petal = [0xff91bc, 0xff7ca9, 0xff8969, 0xffb5e1]
// Bougainvillea troughs hang outside the railings of Singapore's overhead
// bridges. The run parts at mid-span wherever the height limit is posted.
function planters(
  b: Batch,
  a: T.Vector2,
  u: T.Vector2,
  out: number,
  top: number,
  seed: number,
  from: number,
  far: boolean,
) {
  const length = a.distanceTo(u),
    dx = (u.x - a.x) / length,
    dz = (u.y - a.y) / length,
    nx = dz * out,
    nz = -dx * out,
    yaw = Math.atan2(dz, dx),
    run = length / 2 - from - 0.3,
    tone = seed % 4
  for (const s of [-1, 1]) {
    const point = (r: number, d: number, y: number): [number, number, number] => [
      (a.x + u.x) / 2 + dx * r * s + nx * d,
      top + y,
      (a.y + u.y) / 2 + dz * r * s + nz * d,
    ]
    if (far) {
      b.quad(
        point(from, 0.6, -0.05),
        point(from + run, 0.6, -0.05),
        point(from + run, 0.6, 0.5),
        point(from, 0.6, 0.5),
        0x489150,
      )
      b.quad(
        point(from, 0.62, 0.5),
        point(from + run, 0.62, 0.5),
        point(from + run, 0.62, 0.86),
        point(from, 0.62, 0.86),
        blossom[tone],
      )
      continue
    }
    const [x, y, z] = point(from + run / 2, 0.33, -0.05)
    b.box(x, y, z, run, 0.36, 0.5, 0xa89583, yaw)
    b.box(x, y + 0.36, z, run + 0.06, 0.07, 0.56, 0xe6daca, yaw)
    const n = Math.max(1, Math.round(run / 2.3)),
      w = run / n
    for (let k = 0; k < n; k++) {
      const r = from + (k + 0.5) * w,
        t = Math.abs(Math.sin((k + 1) * 4.711 * s + seed))
      b.box(...point(r, 0.35, 0.36), w - 0.1, 0.3 + 0.16 * t, 0.62, t > 0.45 ? 0x489150 : 0x347850, yaw)
      // Small sprays on the crown, with one spilling over the trough.
      for (let c = 0; c < 3; c++) {
        const v = Math.abs(Math.sin((k * 3 + c + 1) * 2.399 * s + seed * 1.7))
        if (v < 0.22) continue
        const spill = c === 1 && v > 0.6,
          size = 0.34 + 0.3 * v
        b.box(
          ...point(
            r + (c - 1) * w * 0.31 + (v - 0.5) * 0.3,
            spill ? 0.5 : 0.36,
            spill ? 0.1 : 0.5 + 0.18 * t,
          ),
          size * 1.3,
          size * 0.62,
          size,
          (c + k) % 2 ? petal[tone] : blossom[tone],
          yaw,
        )
      }
    }
  }
}
function geometry(o: Overpass, far = false) {
  const special = far ? undefined : featuredSpan(o)
  if (special) return special
  const b = new Batch(),
    deck = o.clearance,
    top = deck + 0.45
  const list = o.points.map(([x, z]) => new T.Vector2(x - o.x, z - o.z))
  const faces = T.ShapeUtils.triangulateShape(list, [])
  const at = (i: number, y: number): [number, number, number] => [list[i].x, y, list[i].y]
  for (const [i, j, k] of faces) {
    b.tri(at(i, deck), at(j, deck), at(k, deck), 0x98adad)
    b.tri(at(i, top), at(k, top), at(j, top), 0xe2d1af)
    if (o.roof) {
      b.tri(at(i, top + 2.96), at(j, top + 2.96), at(k, top + 2.96), 0x249387)
      b.tri(at(i, top + 2.85), at(k, top + 2.85), at(j, top + 2.85), 0xffefcf)
    }
  }
  const out = T.ShapeUtils.area(list) > 0 ? 1 : -1,
    style = o.design?.style
  for (const [i, a] of list.entries()) {
    const j = (i + 1) % list.length,
      u = list[j],
      length = a.distanceTo(u)
    b.quad(at(i, deck), at(j, deck), at(j, top), at(i, top), 0xf6e6c8)
    if (length > 13 && (!style || style === 'walk' || style === 'shelter'))
      planters(b, a, u, out, top, o.idx, style ? 0 : 1.2, far)
    if (far) {
      b.quad(at(i, top + 0.08), at(j, top + 0.08), at(j, top + 1.05), at(i, top + 1.05), 0x439889)
      if (o.roof) b.quad(at(i, top + 2.8), at(j, top + 2.8), at(j, top + 3.03), at(i, top + 3.03), 0x206c67)
      continue
    }
    b.rod(at(i, top + 0.06), at(j, top + 0.06), 0.088, 0x32695d)
    b.rod(at(i, top + 0.55), at(j, top + 0.55), 0.033, 0x63b0a0)
    b.rod(at(i, top + 1.05), at(j, top + 1.05), 0.062, 0x22796c)
    if (o.roof) b.quad(at(i, top + 2.83), at(j, top + 2.83), at(j, top + 2.99), at(i, top + 2.99), 0x206c67)
    const n = Math.ceil(length / 0.86)
    for (let f = 0; f < n; f++) {
      const x = a.x + ((u.x - a.x) * f) / n,
        z = a.y + ((u.y - a.y) * f) / n
      b.box(x, top, z, 0.063, o.roof && f % 4 === 0 ? 2.9 : 1.05, 0.063, 0x427672)
    }
    if (length > 13 && !o.design) {
      const dx = (u.x - a.x) / length,
        dz = (u.y - a.y) / length
      const x = (a.x + u.x) * 0.5,
        z = (a.y + u.y) * 0.5
      for (const s of [-1, 1]) {
        const pos = (r: number, y: number, d: number): [number, number, number] => [
          x + dx * r * s - dz * s * d,
          top + y,
          z + dz * r * s + dx * s * d,
        ]
        b.quad(
          pos(-0.85, -0.43, 0.064),
          pos(0.85, -0.43, 0.064),
          pos(0.85, 0.4, 0.064),
          pos(-0.85, 0.4, 0.064),
          0xe33431,
        )
        b.quad(
          pos(-0.76, -0.36, 0.069),
          pos(0.76, -0.36, 0.069),
          pos(0.76, 0.33, 0.069),
          pos(-0.76, 0.33, 0.069),
          white,
        )
        stencil(b, o.posted.toFixed(1) + 'M', (u, v) => pos(u, v, 0.079), 1.31, 0.416, ink)
      }
    }
  }
  for (const [x, z] of o.piers) {
    b.box(x - o.x, 0, z - o.z, 1.17, deck, 1.17, 0xc7c6b6)
    b.box(x - o.x, deck - 0.5, z - o.z, 1.96, 0.48, 1.96, cream)
    b.box(x - o.x, 0, z - o.z, 1.62, 0.36, 1.62, 0x97a095)
  }
  if (far && o.design) distantSpan(o, b)
  return (b.build(o.name).children[0] as T.Mesh).geometry
}
export function bridgeModel(it?: Item, normal = false): T.BufferGeometry {
  const o = it
    ? 'piers' in it && !normal
      ? (it as Overpass)
      : overpasses[it.idx!]
    : overpasses.find((b) => b.id === 'overpass/29801_28965')!
  const k = o.idx + (normal ? 1000 : o !== overpasses[o.idx] ? 2000 : 0)
  let geo = bridgeCache.get(k)
  if (!geo) {
    if (normal) {
      geo = bridgeModel(o).clone()
      geo.scale(1 / o.s, 1 / o.s, 1 / o.s)
    } else geo = geometry(o)
    bridgeCache.set(k, geo)
  }
  return geo
}
export class Overpasses {
  root = new T.Group()
  private visible = new Map<number, T.Mesh>()
  private distant = new Map<number, T.BufferGeometry>()
  private first = standIn(material())
  constructor(scene: T.Scene) {
    this.root.add(this.first)
    scene.add(this.root)
  }
  update(g: Game, floor: (x: number, z: number) => number) {
    this.root.visible = !g.indoors && g.visual < 900
    if (!this.root.visible) return
    for (const m of this.visible.values()) m.visible = false
    const d = g.visual
    for (const o of g.footbridges) {
      const dx = o.x - g.x,
        dz = o.z - g.z
      const dist = dx * dx + dz * dz
      if (dist > (Math.max(250, d * 4.5) + o.r) ** 2 || g.taken.has(o.id)) continue
      let mesh = this.visible.get(o.idx)
      const far = d > Math.max(72, o.s * 1.04) || dist > (o.r + Math.max(200, o.s * 1.6)) ** 2
      let model = far ? this.distant.get(o.idx) : bridgeModel(o)
      if (!model) {
        model = geometry(o, true)
        this.distant.set(o.idx, model)
      }
      if (!mesh) {
        mesh = new T.Mesh(model, material())
        mesh.receiveShadow = true
        this.visible.set(o.idx, mesh)
        this.root.add(mesh)
      }
      mesh.geometry = model
      mesh.castShadow = !far
      mesh.position.set(o.x, floor(o.x, o.z) + 0.04, o.z)
      mesh.visible = true
    }
  }
  cover(s: Sightline) {
    s.use(this.first)
    for (const m of this.visible.values()) if (m.visible) s.use(m)
  }
}
let shared: T.Material
function material() {
  return (shared ??= new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }))
}
