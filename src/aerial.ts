import * as T from 'three'
import type { Game } from './game'
import { Art } from './art'
import { standingBox } from './skyline'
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
  const g = standingBox()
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
// Remove a collected object by filling its slot with the last instance. The batch
// never needs to be sorted, and every copy includes its original tint.
function removeSlot(mesh: T.InstancedMesh, slot: number) {
  const from = --mesh.count
  if (slot === from) return
  for (const attr of [mesh.instanceMatrix, mesh.instanceColor]) {
    if (!attr) continue
    const n = attr.itemSize
    attr.array.copyWithin(n * slot, n * from, n * (from + 1))
    dirty(attr, slot)
  }
}
// Hundreds of removals during a sweep should not cause hundreds of
// WebGL calls. Merge adjacent edits into a single enclosing range. Preserve
// earlier ranges when a frame is skipped, as in a throttled browser tab.
function dirty(attr: T.InstancedBufferAttribute, i: number) {
  const n = attr.itemSize,
    start = i * n
  const old = attr.updateRanges[0]
  if (!old) attr.addUpdateRange(start, n)
  else {
    const end = Math.max(old.start + old.count, start + n)
    old.start = Math.min(old.start, start)
    old.count = end - old.start
  }
}
function flush(mesh: T.InstancedMesh) {
  mesh.visible = mesh.count > 0
  if (mesh.instanceMatrix.updateRanges.length) mesh.instanceMatrix.needsUpdate = true
  if (mesh.instanceColor?.updateRanges.length) mesh.instanceColor.needsUpdate = true
}

