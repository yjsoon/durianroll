// node --import tsx tools/swarm/beacon-decks/render.ts <output directory>
// Portable-renderer stills in ordinary night from this tree (before) and from
// a patched copy (after). Run it before integration, or both will be "after".
// Each "after" is drawn again without the facing cull and compared by pixel.
import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import type { Entry } from '../../play-route/route'
import { patched } from './patched'

const out = process.argv[2]
assert(out, 'Pass an output directory')
mkdirSync(out, { recursive: true })
type Runner = typeof import('../../play-route/route')
const { load } = patched()
const today: Runner = await import('../../play-route/route')
const next: Runner = await load('tools/play-route/route.ts')
const { VoidWindows } = (await load('src/swarm/void-windows/index.ts')) as typeof import('../../../src/swarm/void-windows')

// Blk 619A's south door is at 9228, -8510.3. Negative z is further out.
const front = (back: number, d: number, pitch: number, side = 0): Entry => ({ x: 9228 + side, z: -8510.3 - back, yaw: -Math.PI, d, pitch })
const stops = {
  near: front(24, 0.85, -0.3),
  deck: front(-3, 0.85, -0.12),
  far: front(74, 0.85, -0.16, 12),
  grown: front(80, 12, -0.12, 10),
}
async function still({ play }: Runner, start: Entry, night = true) {
  let image: Buffer | undefined
  const { captures } = await play({
    start,
    hz: 30,
    seconds: 0.1,
    size: [960, 540],
    controls: () => ({}),
    enter: ({ game }) => void (game.night = night),
    capture: ({ frame }) => frame === 2,
    png: (_, png) => void (image = png),
  })
  return { png: image!, triangles: captures[0].triangles, calls: captures[0].calls }
}
const update = VoidWindows.prototype.update
async function uncut<R>(run: () => Promise<R>) {
  VoidWindows.prototype.update = function (g, map, sightline) {
    update.call(this, g, map, sightline)
  }
  try {
    return await run()
  } finally {
    VoidWindows.prototype.update = update
  }
}
for (const [name, start] of Object.entries(stops)) {
  const before = await still(today, start),
    after = await still(next, start),
    whole = await uncut(() => still(next, start))
  writeFileSync(`${out}/${name}-before.png`, before.png)
  writeFileSync(`${out}/${name}-after.png`, after.png)
  assert(after.png.equals(whole.png), `${name}: the cull changes no pixel`)
  assert(!after.png.equals(before.png), `${name}: something new is lit`)
  assert(after.calls - before.calls <= 2)
  const day = [await still(today, start, false), await still(next, start, false)]
  assert(day[0].png.equals(day[1].png) && day[0].calls === day[1].calls, `${name}: day is identical`)
  assert.equal(day[0].triangles, day[1].triangles)
  console.log(name, { before: before.triangles, after: after.triangles, withoutCull: whole.triangles, extraDraws: after.calls - before.calls })
}

// The same roll towards and under 619A, alternated.
const roll = ({ play }: Runner) =>
  play({
    start: front(16, 0.85, -0.14),
    hz: 30,
    seconds: 12,
    size: [960, 540],
    controls: () => ({ forward: 1 }),
    enter: ({ game }) => void (game.night = true),
    capture: ({ frame }) => frame % 30 === 0,
  })
await roll(today)
const median = (v: number[]) => v.sort((a, b) => a - b)[v.length >> 1]
const runs = { before: [] as Awaited<ReturnType<typeof roll>>[], after: [] as Awaited<ReturnType<typeof roll>>[] }
for (let i = 0; i < 3; i++) {
  runs.before.push(await roll(today))
  runs.after.push(await roll(next))
}
const pose = (r: (typeof runs.before)[number]) => r.trace.map(({ scene: _, ...p }) => p)
assert.deepEqual(pose(runs.after[0]), pose(runs.before[0]), 'Light never changes the roll')
assert.deepEqual(runs.after[0].pickups, runs.before[0].pickups)
assert.deepEqual(runs.after[0].stalls, [], 'The roll is not stuck')
assert(runs.after[0].trace.some((p) => p.z > -8500), 'The roll passes under the block')
for (const [name, list] of Object.entries(runs))
  console.log('roll', name, {
    viewMs: list.map((r) => JSON.stringify(r.viewMs)),
    rasterP50: median(list.map((r) => median(r.captures.map((c) => c.rasterMs)))).toFixed(1),
    pickups: list[0].pickups.length,
    stalls: list[0].stalls.length,
  })
