import * as T from 'three'
import { mat } from '../../art'
import { surfaceHeight } from '../../buoyancy'
import { Foam } from '../../foam'
import type { Game } from '../../game'
import { clamp, mulberry } from '../../geo'
import { jetSlope, jetWidth, jetX, jetY, lion } from '../../merlion-jet'
import type { Sightline } from '../../sightline'

// Seconds for a drop to ride the mapped parabola from the mouth to the bay.
export const flight = Math.sqrt((2 * (lion.height + lion.rise)) / 9.81)
export const links = 34
const sides = 8
// The attached arc, up to three loose lengths, and a split link at each end.
const loose = 3
const cells = links + 2 * (loose + 1)
const beads = 44
const crown = 76
const burst = 52
const waves = 6
const every = 0.34
const life = 1.95

const axis = new T.Vector3(1, 0, 0)
const paint = (...c: number[]) => c.map((v) => new T.Color(v))
// Sunlit top, side and shaded underside, then the two streaks.
const tones = paint(0xeaffff, 0xa6eaf7, 0x6ccdea)
const streak = paint(0xffffff, 0xd6fbff)
const drops = paint(0xffffff, 0xf1ffff, 0xffffff, 0xc4f3fb)
// Around the link: height above and distance across the centreline.
const around = Array.from({ length: sides + 1 }, (_, i) => {
  const a = ((i + 0.5) * 2 * Math.PI) / sides
  return [Math.cos(a), Math.sin(a)]
})
// The sun sits up and towards -z.
const shade = Array.from({ length: sides }, (_, i) => {
  const a = ((i + 1) * 2 * Math.PI) / sides
  const light = 0.92 * Math.cos(a) - 0.39 * Math.sin(a)
  return light > 0.32 ? 0 : light > -0.45 ? 1 : 2
})
// A stable value for one link. It keeps its colour and girth all the way down.
function grain(link: number, salt: number) {
  const v = Math.sin(link * 12.9898 + salt * 78.233) * 43758.5453
  return v - Math.floor(v)
}

// The sculpture's stone reads grey on its shaded side. The real one is white.
export const stone = mat.clone() as T.MeshToonMaterial
stone.color.setRGB(1.24, 1.2, 1.12)

type Length = { from: number; to: number }

/** The Merlion's jet, its splash and its ripples. The parabola, width and
 * contact point still come from merlion-jet. This only draws them. */
export class Spout {
  readonly root = new T.Group()
  readonly stream: T.InstancedMesh
  readonly arc: T.Mesh
  /** Water still joined to the mouth, as a fraction of the arc. */
  front = 1
  /** Lengths cut off by the fruit, still falling. */
  readonly falling: Length[] = []
  readonly ripples = Array.from({ length: waves }, () => ({ at: -10, power: 0 }))
  private readonly foam = new Foam()
  private readonly point = new T.BufferAttribute(new Float32Array(cells * sides * 12), 3).setUsage(
    T.DynamicDrawUsage,
  )
  private readonly tint = new T.BufferAttribute(new Uint8Array(cells * sides * 16), 4, true).setUsage(
    T.DynamicDrawUsage,
  )
  private readonly pose = new T.Object3D()
  private readonly dir = new T.Vector3()
  private readonly seeds: { phase: number; size: number; a: number; power: number }[]
  private quads = 0
  private time = -10
  private next = 0
  private cursor = 0
  private basin = 0
  private husk = 0
  private mark = 1

