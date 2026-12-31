import * as T from 'three'
import { mulberry } from '../../geo'
import { Foam } from '../../foam'
import { giantGate, type Yard } from './yard'

// A single lit-by-colour water bed beneath Wake's translucent local surface.
// Closely spaced rows by the berth become broader swells at the horizon.
// All motion is sampled from streetTime so pause and replay share a phase.
const rows = 32,
  cols = 54
export class Tide {
  readonly root = new T.Group()
  private readonly foam = new Foam()
  private readonly glints
  private readonly vertices
  private readonly colour
  private last = -1
  private readonly scale
  constructor(giant: boolean) {
    const p: number[] = [],
      indices: number[] = [],
      rng = mulberry(107)
    const s = giant ? 5 : 1
    this.scale = s
    for (let j = 0; j <= rows; j++) {
      const z = -(j * 1.2 + j * j * 0.082 + (j > 26 ? (j - 26) ** 3 * 1.8 : 0)) * s
      for (let i = 0; i <= cols; i++) {
        const k = i - cols * 0.5,
          edge = Math.max(0, Math.abs(k) - 22)
        const x = (k * 4 + Math.sign(k) * edge ** 3 * 3.5 + (rng() - 0.5) * 2) * s
        p.push(x, 0, z - (j && j < rows ? rng() * s : 0))
        if (j && i) {
          const b = j * (cols + 1) + i
          indices.push(b - cols - 2, b - cols - 1, b, b - cols - 2, b, b - 1)
        }
      }
    }
    const geo = new T.BufferGeometry()
    this.vertices = new T.Float32BufferAttribute(p, 3)
    geo.setAttribute('position', this.vertices)
    this.colour = new T.BufferAttribute(new Uint8Array(p.length), 3, true).setUsage(T.DynamicDrawUsage)
    geo.setAttribute('color', this.colour)
    geo.setIndex(indices)
    const surface = new T.Mesh(geo, new T.MeshBasicMaterial({ vertexColors: true }))
    surface.name = 'Tidal channel'
    this.root.add(surface, this.foam.mesh)
    this.glints = Array.from({ length: 280 }, () => ({
      x: (rng() - 0.5) * 184 * s,
      z: -(0.5 + rng() ** 1.5 * 93) * s,
      len: (0.31 + rng() * 1.94) * s,
      phase: rng() * 26,
    }))
  }
  update(g: Yard) {
    const t = g.streetTime,
      s = this.scale,
      foam = this.foam
    const tick = Math.floor(t * 16)
    if (tick !== this.last) {
      const c = this.colour
      for (let i = 0; i < this.vertices.count; i++) {
        const a = this.vertices.getX(i) / s,
          h = -this.vertices.getZ(i) / s
        const shallow = 1 / (1 + h * 0.061)
        const swell =
          Math.sin(a * 0.21 + h * 0.67 + tick * 0.088) * 0.058 +
          Math.cos(a * 0.62 - h * 1.08 + tick * 0.112) * 0.046
        const light = shallow + swell * Math.min(1, 120 / Math.max(1, h))
        c.setXYZ(i, 0.006 + 0.017 * light, 0.192 + 0.372 * light, 0.373 + 0.29 * light)
      }
      c.needsUpdate = true
      this.last = tick
    }
    foam.begin()
    for (const p of this.glints) {
      const u = p.phase + t * 1.46,
        cap = Math.sin(u)
      if (cap < -0.24) continue
      const x = p.x + s * Math.cos(u * 0.7) * 0.73,
        z = p.z + s * Math.sin(u * 0.56) * 0.18,
        w = p.len * (0.47 + 0.51 * cap)
      foam.band(
        x,
        0.012 * s,
        z,
        0,
        0,
        0,
        0.115 * s,
        x + w,
        0.012 * s,
        z - s * 0.09,
        0,
        0,
        0,
        0.059 * s,
        0.2 + 0.45 * cap,
        true,
      )
    }
    for (const sign of [-1, 1]) {
      foam.ring(
        sign * (g.giant ? 64 : 3),
        0.025 * s,
        g.giant ? giantGate : -24,
        s * (0.54 + 0.12 * Math.sin(t * 2)),
        s * 0.069,
        0.8,
        t * 2,
        true,
      )
    }
    // The feeder reverses out, the little tug turns through 180 degrees.
    // The player feels these same stern waves in Yard.step.
    const speed = Math.abs(g.thrust)
    if (!g.taken.has(g.ferry.id)) this.hull(g.shipX, -5, 9, 3, g.thrust < 0 ? Math.PI : 0, speed, t)
    if (!g.taken.has(g.tug.id)) this.hull(g.tugX, -12, 2.4, 1, g.tugYaw, speed, t)
    if (g.sailing && !g.caught)
      foam.ring(g.ringX, 0.049, g.ringZ, 1.46 + 0.23 * (t % 1), 0.075, 1 - (t % 1), t * 2, true)
    foam.end()
  }
  private hull(x: number, z: number, l: number, w: number, yaw: number, speed: number, t: number) {
    const c = Math.cos(yaw),
      s = Math.sin(yaw),
      foam = this.foam
    for (const side of [-1, 1]) {
      const edge = side * (w + 0.05)
      for (let i = 0; i < 14; i++) {
        const a = l * (1 - i / 7),
          b = a - l * 0.125
        const m = (0.11 + 0.072 * Math.cos(i + t * 4) + speed * 0.15) * side
        foam.band(
          x + c * a,
          0.026,
          z - s * a,
          s * edge,
          c * edge,
          s * m,
          c * m,
          x + c * b,
          0.028,
          z - s * b,
          s * edge,
          c * edge,
          s * m * 0.6,
          c * m * 0.6,
          0.49 + 0.3 * speed,
          true,
        )
      }
      if (speed < 0.02) continue
      for (let j = 0; j < 22; j++) {
        const r = j * 0.55,
          q = r + 0.49,
          wind = Math.sin(r * 3 - t * 4.6)
        const a = -l - r,
          b = -l - q
        const d = (w + r * (l > 5 ? 0.115 : 0.26) + wind * 0.087) * side,
          e = d + 0.12 * side
        const m = (0.25 + 0.14 * wind) * side
        foam.band(
          x + c * a,
          0.048,
          z - s * a,
          s * d,
          c * d,
          s * m,
          c * m,
          x + c * b,
          0.036,
          z - s * b,
          s * e,
          c * e,
          s * m,
          c * m,
          (1 - r / 12) * speed,
          true,
        )
        const ruffle = (w * 0.66 + Math.cos(r * 1.4 + t * 4) * 0.23) * side
        foam.band(
          x + c * a,
          0.035,
          z - s * a,
          0,
          0,
          s * ruffle,
          c * ruffle,
          x + c * b,
          0.035,
          z - s * b,
          0,
          0,
          s * ruffle,
          c * ruffle,
          (1 - r / 12) * speed * (0.39 + wind * 0.32),
        )
      }
    }
  }
}
