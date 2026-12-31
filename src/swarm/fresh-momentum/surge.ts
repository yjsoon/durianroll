import { growth, type Game } from '../../game'
import { fillFraction } from '../../estate'
import { smooth } from '../../geo'
import type { Item } from '../../items'

// From 22 m the growth bank is nearly always full, so the street grows on
// a clock and the cap throws most pickups away. Give the best of those a
// short push instead. Size, bank, thresholds and game clocks are never
// written here; the only output is the pace multiplier.

/** The bank cap switches at this diameter. Below it most growth is used.
 * The market hall stops counting as indoors at 9 m, so no surge starts inside. */
export const band = 22
/** Discarded growth, as a share of the best bite at this size, that counts. */
export const good = 0.5
/** Momentum lent by a perfect bite. Outdoors that is +24.5% of base speed. */
export const peak = 0.5
/** Decay per second: half of a surge is gone after 0.46 s. */
export const fade = 1.5
/** The next surge can start once the last has faded to this level. */
export const floor = 0.04

export class Fresh {
  /** Borrowed momentum, 0 to `peak`. Never saved. */
  surge = 0
  count = 0
  /** A full meter. The lap tools raise it to price a faster surge. */
  ceiling = 1
  open(g: Game) {
    return !g.sea && !g.trial && g.d >= band
  }
  /** `add` metres were offered by a real pickup and the cap discarded `lost`. */
  spill(g: Game, t: Item, add: number, lost: number) {
    if (!(lost > 0) || this.surge >= floor || !this.open(g)) return
    // 1 = a solid object of the largest span the durian can take, with
    // every centimetre of its growth discarded.
    const best = growth(g.d, g.d / 4)
    const bite = Math.min(1, ((growth(g.d, t.s) * fillFraction(t.k)) / best) * Math.min(1, lost / add))
    if (bite < good) return
    this.surge = peak * bite
    this.count++
  }
  /** The stock pace, read at the momentum the surge lends for this step. */
  pace(g: Game, dt: number, boost: boolean, force: number) {
    const load = g.traction,
      m = load.momentum
    // Reversing, a Flick, Cruise control and map jumps zero the meter.
    if (m === 0 || !this.open(g)) this.surge = 0
    if (!this.surge) return load.pace(g.indoors, g.sea, boost, force)
    // Never past a full meter: no speed the stock game cannot reach.
    load.momentum = Math.min(this.ceiling, m + this.surge)
    const pace = load.pace(g.indoors, g.sea, boost, force)
    load.momentum = m
    this.surge *= Math.exp(-fade * dt)
    if (this.surge < 0.001) this.surge = 0
    return pace
  }
  /** A solid hit costs the surge the same share it costs the meter. */
  impact(power: number) {
    this.surge *= 1 - smooth(0.24, 0.94, power)
  }
}
