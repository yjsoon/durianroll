import type { Object3D } from 'three'
import { Foam } from './foam'
import { ball, ring } from './beach-finds'
import { clamp, smooth } from './geo'
import type { Game } from './game'
import type { Item } from './items'

type FloatItem = Pick<Item, 'k' | 'id' | 'x' | 'z' | 'yaw' | 's' | 'lift' | 'afloat'>
const tau = Math.PI * 2
const sample = () => ({ x: 0, z: 0, d: 0, speed: 0, at: -10 })
const spacing = 0.08

/** One draw shared by all visible beach toys. The offsets belong to the
 * displayed miniatures only. Keep the pickup centres and yaw on the chart. */
export class FloatRipples {
  private readonly foam = new Foam()
  readonly mesh = this.foam.mesh
  private readonly pose = { x: 0, y: 0, z: 0, tiltX: 0, tiltZ: 0 }
  private readonly wake = Array.from({ length: 12 }, sample)
  private readonly last = sample()
  private next = 0
  private cursor = 0
  private count = 0

  constructor(root: Object3D) {
    this.mesh.name = 'Beach toy ripples'
    this.mesh.renderOrder = 2
    root.add(this.mesh)
  }
  begin() {
    this.foam.begin()
  }

  // Sample just once per clock tick, even when a prop refresh follows
  // the moving pass. Interpolate missed stamps at low presentation rates.
  private record(g: Game) {
    const { x, z, streetTime: t, visual: d } = g
    const last = this.last,
      dt = t - last.at
    const speed = g.waterContact ? g.waterSpeed : 0
    if (dt < 0 || dt > 0.42 || (x - last.x) ** 2 + (z - last.z) ** 2 > Math.max(3.3, 2.4 * d) ** 2) {
      this.count = 0
      this.next = t
      last.speed = 0
    }
    // At most six stamps fit in an uninterrupted 0.42 s frame.
    for (let i = 0; i < 6 && this.next <= t; i++) {
      if (speed > 0.03) {
        const q = this.wake[this.cursor]
        const f = dt && last.speed ? (t - this.next) / dt : 0
        q.x = x + f * (last.x - x)
        q.z = z + f * (last.z - z)
        q.d = d + f * (last.d - d)
        q.speed = speed + f * (last.speed - speed)
        q.at = this.next
        this.cursor = (this.cursor + 1) % this.wake.length
        this.count = Math.min(this.count + 1, this.wake.length)
      }
      this.next += spacing
    }
    last.x = x
    last.z = z
    last.at = t
    last.d = d
    last.speed = speed
  }