  constructor() {
    this.root.name = 'Merlion fountain'
    const random = mulberry(9318)
    this.seeds = Array.from({ length: beads + crown + burst }, (_, i) => ({
      phase: random(),
      size: 0.032 + 0.07 * random() * random(),
      a: i * 2.39996,
      power: 0.35 + 0.65 * random(),
    }))
    const bounds = new T.Sphere(new T.Vector3(9, 4.4, 0), 11.5)
    this.stream = new T.InstancedMesh(
      new T.IcosahedronGeometry(1),
      new T.MeshBasicMaterial(),
      this.seeds.length,
    )
    this.stream.name = 'Merlion spray'
    this.stream.boundingSphere = bounds
    this.stream.instanceMatrix.setUsage(T.DynamicDrawUsage)
    for (let i = 0; i < this.seeds.length; i++) this.stream.setColorAt(i, drops[i % drops.length])
    this.stream.count = 0

    const shape = new T.BufferGeometry()
    const index = new Uint16Array(cells * sides * 6)
    for (let i = 0; i < cells * sides; i++) {
      const k = i * 4
      index.set([k, k + 1, k + 2, k + 2, k + 1, k + 3], i * 6)
    }
    shape.setAttribute('position', this.point)
    shape.setAttribute('color', this.tint)
    shape.setIndex(new T.BufferAttribute(index, 1))
    shape.boundingSphere = bounds
    this.arc = new T.Mesh(shape, new T.MeshBasicMaterial({ vertexColors: true }))
    this.arc.name = 'Merlion arc'
    this.foam.mesh.name = 'Merlion ripples'
    this.foam.mesh.geometry.boundingSphere = bounds
    this.foam.mesh.frustumCulled = true
    this.root.add(this.arc, this.stream, this.foam.mesh)
  }

  /** Open the same window round the fruit as other foreground objects.
   * The spray stays whole, or the shower would vanish off the husk. */
  cover(sightline: Sightline) {
    sightline.use(this.arc)
  }

  dispose() {
    this.root.removeFromParent()
    for (const mesh of [this.arc, this.stream, this.foam.mesh]) {
      mesh.geometry.dispose()
      ;(mesh.material as T.Material).dispose()
    }
    this.stream.dispose()
  }

  private bead(x: number, y: number, z: number, length: number, r: number) {
    const p = this.pose
    p.position.set(x, y, z)
    p.scale.set(length, r, r)
    p.quaternion.setFromUnitVectors(axis, this.dir.normalize())
    p.updateMatrix()
    this.stream.setMatrixAt(this.stream.count++, p.matrix)
  }

  private wet(f: number) {
    return f < this.front || this.falling.some((s) => f > s.from && f < s.to)
  }

  // Water already past the fruit keeps falling. A released jet grows back
  // from the cut at the speed of the flow. Exact for any frame length.
  private flow(t: number, hit: number, d: number) {
    const dt = t - this.time
    this.time = t
    if (dt < 0 || dt > 0.42) {
      this.front = hit
      this.falling.length = 0
      this.basin = +(hit >= 1)
      this.husk = 1 - this.basin
      this.mark = hit
      // Arrive to ripples that have been spreading for a while.
      for (const [i, w] of this.ripples.entries()) {
        w.at = t - (waves - 1 - i) * every
        w.power = this.basin
      }
      this.cursor = 0
      this.next = t + (this.basin ? every : 0)
      return
    }
    if (!dt) return
    const step = dt / flight
    const reach = this.front + step
    for (const s of this.falling) {
      s.from += step
      s.to = Math.min(1, s.to + step)
    }
    while (this.falling.length && this.falling[0].from >= 1) this.falling.shift()
    if (reach > hit) {
      // Leave out the length hidden inside the fruit.
      const past = hit + d / (lion.span * Math.sqrt(1 + jetSlope(hit) ** 2))
      if (reach - past > step * 1.01 && past < 1) {
        if (this.falling.length === loose) this.falling.shift()
        this.falling.push({ from: past, to: Math.min(1, reach) })
      }
    }
    this.front = Math.min(reach, hit)
    const landing = this.front >= 1 || this.falling.some((s) => s.to >= 1)
    const struck = hit < 1 && this.front >= hit
    if (struck) this.mark = hit
    const ease = (v: number, on: boolean) => v + (+on - v) * (1 - Math.exp(-dt / (on ? 0.09 : 0.24)))
    this.basin = ease(this.basin, landing)
    this.husk = ease(this.husk, struck)
    if (!landing) this.next = Math.max(this.next, t)
    for (; landing && this.next <= t; this.next += every) {
      const w = this.ripples[this.cursor]
      this.cursor = (this.cursor + 1) % waves
      w.at = this.next
      w.power = 1
    }
  }

