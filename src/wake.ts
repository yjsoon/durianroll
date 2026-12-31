import * as T from 'three'
import type { Game, Overview } from './game'
import { clamp, mulberry } from './geo'
import type { Item } from './items'
import { ship, buoy } from './harbour'
import { streamEnd } from './merlion-jet'
import { WaterSheet } from './water-sheet'
import { Foam } from './foam'
import { Shore } from './water'
import { Buoyancy, surfaceHeight } from './buoyancy'

const yAxis = new T.Vector3(0, 1, 0)
const nDrops = 156,
  nTrail = 46,
  nRipples = 9
const point = () => ({ x: 0, y: 0, z: 0, d: 0, start: -100 })
function sample() {
  return { ...point(), dx: 0, dz: 0, speed: 0, turn: 0, pen: 0 }
}
type Sample = ReturnType<typeof sample>

// The physics clock drives all the splashes. Idle and pause freeze with the
// rest of the game. Samples and drops live in fixed pools even on a long trip.
export class Wake {
  readonly shore: Shore
  readonly root = new T.Group()
  private foam = new Foam()
  readonly surface = new WaterSheet()
  readonly drops = new T.InstancedMesh(new T.OctahedronGeometry(1), new T.MeshBasicMaterial(), nDrops)
  private water = Array.from({ length: nDrops }, () => ({ ...point(), dx: 0, dz: 0, height: 0, life: 0 }))
  private trail = Array.from({ length: nTrail }, sample)
  private rings = Array.from({ length: nRipples }, () => ({ ...point(), pulse: 0, life: 0 }))
  private ob = new T.Object3D()
  private dir = new T.Vector3()
  private rnd = mulberry(42644)
  private drop = 0
  private ripple = 0
  private tail = 0
  private lastRing = -100
  private lastHit = -100
  private stop = -100
  private time = -100
  private pen = 0
  private carry = 0
  private x = 0
  private z = 0
  private wet = false
  private shower = false
  immersion = 0
  private float: Buoyancy
  private front = sample()
  private turn = 0

  constructor(data: Pick<Overview, 'land' | 'water'>, pools?: number[][], sim?: Buoyancy) {
    this.float = sim ?? new Buoyancy(new Shore(data, pools))
    this.shore = this.float.shore
    this.root.visible = false
    this.drops.frustumCulled = false
    this.drops.instanceMatrix.setUsage(T.DynamicDrawUsage)
    const shades = [0xfbfefa, 0xb4fcf7, 0x7de8f7, 0xe2fdff].map((v) => new T.Color(v))
    for (let i = 0; i < nDrops; i++) this.drops.setColorAt(i, shades[i % 4])
    this.drops.count = 0
    this.root.add(this.foam.mesh, this.drops, this.surface.mesh)
  }

  clear(g: Game) {
    g.waterContact = false
    g.waterSpeed = 0
    g.lastSplash = g.lastShower = -100
    this.shower = false
    this.surface.mesh.visible = false
    this.immersion = 0
    if (g.buoyancy !== this.float) this.float.reset()
    this.wet = this.root.visible = false
    this.time = this.lastRing = this.stop = -100
    this.lastHit = g.lastHit
    this.turn = this.carry = this.tail = this.drop = this.ripple = this.drops.count = 0
    for (const p of this.water) p.start = -100
    for (const p of this.trail) p.start = -100
    for (const p of this.rings) p.start = -100
  }

  private dropAt(
    t: number,
    x: number,
    y: number,
    z: number,
    r: number,
    dx: number,
    dz: number,
    height: number,
    life: number,
  ) {
    const particle = this.water[this.drop++ % nDrops]
    particle.start = t
    particle.x = x
    particle.y = y
    particle.z = z
    particle.d = r
    particle.dx = dx
    particle.dz = dz
    particle.height = height
    particle.life = life
  }

  private ring(t: number, x: number, y: number, z: number, d: number, pulse: number) {
    const ring = this.rings[this.ripple++ % nRipples]
    ring.start = t
    ring.x = x
    ring.y = y
    ring.z = z
    ring.d = d
    ring.pulse = pulse
    ring.life = 1.22 + pulse * 0.39
    this.stop = Math.max(this.stop, t + ring.life)
  }

