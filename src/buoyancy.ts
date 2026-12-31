import type { Game } from './game'
import { clamp, smooth } from './geo'
import type { Shore } from './water'

// Displaced water as a fraction of a sphere's volume. h is the height of
// the submerged spherical cap divided by the ball's diameter.
export function displaced(h: number) {
  const t = clamp(h, 0, 1)
  return t * t * (3 - 2 * t)
}
export function surfaceHeight(d: number) {
  return Math.max(0.018, 0.0033 * d)
}
// A floating body is integrated independently of road/roof height. This
// lets a crest heave the whole pile without vaulting an obstacle, toggling
// water contact at the peak or sending a jolt up through the camera.
export class Buoyancy {
  submerged = 0
  velocity = 0
  resistance = 0
  vx = 0
  vz = 0
  speed = 0
  wet = false
  bankLift = 0
  roll = 0
  advance = -Infinity
  private depth = 0
  private x = Infinity
  private z = Infinity
  private diameter = 0
  private previousSpeed = 0
  private lastTaken = 0
  private cargo = 0
  constructor(readonly shore: Shore) {}
  reset() {
    this.advance = -Infinity
    this.submerged =
      this.velocity =
      this.resistance =
      this.speed =
      this.vx =
      this.vz =
      this.depth =
      this.roll =
      this.bankLift =
      this.cargo =
      this.previousSpeed =
        0
    this.wet = false
    this.x = this.z = Infinity
  }
  // Remember a heave in progress. Recompute contact from the current
  // shoreline after inventory and map restoration. A saved splash cannot
  // create water under dry ground or restore horizontal movement.
  save() {
    if (this.wet) return [this.depth, this.velocity, this.roll, this.bankLift, this.cargo, this.submerged]
  }
  restore(g: Game, water: number[]) {
    if (water.length !== 6 || !water.every(Number.isFinite) || !this.shore.contact(g)) return
    this.reset()
    this.update(g)
    this.depth = clamp(water[0], 0, 0.488)
    this.velocity = clamp(water[1], -2, 2)
    this.roll = clamp(water[2], -0.024, 0.024)
    this.bankLift = clamp(water[3], 0, 1)
    this.cargo = clamp(water[4], 0, 0.061)
    this.submerged = clamp(water[5], 0, 0.464)
    this.resistance = smooth(0, 0.24, this.submerged) * smooth(110, 16, g.visual)
  }
  update(g: Game, floatHeight = 0) {
    const t = g.streetTime,
      d = g.visual
    const dt = t - this.advance
    const dx = g.x - this.x,
      dz = g.z - this.z
    const jump =
      dt < 0 ||
      dt > 0.42 ||
      dx * dx + dz * dz > Math.max(3.3, d * 2.4) ** 2 ||
      d > 1.8 * this.diameter ||
      d < 0.55 * this.diameter
    const wet = this.shore.contact(g)
    if (jump) {
      this.reset()
      this.lastTaken = g.count
    }
    this.advance = t
    this.diameter = d
    this.x = g.x
    this.z = g.z
    this.vx = jump || !dt ? g.vx : dx / dt
    this.vz = jump || !dt ? g.vz : dz / dt
    const v = Math.hypot(this.vx, this.vz)
    const limit = g.sea ? 3275 : Math.max(1.85, 2.1 * d ** 0.77)
    const speed = clamp(v / (limit * 1.29), 0, 1.4)
    const energy = clamp(speed, 0, 1)
    const step = jump ? 0 : dt
    const first = !this.wet
    this.wet = wet
    g.waterContact = wet
    g.waterSpeed = this.speed = wet ? energy : 0
    if (!wet) {
      this.depth =
        this.submerged =
        this.velocity =
        this.roll =
        this.resistance =
        this.cargo =
        this.bankLift =
          0
      this.previousSpeed = 0
      this.lastTaken = g.count
      return
    }
    // The load displaces more water on arrival. Small crumbs have a
    // proportionally small impulse even if several arrive in one tick.
    const extra = g.count - this.lastTaken
    if (extra > 0 && !first) this.cargo = Math.min(0.061, this.cargo + 0.005 * extra)
    this.lastTaken = g.count
    const scale = smooth(12, 600, d)
    const skim = smooth(0.16, 1.4, speed)
    const surface = 0.024 * Math.sin(t * 4.53 + g.x * 0.023) + 0.012 * Math.sin(t * 2.57 + g.z * 0.031)
    // Share the lift with a yielding float through the same damped motion
    // as a wave. Even a small fruit on a beach ball stays partly immersed.
    const rise = Math.min(0.15, (0.6 * floatHeight) / d)
    const target = 0.311 - 0.067 * skim - 0.087 * scale + this.cargo - rise
    // A moving body rises on its bow wave. Idle chop is in world space,
    // not tied to camera heading or frame count.
    const chop = surface * (1 - 0.72 * skim)
    if (jump) {
      this.depth = target
      this.previousSpeed = energy
    } else if (first) {
      this.depth = 0
      this.velocity = 0.42 + 1.16 * energy
    }
    const targetVolume = displaced(target)
    const rate = 1 - 0.3 * smooth(0.7, 46, d)
    const n = Math.max(1, Math.ceil(step * 120))
    const h = (step * rate) / n
    for (let i = 0; i < n; i++) {
      const lift = displaced(this.depth + 0.33 * chop) - targetVolume
      const damping = (5.65 + 2.42 * Math.abs(this.velocity)) * this.velocity
      this.velocity -= h * (72 * lift + damping)
      this.depth = clamp(this.depth + h * this.velocity, 0, 0.488)
    }
    this.cargo *= Math.exp(-step * 2.54)
    if (step > 0) {
      this.roll = clamp(
        this.roll * Math.exp(-step * 6) + (this.previousSpeed - energy) * 0.018,
        -0.024,
        0.024,
      )
      this.previousSpeed = energy
    }
    // As the leading rim reaches a dry bank it begins to climb onto
    // the paving before the centre crosses it. Only probe in motion.
    let bank = 0
    if (d < 80 && v > 0.08) {
      const ahead = (d * 0.47) / v
      if (!this.shore.contactAt(g, g.x + this.vx * ahead, g.z + this.vz * ahead)) bank = 0.66
      if (bank && !this.shore.contactAt(g, g.x + this.vx * ahead * 0.44, g.z + this.vz * ahead * 0.44))
        bank = 1
    }
    const lift = bank > this.bankLift ? 23 : 12
    this.bankLift += (bank - this.bankLift) * (1 - Math.exp(-step * lift))
    this.submerged = clamp((this.depth + chop + this.roll) * (1 - this.bankLift), 0, 0.464)
    // Let a small durian carry a little speed on release and carve a
    // wider turn. Preserve steering and braking during island hopping.
    this.resistance = smooth(0, 0.24, this.submerged) * smooth(110, 16, d)
  }
}
