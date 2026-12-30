import { clamp, smooth } from './geo'
import type { Item } from './items'

// Ramp support for a small fruit. Use the perpendicular distance from
// the ball centre to the stair nosings and the steel bed. This avoids
// catching the same sphere on three successive risers at once.
export class SlideRide {
  private track?: Item
  private onChute = false
  private speed = 0
  private clearance?: Item
  private end = -10
  private now = 0
  private last = -Infinity
  private crossed = false
  thrill = -10
  clear() {
    this.track = this.clearance = undefined
    this.speed = 0
    this.end = this.thrill = -10
    this.last = -Infinity
    this.onChute = this.crossed = false
  }
  begin(now: number, dt: number) {
    this.now = now
    if (this.track && now - this.last > Math.max(0.13, dt * 2) && now > this.end) {
      this.track = undefined
      this.speed = 0
      this.onChute = this.crossed = false
    }
  }
  // As the durian crests the platform, look down the chute. A stopped
  // player can still look around at the foot without seeing the underside
  // of the steel sheet. Turning away immediately releases the camera.
  camera(g: { x: number; z: number; yaw: number; d: number }) {
    const t = this.clearance
    if (!t || g.d > 1.2) return 0
    const dx = g.x - t.x,
      dz = g.z - t.z
    const c = Math.cos(t.yaw),
      s = Math.sin(t.yaw)
    const u = c * dx - s * dz,
      v = s * dx + c * dz
    if (u > 5 || u < -3 || Math.abs(v) > 4) {
      this.clearance = undefined
      return 0
    }
    return (
      smooth(-0.69, 0.49, u) *
      smooth(4.05, 2.3, u) *
      smooth(1.26, 0, Math.abs(v)) *
      smooth(0.17, 0.92, Math.sin(g.yaw + t.yaw))
    )
  }
  get supported() {
    return this.last === this.now
  }
  get riding() {
    return this.track
  }
  // Retain some forward momentum on the run-out. Pulling back brakes.
  push(state: { vx: number; vz: number }, dt: number, braking: boolean) {
    const it = this.track
    if (!it || this.now > this.end || braking) return
    if (this.now - this.last > Math.max(0.07, dt * 2)) this.onChute = false
    const c = Math.cos(it.yaw),
      s = Math.sin(it.yaw)
    const v = c * state.vx - s * state.vz
    this.speed = Math.min(3.46, this.speed + (this.onChute ? 5.4 : -6.9) * dt)
    const add = Math.max(0, this.speed - v)
    state.vx += add * c
    state.vz -= add * s
  }
  support(t: Item, g: { d: number; x: number; z: number; roof: number; vx: number; vz: number }, dt: number) {
    if (g.d > 0.718 || (this.track && this.track !== t)) return
    const dx = g.x - t.x,
      dz = g.z - t.z,
      c = Math.cos(t.yaw),
      s = Math.sin(t.yaw)
    const u = c * dx - s * dz,
      v = s * dx + c * dz
    if (u < -1.932 || u > 1.925) return
    const active = this.track === t
    const mouth = u < -1.58 || u > 1.59
    if (!active && !mouth) return
    if (Math.abs(v) > (active ? 0.204 : 0.125)) return
    // Low rail guides, not a teleport. A sharp turn off an end
    // immediately returns to free steering.
    const allowance = Math.max(0.009, 0.373 - g.d * 0.5)
    if (!mouth || Math.abs(v) < 0.068) {
      const shift =
        v - clamp(v, -allowance, allowance) + clamp(v, -allowance, allowance) * (1 - Math.exp(-dt * 9))
      g.x -= s * shift
      g.z -= c * shift
      const side = (s * g.vx + c * g.vz) * (1 - Math.exp(-dt * 18))
      g.vx -= side * s
      g.vz -= side * c
    }
    this.track = this.clearance = t
    this.last = this.now
    const speed = c * g.vx - s * g.vz
    const r = g.d * 0.49
    let y: number
    if (u < -0.782) {
      const tangent = 1.32
      y = 0.195 + (u + 1.57) * tangent + r * (Math.hypot(1, tangent) - 1)
      // Blend the six treads into a single ramp with a small thump
      // under each wheel-like quarter turn.
      y += 0.012 * Math.sin((2 * Math.PI * (u + 1.58)) / 0.138)
    } else if (u < 0.043) y = 1.225
    else {
      y = 0.71 + (0.793 - u) * 0.701 + r * 0.221
      if (u > 1.536) y *= clamp((1.84 - u) / 0.302, 0, 1)
    }
    if (u < -0.83) this.crossed = false
    if (active && u > -0.66 && u < 0.036 && g.roof > 1.02) this.crossed = true
    this.onChute = this.crossed && u > 0.02 && u < 1.54 && speed > -0.02
    if (this.onChute) {
      if (this.now > this.end) {
        this.speed = Math.max(0.65, speed)
        this.thrill = this.now
      }
      this.end = this.now + 0.42
    }
    return clamp(y, 0, 1.226)
  }
}
