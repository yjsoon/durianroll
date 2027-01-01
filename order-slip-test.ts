/** Auntie Gao's order chit: lines must follow this roll's own haul, survive a
 * reload and never borrow from an earlier roll or an older save. */
import assert from 'node:assert/strict'
import { Game, makeProp, type Item } from './src/game'
import { saves, readRoll } from './src/saves'
import { patrol } from './src/motion'
import { slip, kindOf, readOrder, type Facts } from './src/order-slip'
import { facts, chit } from './src/order-chit'

const base: Facts = { size: '6.98 m', count: 140, bestChain: 5, order: {} }
// Two finishes of the same size differ only because their hauls differ.
const buses = slip({ ...base, order: { bus: 3, kopi: 9 } })
const auntie = slip({ ...base, order: { auntie: 1, kopi: 9 } })
assert.equal(buses.line, 'Three buses and still no seat?')
assert.equal(auntie.line, 'You took the market auntie. Who’s minding the stall now?')
assert.deepEqual(buses.items, ['3 buses', '9 kopi'])
assert.deepEqual(auntie.items, ['1 market auntie', '9 kopi'])
// One bus is not "buses", and two kopi are not worth a remark.
assert.equal(slip({ ...base, order: { bus: 1 } }).line, 'A whole bus on a durian. The fare how you charge?')
// Without evidence she reads the numbers already on the result.
assert.equal(
  slip({ ...base, order: { kopi: 2 } }).line,
  '6.98 m in four minutes. Eat so much, still got room for kaya toast?',
)
assert(slip({ ...base, bestChain: 11 }).line.startsWith('A streak of 11!'))
assert(slip({ ...base, count: 7 }).line.startsWith('Seven pickups.'))
assert(slip({ ...base, count: 1 }).line.startsWith('One pickup.'))
assert(slip({ ...base, count: 0 }).line.startsWith('Four minutes and nothing?'))
assert.deepEqual(slip({ ...base, count: 0 }).items, [])
// A landmark is named, and her own market outranks everything.
assert(slip({ ...base, order: { bus: 4 }, site: 'Block 71' }).line.startsWith('Block 71 also you take.'))
assert(slip({ ...base, order: { bus: 4 }, site: 'Block 71', market: true }).line.startsWith('Eh! My stall'))
// The near miss names one goal, and only one the player has not met.
const near = { name: 'Commuter', at: '7.16 m' }
assert.equal(slip({ ...base, size: '7.10 m', near }).hint, '7.10 m! The bus queue goes at 7.16 m.')
assert.equal(slip({ ...base, size: '7.10 m', near, order: { commuter: 2 } }).hint, undefined)
assert.equal(slip({ ...base, size: '7.16 m', near }).hint, undefined)
assert.equal(slip({ ...base, size: '17 m', near: { name: 'Taxi', at: '18 m' } }).hint, '17 m! The taxi goes at 18 m.')
assert.equal(slip(base).hint, undefined)

// Only known kinds with whole positive counts come back from storage.
assert.deepEqual(readOrder({ bus: 2, cat: 0, durian: -1, kopi: 1.5, king: 4, tray: '3' }), { bus: 2 })
assert.deepEqual(readOrder(['bus']), {})
assert.deepEqual(readOrder(null), {})
assert.equal(kindOf({ name: 'Double-decker', k: 19 }), 'bus')
assert.equal(kindOf({ name: 'Block 71', k: -1 }, true), undefined)
assert.equal(kindOf({ name: 'Sweet wrapper', k: 0 }), undefined)
assert.equal(kindOf({ name: 'Block 58', k: -1 }), 'building')

// The game counts at its one pickup point, under the real size rule.
const g = new Game()
assert.deepEqual(g.order, {})
const prop = (id: string, k: number): Item => ({ ...makeProp(id, k, g.x + 2, g.z), id })
g.d = 0.6
g.take(prop('order/tissue', 1))
g.take(prop('order/bus-too-big', 19))
assert.deepEqual(g.order, { tissue: 1 })
g.d = 60
g.take(prop('order/bus-a', 19))
g.take(prop('order/bus-b', 19))
g.take(prop('order/bus-a', 19))
assert.deepEqual(g.order, { tissue: 1, bus: 2 })
assert.equal(g.count, 3)
assert.equal(slip(facts(g)).line, 'Two buses and still no seat?')

// A walker that only just fails to fit earns the hint while it is nearby.
const commuter = (id: string, x: number) =>
  patrol(id, { x, z: g.z }, { x: x + 8, z: g.z }, 5, 1, 0, false)
g.d = 7.1
g.actors = [commuter('order/queue', g.x + 30)]
assert.deepEqual(facts(g).near, { name: 'Commuter', at: '7.16 m' })
g.d = 6.3
assert.equal(facts(g).near, undefined, 'a distant goal is not a near miss')
g.d = 7.1
g.actors = [commuter('order/far', g.x + 400)]
assert.equal(facts(g).near, undefined, 'the queue has to be nearby')
g.actors = [commuter('order/queue', g.x + 30)]
g.taken.add('order/queue')
assert.equal(facts(g).near, undefined, 'a collected walker is no longer available')
g.d = 7.2
g.actors = [commuter('order/fits', g.x + 30)]
assert.equal(facts(g).near, undefined, 'a walker that fits is not a miss')

// Resume mid-run: the tally returns with the roll. A fresh roll starts empty.
const roll = (extra: object) =>
  JSON.stringify({ version: 4, x: g.x, z: g.z, yaw: 0, d: 7.1, count: 3, elapsed: 120, taken: [], ...extra })
saves.setItem('order-test', roll({ countdown: true, order: g.order }))
const resumed = new Game()
Object.assign(resumed, { order: readRoll('order-test', resumed)!.order })
assert.deepEqual(resumed.order, { tissue: 1, bus: 2 })
assert.notEqual(resumed.order, g.order)
assert.deepEqual(new Game().order, {})
// A save from before the chit loads as it always did and claims nothing.
saves.setItem('order-test', roll({ countdown: true }))
const old = readRoll('order-test', new Game())!
assert(old.countdown && old.count === 3 && old.d === 7.1)
assert.deepEqual(old.order, {})
saves.setItem('order-test', roll({ order: { bus: 'many', stall: 1e99, cat: 3 } }))
assert.deepEqual(readRoll('order-test', new Game())!.order, { cat: 3 })

// Names reach the page as text.
const html = chit(Object.assign(new Game(), { count: 12, finds: [{ ...prop('L&', 1), k: -2, name: 'V <on> & Co' }] }))
assert(html.includes('V &lt;on&gt; &amp; Co also you take.') && html.includes('Order 0012'))
assert(html.startsWith('<aside class="chit"') && !html.includes('<button'))
console.log('order slip ok')
