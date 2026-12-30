import type { Item } from './items'

// Holding the stick against a ledge uses the same reach as a boost,
// without its extra speed. A glancing hit or coasting is not a hold.
export const holdDelay = 0.52
export class Scramble {
  ledge?: Item
  since = -Infinity
  private touched = -Infinity
  private dx = 0
  private dz = 0

  clear() {
    this.ledge = undefined
    this.since = this.touched = -Infinity
  }
  aim(now: number, dx: number, dz: number) {
    this.dx = dx
    this.dz = dz
    if (this.ledge && (now - this.touched > 0.114 || (!dx && !dz))) this.clear()
  }
  // One shelf at a time. The brief grace period bridges tiny gaps in
  // the outline and prevents two sides of a tight corner fighting.
  push(t: Item, now: number, nx: number, nz: number) {
    if (this.ledge && this.ledge.id !== t.id) return false
    if (this.dx * nx + this.dz * nz > -0.17) return false
    if (!this.ledge) {
      this.since = now
      this.ledge = t
    }
    this.touched = now
    return now - this.since >= holdDelay
  }
}
