import * as T from 'three'
import { clamp, smooth } from './geo'
import type { Game } from './game'

// A single tiny batch for the aim chevrons, wake, landing puffs and
// skid. All positions are in the 3D scene. A bin or wall hides a chevron.
const yaw = new T.Vector3(0, 1, 0)
const scratch = new T.Object3D()
const tint = new T.Color()
const honey = 0xffb60b,
  glow = 0xfff5a5,
  linen = 0xffffec,
  mint = 0x76ffce

export class Skipping {
  mesh = new T.InstancedMesh(new T.IcosahedronGeometry(1, 0), new T.MeshBasicMaterial(), 72)
  private event = -10
  private origin = new T.Vector3()
  private radius = 0
  constructor() {
    const m = this.mesh
    m.name = 'Flick'
    m.visible = false
    m.frustumCulled = false
    m.instanceMatrix.setUsage(T.DynamicDrawUsage)
    m.setColorAt(0, tint)
    m.instanceColor!.setUsage(T.DynamicDrawUsage)
  }
  reset() {
    this.mesh.visible = false
    this.event = -10
  }
  update(g: Game, d: number, ground: number, time: number, wet: boolean) {
    const m = this.mesh,
      f = g.flick,
      t = g.traction
    const impact = g.elapsed - t.landing
    const rush = !g.steady && t.momentum > 0.48 && t.speed > 0.3 && !f.running && !f.drawing
    m.visible =
      !(g.won || wet || g.sea || g.slide.supported || g.showcase > 0) &&
      (rush || f.drawing || f.running || impact < 0.37 || t.skid > 0.33)
    if (!m.visible) return
    m.count = 0
    const mark = (
      x: number,
      y: number,
      z: number,
      width: number,
      height: number,
      length: number,
      angle: number,
      color: number,
      pitch = 0,
    ) => {
      if (width < 0.00001 || m.count >= m.instanceMatrix.count) return
      scratch.position.set(x, y, z)
      scratch.scale.set(width, height, length)
      scratch.quaternion.setFromAxisAngle(yaw, angle)
      if (pitch) scratch.rotateX(-pitch)
      scratch.updateMatrix()
      m.setColorAt(m.count, tint.setHex(color))
      m.setMatrixAt(m.count++, scratch.matrix)
    }
    if (f.drawing) {
      const full = f.fill >= 1
      const head = Math.atan2(f.x, f.z)
      const blink = full ? (g.steady ? 1 : 0.94 + 0.06 * Math.sin(time * 10)) : 1
      // The two flanks stay visible from a low rolling camera.
      const phase = clamp(0.28 + f.fill, 0.28, 1)
      for (let j = 0; j < 22; j++) {
        const a = head + Math.PI + (j - 10.5) * 0.224,
          r = 0.657 + 0.041 * Math.sin(time * 4.4 + j * 0.5)
        const size = phase * blink * (j / 22 < f.fill ? 0.071 : 0.038)
        mark(
          g.x + d * r * Math.sin(a),
          ground + d * (0.092 + 0.08 * f.fill),
          g.z + d * r * Math.cos(a),
          size * d,
          size * d * 0.54,
          size * d * 0.57,
          a,
          j / 22 < f.fill ? (full ? mint : honey) : linen,
        )
      }
      for (let j = 0; j < 3; j++) {
        const along = 1.54 + 0.72 * j + f.fill * 0.18
        const y = ground + d * (0.89 + j * 0.046)
        for (const s of [-1, 1]) {
          const off = 0.162 * s
          const x = g.x + d * (along * f.x - off * f.z),
            z = g.z + d * (along * f.z + off * f.x)
          const a = head + s * 0.91
          mark(x, y - d * 0.018, z, d * 0.061, d * 0.047, d * 0.269, a, full ? 0x006f58 : 0x8b4109, 0.14)
          mark(
            x,
            y + d * 0.008,
            z,
            d * 0.053,
            d * 0.054,
            d * 0.255,
            a,
            full ? mint : j / 3 <= f.fill ? honey : linen,
            0.14,
          )
        }
      }
    }
    if (f.running) {
      const head = Math.atan2(f.x, f.z)
      for (let i = 0; i < 24; i++) {
        const side = (i % 2 ? 1 : -1) * (0.374 + 0.16 * (0.5 + 0.5 * Math.sin(i * 42)))
        const u = ((g.elapsed - f.fired) * 3.3 + 0.13 * i) % 1
        const radius = d * Math.sin(u * Math.PI) * 0.029 * f.strength
        const along = 0.02 - u * 1.27
        mark(
          g.x + d * (along * f.x - side * f.z),
          ground + d * (0.21 + 0.17 * Math.cos(i * 1.38)),
          g.z + d * (along * f.z + side * f.x),
          radius,
          radius,
          d * (0.21 + ((0.081 * i) % 0.25)) * f.strength,
          head,
          i % 3 ? honey : linen,
        )
      }
    }
    // Leave the landing marks where contact occurred. Camera motion
    // or a quick turn can't drag them along after the player.
    if (impact >= 0 && impact < 0.37 && t.power > 0.19 && !g.steady) {
      if (this.event !== t.landing) {
        this.event = t.landing
        this.origin.set(g.x, ground, g.z)
        this.radius = d
      }
      const k = impact / 0.37,
        r = this.radius
      for (let i = 0; i < 16; i++) {
        const a = i * 2.39996
        const q = 0.245 + (0.32 + 0.36 * t.power) * Math.sqrt(k) + 0.066 * Math.cos(i * 7)
        const size = r * t.power * 0.104 * Math.sin(Math.PI * Math.pow(k, 0.5))
        mark(
          this.origin.x + r * q * Math.sin(a),
          this.origin.y + r * (0.037 + (0.024 + 0.117 * t.power) * Math.sin(k * Math.PI)),
          this.origin.z + r * q * Math.cos(a),
          size * 1.35,
          size * 0.79,
          size,
          a,
          i % 5 ? linen : glow,
        )
      }
    }
    // Fleeting strokes stay out near the flanks. They disappear on
    // release and during deliberate aiming, leaving the path legible.
    if (rush) {
      const az = Math.atan2(g.vx, g.vz)
      const energy = smooth(0.48, 1, t.momentum)
      const x = Math.sin(az),
        z = Math.cos(az)
      for (let j = 0; j < 8; j++) {
        const phase = (time * (2.47 + (j % 3) * 0.31) + j * 0.371) % 1
        const a = 0.16 + phase * 0.81
        const w = (0.49 + 0.12 * phase + 0.022 * (j % 3)) * (j % 2 ? 1 : -1)
        const flash = energy * Math.sin(phase * Math.PI)
        const width = d * (j % 3 === 0 ? 0.011 : 0.0077) * flash
        mark(
          g.x + d * (w * z - a * x),
          ground + d * (0.14 + 0.053 * (j % 5)),
          g.z - d * (w * x + a * z),
          width,
          width * 0.62,
          d * 0.27 * flash,
          az,
          j % 3 === 0 ? glow : linen,
        )
      }
    }
    if (t.skid > 0.33 && !g.steady && !f.drawing && !f.running && g.elapsed - g.lastHit > 0.28) {
      const az = Math.atan2(g.vx, g.vz)
      const skid = smooth(0.33, 0.87, t.skid)
      for (let k = 0; k < 14; k++) {
        const p = (time * 3.1 + k * 0.13) % 1
        const s = 1 - 2 * (k % 2)
        const a = az + s * (2.37 + 0.34 * Math.sin(k * 3)) - 0.31 * t.lean
        const size = d * (0.051 + 0.02 * Math.sin(k * 6.7)) * skid * Math.sin(Math.PI * p)
        const radius = d * (0.32 + 0.56 * p)
        mark(
          g.x + radius * Math.sin(a),
          ground + d * (0.085 + 0.132 * p),
          g.z + radius * Math.cos(a),
          size,
          size * 0.7,
          size * 1.4,
          a,
          k % 4 ? linen : honey,
        )
      }
    }
    m.visible = m.count > 0
    if (m.visible) {
      for (const attr of [m.instanceMatrix, m.instanceColor!]) {
        attr.clearUpdateRanges()
        attr.addUpdateRange(0, m.count * attr.itemSize)
        attr.needsUpdate = true
      }
    }
  }
}
