import * as T from 'three'
import { Art } from './art'
import { beacon, crossing, signalPhase } from './wayfinding'
import type { Game } from './game'
import type { Item } from './items'

// Stripe spacing and flashing amber top are based on the LTA zebra
// crossings in Driving in Singapore. The timing is entirely simulated.
export function zebraModel(lit = false, coarse = false, school = false) {
  const a = new Art()
  a.cyl(0x263442, 0, 1.489, 0, 0.107, 2.978)
  if (!coarse) {
    a.cyl(0x4c5b63, 0, 0.131, 0, 0.216, 0.262)
    a.cyl(0xb7b4a3, 0, 0.242, 0, 0.222, 0.044)
    for (let i = 0; i < 5; i++) a.cyl(0xfff8df, 0, 0.466 + i * 0.51, 0, 0.116, 0.265)
    if (school) schoolBand(a, 2.57)
    a.cyl(0x44555c, 0, 2.813, 0, 0.176, 0.218)
    a.cyl(0xc0c1b2, 0, 2.887, 0, 0.234, 0.05)
  }
  a.sphere(lit ? 0xffd836 : 0xc48d26, 0, 2.985, 0, 0.393)
  const m = a.geo()
  m.scale(1 / 3.18, 1 / 3.18, 1 / 3.18)
  return m
}
const dark = 0x1e2e38,
  white = 0xfcf9dc
export function timerModel(a: Art) {
  a.box(white, 0.449, 2.31, 0.14, 0.376, 0.419, 0.145)
  a.box(dark, 0.45, 2.311, 0.21, 0.344, 0.383, 0.191)
  a.box(0x2b373c, 0.45, 2.514, 0.303, 0.344, 0.032, 0.219)
  a.box(dark, 0.336, 2.353, 0.113, 0.304, 0.046, 0.094)
}
export function schoolBand(a: Art, h: number) {
  const hi = 0xe4ed4c
  for (let i = 0; i < 2; i++) a.cyl(hi, 0, h - 0.764 - i * 0.217, 0, 0.142, 0.136)
}

// Walking figure and countdown share a small pool of solid, emissive
// strokes. Updating transforms avoids texture uploads on every tick.
const bars = [
  [0, 1, 0.69, 0.13],
  [0.39, 0.5, 0.14, 0.831],
  [0.39, -0.5, 0.14, 0.831],
  [0, -1, 0.69, 0.13],
  [-0.39, -0.5, 0.14, 0.831],
  [-0.39, 0.5, 0.14, 0.831],
  [0, 0, 0.69, 0.13],
]
const digits = ['012345', '12', '01643', '01236', '5612', '05623', '056234', '012', '0123456', '012356']
export function walkCountdown(yaw: number, t: number) {
  const phase = signalPhase(yaw, t)
  return phase < 11 ? Math.ceil(11 - phase) : 0
}
export class WalkSignals {
  private stride = new T.Object3D()
  private color = new T.Color()
  private amber = new T.InstancedMesh(
    new T.SphereGeometry(0.204, 10, 6),
    new T.MeshBasicMaterial({ color: 0xffda29 }),
    128,
  )
  private strokes = new T.InstancedMesh(
    new T.PlaneGeometry(1, 1),
    new T.MeshBasicMaterial({ side: T.DoubleSide }),
    768,
  )
  constructor(scene: T.Scene) {
    for (const m of [this.strokes, this.amber]) {
      m.frustumCulled = false
      m.count = 0
      m.visible = false
      scene.add(m)
    }
    this.strokes.name = 'Green man and crossing countdown'
    this.amber.name = 'Zebra crossing beacons'
  }
  begin() {
    this.strokes.count = this.amber.count = 0
  }
  show(p: Item, g: Game, state: number, t: number, distance: number) {
    const obj = this.stride
    if (p.k === beacon) {
      if ((t * 1.07) % 1 < 0.53 && this.amber.count < this.amber.instanceMatrix.count) {
        obj.position.set(p.x, 3.024, p.z)
        obj.scale.setScalar(1)
        obj.rotation.set(0, 0, 0)
        obj.updateMatrix()
        this.amber.setMatrixAt(this.amber.count++, obj.matrix)
      }
      return
    }
    if (p.k !== crossing || distance > 39 || g.d > 13 || this.strokes.count > 741) return
    const c = Math.cos(p.yaw),
      s = Math.sin(p.yaw)
    const rect = (u: number, y: number, w: number, h: number, f: number, ink: number, rotation = 0) => {
      obj.position.set(p.x + s * f + c * u, y + 0.039, p.z + c * f - s * u)
      obj.rotation.set(0, p.yaw, rotation, 'YXZ')
      obj.scale.set(w, h, 1)
      obj.updateMatrix()
      const i = this.strokes.count++
      this.strokes.setColorAt(i, this.color.setHex(ink))
      this.strokes.setMatrixAt(i, obj.matrix)
    }
    const count = walkCountdown(p.yaw, t)
    if (p.timer && count > 0) {
      const display = String(count)
      for (let i = 0; i < display.length; i++) {
        const centre = 0.45 + (i - (display.length - 1) * 0.5) * 0.134
        for (const j of digits[Number(display[i])]) {
          const [x, y, w, h] = bars[Number(j)]
          rect(centre + x * 0.117, 2.317 + y * 0.124, w * 0.133, h * 0.125, 0.316, 0x62ff87)
        }
      }
    }
    if (count > 0 && state !== 2) return
    const go = state === 2
    const ink = go ? 0x4dffb0 : 0xff4931
    const y = go ? 2.256 : 2.616
    const offset = go ? 0.011 : 0
    const person = (x: number, d: number, w: number, h: number, r = 0) => rect(x, y + d, w, h, 0.407, ink, r)
    person(offset, 0.077, 0.046, 0.042)
    person(offset, 0.002, 0.043, 0.098, -offset * 10)
    for (const v of [-1, 1]) {
      const angle = go ? Math.sin(t * 10) * 0.64 : 0
      const q = v * angle
      person(v * (0.014 + 0.041 * Math.abs(angle)), -0.07, 0.023, 0.087, Math.sign(angle || 1) * q)
      person(offset + v * (0.035 + Math.abs(q) * 0.026), 0.006, 0.019, 0.078, v * (0.12 + Math.abs(q)))
    }
  }
  end() {
    for (const m of [this.strokes, this.amber]) {
      m.visible = m.count > 0
      if (!m.visible) continue
      m.instanceMatrix.clearUpdateRanges()
      m.instanceMatrix.addUpdateRange(0, m.count * 16)
      m.instanceMatrix.needsUpdate = true
      if (m.instanceColor) {
        m.instanceColor.clearUpdateRanges()
        m.instanceColor.addUpdateRange(0, m.count * 3)
        m.instanceColor.needsUpdate = true
      }
    }
  }
}
