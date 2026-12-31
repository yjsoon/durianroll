import { clamp, smooth } from './geo'

// Distances in the integrator are metres. Divide by diameter *at this
// step* so a landing still feels heavy when the durian is block-sized.
export class Traction {
  momentum = 0
  // The control vector is in world space. Rotate the camera with an
  // unchanged travel direction and the rolling energy stays the same.
  // Tiny stick movements are always available for lining up a pickup.
  pace(inside: boolean, sea: boolean, boost: boolean, force: number) {
    const gain = inside ? 0.245 : sea ? 0.23 : 0.49
    return 1 + this.momentum * gain * (boost ? 0.48 : 1) * smooth(0.31, 0.96, force)
  }
  run(dt: number, x: number, z: number, dx: number, dz: number, speed: number) {
    const input = Math.hypot(x, z)
    const full = Math.max(1, input)
    // Measure progress down the requested line, after sliding against
    // columns, braking, climbing and being pushed back out of walls.
    const travel = (dx * x + dz * z) / (full * speed * dt)
    const power = smooth(0.37, 0.94, input)
    const grip = smooth(0.19, 0.84, travel)
    const flow = power * grip
    const loss = (1 - flow) * (input > 0.25 ? 4.7 : 3.5)
    this.momentum = clamp(this.momentum * Math.exp(-loss * dt) + dt * flow * 0.267, 0, 1)
  }
  impact(power: number) {
    this.momentum *= 1 - smooth(0.24, 0.94, power)
  }
  speed = 0
  skid = 0
  lean = 0
  brake = 0
  falling = 0
  landing = -10
  power = 0
  private vx = 0
  private vz = 0
  private distance = 0
  private fastest = 0
  private coast = 0
  private last = 0
  reset() {
    this.momentum = 0
    this.speed = this.skid = this.lean = this.brake = this.falling = this.power = 0
    this.vx = this.vz = this.distance = this.fastest = this.coast = this.last = 0
    this.landing = -10
  }
  // Sample displacement *after* wall separation. A command into a wall
  // can't spin the husk forever, raise dust, or play a rolling sound.
  sample(
    time: number,
    dt: number,
    d: number,
    dx: number,
    dz: number,
    dy: number,
    slide: boolean,
    air: boolean,
  ) {
    if (dt <= 0 || d <= 0) return
    if (air) {
      if (this.last) {
        const momentum = this.momentum
        this.reset()
        this.momentum = momentum
      }
      return
    }
    this.last = time
    const scale = 1 / (d * dt)
    const vx = dx * scale,
      vz = dz * scale
    const speed = Math.hypot(vx, vz)
    if (speed > 9) {
      this.reset()
      return
    }
    // Low-pass over a short arc. A glancing bank produces a sideways
    // load, a reversal pushes on the leading edge and a stop dies away.
    const f = 1 - Math.exp(-dt * 11),
      lag = 1 - Math.exp(-dt * 7)
    const n = Math.hypot(this.vx, this.vz)
    const length = Math.max(1.05, speed, n)
    const side = (this.vx * vz - this.vz * vx) / length
    const decel = n - (this.vx * vx + this.vz * vz) / Math.max(0.01, n)
    const slip = clamp((Math.abs(side) * 1.42 + Math.max(0, decel)) * 0.88, 0, 1)
    this.skid += (slip - this.skid) * f
    this.speed += (speed - this.speed) * f
    this.lean += (clamp(side * 1.34, -1, 1) - this.lean) * f
    this.brake += (clamp(decel, -0.72, 1) - this.brake) * f
    this.vx += (vx - this.vx) * lag
    this.vz += (vz - this.vz) * lag

    // Count a descent once. A table edge which becomes two steps
    // must not machine-gun the effect as the support point changes.
    const down = -dy * scale
    if (slide) {
      this.distance = this.fastest = this.coast = this.falling = 0
      return
    }
    if (down > 0.09) {
      this.coast = 0
      this.distance += -dy / d
      this.fastest = Math.max(this.fastest, down)
      this.falling = smooth(0.027, 0.18, this.distance) * smooth(0.08, 0.75, down)
    } else if (this.distance) {
      this.coast += dt
      if (down < -0.016 || this.coast >= 0.024) {
        if (this.distance > 0.084 && this.fastest > 0.46 && time - this.landing > 0.4) {
          this.landing = time
          this.power = clamp(
            0.75 * smooth(0.077, 0.397, this.distance) + 0.25 * smooth(0.34, 1.48, this.fastest),
            0.145,
            1,
          )
        }
        this.distance = this.fastest = this.falling = this.coast = 0
      }
    }
  }
  compress(now: number) {
    const age = now - this.landing
    if (age < 0 || age > 0.4) return 0
    // Lose most of the energy in the first squash. Let the rind spring
    // once before settling, with no repeated camera bob.
    return Math.sin(age * 27) * Math.exp(-age * 7.4) * this.power
  }
}
