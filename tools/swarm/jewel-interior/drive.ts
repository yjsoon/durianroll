import assert from 'node:assert/strict'
import { clamp } from '../../../src/geo'
import { Jewel } from '../../../src/swarm/jewel-interior/trip'

// Aim the same two axes as the thumbstick, including braking and overshoot.
// No edits to position, velocity, diameter, world clock or collection.
export function drive(trip: Jewel, hz: number, draw = (_dt: number) => {}) {
  const g = trip.game, dt = 1 / hz
  const tick = (side = 0, forward = 0, boost = false) => {
    trip.step(dt, side, forward, boost)
    draw(dt)
  }
  const wait = (seconds: number) => {
    for (let i = 0; i < Math.round(seconds * hz); i++) tick()
  }
  const go = (x: number, z: number, tolerance = 0.22) => {
    for (let i = 0; i < 32 * hz; i++) {
      const dx = x - g.x, dz = z - g.z, d = Math.hypot(dx, dz)
      if (d < tolerance || trip.departed) return
      const angle = Math.atan2(dx, -dz) - g.yaw
      const strength = clamp(d / (0.45 * g.d), 0.14, 1)
      tick(Math.sin(angle) * strength, Math.cos(angle) * strength, d > g.d * 1.35)
    }
    assert.fail(`stuck at ${g.x}, ${g.z} heading for ${x}, ${z}, diameter ${g.d}`)
  }
  return { go, wait, tick }
}

export function route(trip: Jewel, hz: number, draw?: (dt: number) => void) {
  const { go, wait, tick } = drive(trip, hz, draw)
  go(0, 80)
  for (const sign of [-1, 1]) {
    go(0, 82)
    for (let i = 0; i < 22 * hz && !trip.matched.has(sign); i++) {
      const yaw = trip.game.yaw
      tick(sign * Math.cos(yaw), sign * Math.sin(yaw))
    }
    assert(trip.matched.has(sign), 'gold case on ' + sign)
  }
  go(0, 76)
  go(0, 27, 0.5)
  for (const angle of [0.24, 0.5, 0.75, 1, 1.25, 1.5]) go(26 * Math.sin(angle), 26 * Math.cos(angle))
  go(26, 0)
  go(10, 0)
  go(9, 3)
  wait(15)
  assert.equal(trip.goals.size, 3)
  go(4, 1, 2)
  assert(trip.wet)
  go(10, 0)
  go(29, 0, 1.5)
  assert(trip.departed)
}