  private splash(g: Game, x: number, y: number, z: number, d: number, power: number) {
    const t = g.streetTime,
      rnd = this.rnd
    this.ring(t, x, y, z, d, power)
    this.ring(t + 0.128, x, y, z, d * 0.86, power * 0.85)
    const n = 14 + Math.floor(power * 30)
    for (let i = 0; i < n; i++) {
      const angle = ((i + rnd()) * Math.PI * 2) / n
      const dx = Math.cos(angle) * d,
        dz = Math.sin(angle) * d
      const out = (0.21 + rnd() * 0.55) * (0.47 + power * 0.78),
        radius = 0.15 + rnd() * 0.22
      const high = (0.17 + rnd() * 0.41) * power
      this.dropAt(
        t + rnd() * 0.061,
        x + dx * radius,
        y,
        z + dz * radius,
        d * (0.014 + rnd() ** 2 * 0.045) * (0.6 + 0.51 * power),
        dx * out,
        dz * out,
        d * high,
        0.26 + high * 0.78 + rnd() * 0.18,
      )
    }
    if (t - g.lastSplash > 0.22 || power > g.splashPower) {
      g.splashPower = power
      g.lastSplash = t
    }
  }

  scoop(g: Game, it: Item) {
    if (g.won || g.indoors || g.carriage || g.showcase > 0) return
    const island = it.k === -3 && it.id !== 'i0'
    if (!island && it.k !== ship && it.k !== buoy) return
    // Scooping up a field of tiny boats should not white out the playfield.
    const d = g.visual
    if ((!island && it.s < d * 0.055) || Math.hypot(g.x - it.x, g.z - it.z) > d * 1.6) return
    const scale = clamp((it.s / d) * 3.72, 0.25, 1.16)
    this.splash(g, it.x, Math.max(0.024, 0.003 * d), it.z, d * scale, island ? 1.15 : 0.3 + 0.55 * scale)
  }

  private spray(dt: number, p: Sample) {
    const { x, y, z, d, dx, dz, speed, turn, start: t } = p,
      rnd = this.rnd
    this.carry += dt * (21 + speed * 71 + Math.abs(turn) * 31)
    const n = Math.min(14, Math.floor(this.carry))
    this.carry -= Math.floor(this.carry)
    for (let i = 0; i < n; i++) {
      // More water leaves the outside shoulder of a fast turn.
      const s = rnd() < 0.5 - 0.29 * turn ? 1 : -1
      const force = speed * (1 - 0.37 * s * turn)
      const offset = 0.275 + rnd() * 0.154
      const ahead = 0.04 + rnd() * 0.21
      const out = 0.17 + (0.19 + 0.34 * rnd()) * force
      // Keep some forward momentum as the droplet leaves the moving rind.
      // A very tight turn should throw a sheet forward and out, not drag it
      // through the turning circle after the ball has changed course.
      const carry = speed * 0.18
      const drag = (rnd() - 0.75) * 0.38 * speed + carry
      const height = (0.12 + rnd() ** 1.6 * 0.38) * force
      this.dropAt(
        t - dt * rnd(),
        x + d * (dx * ahead - dz * offset * s),
        y,
        z + d * (dz * ahead + dx * offset * s),
        d * (0.014 + rnd() ** 1.75 * 0.036) * (0.44 + force * 0.56),
        d * (dx * drag - dz * out * s),
        d * (dz * drag + dx * out * s),
        height * d,
        0.24 + 0.62 * height + rnd() * 0.27,
      )
    }
  }

