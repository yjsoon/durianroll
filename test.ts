import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import assert from 'node:assert/strict'
import {
  Game,
  marketSites,
  canTake,
  ring,
  extras,
  opening,
  format,
  trials,
  spots,
  type Chunk,
  type Item,
} from './src/game.ts'
import { local, start, world, heading } from './src/market.ts'
import { landmarks } from './src/landmarks.ts'
import { model, specs } from './src/props.ts'
import { inPoly } from './src/geo.ts'
const read = (key: string) => JSON.parse(gunzipSync(readFileSync('public/map/' + key + '.bin')).toString())
const overview = read('overview'),
  sky = read('sky').sky
const specials = landmarks.map((l) => ({
  k: -2,
  id: 'L' + l.name,
  x: l.x,
  z: l.z,
  yaw: 0,
  r: l.radius,
  s: l.size,
  name: l.name,
}))
const cache = new Map<string, Chunk>()
const get = (key: string) => {
  if (!cache.has(key)) cache.set(key, read(key))
  return cache.get(key)!
}
function setup() {
  const g = new Game()
  g.configure(overview, sky, [...marketSites(), ...specials])
  const chunks = [get('-2_0'), get('-2_-1')]
  for (const c of chunks) {
    g.passages.add(c.r)
    for (const [, , , r, i] of c.b) g.footprints.set(i, ring(r))
  }
  g.items = opening().concat(extras(g.x, g.z, g.d, chunks))
  return g
}
for (const l of landmarks) {
  const mesh = l.make()
  mesh.traverse((o) => {
    if ('geometry' in o)
      assert((o.geometry as any).attributes.position.array.every(Number.isFinite), l.name)
  })
}
for (let k = 0; k < specs.length; k++)
  assert(model(k).attributes.position.array.every(Number.isFinite), specs[k][0])
assert(canTake(0.6, 0.15))
assert(!canTake(0.6, 0.151))
const g = setup()
let lastSize = 0.6,
  stage = 1
const run = (seconds: number, side: number, forward: number) => {
  for (let i = 0; i < seconds * 60; i++) {
    g.step(1 / 60, side, forward)
    if (g.d >= stage) {
      console.log(
        'Passed',
        stage,
        'after',
        g.elapsed.toFixed(1),
        's at',
        Math.round(local(g.x, g.z).f),
        'm with',
        g.count,
        'pickups',
      )
      stage *= 2
    }
    assert(g.d >= lastSize && Number.isFinite(g.x) && Number.isFinite(g.z))
    lastSize = g.d
    if (g.sea || g.result) return
  }
}
run(65, 0, 1)
console.log('First straight roll', format(g.d), g.count, Math.round(g.x), Math.round(g.z))
assert(g.d > 3 && g.count > 15)
for (const [n, x, z] of spots.slice(0, 16)) {
  const k = Math.floor(x / 2048) + '_' + Math.floor(z / 2048)
  assert(overview.chunks.includes(k), n)
  const c = get(k)
  assert(c.r.length > 0, n)
}
const trial = setup()
trial.trial = trials[0]
for (let i = 0; i < 90 * 60 + 2 && !trial.result; i++) trial.step(1 / 60, 0, 1)
assert.equal(trial.result, 'Steady lah!')
function finish(end: Game) {
  assert(end.sea)
  for (const island of end.islands) {
    assert(canTake(end.d, island.s))
    for (let n = 0; n < 2000 && !end.taken.has(island.id); n++) {
      end.yaw = Math.atan2(island.x - end.x, end.z - island.z)
      end.step(1 / 60, 0, 1)
    }
    assert(end.taken.has(island.id), island.name)
  }
  assert(end.won)
  end.step(2.2, 0, 0)
  assert.equal(end.result, 'Win liao lor!')
  console.log('Passed island route', end.result, end.collectedIslands, Math.round(end.elapsed) + 's')
  assert(end.collectedIslands === 22)
}

function roadTest() {
  const a = setup()
  const initial = opening()
  const chunks = [get('-2_0'), get('-2_-1'), get('-1_0'), get('-1_-1'), get('0_0'), get('0_-1')]
  const minX = -3090,
    maxX = 1000,
    minZ = -1160,
    maxZ = 1350
  let nextX = 0,
    nextZ = 0,
    lastD = 0,
    level = 1,
    turned = 0
  let oldX = a.x,
    oldZ = a.z,
    failed = 0
  for (let n = 0; n < 60 * 480 && !a.sea; n++) {
    if (
      Math.hypot(a.x - nextX, a.z - nextZ) > Math.max(5, a.visual * 0.61) ||
      Math.abs(a.visual - lastD) > a.visual * 0.14
    ) {
      nextX = a.x
      nextZ = a.z
      lastD = a.visual
      a.items = a.visual < 150 ? initial.concat(extras(a.x, a.z, a.visual, chunks)) : []
    }
    if (a.d > 1360) {
      a.yaw = Math.atan2(520 - a.x, a.z - 140)
    } else if (n % 90 === 0 && n > 0) {
      if (Math.hypot(a.x - oldX, a.z - oldZ) < 0.35) {
        a.yaw += 1.34
        failed++
      } else if (a.x > maxX || a.x < minX || a.z > maxZ || a.z < minZ) a.yaw = Math.atan2(-1500 - a.x, a.z)
      else if (a.d > 5) a.yaw += Math.sin(n * 0.27) * 0.37
      oldX = a.x
      oldZ = a.z
    }
    a.step(1 / 60, 0, 1)
    if (a.d > level) {
      console.log('Route', a.elapsed.toFixed(1), Math.round(a.x), Math.round(a.z), format(a.d), a.count)
      level *= 2
    }
  }
  assert(a.sea)
  assert(a.taken.has('LMarina Bay Sands'))
  assert(a.elapsed < 360)
  console.log('End-to-end', a.sea, a.elapsed, format(a.d), a.landmarks, failed)
  finish(a)
}
roadTest()
