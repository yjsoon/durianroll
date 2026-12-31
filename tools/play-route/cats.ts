import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { play } from './route'

const dir = process.argv[2]
if (dir) mkdirSync(dir, { recursive: true })
for (const hz of [20, 30, 60] as const) {
  const run = await play({
    start: 'cats',
    hz,
    seconds: 20,
    controls: () => ({ forward: 1 }),
    done: ({ game }) => !!game.walk?.done,
    capture: ({ frame, game }) =>
      !!dir && hz === 30 && (frame === 1 || frame % (2 * hz) === 0 || !!game.walk?.done),
    png: ({ frame }, data) =>
      writeFileSync(join(dir, 'cats-' + String(frame).padStart(4, '0') + '.png'), data),
  })
  if (dir) writeFileSync(join(dir, 'cats-' + hz + '.json'), JSON.stringify(run, null, 2))
  const { trace, pickups, updateMs, viewMs, rasterMs } = run
  const cats = pickups.filter((p) => p.goal)
  console.log({
    hz,
    completed: run.completed,
    items: pickups.length,
    cats: cats.map((p) => p.name),
    loadMs: run.loadMs,
    updateMs,
    viewMs,
    rasterMs,
    end: trace.at(-1),
  })
  assert.equal(trace[0].count, 0)
  assert.equal(trace.at(-1)!.count, pickups.length)
  assert.deepEqual(run.inputs, [{ frame: 0, controls: { forward: 1 } }])
  assert.equal(cats.length, 5)
  assert.equal(new Set(cats.map((p) => p.kind)).size, 5)
  assert(run.completed && run.completed < 20)
  assert.equal(run.stalls.length, 0)
  if (dir && hz === 30) assert(run.captures.length > 1 && run.rasterMs.n === run.captures.length)
  assert.equal(new Set(pickups.map((p) => p.id)).size, pickups.length)
}