  private length(from: number, to: number, torn: boolean, frayed: boolean) {
    const at = (this.time * links) / flight
    const first = Math.floor(at)
    const offset = at - first
    // Joint j sits j links below the mouth. first - j names the same water
    // on every frame, so nothing flickers as it travels.
    const girth = (f: number, joint: number) => {
      const lump = 1 + (0.07 + 0.3 * f * f) * (2 * grain(joint, 1) - 1)
      const start = torn ? Math.sqrt(clamp((f - from) / 0.07, 0, 1)) : 1
      const end = frayed ? Math.sqrt(clamp((to - f) / 0.07, 0, 1)) : 1
      return jetWidth(f) * lump * start * end
    }
    const sway = (f: number, joint: number) => jetWidth(f) * 0.6 * f * f * Math.sin(joint * 0.83)
    const p = this.point.array,
      c = this.tint.array
    for (let j = Math.max(0, Math.floor(from * links - offset)); j <= links; j++) {
      const top = (j - 1 + offset) / links,
        bottom = (j + offset) / links
      const a = Math.max(from, top),
        b = Math.min(to, bottom)
      if (a >= to) break
      if (b - a < 1e-5 || this.quads >= cells * sides) continue
      const name = first - j
      const cut = (f: number, value: (f: number, joint: number) => number) => {
        const m = (f - top) * links
        return value(f, name + 1) * (1 - m) + value(f, name) * m
      }
      const r0 = cut(a, girth),
        r1 = cut(b, girth)
      const z0 = cut(a, sway),
        z1 = cut(b, sway)
      const s0 = jetSlope(a),
        s1 = jetSlope(b)
      const n0 = 1 / Math.sqrt(1 + s0 * s0),
        n1 = 1 / Math.sqrt(1 + s1 * s1)
      const x0 = jetX(a),
        y0 = jetY(a),
        x1 = jetX(b),
        y1 = jetY(b)
      const vein = Math.floor(grain(name, 2) * sides),
        vein2 = Math.floor(grain(name, 3) * sides)
      for (let i = 0; i < sides; i++) {
        const q = this.quads++ * 12
        const [u, v] = around[i],
          [w, k] = around[i + 1]
        p[q] = x0 - s0 * n0 * r0 * u
        p[q + 1] = y0 + n0 * r0 * u
        p[q + 2] = z0 + r0 * v
        p[q + 3] = x1 - s1 * n1 * r1 * u
        p[q + 4] = y1 + n1 * r1 * u
        p[q + 5] = z1 + r1 * v
        p[q + 6] = x0 - s0 * n0 * r0 * w
        p[q + 7] = y0 + n0 * r0 * w
        p[q + 8] = z0 + r0 * k
        p[q + 9] = x1 - s1 * n1 * r1 * w
        p[q + 10] = y1 + n1 * r1 * w
        p[q + 11] = z1 + r1 * k
        const tone = i === vein ? streak[0] : i === vein2 ? streak[1] : tones[shade[i]]
        const l = (q / 3) * 4
        for (let m = 0; m < 16; m += 4) {
          c[l + m] = tone.r * 255
          c[l + m + 1] = tone.g * 255
          c[l + m + 2] = tone.b * 255
          c[l + m + 3] = 255
        }
      }
    }
  }

