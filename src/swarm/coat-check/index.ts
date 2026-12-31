// A wade is a ticket for the walls that pinned the durian, good only where
// it was issued. Travel, a cable ride, an outing or a stretch of expressway
// puts the durian somewhere else without a street step in between, and a
// ticket carried there would let it wade through walls that never held it.
//
// Ticket notes when and where the street last settled. Squeeze asks it on
// each step whether that step follows on, and starts afresh when it doesn't.
import type { Game } from '../../game'

// No street step leaves the durian further than this many diameters from
// where the walls last settled it.
export const reach = 0.5
// Seconds of play clock that may go missing between two steps in a row.
const slack = 1e-6

export class Ticket {
  private time = NaN
  private x = 0
  private z = 0
  // Where the step being settled began, and how long it is. True unless the
  // last settled step ended there, one `dt` of play ago.
  lapsed(game: Game, oldX: number, oldZ: number, dt: number) {
    return !(
      Math.abs(game.elapsed - dt - this.time) <= slack &&
      Math.hypot(oldX - this.x, oldZ - this.z) <= game.visual * reach
    )
  }
  // Call when the walls and the wade have finished with the step.
  stamp(game: Game) {
    this.time = game.elapsed
    this.x = game.x
    this.z = game.z
  }
}
