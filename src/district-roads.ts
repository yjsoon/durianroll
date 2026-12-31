import * as T from 'three'
import { aboveWater } from './bay-paths'
import type { Chunk, Game } from './game'
import type { Relief } from './relief'
import type { Trail } from './trail'

// Between the LTA street survey and the island atlas. The shapes and
// widths are the same fly-around-sg lines as the street pass. Lane counts
// here are an illustration inferred from width, not another LTA survey.
const roadWidths = [3.4, 4.5, 6.8, 10.2, 13.6, 17, 20.4, 23.8]
const curb = 1.04
const loop = 7.6
const capacity = 14_000
const finish = 240
export const endsSurvey = 68
type RoadBlock = { offset: number; end: number; bounds: T.Box3; visible: boolean }
export function roadBand(d: number) {
  return d < 12 || d >= finish ? 0 : d < endsSurvey ? 1 : d <= 145 ? 2 : 3
}
function surface() {
  const c = document.createElement('canvas')
  c.width = (roadWidths.length + 1) * 128
  c.height = 64
  const ctx = c.getContext('2d')!
  for (let row = 0; row < roadWidths.length; row++) {
    const w = roadWidths[row]
    const count = Math.round(w / 3.4)
    const k = 120 / (w + 2 * curb)
    const middle = 64 + row * 128
    const strip = (x: number, size: number, colour: string, y = 0, h = 64) => {
      ctx.fillStyle = colour
      ctx.fillRect(middle + k * (x - size * 0.5), y, k * size, h)
    }
    strip(0, 128 / k, count >= 4 ? '#bec99c' : '#dbcdb4')
    strip(0, w + 0.43, '#faf1d3')
    strip(0, w + 0.03, '#5f6969')
    strip(0, w - 0.21, count < 2 ? '#999995' : count <= 2 ? '#868886' : '#747c7e')
    if (count < 2) continue
    for (let i = 0; i < count; i++) {
      const x = w * ((i + 0.5) / count - 0.5)
      strip(x, 1.36, '#ffffff0c')
      if (i) strip(x - w / (2 * count), 0.206, '#fcf9ed', 0, 27)
    }
    for (const side of [-1, 1]) {
      strip(side * (w * 0.5 - 0.24), 0.17, count >= 4 ? '#fff4cd' : '#f6d472')
    }
  }
  // Keep pedestrian paths recognisable above the street-detail range.
  const start = roadWidths.length * 128
  ctx.fillStyle = '#c8c9ad'
  ctx.fillRect(start, 0, 128, 64)
  ctx.fillStyle = '#ddd1b5'
  ctx.fillRect(start + 10, 0, 108, 64)
  ctx.fillStyle = '#efe4c9'
  for (let y = 0; y < 64; y += 16) ctx.fillRect(start + 12, y, 104, 2)
  const map = new T.CanvasTexture(c)
  map.colorSpace = T.SRGBColorSpace
  map.wrapT = T.RepeatWrapping
  map.anisotropy = 2
  return map
}

function flush(a: T.BufferAttribute, count: number) {
  a.clearUpdateRanges()
  a.addUpdateRange(0, count * a.itemSize)
  a.needsUpdate = true
}

