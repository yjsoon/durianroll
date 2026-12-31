import assert from 'node:assert/strict'
import * as T from 'three'
import { Game } from '../../../src/game'
import { aisle } from '../../../src/market'
import { inventory, readRoll, saves } from '../../../src/saves'
import { KopiLab, type Ticket } from '../../../src/swarm/kopi-lab/lab'
import type { View } from '../../../src/view'

// The ordinary ?kopi=lab and ?orders=kopi routes share this save path.
// Exercise the real inventory, opening stock, attachment pivots and saucers.
function session(previous?: Game) {
  const game = new Game()
  if (previous) {
    const { x, z, yaw, d, elapsed, count } = previous
    saves.setItem('kopi-test', JSON.stringify({
      version: 4, x, z, d, count, yaw, elapsed, ...inventory(previous),
    }))
    const saved = readRoll('kopi-test', game)!
    for (const id of saved.taken) game.taken.add(id)
    game.elapsed = elapsed
  }
  const shell = new T.Group(), scene = new T.Scene()
  const view = { game, scene, shell, sparks: { burst() {} } } as unknown as View
  const events: string[] = []
  const lab = new KopiLab(view, (order, item) => events.push(order + ' ' + item))
  const tickets: Ticket[] = []
  lab.ticket = t => { if (t) tickets.push(t) }
  const collect = (id: string) => {
    const t = game.stock.find(it => it.id === id)!
    game.taken.add(t.id)
    const cup = lab.glass(t)!
    const pivot = new T.Group()
    pivot.add(cup)
    shell.add(pivot)
    return pivot
  }
  const visit = (u: number, v: number) => {
    Object.assign(game, aisle(u, v))
    lab.roll()
    lab.update(1 / 30)
  }
  return { game, events, lab, tickets, collect, visit, scene }
}
const a = session()
a.collect('h8')
a.visit(2.34, -0.36)
assert.deepEqual(a.events, ['Kopi peng Milk'])
const b = session(a.game)
const pivot = b.collect('h8')
b.visit(2.34, -0.36)
assert.equal(b.tickets.at(-1)?.hint, 'Add ice')
assert.equal(b.events.length, 0)
pivot.removeFromParent()
b.visit(3.92, -0.34)
assert.equal(b.events.length, 0, 'no ghost item after eviction')
b.collect('h3')
b.visit(3.92, -0.34)
b.collect('h1')
b.visit(7.86, 0.31)
b.visit(6.82, -0.19)
b.collect('h5')
b.visit(4.98, -1.16)
b.visit(9.58, 0.41)
assert.equal(b.lab.total, 3)
assert.equal(b.events.length, 5)
const c = session(b.game)
for (const id of ['h3', 'h1', 'h5']) c.collect(id)
c.game.elapsed += 45
for (let i = 0; i < 90; i++) c.visit(12.65, -1.19)
assert.equal(c.lab.total, 3)
assert.equal(c.events.length, 0)
assert.equal(c.tickets.length, 0)
assert(!c.scene.getObjectByName('Kopi • hot orders'))
assert.deepEqual([...c.game.taken], [...b.game.taken])
console.log('Ordinary saves retain a half-order and three finished drinks. No live bonus or repeat award.')
