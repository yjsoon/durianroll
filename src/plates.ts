import * as T from 'three'
import type { Item } from './items'

// A block of text is painted once and reused on both sides. Retain slots
// until they are needed, so a change of viewing direction is cheap.
const capacity = 64
export class StreetPlates {
  readonly root = new T.Group()
  private labels: Item[] = []
  private levels = new Map<Item, number>()
  private slots = new Map<string, number>()
  private visible = new Map<string, number>()
  private pinned = new Set<number>()
  private paint?: CanvasRenderingContext2D
  private map?: T.CanvasTexture
  private mesh?: T.Mesh
  private projection = new T.Matrix4()
  private place = new T.Vector3()
  private xyz = new T.BufferAttribute(new Float32Array(capacity * 24), 3)
  private uv = new T.BufferAttribute(new Float32Array(capacity * 16), 2)
  private refresh = false
  begin() {
    this.labels.length = 0
    this.levels.clear()
    this.visible.clear()
  }
  show(it: Item, y: number) {
    this.levels.set(it, y)
    if (it.stop) this.labels.push(it)
  }
  private init() {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 1024
    this.paint = canvas.getContext('2d')!
    this.map = new T.CanvasTexture(canvas)
    this.map.colorSpace = T.SRGBColorSpace
    this.map.anisotropy = 4
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', this.xyz)
    geo.setAttribute('uv', this.uv)
    const indices = []
    for (let n = 0; n < capacity * 8; n += 4) indices.push(n, n + 1, n + 2, n + 2, n + 1, n + 3)
    geo.setIndex(indices)
    geo.computeVertexNormals()
    this.mesh = new T.Mesh(geo, new T.MeshBasicMaterial({ map: this.map }))
    this.mesh.name = 'Street names'
    this.mesh.frustumCulled = false
    this.root.add(this.mesh)
  }
  private paintLabel(it: Item, key: string) {
    const active = this.slots.get(key)
    if (active !== undefined) return active
    let slot = this.slots.size
    if (slot >= capacity) {
      for (const [label, i] of this.slots)
        if (!this.pinned.has(i)) {
          this.slots.delete(label)
          slot = i
          break
        }
    }
    this.pinned.add(slot)
    this.slots.set(key, slot)
    const x = (slot % 2) * 512,
      y = Math.floor(slot / 2) * 32,
      p = this.paint!
    p.fillStyle = it.idx ? '#904620' : '#007750'
    p.fillRect(x, y, 512, 32)
    p.textAlign = 'center'
    p.textBaseline = 'middle'
    p.font = '900 25px Nunito, sans-serif'
    p.fillStyle = '#ffffee'
    p.fillText(it.stop!, x + 256, y + 16, 462)
    this.refresh = true
    return slot
  }
  private placeLabel(i: number, matrix?: T.Matrix4) {
    let j = i * 8
    for (const side of [1, -1])
      for (const h of [0.88, 0.99])
        for (const u of [-0.475, 0.475]) {
          const p = this.place.set(u * side, h, side * 0.0214)
          if (matrix) p.applyMatrix4(matrix)
          else p.setScalar(0)
          this.xyz.setXYZ(j++, p.x, p.y, p.z)
        }
  }
  // Follow the exact instance matrix when a nearby sign bends aside
  // or the camera temporarily cuts it out of the frame.
  setMatrix(it: Item, matrix?: T.Matrix4) {
    const i = this.visible.get(it.id)
    if (i === undefined) return
    this.placeLabel(i, matrix)
    this.xyz.needsUpdate = true
  }
  finish(x: number, z: number) {
    const labels = this.labels
    this.root.visible = labels.length > 0
    if (!labels.length) return
    if (!this.mesh) this.init()
    if (labels.length > capacity) {
      const gap = (it: Item) => (it.x - x) ** 2 + (it.z - z) ** 2
      labels.sort((a, b) => gap(a) - gap(b))
      labels.length = capacity
    }
    const keys = labels.map((it) => it.idx + '/' + it.stop)
    this.pinned.clear()
    for (const key of keys) {
      const slot = this.slots.get(key)
      if (slot !== undefined) this.pinned.add(slot)
    }
    this.refresh = false
    for (const [i, it] of labels.entries()) {
      const slot = this.paintLabel(it, keys[i])
      this.visible.set(it.id, i)
      const m = this.projection
        .makeRotationY(it.yaw)
        .scale(this.place.setScalar(it.s))
        .setPosition(it.x, this.levels.get(it)!, it.z)
      this.placeLabel(i, m)
      let j = i * 8
      const margin = Math.max(6, Math.min(124, (22 - it.stop!.length) * 8))
      for (let k = 0; k < 2; k++)
        for (const v of [31, 1])
          for (const u of [margin, 512 - margin]) {
            this.uv.setXY(j++, ((slot % 2) * 512 + u) / 1024, 1 - (Math.floor(slot / 2) * 32 + v) / 1024)
          }
    }
    this.mesh!.geometry.boundingSphere = null
    this.mesh!.geometry.setDrawRange(0, labels.length * 12)
    // LiteRenderer uses the index buffer even without WebGL draw ranges.
    const a = this.xyz.array as Float32Array
    a.fill(0, labels.length * 24)
    this.xyz.needsUpdate = this.uv.needsUpdate = true
    if (this.refresh) this.map!.needsUpdate = true
  }
}
