// Exercise the detector with idle time, a real wall and a reverse recovery.
import assert from 'node:assert/strict'
import { play } from './route'
import { world, heading } from '../../src/market'

const run = await play({
  start: { ...world(74, 8.4), yaw: heading, d: 1 },
  size: [360, 640],
  hz: 30,
  seconds: 9,
  controls({ time }) {
    if (time < 1.25) return {}
    if (time < 7) return { forward: 1 }
    return { forward: -1, turn: 0.12 }
  },
  capture: ({ frame }) => frame === 180,
  png: (_, image) => assert(image.length > 3000),
})
assert.equal(run.stalls.length, 1)
const { from, to } = run.stalls[0]
assert(from >= 1.25 && from < 6 && to >= 7 && to < 9)
const a = run.trace[6],
  b = run.trace.at(-1)!
assert(Math.hypot(a.x - b.x, a.z - b.z) > 1 && b.yaw > a.yaw)
assert(run.captures[0].triangles > 0 && run.captures[0].calls > 0)
console.log('Block 58 wall contact and recovery', run.stalls, run.captures)
