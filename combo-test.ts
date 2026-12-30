import assert from 'node:assert/strict'
import { Game, makeProp, rollLimit } from './src/game'
import { canPull, goldenKopi, meter, Streak } from './src/combo'
import { pickupTone } from './src/guide'
const g = new Game()
const snack = (id: string, k = 1, offset = 0) => ({ ...makeProp(id, k, g.x + offset, g.z), indoor: true })
const c = new Streak()
for (let i = 0; i < 3; i++) {
  assert.equal(c.hit(snack('repeat' + i), i * 0.5, false), 10 * (i + 1))
}
assert.equal(c.hit(snack('repeat3'), 2.5, false), 10)
assert.equal(c.remaining(2.5), 0.25)
c.expire(3)
assert.equal(c.count, 0)
let pitch = 0
for (let i = 0; i < 12; i++) {
  const food = snack('mixed' + i, 1 + (i % 2))
  g.elapsed += 0.4
  g.take(food)
  assert.equal(g.chain, i + 1)
  const tone = pickupTone(food, g)
  if (i > 1) assert(tone > pitch)
  pitch = tone
}
assert.equal(g.points, 780)
assert.equal(g.bestChain, 12)
assert.equal(g.streak.multiplier, 12)
g.elapsed += 2
assert.equal(meter(g), undefined)
g.d = 0.6
const coffee = snack('coffee', goldenKopi),
  box = snack('box', 1, 1.1),
  chair = snack('barrier', 8, 0.62)
g.items = [coffee, box, chair]
g.take(coffee)
assert.equal(g.kopiLeft, 6)
assert(meter(g)?.gold)
g.contact(box)
assert(!g.taken.has(box.id))
g.taken.add(chair.id)
assert(!canPull(g, { ...box, table: 'counter' }, 1.1))
assert(!canPull(g, { ...box, indoor: false }, 1.1))
assert(!canPull(g, snack('plate', 22), 1.1))
assert(!canPull(g, snack('furniture', 36), 1.1))
assert(!canPull(g, box, 9))
g.contact(box)
assert(g.taken.has(box.id))
g.elapsed += 6
assert.equal(g.kopiLeft, 0)
const race = new Game()
race.countdown = race.quick = true
race.step(1 / 60, 0, 0)
assert.equal(race.remaining, rollLimit)
race.elapsed = 239.995
race.step(1 / 60, 0, 1)
assert(race.timedOut)
assert.equal(race.remaining, 0)
race.freePlay()
race.step(1 / 60, 0, 1)
assert(race.elapsed > 240 && !race.result && !race.fast && !race.countdown)
console.log('Streak timing, points, pitch, power-up reach and countdown continuation passed.')
