import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { heading, start } from '../../../src/market'
import { play } from '../../play-route/route'

const [out, viewport, rate = '30'] = process.argv.slice(2)
const portrait = viewport === 'portrait'
const hz = Number(rate) as 20 | 30 | 60
if (out) mkdirSync(out, { recursive: true })
const result = await play({
  start: { ...start, yaw: heading, d: 0.6, hall: true },
  size: portrait ? [390, 700] : [800, 480],
  hz,
  seconds: 12,
  controls: ({ time }) => time < 0.4 ? { forward: 1 } : time < 0.6 ? { turn: -1 } : {},
  capture: ({ frame }) => !!out && frame >= 5.1 * hz && frame <= 9.6 * hz && (frame - Math.round(5.1 * hz)) % (hz / 10) === 0,
  png: ({ frame }, image) => writeFileSync(`${out}/${frame}.png`, image),
})
assert.ok(result.trace.at(-1)!.elapsed > 11)
assert.deepEqual(result.stalls, [])
assert.deepEqual(result.pickups.map(({ id }) => id), ['h0'])
if (out) writeFileSync(`${out}/route.json`, JSON.stringify(result, null, 2) + '\n')
const { pickups, updateMs, viewMs, rasterMs, captures } = result
console.log({ pickups: pickups.map(({ id }) => id), updateMs, viewMs, rasterMs,
  peakCalls: Math.max(0, ...captures.map(c => c.calls)), peakTriangles: Math.max(0, ...captures.map(c => c.triangles)) })
