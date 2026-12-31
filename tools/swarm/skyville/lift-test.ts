import assert from 'node:assert/strict'
import { SkyVille, maxSize, side, stops, levels } from '../../../src/swarm/skyville/trip'
import { drive } from './drive'

for (const hz of [12, 30, 60]) {
  const t = new SkyVille()
  const { go, tick, lap } = drive(t, hz)
  go(0, 5)
  assert.equal(t.panels[1], 0, 'the doors finish opening on approach')
  go(0, 2.3)
  go(0, 11)
  assert(!t.ride, 'reversing on the threshold cancels boarding')
  assert.equal(t.panels[1], 0, 'the doors do not chase a retreating player')
  go(0, 14)
  for (let i = 0; i < hz * 2; i++) tick()
  assert.equal(t.panels[1], 1, 'a vacated lift closes after its dwell')
  lap()
  assert(t.complete && !t.bonus)
  lap(true)
  assert(t.bonus, 'the second lap can still earn a kite bonus')
  lap(true)
  const points = t.game.points
  lap(true)
  assert.equal(t.game.points, points, 'neither bonus repeats')

  for (const level of levels)
    for (const [i, { x }] of stops[level].entries()) {
      // A protruding load crosses the beam from the side while the door
      // is closing, with its centre outside the normal call zone.
      const ride = new SkyVille()
      ride.level = level
      ride.panels[i] = 0.5
      Object.assign(ride.game, { x: x + 4.6, z: 4.92 * side(level), d: maxSize })
      const { tick } = drive(ride, hz)
      tick()
      assert(ride.panels[i] < 0.5, 'light curtain reopens a closing door')
      for (let j = 0; j < hz; j++) tick()
      assert.equal(ride.panels[i], 0)
    }
}
console.log('Loaded threshold reversals on six openings and delayed kite bonus passed.')
