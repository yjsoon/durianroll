/** node --import tsx tools/swarm/heap-check/test.ts [--expect-fix]
 * About a minute. Checks the counters against planted leaks, then runs the
 * real entry point under LinkeDOM: the find rail, a short travel circuit,
 * the save and the storage keys. On a tree without integrate.patch the rail
 * check reproduces the leak and says so; with --expect-fix that is a failure. */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import * as T from 'three'
import { collect, Containers, instances, Ledger } from './census'
import { boot, quota } from './rig'
import { spots } from '../../../src/game'
import { trips } from '../../../src/day-trips'

// 1. The ledger sees a drawn geometry that is dropped without dispose, and
// stays quiet about one that is disposed or never reached the camera.
{
  const ledger = new Ledger()
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera()
  camera.position.z = 5
  const show = (dispose: boolean, x = 0, hidden = false) => {
    const mesh = new T.Mesh(new T.BoxGeometry(), new T.MeshBasicMaterial())
    mesh.position.x = x
    if (hidden) mesh.layers.disableAll()
    scene.add(mesh)
    ledger.draw(scene, camera)
    scene.remove(mesh)
    if (dispose) {
      mesh.geometry.dispose()
      mesh.material.dispose()
    }
  }
  for (let i = 0; i < 5; i++) show(false)
  for (let i = 0; i < 7; i++) show(true)
  for (let i = 0; i < 3; i++) show(false, 900)
  for (let i = 0; i < 2; i++) show(false, 0, true)
  await collect()
  assert.deepEqual(ledger.totals(), { geometry: 5, material: 5, texture: 0, bytes: 5 * 840 })
  assert.equal(ledger.held().geometry, 0)
  console.log('Ledger: 5 of 17 planted meshes reported, 7 disposed, 3 off camera and 2 on no layer ignored')
}

// 2. The container census separates a leak from a cache that warms up.
{
  const world = { leak: [] as number[], cache: new Map<number, number>(), steady: new Set([1, 2, 3]) }
  const census = new Containers()
  for (let lap = 0; lap < 8; lap++) {
    for (let i = 0; i < 20; i++) world.leak.push(i)
    if (lap < 3) for (let i = 0; i < 20; i++) world.cache.set(lap * 20 + i, i)
    census.sample({ world })
  }
  assert.deepEqual(
    census.growing().map((g) => g.path),
    ['world.leak[]'],
  )
  console.log('Census: flagged the growing array, ignored the warm cache and the steady set')
}

// 3. The game itself.
const rig = await boot('?pace=free')
const { game, map, hud, step, key, data, store, document, window } = rig
const ledger = new Ledger()
rig.live.drawn = ledger.draw
const patched = /child\.remove\(\)\s*(\/\/[^\n]*\s*)*existing\.clear\(\)/.test(readFileSync('src/hud.ts', 'utf8'))

// 3a. Four hundred finds pass through the four-card rail.
{
  key('keydown', 'KeyW')
  await step(45)
  key('keyup', 'KeyW')
  const sample = game.items.find((i) => i.k >= 45 && !i.motion)!
  assert(sample, 'no stock item to copy')
  const live = async () => {
    await collect()
    return { elements: instances(window.HTMLElement), heap: process.memoryUsage().heapUsed }
  }
  const warm = (n: number, from: number) => {
    for (let i = 0; i < n; i++) {
      game.finds.unshift({ ...sample, id: 'heap-check/' + (from + i) })
      game.findsRevision++
      game.elapsed += 1
      hud.displayFinds()
    }
  }
  warm(8, 0)
  const before = await live()
  const cards = 400
  warm(cards, 8)
  const after = await live()
  const rail = document.getElementById('findList')!.children.length
  const kept = after.elements - before.elements
  assert.equal(rail, 4, 'the rail shows four cards')
  console.log(
    `Find rail: ${cards} cards shown, ${rail} attached, ${kept} more live elements,`,
    `${Math.round((after.heap - before.heap) / cards)} heap bytes per card`,
  )
  if (patched) assert(kept < 20, 'removed find cards are still reachable: ' + kept)
  else {
    // Each card is a button with four descendants.
    assert(kept >= 4.5 * cards, 'expected the unpatched rail to keep its removed cards, kept ' + kept)
    console.log('  integrate.patch is NOT applied: every removed card stayed reachable (the leak, reproduced)')
    assert(!process.argv.includes('--expect-fix'), 'integrate.patch is not applied')
  }
  game.finds.splice(0, cards + 8)
  game.findsRevision++
}

// 3b. Two laps of four districts through the HUD's own travel.
{
  const census = new Containers()
  const circuit = [1, 9, 6, 13].map((i) => spots[i])
  const stored = new Set<string>()
  for (let lap = 0; lap < 3; lap++) {
    for (const [name, x, z] of circuit) {
      await hud.jump(x, z)
      key('keydown', 'KeyW')
      await step(30)
      key('keyup', 'KeyW')
      assert.equal(map.pending.size, 0, name + ' left a tile request pending')
      assert(map.chunks.size <= 16 && map.survey.loaded.size <= 16, name + ' tile cache')
      const loaded = new Set<number>()
      for (const tile of map.chunks.values()) for (const b of tile.b) loaded.add(b[4])
      for (const id of game.footprints.keys()) assert(loaded.has(id), 'footprint of an evicted tile ' + id)
    }
    await collect()
    census.sample({ hud, map, game })
    for (const k of data.keys()) stored.add(k)
  }
  const lost = ledger.totals()
  assert.equal(lost.geometry + lost.texture, 0, JSON.stringify(ledger.leaks().slice(0, 5)))
  console.log(
    `Travel: 12 jumps, ${map.chunks.size} tiles and ${map.survey.loaded.size} surveys cached,`,
    `${ledger.held().geometry} geometries held, none dropped without dispose`,
  )
  // 3c. Storage: a fixed set of keys, one roll, far inside the quota.
  const known = new Set([
    'sgGuide',
    'sgKeepsakes',
    'sgMarketSave',
    'sgSave',
    'sgPace',
    'sgSteady',
    'sgSound',
    'sgRumble',
    'sgDirections',
    'sgGhost',
    ...trips.map((t) => 'sgTrip/' + t.id),
  ])
  for (const k of stored) assert(known.has(k), 'unexpected storage key ' + k)
  const save = data.get('sgMarketSave')
  assert(save, 'the roll autosaved')
  const roll = JSON.parse(save)
  assert(roll.sticky.length <= 86 && roll.finds.length <= 2500 && roll.trail.length <= 24000)
  assert.equal(store.rejected, 0)
  assert(store.peak < quota / 20, 'storage ' + store.peak)
  console.log(
    `Storage: keys ${[...stored].join(', ')}; roll ${save.length} characters,`,
    `${store.writes} writes, peak ${store.peak} of ${quota}`,
  )
}
console.log(patched ? 'heap-check passed with integrate.patch applied' : 'heap-check passed on the unpatched tree')
process.exit(0)