const fullView = 5500
const entryScale = smooth(800, fullView, 1600)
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
  // Switching to sea scale makes city and canopy positions independent
  // of the camera. Only edit the buildings that were collected and the
  // crowns intersecting the new stamps. Rebuild on a new size band.
  private cacheRadius = 0
  private seaScale = -1
  private sweep() {
    const g = this.game
    const islands = this.lastIslands !== g.collectedIslands
    const gone = islands ? this.islands() : null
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
        flush(this.blocks)
        flush(this.shade)
      }
      this.lastTaken = g.taken.size
    }
    if (islands || this.strokes !== g.trail.strokes.length) {
      const m = this.trees
      let changed = false
      // A sampled cell can extend up to 1.5 cells beyond a brush.
      let minX = Infinity,
        maxX = -Infinity,
        minZ = Infinity,
        maxZ = -Infinity
      for (let i = this.strokes; i < g.trail.strokes.length; i++) {
        const [x, z, r] = g.trail.strokes[i]
        minX = Math.min(minX, x - r - 48)
        minZ = Math.min(minZ, z - r - 48)
        maxX = Math.max(maxX, x + r + 48)
        maxZ = Math.max(maxZ, z + r + 48)
      }
      for (let j = this.groves.length - 1; j >= 0; j--) {
        const grove = this.groves[j]
        if (!gone && (grove[0] < minX || grove[0] > maxX || grove[1] < minZ || grove[1] > maxZ)) continue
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
          dirty(m.instanceMatrix, j)
        }
      }
      if (changed) flush(m)
      this.strokes = g.trail.strokes.length
    }
    this.lastIslands = g.collectedIslands
  }
  private visited = new Uint8Array(81)
  private islands() {
    this.visited.fill(0)
    for (const island of this.game.islands) if (this.game.taken.has(island.id)) this.visited[island.idx!] = 1
    return this.visited
  }
  private primed = 0
  private roof(i: number, scale: number) {
    const [u, v, , , height, length, depth, angle, style] = this.game.sky[i]
    // Far away, use a minimum legible footprint and lift the relief
    // like a tabletop map. Collision dimensions always remain in metres.
    const w = length * (1 + 0.65 * scale) + 22 + 27 * scale
    const b = depth * (1 + 0.68 * scale) + 16 + 27 * scale
    const h = height * (1.5 + 2.1 * scale) + scale * 36 + 14
    const a = (angle * Math.PI) / 180
    instance(this.blocks, u, h * 0.5, v, a, w, h, b, roofs[style ?? 6])
    instance(this.shade, u + h * 0.39, 1, v + h * 0.236, a, w * 1.31, 1, b * 1.29)
  }
  update(floor: (x: number, z: number) => number) {
    const g = this.game,
      { x, z, visual: d } = g
    this.root.visible = d > 46 && !g.won
    if (!this.root.visible) return
    // These two buffers are idle until sea entry. Stage a small slice
    // at the entry scale without drawing or uploading any of it yet.
    if (!g.sea && d > 1100 && !this.lastSea) {
      const end = Math.min(this.primed + 256, this.skyline.length, this.blocks.instanceMatrix.count)
      this.blocks.count = this.shade.count = this.primed
      while (this.primed < end) this.roof(this.skyline[this.primed++], entryScale)
      this.blocks.count = this.shade.count = 0
    }
    const scale = smooth(800, fullView, d)
    const change = Math.hypot(x - this.lastX, z - this.lastZ)
    const reach = Math.max(1010, d * 10.5)
    // A margin beyond the draw range is cheap compared to
    // rebuilding every matrix on each small change of the camera centre.
    if (
      g.sea &&
      this.lastSea &&
      ((this.seaScale === 1 && scale === 1) ||
        (Math.abs(this.seaScale - scale) < 0.06 && scale < 1 && reach + change < this.cacheRadius))
    )
      return this.sweep()
    if (
      !g.sea &&
      !this.lastSea &&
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
    const gone = this.islands()
    this.groves.length = this.buildings.length = 0
    this.lastTaken = g.taken.size
    this.strokes = g.trail.strokes.length
    this.seaScale = scale
    const window = (this.cacheRadius = g.sea ? (scale === 1 ? 70000 : reach + Math.max(2600, d * 2)) : reach)
    const alive = (i: number) => !(this.coast[i] && gone[this.coast[i]]) && !g.taken.buildings[i]
    this.blocks.count = this.shade.count = 0
    if (g.sea) {
      // Apply the current removal mask and window, not the ones on the
      // approach. Compaction only moves left, preserving the unread suffix.
      const prepared = scale === entryScale ? this.primed : 0
      this.primed = 0
      for (let k = 0; k < this.skyline.length; k++) {
        const i = this.skyline[k]
        if (!alive(i)) continue
        const [u, v] = g.sky[i]
        if (Math.abs(u - x) > window || Math.abs(v - z) > window) continue
        const dest = this.blocks.count
        if (dest >= this.blocks.instanceMatrix.count) break
        this.buildings.push(i)
        if (k >= prepared) this.roof(i, scale)
        else {
          this.blocks.instanceMatrix.array.copyWithin(dest * 16, k * 16, k * 16 + 16)
          this.shade.instanceMatrix.array.copyWithin(dest * 16, k * 16, k * 16 + 16)
          this.blocks.instanceColor!.array.copyWithin(dest * 3, k * 3, k * 3 + 3)
          this.blocks.count++
          this.shade.count++
        }
      }
    }
    finish(this.blocks)
    finish(this.shade)
    const m = this.trees
    m.count = 0
    const far = d > 385
    const index = far ? this.main : this.local
    for (
      let i = Math.max(-29, Math.floor((x - window) / 1024));
      i <= Math.min(27, Math.floor((x + window) / 1024));
      i++
    ) {
      for (
        let j = Math.max(-22, Math.floor((z - window) / 1024));
        j <= Math.min(15, Math.floor((z + window) / 1024));
        j++
      ) {
        const list = index.get(i * 1000 + j)
        if (!list) continue
        for (const grove of list) {
          const [u, v, w, h, green, id] = grove
          if (gone[id] || Math.abs(u - x) > window || Math.abs(v - z) > window) continue
          const distance = d > 175 ? 0 : Math.hypot(u - x, v - z)
          const amount = 1 - g.trail.sample(u, v)
          if (amount < 0.12) continue
          const fade = smooth(46, 93, d) * smooth(72, 175, d + distance * 0.13) * amount
          if (fade < 0.08) continue
          const width =
            w * fade * (far ? (green ? 0.76 : 0.53) : 0.54 + smooth(120, 390, d) * 0.23) * (1 + 0.78 * scale)
          const height = (h * (green ? 1.4 : 1.08) + scale * (green ? 92 : 52)) * fade
          const tint = (green ? forestColours : streetColours)[Math.abs(u * 7 + v) % 7]
          if (g.sea && m.count < m.instanceMatrix.count) {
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