  // Consume the returned scratch pose immediately. Angles use Object3D's
  // default XYZ order with the item's original yaw as the Y component.
  place(it: FloatItem, g: Game) {
    const t = g.streetTime,
      q = this.pose,
      s = it.s
    if (this.last.at !== t || this.last.x !== g.x || this.last.z !== g.z) this.record(g)
    const phase = it.afloat ?? 0
    const dx = it.x - g.x,
      dz = it.z - g.z,
      dist = Math.sqrt(dx * dx + dz * dz)
    const boat = it.k === 135
    const wave = Math.sin(2.26 * t + phase + 0.38 * it.x + 0.28 * it.z)
    const chop = Math.cos(3.61 * t + phase * 1.71 - 0.47 * it.x + 0.71 * it.z)
    let x = 0,
      z = 0,
      crest = 0
    for (let j = 0; j < this.count; j++) {
      const a = this.wake[(this.cursor + this.wake.length - 1 - j) % this.wake.length]
      const age = t - a.at
      if (age > 0.92) break
      const u = it.x - a.x,
        v = it.z - a.z
      const reach = Math.min(7, a.d * 1.65 + 0.5 + s * 0.5)
      const r2 = u * u + v * v
      if (r2 >= reach * reach) continue
      const r = Math.max(0.03, Math.sqrt(r2))
      const delay = age - Math.max(0, r - 0.5 * (s + a.d)) / (3.2 * a.d + 1.2)
      if (delay <= 0) continue
      const envelope = a.speed * smooth(reach, 0.47 * (a.d + s), r) * smooth(0.92, 0, age)
      const push = Math.sin(9.42 * delay) * envelope * 0.38
      x += (push * u) / r
      z += (push * v) / r
      crest += push
    }
    const hit = g.elapsed - g.lastHit
    if (g.lastImpact?.id === it.id && hit >= 0 && hit < 0.92) {
      const kick = Math.sin(hit * 11.3) * Math.exp(-hit * 3.8) * g.hitPower
      x -= g.hitX * kick
      z -= g.hitZ * kick
      crest += kick
    }
    const n = Math.max(1, Math.sqrt(x * x + z * z))
    x /= n
    z /= n
    crest = clamp(crest, -1, 1)
    const drift = Math.min(0.043, s * 0.1),
      push = Math.min(0.162, s * 0.35)
    q.x = drift * wave + push * x
    q.z = drift * 0.62 * chop + push * z
    q.y = Math.min(0.064, s * 0.14) * (0.31 * wave + 0.21 * chop + 0.46 * crest)
    // A floating toy yields beneath the submerged part of the rind. Measure
    // the overlap after wake drift so the miniature and its foam move together.
    if (g.waterContact && (it.k === ball || it.k === ring) && it.lift !== undefined) {
      const span = 0.5 * (s + g.visual)
      const press = smooth(span, 0.42 * span, Math.hypot(dx + q.x, dz + q.z))
      const rim = (it.k === ball ? 1 : 0.285) * s + it.lift
      q.y -= press * (q.y + 0.65 * rim)
    }
    const tilt = boat ? 0.22 : 0.15
    q.tiltZ = tilt * (0.41 * chop + 0.91 * (z * Math.sin(it.yaw) - x * Math.cos(it.yaw)))
    q.tiltX = tilt * (0.36 * wave + 0.8 * z) - q.tiltZ * Math.sin(it.yaw)

    const strength = Math.min(1, Math.abs(crest) + 0.36 * (Math.abs(x) + Math.abs(z)))
    const fade = smooth(9 + 16 * s, 4 + 9 * s, dist) * smooth(13, 5, g.visual)
    if (fade > 0.02) {
      const y = 0.009 + 0.012 * smooth(1.88 * g.visual, 0.7 * g.visual, dist)
      const radius = s * (boat ? 0.35 : it.k === ball ? 0.407 : 0.512)
      const cx = it.x + q.x,
        cz = it.z + q.z
      const w = Math.max(0.009, s * 0.046)
      this.ring(
        cx,
        y,
        cz,
        radius,
        w,
        fade * (0.51 + 0.23 * strength),
        phase + 0.18 * wave,
        boat ? it.yaw : undefined,
      )
      const clock = t * 0.74 + phase / tau
      const age = clock - Math.floor(clock)
      if (age > 0 && dist < 5 + 6 * s)
        this.ring(
          cx,
          y,
          cz,
          radius + age * (0.38 * s + 0.11 + 0.22 * strength),
          w * 0.71,
          fade *
            (0.32 + 0.49 * strength) *
            smooth(0, 0.16, age) *
            smooth(1, 0.3, age) *
            smooth(5 + 6 * s, 3 + 5 * s, dist),
          phase + 0.84 + 0.12 * chop,
        )
    }
    return q
  }

  // Three broken arcs, with tapered tips instead of a complete target
  // circle. The folded boat draws a narrower, yaw-aligned waterline.
  private ring(
    x: number,
    y: number,
    z: number,
    r: number,
    w: number,
    alpha: number,
    phase: number,
    yaw?: number,
  ) {
    if (alpha < 0.028) return
    const c = yaw === undefined ? 1 : Math.cos(yaw)
    const s = yaw === undefined ? 0 : Math.sin(yaw)
    const beam = yaw === undefined ? 1 : 0.63
    const keel = yaw === undefined ? 1 : 1.34
    let u = 0,
      v = 0,
      span = 0
    for (let i = 0; i < 18; i++) {
      const j = i % 6
      const a = phase + (tau * i) / 18
      const dx = keel * Math.cos(a),
        dz = beam * Math.sin(a)
      const du = dx * c + dz * s,
        dv = dz * c - dx * s
      const width = j === 0 || j === 5 ? 0 : w * (j === 2 || j === 3 ? 1 : 0.58)
      if (j)
        this.foam.band(
          x,
          y,
          z,
          u * r,
          v * r,
          span * u,
          span * v,
          x,
          y,
          z,
          du * r,
          dv * r,
          width * du,
          width * dv,
          alpha,
          true,
        )
      u = du
      v = dv
      span = width
    }
  }

  end() {
    this.foam.end()
    const geo = this.mesh.geometry
    geo.userData.positionLength = 2 * geo.drawRange.count
  }
}