  // One splash. Fall under gravity from the point the jet lands on.
  private splash(first: number, count: number, x: number, y: number, amount: number, reach: number, fine: number) {
    if (amount < 0.03) return
    for (let i = first; i < first + count; i++) {
      const s = this.seeds[i]
      const span = 0.34 + 0.36 * s.power
      const t = (this.time / span + s.phase) % 1
      const out = reach * s.power * (0.12 + 1.35 * t)
      // Spray bounces clear of the husk, then drops past its shoulder.
      const rise = 4.905 * span * span * reach * (y > 0.1 ? 2.3 : 1)
      const h = rise * t * (1 - t) - (y > 0.1 ? 0.6 * t * t * reach : 0)
      const r = s.size * fine * amount * (1.25 - 0.75 * t) * (i % 5 ? 1 : 1.7)
      if (y + h < 0) continue
      const u = Math.cos(s.a),
        v = Math.sin(s.a)
      this.dir.set((u * 1.35 * reach * s.power) / span, (rise * (1 - 2 * t)) / span, (v * 1.35 * reach * s.power) / span)
      this.bead(x + u * out, y + h + r * 0.5, v * out, r * 1.7, r)
    }
  }

  update(g: Game, hit: number) {
    const t = g.streetTime
    const d = g.visual
    this.flow(t, hit, d)
    // Lines and drops suit the size of the viewer. The arc's width and the
    // radius of each ripple stay in metres.
    const fine = clamp(0.62 * d ** 0.45, 0.42, 2)

    this.quads = 0
    this.length(0, Math.min(1, this.front + (hit < 1 && this.front >= hit ? 0.012 : 0)), false, this.front < hit)
    for (const s of this.falling) this.length(s.from, s.to, true, s.to < 1)
    this.arc.visible = this.quads > 0
    this.arc.geometry.setDrawRange(0, this.quads * 6)

    this.stream.count = 0
    for (let i = 0; i < beads; i++) {
      const s = this.seeds[i]
      const f = (t / flight + s.phase) % 1
      if (!this.wet(f)) continue
      const slope = jetSlope(f)
      const out = jetWidth(f) * (0.9 + 1.5 * f * f * s.power)
      const r = s.size * fine * (0.55 + 0.45 * f)
      this.dir.set(1, slope, 0)
      this.bead(
        jetX(f),
        jetY(f) + out * Math.cos(s.a),
        out * Math.sin(s.a),
        r * (1.6 + 1.5 * f),
        r,
      )
    }
    const x = jetX(1)
    this.splash(beads, crown, x, 0.02, this.basin, 1.45, fine * 1.25)
    this.splash(beads + crown, burst, jetX(this.mark), jetY(this.mark), this.husk, clamp(0.3 + 0.24 * d, 0.35, 1.3), fine * 1.9)

    // Sit on the shallow sheet, which lifts as the fruit grows.
    const y = 0.026 + (g.waterContact ? surfaceHeight(d) : 0.018)
    this.foam.begin()
    if (this.basin > 0.03) {
      const boil = 0.4 + 0.05 * Math.sin(t * 11)
      this.foam.ring(x, y, 0, 0.02, boil * this.basin, 0.92 * this.basin, t * 5)
    }
    for (const [i, w] of this.ripples.entries()) {
      const age = (t - w.at) / life
      if (age < 0 || age >= 1 || !w.power) continue
      // Spread quickly, then slow. The crest thins as its circle grows.
      const spread = 1 - (1 - age) ** 1.6
      const width = Math.min(0.3, (0.15 - 0.1 * age) * fine)
      this.foam.ring(x, y, 0, 0.3 + 2.7 * spread, width, (1 - age) ** 1.25, i * 2.4, age > 0.28)
    }
    this.foam.end()

    for (const [data, used] of [
      [this.stream.instanceMatrix, this.stream.count * 16],
      [this.point, this.quads * 12],
      [this.tint, this.quads * 16],
    ] as const) {
      data.clearUpdateRanges()
      if (used) data.addUpdateRange(0, used)
      data.needsUpdate = true
    }
  }
}
