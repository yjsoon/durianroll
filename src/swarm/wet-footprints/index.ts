import * as T from 'three'
import { sandFloor } from '../../beaches'
import type { View } from '../../view'

// Each print is four feathered impressions: offset rind dimples or paired tread lugs.
// Entries are across, along, half-width, half-length and skew, in print units.
const rind = [
  [-0.23, -0.04, 0.105, 0.09, -0.035],
  [-0.065, 0.095, 0.083, 0.084, 0.035],
  [0.1, -0.057, 0.11, 0.107, -0.043],
  [0.245, 0.056, 0.084, 0.077, 0.031],
] as const
const tread = [
  [-0.065, -0.081, 0.061, 0.038, 0.029],
  [0.065, -0.061, 0.061, 0.038, -0.029],
  [-0.065, 0.081, 0.061, 0.038, 0.029],
  [0.065, 0.101, 0.061, 0.038, -0.029],
] as const
const axles = [-0.314, 0.314] as const
const cap = 16, vertices = 20, indices = 48
const wet = [new T.Color(0x30484c), new T.Color(0x233739)]
const sand = [new T.Color(0x835c38), new T.Color(0x60422b)]

export class WetFootprints {
  private pool = Array.from({ length: cap }, () => ({
    p: new Float32Array(vertices * 3), at: -Infinity, life: 0, alpha: 0, tint: wet[0],
  }))
  private position = new T.BufferAttribute(new Float32Array(cap * vertices * 3), 3).setUsage(T.DynamicDrawUsage)
  private color = new T.BufferAttribute(new Uint8Array(cap * vertices * 4), 4, true).setUsage(T.DynamicDrawUsage)
  private mesh = new T.Mesh(new T.BufferGeometry(), new T.MeshBasicMaterial({
    vertexColors: true, transparent: true, depthWrite: false, side: T.DoubleSide, forceSinglePass: true,
  }))
  private cursor = 0
  private time = -Infinity
  private x = 0
  private z = 0
  private wetSince = Infinity
  private exit = -Infinity
  private distance = 0
  private next = 0
  private tyreAt = -Infinity
  private pose = new T.Matrix4()
  private wheel = new T.Vector3()

  constructor(private view: View) {
    const index = new Uint16Array(cap * indices)
    for (let i = 0; i < cap * 4; i++) {
      const v = i * 5
      index.set([v, v + 1, v + 2, v, v + 2, v + 3, v, v + 3, v + 4, v, v + 4, v + 1], i * 12)
    }
    const { mesh } = this
    mesh.geometry.setIndex(new T.BufferAttribute(index, 1))
    mesh.geometry.setAttribute('position', this.position)
    mesh.geometry.setAttribute('color', this.color)
    mesh.name = 'Shore prints'
    mesh.frustumCulled = false
    mesh.renderOrder = 2
    this.clear()
    view.scene.add(mesh)
  }

  clear() {
    this.time = this.exit = -Infinity
    this.wetSince = Infinity
    this.cursor = 0
    this.mesh.visible = false
    this.mesh.geometry.setDrawRange(0, 0)
    this.mesh.geometry.userData.positionLength = 0
    for (const slot of this.pool) slot.at = -Infinity
  }

  update(inWater: boolean) {
    const { game: g, d } = this.view
    const { x, z, streetTime: t } = g
    if (this.view.ferryTour || g.portRun || g.sea || g.indoors || g.carriage || g.slide.supported ||
        g.won || g.showcase > 0 || g.roof > Math.max(0.11, d * 0.045) || d > 14 || !g.buoyancy) {
      if (this.time !== -Infinity) this.clear()
      return
    }
    if (t === this.time && x === this.x && z === this.z) return
    const dx = x - this.x, dz = z - this.z
    const step = Math.hypot(dx, dz)
    if (t <= this.time || t - this.time > 0.3 || step > Math.max(1.8, d * 0.85)) this.clear()
    if (inWater) {
      this.wetSince = Math.min(this.wetSince, t)
      this.exit = -Infinity
    } else {
      if (t - this.wetSince >= 0.12) {
        this.exit = t
        this.distance = 0
        this.next = Math.max(0.12, d * 0.13)
        this.tyreAt = -Infinity
      }
      this.wetSince = Infinity
      const limit = Math.min(7.5, 2.35 * d)
      if (t - this.exit < 1.12 && this.distance < limit && step > 0.001) {
        const end = this.distance + step
        const u = dx / step, v = dz / step
        for (let i = 0; i < 3 && this.next <= Math.min(end, limit); i++) {
          const f = Math.max(0, (this.next - this.distance) / step)
          this.stamp(t, this.x + dx * f, this.z + dz * f, d, u, v, this.next / limit, false)
          this.next += Math.max(0.23, d * 0.34)
        }
        this.next = Math.max(this.next, end)
        if (end <= limit && end - this.tyreAt > Math.max(0.16, d * 0.22)) {
          const wheel = this.lowTyre()
          if (wheel && this.stamp(t, wheel.x, wheel.z, d * 0.68, u, v, end / limit, true)) this.tyreAt = end
        }
        this.distance = end
      }
    }
    this.time = t
    this.x = x
    this.z = z
    if (this.cursor) this.draw(t)
  }

