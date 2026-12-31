import { mandarin, pineapple, pomelo, melon } from './fruit'
import { makeProp, type Item } from './items'
import { local, world, aisle, hallLocal } from './market'
import { clamp, hash, mulberry } from './geo'
import type { Game } from './game'

export const catchBonus = 180
export const firstLanding = 0.814
export const floorCue = 1.5
export function cupDrop(stock: Item[], table: Item, angle: number) {
  // Fit the fall between the bolted stools and tables. Always include
  // the original fixed footprints so loading a save can't reroll the shot.
  for (const radius of [2.12, 1.8, 2.32, 1.23, 2.59]) {
    for (const offset of [
      0,
      0.17,
      -0.17,
      0.33,
      -0.33,
      0.52,
      -0.52,
      0.8,
      -0.8,
      1.21,
      -1.21,
      1.71,
      -1.71,
      2.5,
      -2.5,
      Math.PI,
    ]) {
      const a = angle + offset
      const pos = hallLocal(table.x + Math.cos(a) * radius, table.z + Math.sin(a) * radius)
      const end = aisle(clamp(pos.u, -6.48, 33.72), clamp(pos.v, -2.94, 6.31))
      const busy = stock.some(
        (s) =>
          s.indoor &&
          (s.k === 12 || s.k === 36) &&
          Math.hypot(end.x - s.x, end.z - s.z) < (s.k === 12 ? 0.682 : 0.333),
      )
      if (!busy) return end
    }
  }
}
export class Delivery {
  private served = -Infinity
  readonly drinks = new Map<string, [angle: number, cup: string]>()
  lastCatch = -Infinity
  caught?: Item
  up?: Item
  private lastDrop?: Item
  landed = -Infinity
  // The catch bonus expires at the first bounce. The same drink remains
  // on the floor as an ordinary pickup, even after its toss is retired.
  dropped(g: Game) {
    if (
      this.lastDrop &&
      g.elapsed >= this.landed &&
      g.elapsed < this.landed + floorCue &&
      !g.taken.has(this.lastDrop.id) &&
      g.indoors
    )
      return this.lastDrop
  }
  glasses = 0
  spray = (_it: Item) => {}
  cast(g: Game, t: Item, nx: number, nz: number, distance: number) {
    // A hard hit on a table or one of its bolted seats knocks one
    // existing drink loose. Follow the impact side toward the player.
    if (
      g.elapsed - this.served < 2.45 ||
      !t.indoor ||
      g.d > 1.71 ||
      g.roof > 0.52 ||
      distance > g.d * 0.495 ||
      -nx * g.vx - nz * g.vz < 0.644
    )
      return
    const table = t.k === 12 ? t.id : t.id.split('s')[0]
    if (this.drinks.has(table)) return
    const from = g.stock.find((s) => s.id === table && s.k === 12)
    if (!from) return
    // The cup slides in the direction of a glancing blow. Releasing
    // the throttle and steering into the falling cup helps line it up.
    const face = Math.atan2(g.z - from.z, g.x - from.x)
    const glancing = g.vz * Math.cos(face) - g.vx * Math.sin(face)
    const offset = clamp(glancing * 0.42, -0.84, 0.84)
    const angle = Math.atan2(Math.sin(face + offset), Math.cos(face + offset))
    this.release(g, from, angle)
  }
  private release(g: Game, table: Item, angle: number, savedCup?: string) {
    if (this.drinks.has(table.id)) return
    const cup = g.stock.find(
      (s) =>
        s.table === table.id &&
        (s.k === 2 || s.k === 24 || s.k === 27) &&
        (savedCup ? s.id === savedCup : !g.taken.has(s.id)),
    )
    if (!cup) return
    const end = cupDrop(g.stock, table, angle)
    if (!end) return
    this.drinks.set(table.id, [angle, cup.id])
    if (g.taken.has(cup.id)) return
    this.revision++
    cup.table = undefined
    if (savedCup) {
      cup.x = end.x
      cup.z = end.z
      cup.lift = undefined
      return
    }
    this.served = g.elapsed
    this.up = cup
    this.lastDrop = cup
    this.spray(cup)
    cup.toss = {
      ox: cup.x,
      oz: cup.z,
      ...end,
      drink: true,
      yaw: cup.yaw,
      start: g.elapsed,
      duration: 1.16,
      airborne: true,
      spin: 0,
    }
    this.landed = cup.toss.start + cup.toss.duration * firstLanding
    this.flying.push(cup)
  }
  saveDrinks() {
    return [...this.drinks].map(([table, [angle, id]]) => [table, angle, id])
  }
  restoreDrinks(g: Game, poses: unknown) {
    if (!Array.isArray(poses)) return
    for (const tuple of poses.slice(0, 24)) {
      if (!Array.isArray(tuple)) continue
      const [id, angle, cup] = tuple
      if (
        !Number.isFinite(angle) ||
        Math.abs(angle) > Math.PI ||
        typeof id !== 'string' ||
        typeof cup !== 'string' ||
        !cup
      )
        continue
      const table = g.stock.find((t) => t.id === id && t.indoor && t.k === 12)
      if (!table || this.drinks.has(table.id)) continue
      this.release(g, table, angle, cup)
    }
  }
  catchDrink(g: Game, it: Item) {
    if (!it.toss?.drink || it.toss.airborne || g.elapsed > it.toss.start + it.toss.duration * firstLanding)
      return
    g.points += catchBonus
    this.caught = it
    this.glasses++
    this.lastCatch = g.elapsed
  }
  scored(g: Game, it: Item) {
    return this.caught === it && this.lastCatch === g.elapsed
  }
  // A saved crate only needs its stable ID. Loose fruit is deterministic.
  readonly opened = new Set<string>()
  // Rebuild the static prop rows only when objects are released or settle.
  // Moving slots update in place between these two events.
  revision = 0
  sound = () => {}
  private flying: Item[] = []
  get moving() {
    return this.flying.length
  }
  restore(g: Game, ids: unknown) {
    if (!Array.isArray(ids)) return
    const valid = new Set(ids.filter((k) => typeof k === 'string').slice(0, 64))
    for (const t of g.stock) if (t.k === 30 && valid.has(t.id)) this.open(g, t, true)
  }
  strike(g: Game, t: Item, distance: number, nx: number, nz: number) {
    if (distance > g.d * 0.46 || g.roof > 0.345 || this.opened.has(t.id) || -g.vx * nx - g.vz * nz < 0.51)
      return
    // Do not scatter more fruit onto the travelator.
    if (t.indoor && (hallLocal(t.x, t.z).u > 34 || (!g.flick.running && g.d > 1.8))) return
    this.open(g, t, false)
  }
  private open(g: Game, crate: Item, settled: boolean) {
    if (this.opened.has(crate.id) || !g.stock.includes(crate)) return
    this.opened.add(crate.id)
    this.revision++
    crate.openedAt = settled ? -2 : g.elapsed
    if (!settled) this.sound()
    const random = mulberry(hash(crate.id))
    const { f, r } = local(crate.x, crate.z)
    const { u, v } = hallLocal(crate.x, crate.z)
    const kinds = crate.indoor ? [mandarin, 5, pineapple, 6] : [mandarin, 5, pomelo, pineapple, 6, melon]
    for (let j = 0; j < kinds.length; j++) {
      const id = 'loose/' + crate.id + '/' + j
      const side = j % 2 === 0 ? -1 : 1
      const reach = side * (0.52 + j * 0.169 + random() * 0.131)
      const shift = (random() - 0.5) * 1.31
      const loc = crate.indoor
        ? aisle(u + reach, clamp(v + shift, -2.865, 0.91))
        : world(
            f + reach,
            clamp(r + shift, f >= 38 && f <= 60 ? -7.18 : -6.85, f >= 38 && f <= 60 ? -6.29 : -4.39),
          )
      const yaw = random() * Math.PI * 2
      const duration = 0.41 + random() * 0.17 + j * 0.028
      if (g.taken.has(id)) continue
      const it = makeProp(id, kinds[j], loc.x, loc.z, yaw)
      it.indoor = crate.indoor
      if (!settled) {
        it.toss = {
          ox: crate.x,
          oz: crate.z,
          ...loc,
          yaw,
          start: g.elapsed,
          duration,
          airborne: true,
          spin: 0,
        }
        it.x = crate.x
        it.z = crate.z
        it.lift = 0.27
        this.flying.push(it)
      }
      // A refresh at a streaming boundary will pick up g.stock. The
      // active list may or may not be the very same array right now.
      g.stock.push(it)
      if (g.items !== g.stock) g.items.push(it)
    }
  }
  advance(g: Game) {
    for (let i = this.flying.length - 1; i >= 0; i--) {
      const t = this.flying[i],
        a = t.toss!
      const u = Math.min(1, (g.elapsed - a.start) / a.duration)
      const air = a.drink ? firstLanding : 0.716
      const turn = u < air ? u / air : (u - air) / (1 - air)
      const peak = u < air ? (a.drink ? 1.16 : 0.42 + 0.44 * a.duration) : a.drink ? 0.063 : 0.165
      const h = Math.max(0, 4 * peak * turn * (1 - turn))
      const remaining = (1 - u) ** (a.drink ? 1.31 : 1.77)
      // Same fixed path with a slow or a fast display.
      t.x = a.x + (a.ox - a.x) * remaining
      t.z = a.z + (a.oz - a.z) * remaining
      t.yaw = a.yaw + remaining * 2.6
      t.lift = h + (u < air ? (a.drink ? 0.754 : 0.27) * (1 - turn) : 0)
      a.spin = a.drink ? Math.sin(u * 9.15) * 0.7 * (1 - u) : remaining * 6.38
      a.airborne = u < (a.drink ? 0.47 : 0.55)
      if (u >= 1 || g.taken.has(t.id)) {
        if (t === this.up) this.up = undefined
        t.x = a.x
        t.z = a.z
        t.lift = undefined
        t.yaw = a.yaw
        t.toss = undefined
        this.flying.splice(i, 1)
        if (!this.flying.length) this.revision++
      }
    }
  }
}
