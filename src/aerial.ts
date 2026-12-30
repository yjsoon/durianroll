import * as T from 'three'
import type { Game } from './game'
import { Art, cube } from './art'
import { smooth } from './geo'
import { malls } from './malls'
import { cbd } from './cbd'

type Grove = [number, number, number, number, number, number]
export type Forest = { canopy: Grove[]; street: Grove[]; coast: Record<string, number[]> }

const crownGeo = () => {
  const a = new Art()
  // Profile of a group of trees. Keep it extremely small, as entire
  // nature reserves fit on the screen during the last crossings.
  const canopy = new T.OctahedronGeometry(0.5)
  const p = canopy.attributes.position
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i)
    p.setXYZ(i, x * 1.19, y < -0.24 ? -0.38 : y, z * 1.11)
  }
  a.add(canopy, 0xffffff, 0, 0.383, 0)
  return a.geo()
}
const streetColours = [0x8dbd2b, 0x97d242, 0x69bb31, 0x98cb41, 0x59a438, 0x65b338, 0x81b345]
const forestColours = [0x418d3d, 0x55a828, 0x79bf2b, 0x47a13f, 0x318e49, 0x68ae29, 0x3a9443]
const roofs = [
  0xe5c796, 0xf6a555, 0xbfa47a, 0xcd6840, 0xfffaed, 0xfce3b3, 0xf8e8c3, 0xf3f2e6, 0x88c2df, 0xc3e6f4,
  0x7bb7d6, 0xe6d9a9, 0x99b3c3, 0xcecdc4, 0xe2be84, 0xde683a,
]
function geometry() {
  const g = cube.clone()
  const c: T.Color = new T.Color()
  const values: number[] = []
  const n = g.attributes.normal
  for (let i = 0; i < n.count; i++) {
    if (n.getY(i) > 0.5) c.setRGB(1.18, 1.18, 1.12)
    else if (n.getX(i) < -0.5 || n.getZ(i) < -0.5) c.setRGB(0.81, 0.87, 0.86)
    else c.setRGB(0.42, 0.535, 0.655)
    values.push(c.r, c.g, c.b)
  }
  g.setAttribute('color', new T.Float32BufferAttribute(values, 3))
  return g
}
function batch(geo: T.BufferGeometry, mat: T.Material, count: number) {
  const result = new T.InstancedMesh(geo, mat, count)
  result.frustumCulled = false
  result.instanceMatrix.setUsage(T.DynamicDrawUsage)
  result.count = 0
  return result
}
function finish(mesh: T.InstancedMesh) {
  mesh.visible = mesh.count > 0
  for (const attr of [mesh.instanceMatrix, mesh.instanceColor]) {
    if (!attr) continue
    attr.clearUpdateRanges()
    if (mesh.count) attr.addUpdateRange(0, mesh.count * attr.itemSize)
    attr.needsUpdate = true
  }
}
const pigment = new Map<number, T.Color>()
function tone(hex: number) {
  let col = pigment.get(hex)
  if (!col) {
    col = new T.Color(hex)
    pigment.set(hex, col)
  }
  return col
}
// At the widest view every surviving instance is in range. Remove a
// collected one by filling its slot with the last instance. The batch
// never needs to be sorted, and every copy includes its original tint.
function removeSlot(mesh: T.InstancedMesh, slot: number) {
  const from = --mesh.count
  if (slot === from) return
  for (const attr of [mesh.instanceMatrix, mesh.instanceColor]) {
    if (!attr) continue
    const n = attr.itemSize
    attr.array.copyWithin(n * slot, n * from, n * (from + 1))
  }
}
const fullView = 5500
function instance(
  mesh: T.InstancedMesh,
  x: number,
  y: number,
  z: number,
  yaw: number,
  w: number,
  h: number,
  b: number,
  c?: number,
) {
  if (mesh.count >= mesh.instanceMatrix.count) return
  // Rotation is always about the Y axis. Avoid allocating a transform
  // or composing quaternions for tens of thousands of far-away rooftops.
  const a = Math.cos(yaw),
    s = Math.sin(yaw),
    v = mesh.instanceMatrix.array,
    k = mesh.count * 16
  v[k] = w * a
  v[k + 2] = -w * s
  v[k + 5] = h
  v[k + 8] = b * s
  v[k + 10] = b * a
  v[k + 12] = x
  v[k + 13] = y
  v[k + 14] = z
  if (c !== undefined) mesh.setColorAt(mesh.count, tone(c))
  mesh.count++
}
const slot = (x: number, z: number) => Math.floor(x / 1024) * 1000 + Math.floor(z / 1024)
function clusters(rows: Grove[]) {
  const result = new Map<number, Grove[]>()
  for (const r of rows) {
    const k = slot(r[0], r[1])
    if (!result.has(k)) result.set(k, [])
    result.get(k)!.push(r)
  }
  return result
}
export class AerialCity {
  root = new T.Group()
  local: Map<number, Grove[]>
  main: Map<number, Grove[]>
  skyline: number[] = []
  coast: Uint8Array
  trees = batch(crownGeo(), new T.MeshLambertMaterial({ vertexColors: true }), 31000)
  blocks = batch(geometry(), new T.MeshBasicMaterial({ vertexColors: true }), 24000)
  shade = batch(
    new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({ color: 0x484851, transparent: true, opacity: 0.31, depthWrite: false }),
    24000,
  )
  lastX = Infinity
  lastZ = Infinity
  lastD = 0
  lastSea = false
  lastIslands = -1
  lastTime = -1
  private buildings: number[] = []
  private groves: Grove[] = []
  private density = new Float32Array(this.trees.instanceMatrix.count)
  private lastTaken = -1
  private strokes = -1
  constructor(
    scene: T.Scene,
    readonly game: Game,
    source: Forest,
  ) {
    this.local = clusters(source.street)
    this.main = clusters(source.canopy)
    this.coast = new Uint8Array(game.sky.length)
    for (const [idx, list] of Object.entries(source.coast))
      for (const id of list) this.coast[id] = Number(idx)
    // Choose a representative surveyed tower for each block in strait
    // view. Individual footprints and the full layer remain collectible.
    const winners = new Map<number, number>()
    const size = (i: number) => {
      const a = game.sky[i]
      return a[4] + Math.sqrt(Math.min(a[5] * a[6], 39000)) * 0.38
    }
    for (let i = 0; i < game.sky.length; i++) {
      const [x, z, w, b, h] = game.sky[i]
      if (game.omitted.has(i) || cbd.has(i) || malls.has(i) || (h < 9 && w < 36 && b < 36)) continue
      const cell = Math.floor(x / 132) * 10000 + Math.floor(z / 132)
      const other = winners.get(cell)
      if (other === undefined || size(i) > size(other)) winners.set(cell, i)
    }
    this.skyline = [...winners.values()]
    this.root.visible = false
    this.root.add(this.trees, this.shade, this.blocks)
    scene.add(this.root)
  }
  // At 5.5 km the dimensions stop changing and the 57 km draw range
  // covers the survey even from the opposite corner. In this phase both
  // pickups and clearings are permanent. No tile reloads or distance fades.
  private sweep() {
    const g = this.game
    const islands = this.lastIslands !== g.collectedIslands
    const gone = islands ? Array.from({ length: 81 }, (_, i) => g.taken.has('i' + i)) : null
    if (islands || this.lastTaken !== g.taken.size) {
      const prev = this.buildings.length
      for (let j = prev - 1; j >= 0; j--) {
        const i = this.buildings[j]
        if (!g.taken.buildings[i] && !gone?.[this.coast[i]]) continue
        removeSlot(this.blocks, j)
        removeSlot(this.shade, j)
        this.buildings[j] = this.buildings[this.blocks.count]
        this.buildings.pop()
      }
      if (prev !== this.buildings.length) {
        finish(this.blocks)
        finish(this.shade)
      }
      this.lastTaken = g.taken.size
    }
    if (islands || this.strokes !== g.trail.strokes.length) {
      const m = this.trees
      let changed = false
      for (let j = this.groves.length - 1; j >= 0; j--) {
        const grove = this.groves[j]
        const amount = gone?.[grove[5]] ? 0 : 1 - g.trail.sample(grove[0], grove[1])
        const previous = this.density[j]
        if (Math.abs(previous - amount) < 0.0001) continue
        changed = true
        if (amount < 0.12) {
          removeSlot(m, j)
          this.groves[j] = this.groves[m.count]
          this.groves.pop()
          this.density[j] = this.density[m.count]
        } else {
          // Keep each surviving crown in the same place. Only its size
          // changes at the edge of a new track, preserving the Y rotation.
          const values = m.instanceMatrix.array,
            k = j * 16,
            scale = amount / previous
          values[k] *= scale
          values[k + 2] *= scale
          values[k + 5] *= scale
          values[k + 8] *= scale
          values[k + 10] *= scale
          this.density[j] = amount
        }
      }
      if (changed) finish(m)
      this.strokes = g.trail.strokes.length
    }
    this.lastIslands = g.collectedIslands
  }
  update(floor: (x: number, z: number) => number) {
    const g = this.game,
      { x, z, visual: d } = g
    this.root.visible = d > 46 && !g.won
    if (!this.root.visible) return
    const all = g.sea && d >= fullView
    const cached = this.lastSea && this.lastD >= fullView
    if (all && cached) return this.sweep()
    const change = Math.hypot(x - this.lastX, z - this.lastZ)
    if (
      all === cached &&
      g.sea === this.lastSea &&
      g.collectedIslands === this.lastIslands &&
      Math.abs(d - this.lastD) < d * 0.054 &&
      change < Math.max(37, d * 0.124) &&
      (change < Math.min(2, d * 0.013) || g.streetTime - this.lastTime < 0.145)
    )
      return
    this.lastX = x
    this.lastZ = z
    this.lastD = d
    this.lastSea = g.sea
    this.lastIslands = g.collectedIslands
    this.lastTime = g.streetTime
    const gone = Array.from({ length: 81 }, (_, idx) => g.taken.has('i' + idx))
    this.groves.length = this.buildings.length = 0
    this.lastTaken = g.taken.size
    this.strokes = g.trail.strokes.length
    const scale = smooth(800, fullView, d)
    const reach = Math.max(1010, Math.min(57000, d * 10.5))
    const alive = (i: number) => !(this.coast[i] && gone[this.coast[i]]) && !g.taken.buildings[i]
    this.blocks.count = this.shade.count = 0
    if (g.sea) {
      for (const i of this.skyline) {
        if (!alive(i)) continue
        const [u, v, , , height, length, depth, angle, style] = g.sky[i]
        if (Math.abs(u - x) > reach || Math.abs(v - z) > reach) continue
        // Far away, use a minimum legible footprint and lift the relief
        // like a tabletop map. Collision dimensions always remain in metres.
        const w = length * (1 + 0.65 * scale) + 22 + 27 * scale
        const b = depth * (1 + 0.68 * scale) + 16 + 27 * scale
        const h = height * (1.5 + 2.1 * scale) + scale * 36 + 14
        const a = (angle * Math.PI) / 180
        if (all && this.blocks.count < this.blocks.instanceMatrix.count) this.buildings.push(i)
        instance(this.blocks, u, h * 0.5, v, a, w, h, b, roofs[style ?? 6])
        instance(this.shade, u + h * 0.39, 1, v + h * 0.236, a, w * 1.31, 1, b * 1.29)
      }
    }
    finish(this.blocks)
    finish(this.shade)
    const m = this.trees
    m.count = 0
    const far = d > 385
    const index = far ? this.main : this.local
    for (
      let i = Math.max(-29, Math.floor((x - reach) / 1024));
      i <= Math.min(27, Math.floor((x + reach) / 1024));
      i++
    ) {
      for (
        let j = Math.max(-22, Math.floor((z - reach) / 1024));
        j <= Math.min(15, Math.floor((z + reach) / 1024));
        j++
      ) {
        const list = index.get(i * 1000 + j)
        if (!list) continue
        for (const grove of list) {
          const [u, v, w, h, green, id] = grove
          if (gone[id] || Math.abs(u - x) > reach || Math.abs(v - z) > reach) continue
          const distance = d > 175 ? 0 : Math.hypot(u - x, v - z)
          const amount = 1 - g.trail.sample(u, v)
          if (amount < 0.12) continue
          const fade = smooth(46, 93, d) * smooth(72, 175, d + distance * 0.13) * amount
          if (fade < 0.08) continue
          const width =
            w * fade * (far ? (green ? 0.76 : 0.53) : 0.54 + smooth(120, 390, d) * 0.23) * (1 + 0.78 * scale)
          const height = (h * (green ? 1.4 : 1.08) + scale * (green ? 92 : 52)) * fade
          const tint = (green ? forestColours : streetColours)[Math.abs(u * 7 + v) % 7]
          if (all && m.count < m.instanceMatrix.count) {
            this.groves.push(grove)
            this.density[m.count] = amount
          }
          instance(m, u, g.sea ? 0 : floor(u, v), v, (v % 22) * 0.14, width, height, width * 0.91, tint)
        }
      }
    }
    finish(m)
  }
}
