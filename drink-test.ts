import assert from 'node:assert/strict'
import { Game, type Item } from './src/game'
import { notice, pickupTone } from './src/guide'
import { Drinks } from './src/drinks'
import { cupDrop, catchBonus } from './src/spill'
import { saves, readRoll, inventory } from './src/saves'
import { hallLocal } from './src/market'
import { surfaces } from './src/contact'

const sample = new Game()
let arcs = 0
for (const table of sample.stock)
  if (table.indoor && table.k === 12)
    for (let i = 0; i < 72; i++) {
      const end = cupDrop(sample.stock, table, (i * Math.PI) / 36)
      assert(end)
      const { u, v } = hallLocal(end.x, end.z)
      assert(u >= -6.49 && u <= 33.73 && v >= -2.95 && v <= 6.32)
      for (const post of sample.stock)
        if (post.indoor && (post.k === 12 || post.k === 36))
          assert(surfaces(post, end.x, end.z, 0.144).every((h) => h.distance > 0.136))
      arcs++
    }
function restore(g: Game, throwId: string) {
  const drinks = g.delivery.saveDrinks()
  const table = drinks[0][0]
  saves.setItem(
    'cups',
    JSON.stringify({
      version: 4,
      x: g.x,
      z: g.z,
      d: g.d,
      count: g.count,
      yaw: g.yaw,
      elapsed: g.elapsed,
      ...inventory(g),
      drinks: [null, {}, [], ['td4', 2, throwId], ['td1', 3.5, 'td1d0c'], ['tw4', 0.1, ''], ...drinks],
    }),
  )
  const w = new Game(),
    saved = readRoll('cups', w)!
  for (const id of saved.taken) w.taken.add(id)
  w.delivery.restoreDrinks(w, saved.drinks)
  w.delivery.restoreDrinks(w, saved.drinks)
  assert.equal(w.delivery.moving, 0)
  assert.deepEqual(w.delivery.saveDrinks(), drinks)
  assert.equal(w.stock.length, g.stock.length)
  const glass = w.stock.find((t) => t.id === throwId)!
  if (g.taken.has(throwId)) assert(!w.eligible(glass))
  else {
    const original = g.stock.find((t) => t.id === throwId)!
    const end = original.toss ?? original
    assert(Math.hypot(end.x - glass.x, end.z - glass.z) < 0.00001)
    assert(!glass.lift && !glass.table && w.eligible(glass))
  }
  const base = w.stock.find((t) => t.id === table)!
  w.vx = -1.7
  w.delivery.cast(w, base, 1, 0, 0.1)
  assert.equal(w.delivery.moving, 0)
}
let caught = 0
for (const fps of [20, 30, 60, 90, 120]) {
  for (const [side, x, z] of [
    [0.22, -0.66, 0],
    [0.55, -1, 0],
    [0.42, -0.5, 0.5],
    [1, 0, -0.5],
  ]) {
    const g = new Game(),
      drops = new Drinks()
    g.quick = true
    let cup: Item | undefined
    let start = -1,
      checked = false,
      peaked = false,
      previous = 0
    g.delivery.spray = (it) => {
      drops.burst(g, it, true)
      cup = it
      start = g.elapsed
    }
    g.pickup = (it) => {
      if (it === cup) {
        assert(g.delivery.scored(g, it))
        assert.equal(pickupTone(it, g), 1295)
        assert(g.points >= previous + catchBonus)
        drops.burst(g, it)
        caught++
      }
    }
    for (let i = 0; i < fps * 6; i++) {
      const aim = start >= 0 && g.elapsed > start + 0.075
      previous = g.points
      g.step(1 / fps, aim ? x : side, aim ? z : 1)
      drops.update(g)
      if (!cup) continue
      assert(drops.root.visible && drops.drops.count > 0 && drops.drops.count <= 64)
      assert(drops.drops.instanceMatrix.array.every(Number.isFinite))
      if (!checked) {
        assert(cup.toss?.drink && cup.toss.airborne)
        assert.equal(notice(g)?.kind, 'ready')
        assert(notice(g)!.turn !== undefined)
        g.take(cup)
        assert(!g.taken.has(cup.id))
        restore(g, cup.id)
        checked = true
      }
      if (cup.lift && cup.lift > 1.51) peaked = true
      if (g.delivery.glasses) break
    }
    assert(checked && peaked && cup && g.delivery.glasses === 1)
    assert(g.taken.has(cup.id) && notice(g)?.text.includes('+180'))
    restore(g, cup.id)
    const before = g.points
    g.take(cup)
    assert.equal(g.points, before)
    g.elapsed += 1
    drops.update(g)
    assert(!drops.root.visible)
  }
}
// Miss deliberately. The dropped cup is the original one. It neither
// respawns on the table nor grants bonus points on a late floor pickup.
const miss = new Game()
const table = miss.stock.find((t) => t.id === 'td3')!
miss.vx = 2
miss.delivery.cast(miss, table, -1, 0, 0.15)
const cup = miss.delivery.up!
assert(cup && !miss.eligible(cup))
miss.elapsed = 1.32
miss.delivery.advance(miss)
assert(!cup.toss && miss.eligible(cup) && !cup.lift && !cup.table)
assert.equal(miss.delivery.dropped(miss), cup)
assert.match(notice(miss)!.text, /landed/)
assert(Number.isFinite(notice(miss)!.turn))
restore(miss, cup.id)
miss.x = cup.x
miss.z = cup.z
miss.contact(cup)
assert.equal(miss.delivery.dropped(miss), undefined)
assert.equal(miss.delivery.glasses, 0)
assert(miss.taken.has(cup.id) && miss.points < catchBonus)
console.log(
  arcs,
  'clear landing positions,',
  caught,
  'catches at five rates, misses, save and sprite checks passed',
)
