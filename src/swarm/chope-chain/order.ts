import type { Game, Item } from '../../game'

export const trayBonus = 150

// The first plate sets the order. A missed drink stays on the fruit like
// any other find. Guidance never makes an item collectible.
export class Meal {
  rack?: Item
  private loose = new Map<string, Item>()
  private focus?: Item
  private rolling = 0
  showing = false
  cupChoice = false
  choped = false
  dish = 0
  drink = 0
  spare = false
  scored = -Infinity

  constructor(public returned = false) {}

  open(g: Game) {
    if (g.d >= 9 || g.taken.has('market')) return
    // Resuming a session should not start the controls lesson over.
    this.rolling = Math.min(3, g.elapsed)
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

  get teaching() {
    return !this.returned && this.rolling < 3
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
    const rack = this.rack
    if (
      this.returned || !rack || !g.indoors || g.taken.has('market') ||
      g.taken.has(rack.id) || !g.items.includes(rack) || rack.toss?.airborne || !g.reachable(rack)
    ) return
    // This is a drive-by return, not a pickup. The cart itself weighs
    // much more than the durian at this point in the run.
    if (this.drink) return rack
    const sin = Math.sin(g.yaw), cos = Math.cos(g.yaw)
    let ahead: Item | undefined, nearest: Item | undefined
    let forward = Infinity, distance = Infinity
    let kopi = false, bandung = false
    for (const t of this.loose.values()) {
      const valid = !this.choped ? t.k === 1 : !this.dish ? t.k === 3 || t.k === 25 : this.matches(t.k)
      if (!valid || !t.indoor || t.table || t.lift || !g.eligible(t) || !g.reachable(t)) continue
      if (!g.items.includes(t)) continue
      if (t.k === 2) kopi = true
      if (t.k === 24) bandung = true
      const x = t.x - g.x, z = t.z - g.z, d = x * x + z * z
      // Prefer a nearby find in the direction of play. The closest
      // puff at the opening is behind the camera, beside a stool.
      const projected = x * sin - z * cos
      const tracking = t === this.focus
      const inFront = projected > 0 && projected * projected >= d * (tracking ? 0.05 : 0.25)
      // A small dead band keeps two cups from trading places as a
      // diner nudges the ball. Drop that bias once we pass a cup.
      const cost = tracking && inFront ? d * 0.78 : d
      if (cost < distance) {
        distance = cost
        nearest = t
      }
      if (inFront && cost < forward) {
        forward = cost
        ahead = t
      }
    }
    // A stall and a half ahead is easier to follow than a U-turn,
    // especially for the sugarcane cup after the toast. Beyond that,
    // turn back if another option is less than half as far away.
    this.focus = forward <= Math.max(6.5 ** 2, distance * 4) ? ahead : nearest
    this.cupChoice = kopi && bandung
    return this.focus
  }

  pass(g: Game, held = 0) {
    if (this.rack && this.teaching) this.rolling += held
    if (!this.rack || !this.drink || this.returned || g.taken.has(this.rack.id)) return
    // Measure from the live cart, including after a shunt. Leave space for
    // the load to brush past without having to push the cart into a stall.
    if (Math.hypot(g.x - this.rack.x, g.z - this.rack.z) > Math.max(2.05, g.d / 2 + 1)) return
    this.returned = true
    this.scored = g.elapsed
    g.points += trayBonus
  }
}
