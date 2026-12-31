export const steerDelay = 0.85

// Observe rigid contacts and resolved travel without taking part in movement.
export class WallHold {
  held = 0
  private x = 0
  private z = 0
  private hit = false

  begin() {
    const previous = this.held
    // Early returns (rides, transitions, etc.) leave no active hold.
    this.held = this.x = this.z = 0
    this.hit = false
    return previous
  }

  aim(x: number, z: number, input: number) {
    if (input < 0.2) return
    this.x = x / input
    this.z = z / input
  }

  contact(nx: number, nz: number) {
    if (this.x * nx + this.z * nz < -0.6) this.hit = true
  }

  finish(previous: number, dt: number, dx: number, dz: number, travel: number) {
    // Count movement along the wall too: sliding past it is an escape.
    if (this.hit && dx * dx + dz * dz < (travel * 0.18) ** 2) this.held = previous + dt
    this.x = this.z = 0
  }
}
