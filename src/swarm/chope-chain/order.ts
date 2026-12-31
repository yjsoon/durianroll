import type { Game, Item } from '../../game'

export const trayBonus = 150

// The first plate sets the order. Nothing here owns a pickup, a timer or
// the inventory. A missed drink stays on the fruit like any other find.
export class Meal {
  rack?: Item
  private loose = new Map<string, Item>()
  choped = false
  dish = 0
  drink = 0
  spare = false
  scored = -Infinity

  constructor(public returned = false) {}

  open(g: Game) {
    if (g.d >= 9 || g.taken.has('market')) return
    for (const t of g.stock) {
      if (!t.indoor || t.table || t.lift) continue
      if (t.id === 'h193' && t.k === 31) this.rack = t
      if ([1, 3, 25, 2, 24, 27, 4].includes(t.k)) this.loose.set(t.id, t)
    }
    // Non-building inventory survives v4 packing in pickup order. Replaying
    // these IDs recovers an interrupted order without trusting saved kinds.
    for (const id of g.taken) {
      if (this.returned || this.drink) break
      this.pick(id)
    }
  }

  get stage() {
    return this.returned ? 4 : this.drink ? 3 : this.dish ? 2 : this.choped ? 1 : 0
  }

  private matches(k: number) {
    return this.dish === 3 ? k === 2 || k === 24 : k === 27
  }

  pick(id: string) {
    if (!this.rack || this.returned || this.drink) return
    const k = this.loose.get(id)?.k
    if (!k) return
    if (!this.choped) this.choped = k === 1
    else if (!this.dish) {
      if (k === 3 || k === 25) this.dish = k
    } else if (this.matches(k)) this.drink = k
    else if (k === 2 || k === 24 || k === 27 || k === 4) this.spare = true
  }

  target(g: Game) {
    if (this.drink) return this.rack
    let best: Item | undefined, distance = Infinity
    for (const t of this.loose.values()) {
      if (!this.matches(t.k) || !g.eligible(t)) continue
      const d = Math.hypot(t.x - g.x, t.z - g.z)
      if (d < distance) {
        distance = d
        best = t
      }
    }
    return best
  }

  pass(g: Game) {
    if (!this.rack || !this.drink || this.returned || g.taken.has(this.rack.id)) return
    // Measure from the live cart, including after a shunt. Leave space for
    // the load to brush past without having to push the cart into a stall.
    if (Math.hypot(g.x - this.rack.x, g.z - this.rack.z) > Math.max(2.05, g.d / 2 + 1)) return
    this.returned = true
    this.scored = g.elapsed
    g.points += trayBonus
  }
}
