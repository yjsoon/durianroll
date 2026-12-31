import * as T from 'three'
import { clamp, smooth } from './geo'
import type { Game } from './game'
import type { Buoyancy } from './buoyancy'
import { surfaceHeight } from './buoyancy'

// A small, translucent sheet above the existing deep-water colour. The
// same triangles work in WebGL and the CPU fallback. No full-screen copy,
// refraction pass or scene reflection is needed. Heights, colours and alpha
// are updated in place; the wave crests are anchored in world space.
const cells = 32,
  stride = cells + 1,
  count = stride * stride
const phases = 4.27
const deep = new T.Color(0x158baf)
const bright = new T.Color(0x59f0e7)
const sun = new T.Color(0xe7fffa)
const cold = new T.Color(0x0b789f)
const size = 1.88
const white = new T.Color()
export class WaterSheet {
  private readonly point = new T.BufferAttribute(new Float32Array(count * 3), 3).setUsage(T.DynamicDrawUsage)
  private readonly tint = new T.BufferAttribute(new Uint8Array(count * 4), 4, true).setUsage(
    T.DynamicDrawUsage,
  )
  private readonly shape = new T.BufferGeometry()
  private readonly indices = new T.BufferAttribute(new Uint16Array(cells * cells * 6), 1).setUsage(
    T.DynamicDrawUsage,
  )
  private readonly width = new Float32Array(count)
  private readonly depths = new Float32Array(count)
  private readonly strength = new Float32Array(count)
  private x = Infinity
  private z = Infinity
  private span = 0
  private time = -1
  private taken = -1
  private shoreRevision = -1
  readonly mesh = new T.Mesh(
    this.shape,
    new T.MeshBasicMaterial({
      transparent: true,
      opacity: 1,
      vertexColors: true,
      depthWrite: false,
      forceSinglePass: true,
      side: T.DoubleSide,
      fog: false,
    }),
  )
  constructor() {
    this.mesh.name = 'Shallows'
    this.mesh.frustumCulled = false
    this.mesh.renderOrder = 1
    this.shape.setAttribute('position', this.point)
    this.shape.setAttribute('color', this.tint)
    this.shape.setIndex(this.indices)
    this.shape.setDrawRange(0, 0)
    this.mesh.visible = false
    for (let j = 0; j <= cells; j++)
      for (let i = 0; i <= cells; i++) {
        this.width[j * stride + i] = Math.hypot(i - cells / 2, j - cells / 2) / (cells / 2)
      }
  }
  // Reuse a local wet mask between frames. Refresh on a move of half a
  // cell, a changed coastline or a significant change in scale.
  private survey(sim: Buoyancy, g: Game, span: number) {
    const unit = (2 * span) / cells
    if (
      Math.abs(g.x - this.x) < unit * 0.48 &&
      Math.abs(g.z - this.z) < unit * 0.48 &&
      Math.abs(this.span - span) < span * 0.017 &&
      this.taken === g.collectedIslands &&
      g.streetTime - this.shoreRevision < 0.38 &&
      g.streetTime >= this.shoreRevision
    )
      return
    this.x = g.x
    this.z = g.z
    this.span = span
    this.taken = g.collectedIslands
    this.shoreRevision = g.streetTime
    const shore = sim.shore,
      mask = this.strength
    // Row scan conversion keeps the coast exact without testing every
    // vertex against every edge of Singapore.
    for (let j = 0; j <= cells; j++) {
      const z = g.z - span + j * unit
      const base = j * stride
      shore.scan(g, g.x - span, z, unit, mask, base, stride)
    }
    let cursor = 0
    const idx = this.indices.array
    for (let j = 0; j < cells; j++)
      for (let i = 0; i < cells; i++) {
        const a = j * stride + i
        if (this.width[a] > 1.075) continue
        if (!(mask[a] || mask[a + 1] || mask[a + stride] || mask[a + stride + 1])) continue
        idx[cursor++] = a
        idx[cursor++] = a + stride
        idx[cursor++] = a + 1
        idx[cursor++] = a + 1
        idx[cursor++] = a + stride
        idx[cursor++] = a + stride + 1
      }
    this.shape.setDrawRange(0, cursor)
    this.indices.clearUpdateRanges()
    if (cursor) this.indices.addUpdateRange(0, cursor)
    this.indices.needsUpdate = true
    // Approximate shallows close to a visible dry bank, bilaterally.
    for (let j = 0; j <= cells; j++)
      for (let i = 0; i <= cells; i++) {
        const a = j * stride + i
        const neighbours =
          mask[a - Math.min(i, 3)] +
          mask[a + Math.min(cells - i, 3)] +
          mask[a - Math.min(j, 3) * stride] +
          mask[a + Math.min(cells - j, 3) * stride]
        this.depths[a] = neighbours * 0.25
      }
  }
  update(sim: Buoyancy, g: Game, ground: number, d: number) {
    const t = g.streetTime
    this.mesh.visible = sim.wet && !g.won && !g.indoors && g.showcase <= 0
    if (!this.mesh.visible) {
      this.time = -1
      this.x = Infinity
      return
    }
    this.mesh.position.set(g.x, ground + surfaceHeight(d), g.z)
    if (t === this.time && g.x === this.x && g.z === this.z) return
    this.time = t
    const span = d * size
    this.survey(sim, g, span)
    const seaFade = smooth(350, 3500, d)
    const force = sim.speed
    const vx = sim.vx,
      vz = sim.vz,
      n = Math.hypot(vx, vz)
    const cos = n ? vx / n : 1,
      sin = n ? vz / n : 0
    const phase = t * phases
    const X = g.x / d,
      Z = g.z / d
    const dx = (2 * size) / cells
    const point = this.point.array,
      col = this.tint.array
    for (let j = 0; j <= cells; j++) {
      const z = (j - cells * 0.5) * dx
      for (let i = 0; i <= cells; i++) {
        const k = j * stride + i,
          dist = this.width[k]
        const x = (i - cells * 0.5) * dx
        const cover = this.strength[k]
        const u = X + x,
          w = Z + z
        const a = Math.sin(5.23 * u + 7.45 * w + phase),
          b = Math.cos(10.61 * w - 3.42 * u - 1.12 * phase)
        const crest = 0.59 * a + 0.41 * b
        const r = dist * size
        const around = smooth(0.8, 0.46, r)
        const front = smooth(-0.04, 0.49, x * cos + z * sin)
        const bow = force * front * smooth(0.17, 0.44, r) * smooth(0.81, 0.51, r)
        const ripple = Math.sin(23 * r - 3.23 * phase) * Math.exp(-Math.abs(r - 0.55) * 2.76)
        const bank = 1 - this.depths[k]
        const h = (0.014 * crest + 0.019 * ripple + 0.043 * bow) * (1 - 0.66 * seaFade)
        // The first few centimetres are pale. Cloud-like glints collect
        // on exposed slopes and break up in the lee of the fruit.
        const shine = smooth(0.826, 0.978, crest + 0.081 * ripple)
        const radius = smooth(1, 0.57, dist)
        const light = 0.46 + 0.28 * crest + 0.32 * bank + 0.06 * ripple
        white.copy(deep).lerp(bright, light)
        white.lerp(cold, around * 0.39).lerp(sun, shine * 0.77 + bow * 0.197)
        const alpha =
          clamp(0.21 + around * 0.31 + shine * 0.43 + bow * 0.13 - 0.22 * bank, 0, 0.84) * cover * radius
        point[3 * k] = d * x
        point[3 * k + 1] = cover ? d * h : -0.035 * d
        point[3 * k + 2] = d * z
        col[4 * k] = white.r * 255
        col[4 * k + 1] = white.g * 255
        col[4 * k + 2] = white.b * 255
        col[4 * k + 3] = alpha * 255
      }
    }
    this.point.needsUpdate = this.tint.needsUpdate = true
  }
}
