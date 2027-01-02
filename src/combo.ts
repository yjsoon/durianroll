import { segDist } from './geo'
import { gateId, crossesTape } from './breakfast-lane'
import type { Item } from './items'
import type { Game } from './game'

export const goldenKopi = 58
export const comboWindow = 2
export const kopiDuration = 6

// Count decisions, not every tiny object in the path of a city-sized ball.
// A fourth consecutive pickup of one family still grows the ball but awards
// base points without extending the streak. A whole block at once = one beat.
export class Streak {
  last = -Infinity
  count = 0
  private run = 0
  private kind: number | string = ''
  item?: Item
  get multiplier() {
    return Math.min(12, Math.max(1, this.count))
  }
  remaining(t: number) {
    return Math.max(0, 1 - (t - this.last) / comboWindow)
  }
  expire(t: number) {
    if (this.count && t - this.last >= comboWindow) {
      this.count = this.run = 0
      this.kind = ''
      this.item = undefined
    }
  }
  hit(it: Item, t: number, notable: boolean) {
    this.expire(t)
    if (!notable && t - this.last < 0.06) return 0
    const family = notable ? it.name : it.k
    this.run = family === this.kind ? this.run + 1 : 1
    this.kind = family
    if (this.run > 3) return 10
    this.count++
    this.last = t
    this.item = it
    return (notable ? 100 : 10) * this.multiplier
  }
}

export function looseSnack(t: Item) {
  const k = t.k
  return (
    !!t.indoor &&
    !t.motion &&
    !t.lift &&
    !t.table &&
    ((k >= 0 && k <= 6) || (k >= 22 && k <= 29) || k === 37 || (k >= 42 && k <= 44))
  )
}
export const pullRadius = (d: number) => Math.min(2.85, d * 1.18 + 0.56)

// Tiong Bahru only. Both endpoints lie on the main floor, inside the
// straight market aisle. Keep the effect away from doors and the ramp.
export function canPull(g: Game, it: Item, dist: number) {
  if (
    !g.kopiLeft ||
    dist > pullRadius(g.d) ||
    !looseSnack(it) ||
    !g.indoors ||
    !g.eligible(it) ||
    g.roof > 0.12
  )
    return false
  for (const b of g.items) {
    if (
      !b.indoor ||
      b.k < 0 ||
      b.motion ||
      b.table ||
      b.lift ||
      b === it ||
      g.taken.has(b.id) ||
      looseSnack(b)
    )
      continue
    if (segDist(b.x, b.z, [g.x, g.z], [it.x, it.z]) <= Math.max(b.r, 0.51 * b.s) + it.r) return false
  }
  return g.taken.has(gateId) || !crossesTape(g.x, g.z, it.x, it.z)
}

export function meter(g: Game) {
  if (g.won) return
  const flick = g.flick
  if (flick.drawing)
    return { label: flick.fill === 1 ? 'Release!' : 'Flick', fill: flick.fill, gold: flick.fill > 0.9 }
  if (g.elapsed - flick.scored < 1.35)
    return { label: 'Flick! +300', fill: 1 - (g.elapsed - flick.scored) / 1.35, gold: true }
  if (flick.running) return { label: 'Flick · ' + flick.progress + '/3', fill: flick.strength, gold: true }
  if (g.kopiLeft > 0)
    return {
      label: 'Kopi pull · ' + Math.ceil(g.kopiLeft) + 's',
      fill: g.kopiLeft / kopiDuration,
      gold: true,
    }
  const c = g.streak
  if (c.count < 2 || !c.remaining(g.elapsed)) return
  return {
    label: '×' + c.multiplier + ' · ' + c.count + ' streak',
    fill: c.remaining(g.elapsed),
    gold: c.count >= 8,
  }
}