  private foamLine(t: number, moving: boolean, d: number, y: number) {
    const foam = this.foam,
      life = 1.43
    foam.begin()
    if (this.wet && this.immersion > 0.06) {
      const radius = Math.sqrt(Math.max(0, 0.469 ** 2 - (0.511 - this.immersion) ** 2))
      foam.ring(this.x, y + 0.009 * d, this.z, radius * d, d * 0.037, 0.89, t * 2.6, true)
    }
    for (const r of this.rings) {
      const f = (t - r.start) / r.life
      if (f < 0 || f >= 1) continue
      const radius = (0.28 + f * (1 - 0.33 * f) * (0.55 + 0.85 * r.pulse)) * r.d
      foam.ring(
        r.x,
        r.y,
        r.z,
        radius,
        r.d * (0.019 + r.pulse * 0.028) * (1.1 - f),
        (0.63 + r.pulse * 0.24) * (1 - f * f),
        r.start * 12,
        f > 0.5,
      )
    }
    for (const sign of [-1, 1]) {
      let p = moving ? this.front : undefined,
        u = 0,
        v = 0
      for (let i = 0; i < Math.min(this.tail, nTrail); i++) {
        const b = this.trail[(this.tail - 1 - i) % nTrail]
        const f = (t - b.start) / life
        if (f < 0 || f >= 1) break
        const reach = b.d * sign * (0.29 + f * (1 - 0.32 * f) * (0.43 + 0.58 * b.speed))
        const width = b.d * sign * (0.08 + 0.095 * b.speed) * (1 - f * f) * (1 - b.turn * sign * 0.3)
        if (p && p.pen === b.pen && p.start > b.start && p.dx * b.dx + p.dz * b.dz > 0.45) {
          const strength = (1 - f * f) * (0.42 + 0.45 * b.speed)
          const shade = strength * (0.86 + 0.14 * Math.sin(27 * b.start + sign * 4))
          const cu = p === this.front ? p.d * sign * 0.29 : u
          const cv = p === this.front ? p.d * sign * (0.08 + 0.095 * p.speed) * (1 - p.turn * sign * 0.3) : v
          foam.band(
            p.x,
            p.y,
            p.z,
            -p.dz * cu,
            p.dx * cu,
            -p.dz * cv,
            p.dx * cv,
            b.x,
            b.y,
            b.z,
            -b.dz * reach,
            b.dx * reach,
            -b.dz * width,
            b.dx * width,
            shade,
          )
          if (f < 0.39 || Math.sin(b.start * 15 + sign) < 0.68)
            foam.band(
              p.x,
              p.y,
              p.z,
              -p.dz * (cu + cv * 0.91),
              p.dx * (cu + cv * 0.91),
              -p.dz * cv * 0.26,
              p.dx * cv * 0.26,
              b.x,
              b.y,
              b.z,
              -b.dz * (reach + width * 0.91),
              b.dx * (reach + width * 0.91),
              -b.dz * width * 0.26,
              b.dx * width * 0.26,
              shade,
              true,
            )
        }
        p = b
        u = reach
        v = width
      }
    }
    if (moving) {
      const { x, y, z, dx, dz, d, speed } = this.front
      const heading = Math.atan2(dz, dx)
      let a = heading - Math.PI * 0.5
      let r = d * 0.36,
        rise = y
      for (let i = 0; i < 20; i++) {
        const b = a + Math.PI / 20
        const nextR = d * (0.36 + 0.021 * Math.sin(t * 10 + i * 0.74))
        const width = d * (0.121 + 0.088 * speed)
        const nextRise =
          y + d * (0.081 + speed * 0.05) * Math.cos(b - heading) * (0.82 + 0.18 * Math.cos(b * 5 + t * 8))
        const c = Math.cos(a),
          s = Math.sin(a),
          C = Math.cos(b),
          S = Math.sin(b)
        foam.band(
          x,
          rise,
          z,
          c * r,
          s * r,
          c * width,
          s * width,
          x,
          nextRise,
          z,
          C * nextR,
          S * nextR,
          C * width,
          S * width,
          0.75,
        )
        foam.band(
          x,
          rise,
          z,
          c * (r + 0.88 * width),
          s * (r + 0.88 * width),
          c * width * 0.22,
          s * width * 0.22,
          x,
          nextRise,
          z,
          C * (nextR + 0.88 * width),
          S * (nextR + 0.88 * width),
          C * width * 0.22,
          S * width * 0.22,
          0.9,
          true,
        )
        a = b
        r = nextR
        rise = nextRise
      }
    }
    foam.end()
  }

  private drawDrops(t: number) {
    let visible = 0
    const ob = this.ob
    for (const p of this.water) {
      const f = (t - p.start) / p.life
      if (f < 0 || f >= 1 || !p.life) continue
      ob.position.set(p.x + f * p.dx, p.y + 4 * f * (1 - f) * p.height, p.z + f * p.dz)
      const dir = this.dir.set(p.dx, p.height * (4 - 8 * f), p.dz).normalize()
      ob.quaternion.setFromUnitVectors(yAxis, dir)
      const size = p.d * (1 - 0.61 * f * f)
      ob.scale.set(size, size * (1.11 + 1.5 * Math.abs(dir.y)), size)
      ob.updateMatrix()
      this.drops.setMatrixAt(visible++, ob.matrix)
    }
    this.drops.count = visible
    this.drops.visible = visible > 0
    if (visible) {
      const attr = this.drops.instanceMatrix
      attr.clearUpdateRanges()
      attr.addUpdateRange(0, 16 * visible)
      attr.needsUpdate = true
    }
  }

