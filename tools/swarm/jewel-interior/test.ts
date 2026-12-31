import assert from 'node:assert/strict'
import { Game } from '../../../src/game'
import { airfield } from '../../../src/changi'
import { bearing, carousel, height, hole, Jewel, lap, track } from '../../../src/swarm/jewel-interior/trip'
import { impact } from '../../../src/swarm/jewel-interior/water'
import { drive, route } from './drive'

for (const hz of [12, 30, 60]) {
  const trip = new Jewel(new Game())
  const g = trip.game
  assert.equal(g.d, 0.6)
  route(trip, hz)
  assert.equal(g.taken.size, g.count)
  assert([...g.taken].every(id => id.startsWith('jewel-interior/')))
  console.log(`${hz} Hz · ${g.count} finds · ${g.d.toFixed(2)} m · ${g.elapsed.toFixed(1)} s · all stamps`)
  const cargo = g.count
  trip.leave()
  assert.equal(g.count, cargo)
  assert(g.book.has('Javan myna'))
  assert.equal(g.book.get('Gold suitcase'), 2)
  assert.deepEqual(airfield(g.x, g.z).map(Math.round), [84, 82])
  assert(g.outing && !g.countdown && !g.moving)

  const other = new Jewel(new Game())
  const { go, wait } = drive(other, hz)
  go(0, 7)
  assert(other.wet, 'straight down the ramp into the shallows')
  assert.equal(other.goals.size, 0, 'all goals are optional')
  wait(15)
  assert.equal(other.goals.size, 0, 'watching from the wrong bank')
  go(9, 3)
  wait(15)
  assert(other.goals.has('train'), 'next train')
  const score = other.game.points
  wait(15)
  assert.equal(other.game.points, score, 'no repeat stamp on the next train')
  go(0, 10)
  go(0, 93)
  assert(!other.wet && !other.departed)

  // Grow on successive laps without pushing through either carousel.
  const giant = new Jewel(new Game()), roll = drive(giant, hz), fruit = giant.game
  roll.go(0, 81)
  for (const side of [-1, 1]) {
    for (let i = 0; i < 21 * hz; i++) {
      roll.tick(side)
      assert(Math.abs(fruit.x) + fruit.d / 2 <= 3.221)
    }
    if (side === -1) assert(!giant.matched.has(1))
    roll.go(0, 81)
  }
  assert.equal(fruit.d, 4.4)
  assert.equal(fruit.book.get('Gold suitcase'), 2)
  assert.equal(fruit.count, fruit.taken.size)
  roll.go(0, 47)
  const paused = [fruit.x, fruit.z, fruit.streetTime, ...giant.items.map(t => t.x)]
  giant.paused = true
  roll.wait(3)
  assert.deepEqual([fruit.x, fruit.z, fruit.streetTime, ...giant.items.map(t => t.x)], paused)
  giant.paused = false
  roll.go(0, 9)
  for (let i = 0; i < hz; i++) roll.tick(0, 1, true)
  assert(giant.wet && fruit.z >= hole + fruit.d / 2 - 1e-6, 'solid rim around the void')
  roll.go(0, 95)
  roll.go(11, 95, 0.5)
  assert(giant.departed && fruit.bank > 0)
  giant.leave()
  assert.deepEqual(airfield(fruit.x, fruit.z).map(Math.round), [-39, 574])
  assert(fruit.count > 70)
  console.log(`${hz} Hz · ${fruit.d} m back through the link · ${fruit.count} finds to T3`)
}

// Skirt the starter trail. Two full laps at the rubber lip are not a
// substitute for reaching the gold case's 1.24 m threshold.
const tiny = new Jewel(new Game()), edge = drive(tiny, 30)
edge.go(2.9, 93)
edge.go(2.9, 82)
for (let i = 0; i < 36 * 30; i++) edge.tick(1)
assert.equal(tiny.game.d, 0.6)
assert.equal(tiny.game.count, 0)

const bump = new Jewel(new Game()), driver = drive(bump, 12), g = bump.game
driver.go(0, 69)
for (let i = 0; i < 30; i++) driver.tick(1, 0, true)
assert(Math.abs(g.x + g.d / 2 - 5) < 0.01, 'bridge glass')
driver.go(0, 68)
driver.go(0, 92)
for (let i = 0; i < 20; i++) driver.tick(1, 0, true)
assert(g.x < 10 && Math.hypot(g.x - 10, g.z - 92) >= 0.44 + g.d / 2 - 0.001, 'column')

const over = new Jewel(new Game()), around = drive(over, 30)
around.go(0, 81)
for (let i = 0; i < 30 * 25; i++) around.tick(-1)
around.go(0, 76)
around.go(0, 26)
for (const a of [0.3, 0.6, 0.9, 1.2, 1.5]) around.go(-26 * Math.sin(a), 26 * Math.cos(a))
const big = over.game
assert(big.d + height(big.x, big.z) > 8.93)
for (let i = 0; i < 60; i++) {
  around.tick(0, 1, true)
  const b = big.x * Math.sin(bearing) + big.z * Math.cos(bearing)
  assert(b >= track + 1.63 + big.d / 2 - 0.01, 'train viaduct blocks large fruit')
}
for (const d of [8, lap / 2, lap / 2 + 8, lap]) {
  const a = carousel(d - 0.001, -1), b = carousel(d + 0.001, -1)
  assert(Math.hypot(a.x - b.x, a.z - b.z) < 0.0021, 'smooth case at curve and wrap')
}
for (const edge of [12, 24, 30, 56, 72]) assert(Math.abs(height(0, edge - 0.001) - height(0, edge + 0.001)) < 0.002)
assert.equal(impact(0, 0, 9, 0, 1), -15.5)
assert.equal(impact(4, 0, 9, 0, 1), 0.12)
assert.equal(impact(4, 0, 4.6, 0, 1).toFixed(1), '1.8')
