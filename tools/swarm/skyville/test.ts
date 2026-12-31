import assert from 'node:assert/strict'
import { isTrip, tripLink } from '../../../src/day-trips'
import { SkyVille } from '../../../src/swarm/skyville/trip'
import { drive } from './drive'

assert(isTrip('skyville'), 'SkyVille should open as an untimed day trip')
assert.equal(new URL(tripLink('skyville', 'https://game.invalid/?save=street&trial=1')).search, '?trip=skyville&save=street')

for (const hz of [12, 20, 30, 60]) {
  const t = new SkyVille(), g = t.game
  assert.equal(g.d, 0.6)
  const run = drive(t, hz)
  run.lap()
  console.log(hz, g.elapsed, g.count, g.d, g.points, t.bonus)
  assert.equal(g.count, g.taken.size)
  assert([...g.taken].every(id => id.startsWith('skyville/')))
  const other = new SkyVille(), { go, lift, tick } = drive(other, hz)
  go(0, 12)
  go(-16, 12)
  lift(-16, 47)
  go(-16, 12)
  go(16, 12)
  lift(16, 36)
  go(16, -12)
  go(2, -12)
  go(2, -5)
  lift(0, 1)
  go(0, 14)
  assert.equal(other.found, 1, 'missed ixora')
  assert(!other.complete)
  go(0, 0)
  for (let i = 0; i < hz; i++) tick(1, 1)
  assert(other.floor > 0 && other.floor < 105)
  const y = other.floor, clock = other.game.streetTime
  other.paused = true
  for (let i = 0; i < 3 * hz; i++) tick(1, -1)
  assert.deepEqual([other.floor, other.game.streetTime], [y, clock])
  other.paused = false
  while (other.ride) tick()
  go(0, -12)
  lift(0, 1)
  go(0, 14)
  assert(other.complete)
}
const big = new SkyVille(), roll = drive(big, 30)
roll.lap(true)
console.log('outer', big.game.d, big.game.count, big.game.book)
assert(big.bonus && big.game.d >= 3)
roll.lap(true) // Approach the trellis too big and sweep the western bypass.
const score = big.game.points, count = big.game.count
for (let i = 0; i < 20; i++) roll.lap(true)
assert.deepEqual([big.game.points, big.game.count], [score, count])
assert(big.game.book.has('Javan myna'))