  update(g: Game, floor: number, diameter = g.visual) {
    const t = g.streetTime,
      { x, z, visual: d } = g
    if (g.won || g.indoors || g.showcase > 0 || g.carriage) {
      if (this.wet || this.root.visible || g.waterContact) this.clear(g)
      return false
    }
    if (
      this.time >= 0 &&
      (t < this.time ||
        t - this.time > 1.5 ||
        Math.hypot(x - this.x, z - this.z) >
          Math.max(5, 3 * d + Math.hypot(g.vx, g.vz) * (t - this.time) * 1.5))
    )
      this.clear(g)
    const sim = this.float
    // Standalone effect previews can advance without the Game loop.
    // Normal play consumes the physics result. Drawing a paused frame or
    // growing after a tick must never change the steering force.
    if (sim !== g.buoyancy || sim.advance !== g.streetTime || sim.advance < 0) sim.update(g)
    const wet = sim.wet
    const dt = clamp(t - this.time, 0, 0.16)
    const y = floor + surfaceHeight(d)
    const vx = sim === g.buoyancy ? sim.vx : g.vx,
      vz = sim === g.buoyancy ? sim.vz : g.vz
    const v = Math.hypot(vx, vz)
    const top = g.sea ? 3275 : Math.max(1.85, 2.1 * d ** 0.77)
    const speed = wet ? clamp(v / (top * 1.29), 0, 1) : 0
    const moving = wet && speed > 0.075
    g.waterContact = wet
    g.waterSpeed = speed
    this.immersion = sim.submerged
    this.surface.update(sim, g, floor, diameter)
    if (wet !== this.wet) {
      this.pen++
      this.turn = this.carry = 0
      if (wet && this.time >= 0 && speed > 0.09) {
        this.splash(g, x, y, z, d, 0.28 + speed * 0.79)
        this.lastRing = t
      }
    }
    const shower = streamEnd(g) < 1
    if (shower && !this.shower && t - g.lastShower > 0.6) {
      g.lastShower = t
      this.splash(g, x, y, z, Math.min(3.4, d * 1.25), 0.95)
    }
    this.shower = shower
    if (wet) {
      if (g.lastHit > this.lastHit && g.elapsed - g.lastHit < 0.18 && g.lastImpact?.k === ship)
        this.splash(g, x, y, z, d, Math.max(0.27, g.hitPower))
      if (moving) {
        const f = this.front,
          dx = vx / v,
          dz = vz / v
        if (t - f.start > 0.23 || f.pen !== this.pen) {
          this.pen++
          this.turn = 0
        } else if (dt > 0) {
          const cross = f.dx * dz - f.dz * dx
          const target = clamp(cross / (dt * 2.65), -1, 1)
          this.turn += (target - this.turn) * (1 - Math.exp(-dt * 9))
        }
        f.x = x
        f.y = y
        f.z = z
        f.d = d
        f.start = t
        f.pen = this.pen
        f.dx = dx
        f.dz = dz
        f.speed = speed
        f.turn = this.turn
        const last = this.trail[(this.tail + nTrail - 1) % nTrail]
        if (!this.tail || last.pen !== this.pen || t - last.start >= 0.038)
          Object.assign(this.trail[this.tail++ % nTrail], f)
        this.spray(dt, f)
        this.stop = t + 1.45
      } else if (t - this.lastRing > 0.78) {
        this.ring(t, x, y, z, d, 0.054)
        this.lastRing = t
      }
    }
    this.lastHit = g.lastHit
    this.time = t
    this.x = x
    this.z = z
    this.wet = wet
    this.root.visible = wet || t < this.stop
    if (this.root.visible) {
      this.foamLine(t, moving, d, y)
      this.drawDrops(t)
    } else this.drops.count = 0
    return wet
  }
}
