// One Good Roar on the same map as the game, with the tile worker reading
// from disk. No injected lions, steering assistance or forced pickups.
import assert from 'node:assert/strict'
import { createCanvas } from '@napi-rs/canvas'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { Scene } from 'three'
import { finishTiles } from './tiles-test'
import { Game } from './src/game'
import { clearViewpoint } from './src/location'
import { charm, cub, instant, planter, postcard } from './src/bay-souvenirs'
import { Roar, betterRoar, keyringLimit, prizes, readRoar, roarStart, roarTier, roarTime } from './src/roar'
import { badge } from './src/finds'
import type { Item } from './src/items'

// Largest lion first, then the quicker run. Bad or stale records are ignored.
assert(betterRoar({ tier: 0, time: 170 }))
assert(betterRoar({ tier: 1, time: 170 }, { tier: 0, time: 5 }))
assert(!betterRoar({ tier: 0, time: 5 }, { tier: 1, time: 170 }))
assert(betterRoar({ tier: 2, time: 99.9 }, { tier: 2, time: 100 }))
assert(!betterRoar({ tier: 2, time: 100 }, { tier: 2, time: 100 }))
assert.deepEqual(readRoar('1:93.4'), { tier: 1, time: 93.4 })
for (const bad of [null, '', '3:10', '-1:10', '1:0', '1:181', 'cub', '1.5:20']) assert.equal(readRoar(bad), undefined)
for (const p of prizes) assert(badge(p.name) !== undefined, p.name + ' needs a picture')

const read = (name: string) => JSON.parse(gunzipSync(readFileSync('public/map/' + name + '.bin')).toString())
class DiskWorker {
  onmessage: any
  postMessage(name: string) {
    this.onmessage({ data: { name, data: read(name) } })
  }
}
Object.assign(globalThis, { Worker: DiskWorker, document: { createElement: () => createCanvas(8, 8) } })
const { IslandMap } = await import('./src/map')
const g = new Game(),
  map = new IslandMap(new Scene(), g, read('overview'), read('sky').sky)
await map.init()
g.outing = true
g.cinematic = false
let tick = 0
const notes: string[] = []
g.message = (s) => notes.push(s)

async function begin(x: number, z: number, d: number, yaw: number) {
  const roar = (g.roar = new Roar())
  g.count = g.elapsed = g.bank = g.streetTime = g.points = g.vx = g.vz = 0
  g.traction.momentum = 0
  g.moving = false
  g.result = ''
  g.book.clear()
  g.taken.clear()
  notes.length = 0
  g.d = d
  g.yaw = yaw
  await map.jump(x, z, true)
  clearViewpoint(g)
  for (let i = 0; i < 2; i++) {
    await finishTiles()
    map.update(tick++)
  }
  return roar
}
// Hold forward along the current heading until the run ends.
async function roll(seconds: number, hz = 60) {
  for (let i = 0; i < seconds * hz && !g.result; i++) {
    g.step(1 / hz, 0, 1, false)
    if (i % 6 === 0) {
      map.update((tick += 6 / hz))
      await finishTiles()
    }
  }
}
const towards = (t: { x: number; z: number }) => Math.atan2(t.x - g.x, g.z - t.z)
const find = (pick: (t: Item) => boolean, from: Item[] = g.items) => {
  const t = from.find(pick)
  assert(t, 'missing park fixture')
  return t
}

// The sizes on the board are the real pickup sizes of the real models.
let roar = await begin(roarStart.x, roarStart.z, roarStart.d, roarStart.yaw)
assert(g.fast, 'every run uses the same pace')
const keyrings = g.items.filter((t) => t.k === charm)
const little = find((t) => t.k === cub)
const statue = find((t) => t.id === 'LMerlion', g.special)
assert(keyrings.length >= 3, 'keyrings among the park snacks')
assert.deepEqual(
  [keyrings[0], little, statue].map((t) => Math.round(t.s * 4 * 1000) / 1000),
  prizes.map((p) => Math.round(p.need * 1000) / 1000),
)
assert.deepEqual([keyrings[0], little, statue].map(roarTier), [0, 1, 2])
assert.deepEqual([keyrings[0].name, little.name, statue.name], prizes.map((p) => p.name))
// Nothing else in the park is a lion, including the other souvenirs.
for (const t of [...g.items, ...g.actors, ...g.special])
  if (t.k !== charm && t.k !== cub && t.id !== 'LMerlion') assert.equal(roarTier(t), -1, t.name)
for (const k of [instant, postcard, planter]) assert(g.items.some((t) => t.k === k))

// A keyring fits from the first frame, and it is the one the board lights.
assert.equal(roar.live(g), 0)
assert(g.eligible(keyrings[0]))
assert.equal(roar.target(g)?.name, 'Keyring counts now')
assert(roar.lions(g).length >= 3 && roar.lions(g).every((t) => t.k === charm))
assert.match(roar.status(g), /Cub at 9\.28 m/)

