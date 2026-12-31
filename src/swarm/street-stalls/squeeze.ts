// Walls push the durian out one at a time. That is enough wherever a place
// that fits exists, and it lets a fruit a little wider than a street slide
// along it. It fails when banked growth swells the durian inside a pocket:
// once three walls surround a body larger than every gap between them, each
// push lands it inside the next wall and the cycle returns to the same point
// on every step, whatever the player holds.
//
// Squeeze spots that cycle and hands the step back to the stick: the durian
// wades slowly through whatever pinned it until the walls stop pushing back.
import type { Game } from '../../game'
import { Ticket } from '../coat-check'

// Pinned for this long before the walls give. A single odd step can't start it.
export const holdSeconds = 0.2
// Fraction of rolling speed while wading. Below the 0.3 that counts as a hit.
export const wadePace = 0.29
// Wading ends once the walls have stopped fighting the stick for this long.
export const releaseSeconds = 0.15
// After a wade the walls may move the durian at most this many times its
// rolling speed, or this many diameters a second if that is faster.
export const easePace = 3
export const easeSpans = 1.5
// Normals within this of a half turn count as a corridor, which slides.
const corridor = 0.12
const most = 12

export class Squeeze {
  wading = false
  // Seconds of play spent wading, for tests and reports.
  waded = 0
  private stamp = NaN
  private count = 0
  private angles = new Float64Array(most)
  private held = 0
  private clear = 0
  private easing = false
  private ticket = new Ticket()

  // Travel and anything else that puts the durian down somewhere new. The
  // walls there never pinned it.
  reset() {
    this.stamp = NaN
    this.count = 0
    this.endWade()
  }
  private endWade() {
    this.wading = this.easing = false
    this.held = this.clear = 0
  }
  // One solid push-out in the current step. Climbable, soft and moving
  // contacts never arrive here.
  push(now: number, nx: number, nz: number) {
    if (now !== this.stamp) {
      this.stamp = now
      this.count = 0
    }
    if (this.count < most) this.angles[this.count++] = Math.atan2(nz, nx)
  }
  // No direction leads away from every wall that pushed: the largest gap
  // between neighbouring normals is under a half turn.
  private surrounded() {
    const n = this.count,
      a = this.angles
    if (n < 3) return false
    for (let i = 1; i < n; i++) {
      const v = a[i]
      let j = i - 1
      for (; j >= 0 && a[j] > v; j--) a[j + 1] = a[j]
      a[j + 1] = v
    }
    let gap = a[0] + 2 * Math.PI - a[n - 1]
    for (let i = 1; i < n; i++) gap = Math.max(gap, a[i] - a[i - 1])
    return gap < Math.PI - corridor
  }
  // Call once per step after the walls have pushed. `wishX` and `wishZ` are
  // the velocity the stick asks for. Returns true while it owns the step.
  settle(game: Game, oldX: number, oldZ: number, dt: number, wishX: number, wishZ: number) {
    // A missed step invalidates the previous wade, but the normals just
    // gathered at this position still count towards a new one.
    if (this.ticket.lapsed(game, oldX, oldZ, dt)) this.endWade()
    const owns = this.decide(game, oldX, oldZ, dt, wishX, wishZ)
    this.ticket.stamp(game)
    return owns
  }
  private decide(game: Game, oldX: number, oldZ: number, dt: number, wishX: number, wishZ: number) {
    if (game.elapsed !== this.stamp) this.count = 0
    const pinned = this.count > 2 && this.surrounded()
    if (!this.wading) {
      if (this.easing) this.ease(game, oldX, oldZ, dt, wishX, wishZ)
      this.held = pinned ? this.held + dt : 0
      if (this.held < holdSeconds) return false
      this.wading = true
      this.easing = false
      this.held = this.clear = 0
    }
    // Hand back only when the walls would carry the durian the way it is
    // going. Pushed back against the stick, it would be pinned again. With
    // the stick centred it waits where it is rather than sliding back in.
    const against = wishX || wishZ ? (game.x - oldX) * wishX + (game.z - oldZ) * wishZ < 0 : this.count > 0
    this.clear = pinned || against ? 0 : this.clear + dt
    if (this.clear >= releaseSeconds) {
      this.wading = false
      this.easing = true
      this.ease(game, oldX, oldZ, dt, wishX, wishZ)
      return false
    }
    this.waded += dt
    game.vx = wishX * wadePace
    game.vz = wishZ * wadePace
    game.x = oldX + game.vx * dt
    game.z = oldZ + game.vz * dt
    return true
  }
  // The first pushes after a wade can span most of a diameter. Spread them
  // over a few frames, then leave the walls alone again.
  private ease(game: Game, oldX: number, oldZ: number, dt: number, wishX: number, wishZ: number) {
    const dx = game.x - oldX,
      dz = game.z - oldZ
    const far = Math.hypot(dx, dz)
    const limit = Math.max(easePace * Math.hypot(wishX, wishZ), easeSpans * game.visual) * dt
    if (far <= limit) {
      this.easing = false
      return
    }
    game.x = oldX + (dx * limit) / far
    game.z = oldZ + (dz * limit) / far
  }
}
