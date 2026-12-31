import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import * as T from 'three'
import { Actors } from '../../../src/actors'
import { Game } from '../../../src/game'
import { inventory, readRoll, saves } from '../../../src/saves'
import { lampState } from '../../../src/wayfinding'
import { play, type Frame, type Route } from '../../play-route/route'

const tile = '-2_-1'
const g = new Game()
g.onDeck = false
g.x = -2499.2
g.z = -42.38
g.d = 1
g.pavements.add(tile, { foot: [], rail: [], bollard: [] })
g.items = g.pavements.around(g.x, g.z, g.d)
const queue = g.actors.filter(t => t.id.startsWith('walk/lunch-rush/cross/'))
assert.equal(queue.length, 6, 'three pairs at the Seng Poh crossing')
const pole = g.items.find(t => t.id === 'light/-2_-1/219')!
const along = (x: number, z: number) => ((x + 2495.2) * 5.9 + (z + 40.4) * 7.8) / Math.hypot(5.9, 7.8)
for (let tick = 0; tick <= 56 * 30; tick++) {
  g.streetTime = tick / 30
  g.moveActors(1 / 30)
  for (const t of queue) {
    const a = along(t.x, t.z)
    if (a > 0 && a < 9.78) assert.equal(lampState(pole.yaw, g.streetTime, true), 2, 'steady green')
    if (tick === 20 * 30) assert(a > 9.78)
    if (tick === 48 * 30) assert(a < 0)
  }
}

// A legal boundary fixture: only the grocery carrier in the middle fits.
const middle = queue[2]
for (const d of [6.2399, 6.24]) {
  g.d = d
  assert.equal(g.eligible(middle), d === 6.24)
}

// Repeat the same streamed cell, including eviction and re-entry with the
// same Actors pool. No additional meshes, geometries or timers per visit.
const actors = new Actors(), camera = new T.Vector3(-2310, 3, -2030)
g.x = -2316
g.z = -2033
g.d = 1.35
let retained = 0
for (let i = 0; i < 20; i++) {
  g.pavements.remove(tile)
  g.pavements.add(tile, { foot: [], rail: [], bollard: [] })
  g.items = g.pavements.around(g.x, g.z, g.d)
  assert.equal(g.actors.length, 13)
  let passed = false
  const [first, friend] = g.actors, runner = g.actors.at(-1)!
  for (let j = 0; j <= 120; j++) {
    g.streetTime = j / 30
    g.moveActors(1 / 30)
    const ahead = runner.x < first.x
    if (!j) assert(!ahead)
    passed ||= ahead
    assert(Math.hypot(first.x - friend.x, first.z - friend.z) < 1.3)
    assert(Math.hypot(first.x - runner.x, first.z - runner.z) > 0.5)
    actors.update(g, camera)
  }
  assert(passed)
  if (!i) retained = actors.groups.size
  assert.equal(actors.groups.size, retained)
  g.pavements.remove(tile)
  g.items = g.pavements.around(g.x, g.z, g.d)
  actors.update(g, camera)
  assert.equal(g.actors.length, 0)
  assert.equal(actors.active.size, 0)
  assert.equal(actors.groups.size, retained)
}
console.log('20 returns, 13 → 0 active walkers, cached batches:', retained)

const dir = process.argv[2]
if (dir) mkdirSync(dir, { recursive: true })
function run(name: string, route: Route, frames: number[] = []) {
  return play({
    ...route,
    capture: ({ frame }) => !!dir && frames.includes(frame),
    png: ({ frame }, data) => writeFileSync(`${dir}/${name}-${frame}.png`, data),
  })
}
const forward = () => ({ forward: 1 })
for (const hz of [20, 30, 60] as const) {
  const r = await run('orchard', {
    start: 'orchard', hz, seconds: 7, controls: forward, done: ({ game }) => !!game.walk?.done,
  }, hz === 30 ? [1, 40, 75] : [])
  assert(r.completed && r.completed < 7)
  assert.deepEqual(r.stalls, [])
  assert.equal(new Set(r.pickups.filter(p => p.goal).map(p => p.id)).size, 8)
  console.log('Orchard', hz, r.completed)
}

