import assert from 'node:assert/strict'
import { Game, marketSites, canTake } from './src/game'
import { Directions } from './src/directions'
import { world, local } from './src/market'
import { inventory, saves, readRoll } from './src/saves'
import { specs, model } from './src/props'
import * as T from 'three'
import { produce, pomelo } from './src/fruit'

for (let k = pomelo; k < pomelo + produce.length; k++) {
  const a = model(k)
  a.computeBoundingBox()
  const span = a.boundingBox!.getSize(new T.Vector3())
  console.log(specs[k][0], Math.max(...span.toArray()), a.index!.count / 3)
  assert(Math.abs(Math.max(...span.toArray()) - 1) < 0.055)
  assert(a.index!.count / 3 <= 2100)
  const pos = a.attributes.position,
    n = a.attributes.normal
  const p = new T.Vector3(),
    q = p.clone(),
    r = p.clone(),
    v = p.clone()
  // Keep the painted rind visible under ordinary back-face culling.
  if (k !== 89)
    for (let i = 0; i < 24 * 10 * 6; i += 3) {
      const first = a.index!.getX(i)
      p.fromBufferAttribute(pos, first)
      q.fromBufferAttribute(pos, a.index!.getX(i + 1))
      r.fromBufferAttribute(pos, a.index!.getX(i + 2))
      v.fromBufferAttribute(n, first)
      assert(q.sub(p).cross(r.sub(p)).dot(v) > -1e-8)
    }
}
const failures: unknown[] = []
let sum = 0,
  smallest = 50,
  split = 0
for (const size of [1.08, 1.23, 1.337, 1.51, 1.69, 1.95, 2.24, 2.71, 3.05, 3.49]) {
  for (const start of [48.86, 49.44, 50, 50.66, 51.26])
    for (const quick of [true, false])
      for (const boost of [false, true]) {
        const g = new Game()
        g.onDeck = false
        g.d = size
        g.quick = quick
        g.countdown = quick
        g.special = marketSites()
        Object.assign(g, world(start, -5.48))
        const dir = new Directions()
        let aim = dir.read(g)
        const seen = new Set<string>()
        let hit = ''
        g.bump = (t) => {
          hit = t.name
        }
        g.pickup = (t) => {
          assert(!seen.has(t.id) && !t.toss?.airborne && canTake(g.d, t.s))
          seen.add(t.id)
        }
        let at = 0
        for (let i = 0; i < 24 * 90; i++) {
          if (i % 9 === 0)
            aim = dir.read(g) ?? (!quick && g.d >= 4.08 ? { ...world(94, -4.2), name: 'Seng Poh Rd' } : aim)
          if (!aim) break
          g.yaw = Math.atan2(aim.x - g.x, g.z - aim.z) + 0.055 * Math.cos(i * 0.04)
          g.step(1 / 90, 0, 1, boost)
          at = local(g.x, g.z).f
          if (at > 90) break
        }
        if (g.delivery.opened.size) split++
        const row = [
          size,
          start,
          quick,
          boost,
          +g.d.toFixed(2),
          +at.toFixed(2),
          +g.elapsed.toFixed(2),
          hit,
          seen.size,
          g.delivery.opened.size,
          +g.bank.toFixed(2),
          aim?.name,
        ]
        sum += g.d
        smallest = Math.min(smallest, g.d + g.bank)
        if (g.d + g.bank < 4.08 || at < 88) failures.push(row)
        if (process.argv.includes('--info') && start === 50) console.log(row.join(' '))
      }
}
console.log(
  { sum, smallest, split, failures: failures.length },
  failures.slice(0, 10).map((r: any) => r.join(' ')),
)

assert.deepEqual(failures, [])
// Save on contact, after the first bounce, and with only the fallen
// pieces left. The start of a spill is its sole source of item IDs.
for (const splitAt of [0, 0.07, 0.51, 1.06]) {
  const g = new Game()
  g.d = 1.263
  g.onDeck = false
  g.special = marketSites()
  const crate = g.stock.find((t) => t.id === 'sp362')!
  const a = world(49.97, -5.75)
  g.x = a.x
  g.z = a.z
  g.yaw = Math.atan2(crate.x - g.x, g.z - crate.z)
  g.items = g.stock.slice()
  let clunks = 0
  g.delivery.sound = () => clunks++
  let i = 0
  while (!g.delivery.moving && i++ < 100) g.step(1 / 120, 0, 1)
  assert.equal(g.delivery.moving, 6)
  assert.equal(clunks, 1)
  const items = g.stock.filter((t) => t.id.startsWith('loose/'))
  assert(
    items.length === 6 &&
      items.every((t) => t.toss?.airborne && t.lift && !g.taken.has(t.id) && !g.eligible(t)),
  )
  for (const item of items) {
    g.take(item)
    assert(!g.taken.has(item.id))
  }
  const firstCount = g.count
  for (let j = 0; j < 120 * splitAt; j++) g.step(1 / 120, 0, 0)
  const slot = 'Spill'
  saves.setItem(
    slot,
    JSON.stringify({
      version: 4,
      x: g.x,
      z: g.z,
      d: g.d,
      bank: g.bank,
      count: g.count,
      yaw: g.yaw,
      elapsed: g.elapsed,
      ...inventory(g),
      deliveries: [...g.delivery.opened, 'ignored', 'sp362', 12],
    }),
  )
  const copy = new Game()
  const state = readRoll(slot, copy)!
  assert(state)
  for (const id of state.taken) copy.taken.add(id)
  copy.onDeck = false
  copy.delivery.restore(copy, state.deliveries)
  copy.delivery.restore(copy, state.deliveries)
  assert.equal(copy.delivery.opened.size, 1)
  assert.equal(copy.delivery.moving, 0)
  assert.equal(copy.stock.find((it) => it.id === crate.id)?.openedAt, -2)
  const alive = copy.stock.filter((t) => t.id.startsWith('loose/'))
  assert.equal(alive.length, items.filter((t) => !g.taken.has(t.id)).length)
  for (const t of alive) {
    const original = items.find((o) => o.id === t.id)!
    assert(!copy.taken.has(t.id) && original)
    const settled = original.toss ?? original
    assert(t.k === original.k && t.x === settled.x && t.z === settled.z && t.yaw === settled.yaw && !t.lift)
  }
  for (let j = 0; j < 210; j++) g.step(1 / 120, 0, 0)
  assert(g.count > firstCount && !g.delivery.moving)
  assert.equal(clunks, 1)
  assert.equal(g.items.filter((t) => t.id.startsWith('loose/')).length, 6)
  assert.equal(new Set(copy.stock.map((t) => t.id)).size, copy.stock.length)
}
console.log('200 approaches, throw, landing, single-use and mid-spill recovery passed')