// 1. Straight down the opening snack trail. Cameras and postcards grow the
// durian. The keyring at the end of the line banks the run.
await roll(20)
assert.equal(roar.banked, 0, 'the trail keyring banks')
assert.equal(g.result, prizes[0].cheer)
assert(g.count > 5, 'snacks before the keyring')
assert(g.book.has('Instant camera') && g.book.has('Marina postcard'), 'souvenirs never end the run')
assert(roar.time > 1 && roar.time < 20)
assert.deepEqual(roar.result, { tier: 0, time: roar.time })
assert.equal(roar.target(g), undefined)
assert.equal(roar.lions(g).length, 0)
const early = roar.time

// 2. The same line with a steer around the keyring. Nothing banks.
roar = await begin(roarStart.x, roarStart.z, roarStart.d, roarStart.yaw)
for (let i = 0; i < 20 * 60 && g.elapsed < early + 2; i++) {
  const ring = roar.lions(g).sort((a, b) => Math.hypot(a.x - g.x, a.z - g.z) - Math.hypot(b.x - g.x, b.z - g.z))[0]
  const close = ring && Math.hypot(ring.x - g.x, ring.z - g.z) < 2.2 + g.d
  const right = ring && (ring.x - g.x) * Math.cos(g.yaw) + (ring.z - g.z) * Math.sin(g.yaw)
  g.step(1 / 60, close ? (right! > 0 ? -1 : 1) : 0, 1, false)
  if (i % 6 === 0) {
    map.update((tick += 0.1))
    await finishTiles()
  }
}
assert.equal(roar.banked, -1, 'a steer clears the keyring')
assert.equal(g.result, '')
assert(g.count > 3)

// 3. Keyrings count for as long as the world still shows them: up to 4.3 m.
// Past that nothing counts until the cub fits, and the board says so.
assert.equal(keyringLimit, 4.3)
roar = await begin(little.x - 14, little.z, keyringLimit, Math.PI / 2)
assert.equal(roar.live(g), 0)
assert(roar.lions(g).length >= 3, 'keyrings still in the park at 4.3 m')
roar = await begin(little.x - 14, little.z, keyringLimit + 0.1, Math.PI / 2)
assert.equal(roar.live(g), -1)
assert.equal(roar.next(g), 1)
assert(!g.items.some((t) => t.k === charm), 'no unseen keyring can end the run')
assert.equal(roar.lions(g).length, 0)
assert.deepEqual(roar.target(g), { ...prizes[1], name: 'Cub at 9.28 m' })
roar.pick(g, keyrings[0])
assert.equal(roar.banked, -1, 'a keyring from a stale tile cannot bank')
g.step(1 / 60, 0, 1, false)
assert.deepEqual(notes, ['Too big for keyrings now. Grow for the cub!'])

// Growth in the bank settles a close call the player's way.
roar = await begin(little.x - 14, little.z, 9, Math.PI / 2)
g.bank = 0.3
assert.equal(roar.live(g), 1)
assert(!g.eligible(little), 'the cub itself still needs 9.28 m')
roar.pick(g, keyrings[0])
assert.equal(roar.banked, -1, 'an outgrown keyring is an ordinary pickup')

// 4. The cub at exactly 9.28 m, sweeping up the planters around it first.
roar = await begin(little.x - 14, little.z, prizes[1].need, Math.PI / 2)
assert.equal(roar.target(g)?.id, little.id)
g.yaw = towards(little)
await roll(12)
assert.equal(roar.banked, 1, 'the cub banks at 9.28 m')
assert.equal(g.result, prizes[1].cheer)
assert(g.book.has('Flower planter'))

// 5. One centimetre short, the cub is still a wall and nothing counts.
roar = await begin(little.x - 14, little.z, prizes[1].need - 0.01, Math.PI / 2)
assert.equal(roar.live(g), -1)
assert(!g.eligible(little))

// 6. The Merlion at 34.4 m from the landward side. The fruit overlaps the
// cub and every keyring in the park on the way in, and none of them banks.
roar = await begin(statue.x - 70, statue.z - 6, prizes[2].need, 0)
assert.equal(roar.live(g), 2)
assert.equal(roar.target(g)?.name, 'Merlion counts now')
assert.deepEqual(roar.lions(g).map((t) => t.id), ['LMerlion'])
g.yaw = towards(statue)
await roll(15)
assert(g.taken.has(little.id), 'the cub was swept up first')
assert.equal(roar.banked, 2, 'the statue banks at 34.4 m')
assert.equal(g.result, prizes[2].cheer)
const grand = roar.time

// 7. Out of time with no lion. Nothing is banked, and later contacts cannot bank.
roar = await begin(roarStart.x + 400, roarStart.z - 300, 2, 0)
g.moving = true
g.elapsed = roarTime - 0.05
await roll(1)
assert.equal(g.result, 'Time’s up!')
assert.equal(g.elapsed, roarTime)
assert.equal(roar.result, undefined)
roar.pick(g, keyrings[0])
assert.equal(roar.banked, -1)

// 8. Ordinary play has no lion rule at all.
g.roar = undefined
g.result = ''
g.taken.clear()
g.d = 0.6
g.take(keyrings[0])
assert(g.taken.has(keyrings[0].id))
assert.equal(g.result, '')

console.log(
  'One Good Roar: keyring ' + early.toFixed(1) + 's on the opening line, cub and statue clean (statue contact ' + grand.toFixed(1) + 's)',
)
process.exit(0)
