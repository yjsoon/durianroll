import { canTake, requirement, type Game, type Item } from '../../game'
import type { HitNotice } from '../../guide'
import { aisle, marketLimit } from '../../market'

// Match the end of the travelator in Game.constrainHall.
export const marketExit = { name: 'Market exit', ...aisle(49.48, 0) }

const readTime = 2.5

export class MarketBumps {
  private seen: string[] = []
  private item?: Item
  private hitAt = 0
  private shownAt?: number
  private left = 0

  bump(g: Game, item: Item, power: number) {
    if (
      this.seen.length >= 3 || this.item || !item.indoor || !g.indoors || power < 0.29 ||
      g.taken.has(item.id) || item.toss?.airborne || item.s * 4 > marketLimit ||
      canTake(g.d, item.s) || this.seen.includes(item.id)
    ) return
    this.item = item
    this.hitAt = g.elapsed
    this.left = readTime
    this.seen.push(item.id)
  }

  read(g: Game, cue: HitNotice | undefined, paused: boolean): HitNotice | undefined {
    const item = this.item
    if (!item) return cue
    if (this.shownAt !== undefined) this.left -= g.elapsed - this.shownAt
    this.shownAt = undefined
    // Leave time for catch and floor cues, but never revive a stale hint
    // after leaving the hall or growing enough to take the item.
    if (
      !g.indoors || g.won || g.showcase > 0 || this.left <= 0 || g.elapsed - this.hitAt >= 6 ||
      g.taken.has(item.id) || item.toss?.airborne || canTake(g.d, item.s)
    ) {
      this.item = undefined
      return cue
    }
    if (paused || (cue && (cue.kind !== 'hit' || cue.duration === Infinity))) return cue
    this.shownAt = g.elapsed
    return { text: 'Too big now · fits at ' + requirement(item.s * 4), kind: 'size', age: readTime - this.left, duration: readTime }
  }
}
