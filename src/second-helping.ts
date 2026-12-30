import { marketLimit } from './market'
import type { Game } from './game'
import type { Item } from './items'

// Bump something while small, learn what it costs, then double back for
// exactly that object. Only track a single local target. A bonus never
// relaxes the four-to-one check and never changes the diameter or clock.
export const returnBonus = 250
export class SecondHelping {
  target?: Item
  private met = -Infinity
  ready = -Infinity
  won = -Infinity
  loot?: Item
  count = 0
  clear() {
    this.target = this.loot = undefined
    this.met = this.ready = this.won = -Infinity
  }
  private nearby(g: Game, t: Item) {
    // Most scenery spans its own centre. Use its extent, too, so a
    // player beside a long building is never told it's far away.
    return Math.hypot(g.x - t.x, g.z - t.z) < Math.max(13, Math.max(g.d, t.s * 4) * 8) + t.r
  }
  bump(g: Game, t: Item) {
    const limit = t.s * 4
    if (
      g.sea ||
      g.cruise ||
      t.k < -2 ||
      t.table ||
      t.motion ||
      limit <= g.d + 1e-7 ||
      limit > g.d * 6.8 ||
      (g.indoors && limit > marketLimit) ||
      g.hitPower < 0.32 ||
      g.elapsed - this.won < 2.05
    )
      return
    // Don't lose a nearly collectible stool to a much harder wall.
    if (
      this.target &&
      (this.ready > -Infinity || this.target.s <= t.s) &&
      this.nearby(g, this.target) &&
      g.elapsed - this.met < 23
    )
      return
    this.target = t
    this.met = g.elapsed
    this.ready = -Infinity
  }
  update(g: Game) {
    const t = this.target
    if (!t) return
    const armed = this.ready !== -Infinity
    if (
      g.sea ||
      g.cruise ||
      !!t.indoor !== g.indoors ||
      g.taken.has(t.id) ||
      g.elapsed - this.met > 38 ||
      (armed && g.elapsed - this.ready > 12) ||
      (!this.nearby(g, t) && g.elapsed - this.met > 1)
    ) {
      this.target = undefined
      this.ready = -Infinity
      return
    }
    if (!armed && g.eligible(t)) this.ready = g.elapsed
  }
  // Called only after game.eligible has accepted this exact ID.
  claim(g: Game, t: Item) {
    if (!this.target || t.id !== this.target.id) return false
    const valid =
      g.elapsed - this.met >= 0.32 &&
      !!t.indoor === g.indoors &&
      this.target.s * 4 <= g.d + 1e-7 &&
      this.nearby(g, t)
    this.target = undefined
    this.ready = -Infinity
    if (!valid) return false
    this.loot = t
    this.won = g.elapsed
    this.count++
    return true
  }
  scored(g: Game, t: Item) {
    return this.won === g.elapsed && this.loot?.id === t.id
  }
}