export class DistrictRoads {
  private readonly p = new T.BufferAttribute(new Float32Array(12 * capacity), 3).setUsage(T.DynamicDrawUsage)
  private readonly uv = new T.BufferAttribute(new Float32Array(8 * capacity), 2).setUsage(T.DynamicDrawUsage)
  private readonly idx = new T.BufferAttribute(new Uint16Array(6 * capacity), 1).setUsage(T.DynamicDrawUsage)
  private count = 0
  private points = 0
  private x = Infinity
  private z = Infinity
  private range = 0
  private loaded?: Relief
  private underlay = 0
  private blocks: RoadBlock[] = []
  private source = new Uint16Array(6 * capacity)
  private visible = 0
  private enabled = false
  private camera = new T.Matrix4()
  private frustum = new T.Frustum()
  private mask: (u: number, v: number) => number
  readonly mesh = new T.Mesh(new T.BufferGeometry(), new T.MeshBasicMaterial({ map: surface() }))
  constructor(private trail: Trail) {
    const { geometry, material } = this.mesh
    geometry.setAttribute('position', this.p)
    geometry.setAttribute('uv', this.uv)
    geometry.setIndex(this.idx)
    geometry.setDrawRange(0, 0)
    geometry.boundingSphere = new T.Sphere(new T.Vector3(), 2400)
    geometry.userData.ground = true
    this.mesh.name = 'District roads'
    this.mesh.frustumCulled = false
    this.mesh.visible = false
    trail.paint(material)
    this.mask = (x: number, z: number) => trail.sample(x, z) * 255
    material.userData.streetMask = true
  }
  // Subdivide only as hills appear. Keep heights in unscaled DEM units
  // so the same mesh can follow the atlas as its relief grows every frame.
  private point(x: number, z: number, u: number, v: number) {
    const h = this.loaded?.height(x, z) ?? 0
    this.p.setXYZ(this.points, x, h, z)
    this.uv.setXY(this.points++, u, v)
  }
  private line(w: number, p: number[], foot = false) {
    const k = foot ? roadWidths.length : w < 4 ? 0 : w < 5.4 ? 1 : Math.min(7, Math.round(w / 3.4))
    const lo = (k + 0.03125) / (roadWidths.length + 1)
    const hi = (k + 0.96875) / (roadWidths.length + 1)
    const half = w * 0.5 + curb
    const max = w < 5.4 ? this.range * 0.73 : this.range
    let rx = 0,
      rz = 0,
      v = 0
    let along = false
    for (let i = 2; i < p.length; i += 2) {
      const x = p[i - 2],
        z = p[i - 1]
      const tx = p[i],
        tz = p[i + 1]
      const dx = tx - x,
        dz = tz - z
      const l = Math.sqrt(dx * dx + dz * dz)
      if (l < 0.16) continue
      const span = max + l * 0.5
      const ex = x + dx * 0.5 - this.x,
        ez = z + dz * 0.5 - this.z
      if (
        ex * ex + ez * ez > span * span ||
        (this.underlay && Math.max(Math.abs(ex), Math.abs(ez)) < this.underlay + l * 0.5)
      ) {
        along = false
        v += l / loop
        continue
      }
      const ox = -dz / l,
        oz = dx / l
      if (!along) {
        rx = ox * half
        rz = oz * half
        const px = x - oz * 0.36,
          pz = z + ox * 0.36
        this.point(px - rx, pz - rz, lo, v)
        this.point(px + rx, pz + rz, hi, v)
      }
      // Adjacent segments share the same two outer vertices. Limit the
      // mitre at hairpins to avoid spikes on short service lanes.
      let u = ox * half,
        t = oz * half
      if (i + 2 < p.length) {
        const a = p[i + 2] - tx,
          b = p[i + 3] - tz
        const next = Math.sqrt(a * a + b * b)
        if (next > 0.15) {
          const nx = -b / next,
            nz = a / next
          const m = half / Math.max(1, 1 + ox * nx + oz * nz)
          u = (ox + nx) * m
          t = (oz + nz) * m
        }
      }
      const steps = this.loaded ? Math.ceil(l / 42) : 1
      for (let n = 1; n <= steps; n++) {
        const f = n / steps
        const tip = i + 2 === p.length && n === steps ? 0.36 : 0
        const px = x + f * dx + oz * tip,
          pz = z + f * dz - ox * tip
        const sx = rx + (u - rx) * f,
          sz = rz + (t - rz) * f
        const j = this.points - 2
        v += l / (loop * steps)
        this.point(px - sx, pz - sz, lo, v)
        this.point(px + sx, pz + sz, hi, v)
        this.source[this.count++] = j
        this.source[this.count++] = j + 1
        this.source[this.count++] = j + 2
        this.source[this.count++] = j + 2
        this.source[this.count++] = j + 1
        this.source[this.count++] = j + 3
        if (this.count >= capacity * 6) return
      }
      rx = u
      rz = t
      along = true
    }
  }
  outdated(relief?: Relief) {
    return this.count > 0 && !this.loaded && !!relief?.mesh.visible
  }
  private active(g: Game) {
    return !g.sea && !g.won && roadBand(g.visual) !== 0
  }
  update(g: Game) {
    const d = g.visual
    const m = this.mesh
    this.enabled = this.active(g) && this.count > 0
    m.visible = this.enabled && this.visible > 0
    if (!this.enabled) return
    m.material.userData.cleared = this.trail.strokes.length ? this.mask : undefined
    m.scale.y = this.loaded?.mesh.scale.y ?? 1
    m.position.y = d < endsSurvey ? -0.038 : d <= 145 ? -0.006 : 0.052 + m.scale.y * 0.24
  }
  prepare(g: Game, chunks: Chunk[], relief?: Relief) {
    const d = g.visual
    this.loaded = d > 145 && relief?.mesh.visible ? relief : undefined
    this.count = this.points = this.visible = 0
    const { geometry } = this.mesh
    geometry.setDrawRange(0, 0)
    this.mesh.visible = false
    if (!this.active(g)) return
    this.x = g.x
    this.z = g.z
    this.range = Math.min(1440, 570 + d * 7.8)
    this.underlay = d < endsSurvey ? Math.max(260, d * 5) : 0
    geometry.boundingSphere!.center.set(this.x, 0, this.z)
    outer: for (const chunk of chunks) {
      for (const road of chunk.r) {
        if (aboveWater(road)) continue
        this.line(road[0], road[2], !!road.foot)
        if (this.count >= capacity * 6) break outer
      }
    }
    if (!this.count) return
    flush(this.p, this.points)
    flush(this.uv, this.points)
    // The source is already grouped in 512 m tiles. Small runs of
    // segments give useful bounds while keeping a single draw call.
    let n = 0
    const p = this.p.array
    for (let i = 0; i < this.count; i += 32 * 6) {
      const b = (this.blocks[n++] ??= { offset: 0, end: 0, bounds: new T.Box3(), visible: true })
      b.offset = i
      b.end = Math.min(i + 32 * 6, this.count)
      b.visible = true
      const first = this.source[i] * 3,
        end = (this.source[b.end - 1] + 1) * 3
      let x = Infinity,
        z = Infinity,
        X = -Infinity,
        Z = -Infinity
      for (let k = first; k < end; k += 3) {
        x = Math.min(x, p[k])
        z = Math.min(z, p[k + 2])
        X = Math.max(X, p[k])
        Z = Math.max(Z, p[k + 2])
      }
      b.bounds.min.set(x, -1, z)
      b.bounds.max.set(X, this.loaded ? 180 : 1, Z)
    }
    this.blocks.length = n
    geometry.userData.positionLength = this.points * 3
    this.idx.array.set(this.source.subarray(0, this.count))
    this.visible = this.count
    flush(this.idx, this.count)
    geometry.setDrawRange(0, this.count)
    this.update(g)
  }
  select(cam: T.PerspectiveCamera) {
    if (!this.enabled || !this.count) return
    cam.updateMatrixWorld()
    this.frustum.setFromProjectionMatrix(
      this.camera.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse),
    )
    let changed = false
    for (const block of this.blocks) {
      const on = this.frustum.intersectsBox(block.bounds)
      if (on !== block.visible) {
        changed = true
        block.visible = on
      }
    }
    if (!changed) return
    let n = 0
    for (const b of this.blocks)
      if (b.visible) {
        this.idx.array.set(this.source.subarray(b.offset, b.end), n)
        n += b.end - b.offset
      }
    this.visible = n
    if (n) flush(this.idx, n)
    this.mesh.geometry.setDrawRange(0, n)
    this.mesh.visible = n > 0
  }
}