const street: Pick<Route, 'hz' | 'size' | 'controls'> = { hz: 30, size: [800, 450], controls: forward }
const arcade = await run('arcade', {
  ...street, seconds: 14, start: { x: -2313.438, z: -2037.557, yaw: -1.09, d: 0.6, pitch: 0.09 },
}, [1, 120, 300])
assert.deepEqual(arcade.stalls, [])
assert.equal(arcade.pickups.filter(p => p.id.startsWith('lunch-rush/snack/')).length, 12)
const wall = await run('wall', {
  ...street, seconds: 10, start: { x: -2312.289, z: -2035.435, yaw: -1.09, d: 0.9 },
  controls: ({ time }) => time < 3.5 ? { side: 1 } : time < 4.55 ? { side: -1 } : forward(),
}, [102, 235])
console.log('wall', wall.stalls, wall.trace.at(-1)?.x, wall.pickups.length)
assert.equal(wall.stalls.length, 1)
assert(wall.trace.at(-1)!.x < -2318)
assert(wall.pickups.some(p => p.id.startsWith('lunch-rush/snack/')))

// Capture both directions and the red-light arrivals against the live map.
const cross = (f: Frame) => f.game.actors.filter(t => t.motion?.lunch?.site === 'cross')
await run('light', {
  ...street, seconds: 56, start: { x: -2501.46, z: -41.05, yaw: 1.94, d: 1.4, pitch: 0.13 },
  controls: f => {
    if (f.time === 25 || f.time === 53) {
      const group = cross(f)
      assert.equal(group.length, 6)
      assert(group.every(t => f.time === 25 ? along(t.x, t.z) > 9.78 : along(t.x, t.z) < 0))
    }
    return {}
  },
}, [1, 125, 660, 972, 1590])
await run('blocked', {
  ...street, seconds: 38, start: { x: -2492.787, z: -37.21, yaw: -0.6, d: 6, pitch: 0.38 },
  controls: f => {
    if (f.time === 10 || f.time === 37) {
      assert.equal(cross(f).length, 6)
      assert(cross(f).every(t => f.time === 10 ? along(t.x, t.z) < 0 : along(t.x, t.z) > 9.78))
    }
    return f.time >= 5 && f.time < 7 ? { side: 1 } : {}
  },
}, [120, 980])

let caught: number[] | undefined
const pick = await run('middle', {
  ...street, seconds: 5, start: { x: -2492.787, z: -37.21, yaw: -0.648, d: 6.24 },
  controls: f => {
    const t = cross(f).find(t => t.id === middle.id)!
    if (f.game.taken.has(t.id)) {
      const pose = [t.x, t.z, t.motion!.phase]
      caught ??= pose
      assert.deepEqual(pose, caught, 'walking after attachment')
      if (f.frame === 149) {
        const { x, z, d, yaw, count, elapsed, streetTime } = f.game
        for (const slot of ['sgSave', 'sgMarketSave']) {
          saves.setItem(slot, JSON.stringify({ x, z, d, yaw, count, elapsed, streetTime, ...inventory(f.game) }))
          assert(readRoll(slot, f.game)!.taken.includes(t.id))
        }
      }
    }
    return f.time < 1.2 ? forward() : { forward: -1 }
  },
}, [1, 30, 90])
console.log('middle', pick.pickups.filter(p => p.id === middle.id))
assert(caught)
assert.deepEqual(pick.pickups.filter(p => p.id.startsWith('walk/lunch-rush/')).map(p => [p.id, p.kind]), [[middle.id, 98]])

await run('exit', {
  ...street, seconds: 7, start: { x: -2649.4, z: -2001.3, d: 1.05, yaw: -0.88, pitch: 0.06 },
  controls: ({ game }) => {
    const commuters = game.actors.filter(t => t.motion?.lunch?.site === 'exit')
    assert.equal(commuters.length, 4)
    for (const t of commuters) {
      const x = t.x + 2660.4, z = t.z + 2007.7
      assert(x * Math.cos(5.5676) - z * Math.sin(5.5676) > 5.45)
      assert(x * Math.sin(5.5676) + z * Math.cos(5.5676) <= -0.74)
      for (const p of commuters) if (p !== t) assert(Math.hypot(t.x - p.x, t.z - p.z) > 0.72)
    }
    return {}
  },
}, [1, 30, 65, 120])
