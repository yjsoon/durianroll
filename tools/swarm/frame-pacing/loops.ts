// Run the stock day-trip driver, including its score and re-entry checks.
// Count retained gameplay objects after each exit, outside the station.
import assert from 'node:assert/strict'
import { Game } from '../../../src/game'

const step = Game.prototype.step
const exits: number[][] = []
Game.prototype.step = function (...args) {
  const route = this.orchard
  const inside = route?.inside
  const result = step.apply(this, args)
  if (route && inside && !route.inside && route.runs > exits.length) {
    assert(!route.ride && !route.lift && !route.away)
    global.gc?.()
    exits.push([route.runs, route.services.length, route.pieces.length, this.taken.size,
      this.points, process.memoryUsage().heapUsed])
  }
  return result
}
await import('../orchard-underground/route-test')
assert.equal(exits.length, 20)
for (const row of exits.slice(2)) assert.deepEqual(row.slice(1, 5), exits[1].slice(1, 5))
console.log(JSON.stringify(exits))
