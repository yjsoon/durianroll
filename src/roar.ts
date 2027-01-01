import { bayItems, charm, cub } from './bay-souvenirs'
import { lion } from './merlion-jet'
import { requirement, type Game } from './game'
import type { Item } from './items'
import type { GoalPoint } from './guide'

// One Good Roar. The first lion that counts banks the result and ends the
// outing. Everything else at Merlion Park is an ordinary pickup.
export const roarTime = 180
export const roarKey = 'sgRoar'
export const roarStart = { x: -174.1, z: -174, d: 0.6, yaw: 0.24, hall: false }
export const roarPitch = 0.092
export const roarIntro = 'The first lion you roll up is your score. Dodge the keyrings and grow for a bigger one!'
// The lion stays on the fruit for a moment before the result appears.
const beat = 1.1
const statue = 'LMerlion'
// Pickups need a durian four times as wide. The sites are the fixed
// placements, for the compass when the park tile is out of range.
export const prizes = [
  { name: 'Merlion keyring', short: 'Keyring', need: 4 * bayItems[charm - cub][1], cheer: 'Pocket-sized roar!', x: -181.2, z: -188.6 },
  { name: 'Merlion cub', short: 'Cub', need: 4 * bayItems[0][1], cheer: 'Not bad lah!', x: -188.8, z: -199 },
  { name: 'Merlion', short: 'Merlion', need: 34.4, cheer: 'One good roar!', x: lion.x, z: lion.z },
] as const
// Street pickups under a fiftieth of the durian's width leave the world
// (see pavements.ts), so a keyring can only be caught up to 4.3 m.
export const keyringLimit = prizes[0].need / 4 / 0.02
export const roarTier = (t: Item) => (t.k === charm ? 0 : t.k === cub ? 1 : t.id === statue ? 2 : -1)

export type RoarResult = { tier: number; time: number }
// The largest lion wins. Time only separates two of the same lion.
export const betterRoar = (run: RoarResult, best?: RoarResult) =>
  !best || run.tier > best.tier || (run.tier === best.tier && run.time < best.time)
export function readRoar(text: string | null): RoarResult | undefined {
  const [tier, time] = (text ?? '').split(':').map(Number)
  if (Number.isInteger(tier) && tier >= 0 && tier < prizes.length && time > 0 && time <= roarTime)
    return { tier, time }
}
export const roarLabel = (r: RoarResult) => prizes[r.tier].short + ' in ' + r.time.toFixed(1) + 's'

export class Roar {
  banked = -1
  time = 0
  private tier = 0
  private top(g: Game) {
    const size = g.d + g.bank
    let i = 0
    while (i < prizes.length - 1 && prizes[i + 1].need <= size + 1e-7) i++
    return i
  }
  private seen: Item[] = []
  private scanned = -Infinity
  // Only the biggest lion the durian can lift counts. Growth already in
  // the bank counts too, so a close call goes the player's way. Between
  // the last visible keyring and the cub, nothing counts: -1.
  live(g: Game) {
    const i = this.top(g)
    return i || g.d <= keyringLimit ? i : -1
  }
  // The first lion the durian still has to grow for.
  next(g: Game) {
    return this.top(g) + 1
  }
  left(g: Game) {
    return Math.max(0, roarTime - g.elapsed)
  }
  get result(): RoarResult | undefined {
    return this.banked < 0 ? undefined : { tier: this.banked, time: this.time }
  }
  // Called only for real contacts, after the size and taken-ID checks.
  pick(g: Game, t: Item) {
    if (this.banked >= 0 || g.result || roarTier(t) !== this.live(g)) return
    this.banked = roarTier(t)
    this.time = g.elapsed
  }
  update(g: Game) {
    if (this.banked >= 0) {
      if (g.elapsed - this.time >= beat) g.result = prizes[this.banked].cheer
      return
    }
    if (g.elapsed >= roarTime) {
      g.elapsed = roarTime
      g.result = 'Time’s up!'
      return
    }
    const live = this.live(g)
    if (live === this.tier) return
    this.tier = live
    g.message(
      live < 0
        ? 'Too big for keyrings now. Grow for the cub!'
        : live === 1
          ? 'The cub counts now!'
          : 'Big enough for the Merlion!',
    )
  }
  // The loaded lions that would bank on contact right now.
  lions(g: Game) {
    const live = this.live(g)
    if (live < 0) return []
    if (g.streetTime - this.scanned > 0.3 || (this.seen[0] && roarTier(this.seen[0]) !== live)) {
      this.scanned = g.streetTime
      this.seen = (live === 2 ? g.special : g.items).filter((t) => roarTier(t) === live)
    }
    return this.banked >= 0 ? [] : this.seen.filter((t) => !g.taken.has(t.id))
  }
  target(g: Game): GoalPoint | undefined {
    if (this.banked >= 0) return
    const live = this.live(g)
    // With no lion to bank, point at the one to grow for.
    if (live < 0) return { ...prizes[1], name: this.status(g) }
    let best: GoalPoint = prizes[live],
      gap = Infinity
    for (const t of this.lions(g)) {
      const far = Math.hypot(t.x - g.x, t.z - g.z)
      if (far < gap) {
        best = t
        gap = far
      }
    }
    return { x: best.x, z: best.z, id: best.id, name: prizes[live].short + ' counts now' }
  }
  status(g: Game) {
    if (this.banked >= 0) return prizes[this.banked].cheer
    const next = prizes[this.next(g)]
    return next ? next.short + ' at ' + requirement(next.need) : 'Get the Merlion!'
  }
}
