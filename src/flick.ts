import type { Item } from './items'
import { smooth } from './geo'
import type { Game } from './game'

export const windUp = 0.62,
  burstLength = 0.54,
  flickBonus = 300
const recover = 1.18
// The intent is polled once per physics tick. Pausing, cancelling pointer
// capture or leaving the page cannot release a stored shot on resume.
export class Flick {
  held = false
  winding = 0
  fired = -10
  scored = -10
  struck = -10
  power = 0
  x = 0
  z = -1
  strength = 0
  private spent = false
  private types = new Set<number>()
  get progress() {
    return this.types.size
  }
  get fill() {
    return Math.min(1, this.winding / windUp)
  }
  get blocked() {
    return this.spent
  }
  get running() {
    return this.strength > 0
  }
  get drawing() {
    return this.winding > 0
  }
  canWind(g: Game) {
    return (
      !g.sea &&
      !g.cruise &&
      !g.won &&
      !g.result &&
      g.showcase <= 0 &&
      !g.slide.supported &&
      g.elapsed - this.fired > recover
    )
  }
  cancel() {
    this.held = false
    this.winding = 0
    this.spent = false
  }
  clear() {
    this.cancel()
    this.fired = this.scored = this.struck = -10
    this.strength = this.power = 0
    this.types.clear()
  }
  // Called before translation. Use a world bearing on launch, so looking
  // behind you during the dash will not abruptly reverse it.
  advance(g: Game, dt: number, side: number, forward: number) {
    if (g.sea || g.cruise || g.slide.supported || g.won || g.showcase > 0) {
      this.winding = this.strength = 0
      this.spent = this.held
      return
    }
    if (!this.held) this.spent = false
    if (this.held && !this.spent) {
      if (!this.canWind(g)) this.spent = true
      else {
        const hasDir = Math.hypot(side, forward) > 0.19
        const angle = g.yaw + (hasDir ? Math.atan2(side, forward) : 0)
        this.x = Math.sin(angle)
        this.z = -Math.cos(angle)
        this.winding = Math.min(windUp, this.winding + dt)
      }
    }
    if (!this.held && this.winding) {
      if (this.winding >= 0.08) {
        this.power = 0.36 + 0.64 * smooth(0.08, windUp, this.winding)
        this.fired = g.elapsed
        this.strength = this.power
        this.types.clear()
      }
      this.winding = 0
    }
    if (this.running) {
      const along =
        (this.x * Math.cos(g.yaw) + this.z * Math.sin(g.yaw)) * side +
        (this.x * Math.sin(g.yaw) - this.z * Math.cos(g.yaw)) * forward
      if (along < -0.44 && g.elapsed > this.fired + 0.068) this.strength = 0
      else this.strength = this.power * smooth(burstLength, 0.18, g.elapsed - this.fired)
    }
  }
  hit(time: number, normal: number) {
    if (!this.running || normal < 0.48) return
    this.strength = 0
    this.struck = time
  }
  collect(g: Game, t: Item) {
    if (!this.running || this.progress >= 3 || t.s < g.d * 0.038 || this.types.has(t.k)) return
    this.types.add(t.k)
    if (this.progress === 3) {
      this.scored = g.elapsed
      g.points += flickBonus
    }
  }
}
