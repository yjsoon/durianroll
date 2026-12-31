import assert from 'node:assert/strict'
import { Game, makeProp, type Item } from './src/game'
import { patrol, motor, pathFor } from './src/motion'
import { firstRider, isRider, neighbours } from './src/neighbours'
import { keepsake } from './src/districts'

const g = new Game()
const caught: Item[] = []
g.pickup = (it) => caught.push(keepsake(it))
g.x = g.z = 1000
g.onDeck = false
for (let style = 0; style < neighbours.length; ++style) {
  const p = patrol('walker' + style, { x: 994, z: 1000 }, { x: 1006, z: 1000 }, style, 1, 6, false)
  g.d = 4 * p.s - 0.001
  g.items = [p]
  g.contact(p)
  assert(!g.taken.has(p.id))
  g.d = 4 * p.s
  g.moveActors(0)
  const x = p.x
  p.x += 20
  g.contact(p)
  assert(!g.taken.has(p.id))
  p.x = x
  g.contact(p)
  g.contact(p)
  assert.equal(g.count, style + 1)
  assert(g.taken.has(p.id))
  assert.equal(caught[style].k, firstRider + style)
  assert.equal(caught[style].id, p.id)
  assert.equal(caught[style].name, neighbours[style][0])
  assert(!caught[style].motion)
  assert.equal(p.k, -4)
}

const stop = makeProp('stop10141', 35, 1000, 1000, Math.PI * 0.27, 9)
stop.platform = [9, 'B03']
stop.placard = ['Blk 18', '33', '33']
const bus = makeProp('bus10141', 19, 1000, 1000)
bus.route = '33'
bus.yaw = stop.yaw
bus.motion = motor(pathFor([stop, { x: 1005, z: 1005 }]), 0, 0)
bus.motion.boarding = 0.38
g.items = [stop]
const q = g.queues.nearby.get(stop.id)!
const exit = q.exit.item
assert(!q.exit.visible)
bus.x = stop.x + Math.sin(stop.yaw) * 4.5
bus.z = stop.z + Math.cos(stop.yaw) * 4.5
q.tick(g, [bus])
assert(q.boarding && q.exit.visible)
assert(q.line.across > 0.2)
assert(q.exit.across > 1)
for (const { item: t } of q.waiting) {
  const c = Math.cos(stop.yaw),
    s = Math.sin(stop.yaw)
  const p = q.waiting.find((p) => p.item === t)!
  assert(Math.abs((t.x - stop.x) * c - (t.z - stop.z) * s - p.along) < 1e-6)
  assert(Math.abs((t.x - stop.x) * s + (t.z - stop.z) * c - p.across) < 1e-6)
  assert(isRider(t.k))
}
g.d = 6
g.queues.touch(g)
assert.equal(g.count, neighbours.length)
g.d = 7.3
g.queues.touch(g)
assert(g.taken.has(exit.id))
assert.equal(g.count, neighbours.length + q.waiting.length)
q.tick(g, [bus])
assert(!q.waiting.some((p) => p.visible))
g.items = []
g.items = [stop]
g.queues.nearby.get(stop.id)!.tick(g, [bus])
g.queues.touch(g)
assert(!g.queues.nearby.get(stop.id)!.waiting.some((p) => p.visible))
assert.equal(g.count, caught.length)
assert.equal(new Set(caught.map((t) => t.id)).size, caught.length)
assert.equal(g.finds.filter((t) => isRider(t.k)).length, neighbours.length)
const pole = makeProp('pole', 35, 1000, 1000)
pole.platform = [0, '', 0, 0]
g.items = [pole]
assert.equal(g.queues.nearby.get(pole.id)?.waiting.length, 2)
console.log(
  'All six pedestrians and the waiting, boarding and exiting passengers obey scale, contact, outfit and persistence checks.',
)