  // Shared bike wheel centres and radius come from the existing bicycle model.
  // Project gravity into the rim plane to find the lowest point after the pile leans.
  private lowTyre() {
    const { shell, stickers, grounding, d } = this.view
    let lowest = grounding.floor + d * 0.085, found = false
    for (const obj of stickers) {
      if (obj.userData.item.k !== 13 || obj.userData.flying) continue
      shell.updateMatrix()
      obj.updateMatrix()
      const m = this.pose.multiplyMatrices(shell.matrix, obj.matrix).elements
      const slope = Math.hypot(m[1], m[5])
      if (slope < 0.0001) continue
      for (const axle of axles) {
        const u = axle - 0.186 * m[1] / slope, v = 0.186 - 0.186 * m[5] / slope
        const y = m[13] + m[1] * u + m[5] * v
        if (y > lowest) continue
        lowest = y
        this.wheel.set(m[12] + m[0] * u + m[4] * v, y, m[14] + m[2] * u + m[6] * v)
        found = true
      }
    }
    return found ? this.wheel : undefined
  }

  private stamp(t: number, x: number, z: number, d: number, u: number, v: number, dry: number, tyre: boolean) {
    const { game: g, map } = this.view
    const shore = g.buoyancy!.shore
    // Reject the whole oriented footprint if its bounding corners reach water.
    const w = d * (tyre ? 0.16 : 0.36), l = d * (tyre ? 0.14 : 0.2)
    if (shore.wet(x, z, g.taken, g.visual)) return false
    for (let a = -1; a <= 1; a += 2) for (let b = -1; b <= 1; b += 2)
      if (shore.wet(x + a * u * l - b * v * w, z + a * v * l + b * u * w, g.taken, g.visual)) return false
    const onSand = map.beaches?.onSand(x, z)
    const offset = onSand ? sandFloor + 0.007 : 0.079
    const slot = this.pool[this.cursor % cap]
    const mirror = this.cursor++ % 2 ? -1 : 1
    slot.at = t
    slot.life = onSand ? 2.25 : 1.8
    slot.alpha = (tyre ? 0.63 : 0.55) * (1 - 0.54 * dry)
    slot.tint = (onSand ? sand : wet)[tyre ? 1 : 0]
    let i = 0
    for (const [side, fwd, width, length, skew] of tyre ? tread : rind) {
      for (let p = 0; p < 5; p++) {
        const a = d * (fwd + (p === 1 ? length : p === 3 ? -length : p === 2 ? skew : p === 4 ? -skew : 0))
        const b = d * mirror * (side + (p === 2 ? width : p === 4 ? -width : 0))
        const px = x + a * u - b * v, pz = z + a * v + b * u
        slot.p[i++] = px
        slot.p[i++] = (map.relief?.at(px, pz) ?? 0) + offset
        slot.p[i++] = pz
      }
    }
    return true
  }

  private draw(t: number) {
    const { position, color, mesh } = this
    let n = 0
    for (let i = Math.max(0, this.cursor - cap); i < this.cursor; i++) {
      const { at, life, tint, alpha, p } = this.pool[i % cap]
      const fade = 1 - Math.max(0, (t - at - 0.18) / (life - 0.18))
      const opacity = alpha * fade * fade
      if (fade <= 0 || opacity < 1 / 255) continue
      position.array.set(p, n * 3)
      for (let j = 0; j < vertices; j++) {
        const edge = j % 5 ? 0.09 : 1
        color.setXYZW(n++, tint.r, tint.g, tint.b, opacity * edge)
      }
    }
    mesh.visible = n > 0
    mesh.geometry.setDrawRange(0, n / vertices * indices)
    mesh.geometry.userData.positionLength = n * 3 // Lite projects only the occupied prefix.
    if (!n) this.cursor = 0
    else for (const attr of [position, color]) {
      attr.clearUpdateRanges()
      attr.addUpdateRange(0, n * attr.itemSize)
      attr.needsUpdate = true
    }
  }
}
