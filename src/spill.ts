import { mandarin, pineapple, pomelo, melon } from './fruit'
import { makeProp, type Item } from './items'
import { local, world, aisle, hallLocal } from './market'
import { clamp, hash, mulberry } from './geo'
import type { Game } from './game'

// Every crate is part of the initial market stock. A saved game only
// needs its stable ID, never a copy of the animation or per-fruit state.
export class Delivery {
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
      const turn = u < 0.716 ? u / 0.716 : (u - 0.716) / 0.284
      const peak = u < 0.716 ? 0.42 + 0.44 * a.duration : 0.165
      const h = Math.max(0, 4 * peak * turn * (1 - turn))
      const remaining = (1 - u) ** 1.77
      // Same fixed path with a slow or a fast display.
      t.x = a.x + (a.ox - a.x) * remaining
      t.z = a.z + (a.oz - a.z) * remaining
      t.yaw = a.yaw + remaining * 2.6
      t.lift = h + (u < 0.716 ? 0.27 * (1 - turn) : 0)
      a.spin = remaining * 6.38
      a.airborne = u < 0.55
      if (u >= 1 || g.taken.has(t.id)) {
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
