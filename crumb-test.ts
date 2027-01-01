/** Walk every regional pack, then use the local map worker to roll through
 * eight streets. Run with node --import tsx crumb-test.ts from the root.
 */
import { finishTiles } from './tiles-test'
import assert from 'node:assert/strict'
import { readFileSync, statSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { createCanvas } from '@napi-rs/canvas'
import { Scene } from 'three'
import { Game, canTake, trials } from './src/game'
import type { Item } from './src/items'
import { aisle, theta, world } from './src/market'
import { keruing, petai, rhododendron } from './src/forest-art'
import sites from './src/arrivals.json'
import { objective } from './src/guide'
import { radarPickups } from './src/radar'
import { region } from './src/regions'
import { FootpathFinds, decodeCrumbs } from './src/crumbs'
import { Pavements } from './src/pavements'
import survey from './src/street-files.json'
import { floorAt } from './src/actors'
import { model, smallModel } from './src/props'
import { surfaces } from './src/contact'
import type { Crumbs } from './src/crumbs'
import type { Flat } from './src/housing'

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
g.quick = g.countdown = g.cinematic = false
let clock = 0
async function at(x: number, z: number, d: number, yaw: number) {
  g.taken.clear()
  g.count = g.elapsed = g.bank = g.streetTime = 0
  g.book.clear()
  g.d = d
  g.yaw = yaw
  await map.jump(x, z, true)
  for (let i = 0; i < 2; i++) {
    await finishTiles()
    map.update(++clock)
  }
}
const traffic = g.traffic!
const radius: number[] = []
function extent(it: Item) {
  // Both LODs must fit through the same checked gap. Measure the
  // actual vertices. A crate's corner can stick out past its hit box.
  if (!radius[it.k]) {
    let r = 0
    for (const mesh of [model(it.k), smallModel(it.k)]) {
      const p = mesh.attributes.position
      for (let i = 0; i < p.count; i++) r = Math.max(r, Math.hypot(p.getX(i), p.getZ(i)))
    }
    radius[it.k] = r
  }
  return radius[it.k] * it.s
}

const found = new FootpathFinds()
const kinds = new Set<number>()
const clearances = [0.21, 0.56, 0.98]
const digits = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'
let groups = 0,
  count = 0,
  tiny = 0,
  busiest = 0,
  active = 0,
  bytes = 0
for (const page of new Set(survey.map(region))) {
  const tiles = read('crumbs/' + page) as Record<string, Crumbs>
  bytes += statSync('public/map/crumbs/' + page + '.bin').size
  for (const [key, cells] of Object.entries(tiles)) {
    assert.equal(region(key), page)
    assert(survey.includes(key))
    found.add(key, cells)
    if (Object.keys(cells).length) active++
    const [x, z] = key.split('_').map(Number)
    for (const [name, packed] of Object.entries(cells)) {
      const cell = +name,
        i = x * 32 + (cell & 31),
        j = z * 32 + (cell >> 5)
      assert(cell >= 0 && cell < 1024)
      assert.equal(packed.length % 5, 0)
      const items = decodeCrumbs(i, j, packed)
      busiest = Math.max(busiest, items.length)
      // IDs encode world coordinates, so two cells can never share
      // an ID if we also check that each centre belongs to this cell.
      assert.equal(new Set(items.map((t) => t.id)).size, items.length)
      let n = 0,
        u = 0,
        w = 0,
        room = 0,
        start = 0
      for (const [m, t] of items.entries()) {
        const slot = +t.id.at(-1)!
        if (slot === 0) {
          const id = parseInt(t.id.slice(6, -2), 36)
          u = (Math.floor(id / 524288) - 262144) / 8
          w = ((id % 524288) - 262144) / 8
          assert.equal(Math.floor(u / 64), i)
          assert.equal(Math.floor(w / 64), j)
          room = clearances[digits.indexOf(packed[5 * n + 4]) >> 4]
          start = m
          n++
          assert(canTake(0.6, t.s))
        }
        assert(Number.isFinite(floorAt(t)) && t.s > 0)
        assert(traffic.verge.allows(t), t.id)
        const r = extent(t)
        assert(Math.hypot(t.x - u, t.z - w) + r <= room, t.id)
        for (let p = start; p < m; p++) {
          const b = items[p]
          assert(Math.hypot(t.x - b.x, t.z - b.z) > r + extent(b), t.id + ' vs ' + b.id)
        }
        kinds.add(t.k)
        if (canTake(0.6, t.s)) tiny++
      }
      assert.equal(n, packed.length / 5)
      groups += n
      count += items.length
    }
  }
}
console.log({ groups, count, tiny, kinds: kinds.size, busiest, active, bytes })
assert(groups > 940000 && tiny > 2100000 && count > 3100000)
assert(bytes < 4200000 && busiest < 1250)
for (let k = 120; k <= 128; k++) assert(kinds.has(k))
for (let k = 130; k <= 141; k++) assert(kinds.has(k))

// Neither the market nor a revisit needs a successful download for
// the first few metres. Keep the original visit numbers and positions.
for (const [n, visit] of traffic.visits.entries()) {
  if (sites[n][5] === 3) {
    assert.deepEqual(
      visit.items.map((t) => t.k),
      [keruing, keruing, rhododendron, keruing, petai, keruing, rhododendron],
    )
    assert(visit.items.every((t) => t.pavingY === undefined && traffic.verge.allows(t)))
    continue
  }
  const extra = visit.items.filter((t) => t.pavingY !== undefined)
  assert.equal(extra.length, 5)
  assert(extra.every((t) => traffic.verge.allows(t)))
}
// A cold jump and an approach through the market must produce the
// same moving walkers, rail sections and small items. Also stream in a
// late tile and evict another while a preparation pass is in progress.
{
  const warm = new Pavements(),
    cold = new Pavements()
  for (const key of ['-2_0', '-2_-1']) {
    const survey = read('streets/' + key)
    const cells = read('crumbs/' + region(key))[key]
    for (const paths of [cold, warm]) {
      paths.add(key, survey)
      paths.crumbs.add(key, cells)
    }
    assert(warm.warmExit())
  }
  warm.remove('-2_-1')
  cold.remove('-2_-1')
  let cells = 0
  while (warm.warmExit()) assert(++cells < 30)
  assert(cells > 2)
  for (const u of [20, 35, 48]) {
    const { x, z } = aisle(u, 0)
    const items = warm.around(x, z, 3.8)
    assert(items.some((t) => t.motion))
    assert.deepEqual(items, cold.around(x, z, 3.8))
  }
}
const queue = new FootpathFinds().around(-2603, 43, 3.35)
assert(queue.length > 20)
for (const t of queue) assert(traffic.verge.allows(t), t.id)
const patch = found.around(-2129.75, -1897.26, 0.6)
assert(patch.length >= 22)
for (const key of survey) found.remove(key)
assert.deepEqual(found.around(-2129.75, -1897.26, 0.6), [])
for (const page of new Set([...survey].reverse().map(region))) {
  for (const [key, cells] of Object.entries(read('crumbs/' + page) as Record<string, Crumbs>))
    found.add(key, cells)
}
assert.deepEqual(found.around(-2129.75, -1897.26, 0.6), patch)
assert(!found.around(-2129.75, -1897.26, 37).length)

let addresses = 0,
  shortcuts = 0,
  supplied = 0
for (const [, , , postal, , , px, pz, tx, tz, a, span] of read('housing') as Flat[]) {
  const s = Math.sin(a),
    c = Math.cos(a)
  const list = found.around(tx, tz, 0.85)
  addresses++
  if (span) shortcuts++
  let near = false
  for (const t of list) {
    const r = c * (t.x - px) - s * (t.z - pz)
    const f = s * (t.x - px) + c * (t.z - pz)
    if (canTake(0.85, t.s)) {
      if (Math.abs(r) < 0.72 && f > 0 && f < Math.hypot(tx - px, tz - pz)) near = true
      continue
    }
    if (Math.abs(t.x - tx) < 2 && Math.abs(t.z - tz) < 2)
      assert(
        surfaces(t, tx, tz, 0.85).every((h) => h.distance >= 0.561),
        postal + ' spawn',
      )
    if (!span || Math.abs(r) > 1.15) continue
    const q = Math.min(Math.hypot(tx - px, tz - pz), Math.max(-span - 2.2, f))
    assert(Math.hypot(f - q, r) > 0.561 + extent(t), postal + ' through route')
  }
  if (span && near) supplied++
}
console.log({ addresses, shortcuts, supplied })
assert(shortcuts > 3000 && supplied > 2200)

// Six seconds into the TPE drive, the nearest footpath finds are beyond
// the active street list. Follow the compass using ordinary controls.
await at(10327.45, -9010.72, 2, 0)
const goal = objective(g, -6)
assert(goal?.id && Math.hypot(goal.x - g.x, goal.z - g.z) < 100, 'local TPE pickup')
assert(!g.items.some((it) => it.id === goal.id), 'lookahead should not extend the contact list')
g.trial = trials[1]
assert.notEqual(objective(g, -6)?.id, goal.id, 'no extra compass help in a trial')
g.trial = undefined
for (let i = 0; i < 20 * 60 && !g.taken.has(goal.id); i++) {
  const turn = Math.atan2(goal.x - g.x, g.z - goal.z) - g.yaw
  g.step(1 / 60, Math.sin(turn), Math.cos(turn), true)
  if (!(i % 10)) {
    map.update((clock += 1 / 6))
    await finishTiles()
  }
}
assert(g.taken.has(goal.id), goal.name)

// Run ordinary forward input. The director never changes the diameter,
// teleports past obstacles, or calls take() on any individual object.
const { x: sx, z: sz } = world(50, -4.8)
const routes: [string, number, number, number, number, number, number][] = [
  ['Seng Poh exit', sx, sz, 4.38, Math.PI / 2 - theta, 5, 15],
  ['Orchard visit', -2697.192, -2183.512, 0.6, 0.669193, 6, 4],
  ['Orchard Road', -2129.75, -1897.26, 0.6, 2.0444, 8, 6],
  ['Orchard Road, larger', -2129.75, -1897.26, 2.5, 2.0444, 8, 13],
  ['Koon Seng Road', 5171.5, -2786.3, 2.3, 2.971, 6, 5],
  ['Koon Seng pavement', 5163.9, -2776.2, 0.6, 0.922, 8, 4],
  ['Tampines Street 33', 11849.9, -7632.6, 0.85, -0.2518, 8, 7],
  ['Bedok North Road', 7018.7, -5689.5, 0.85, -0.0456, 8, 5],
]
for (const [name, x, z, d, yaw, time, min] of routes) {
  const taken = new Set<string>()
  await at(x, z, d, yaw)
  const dots = radarPickups(g, 64)
  const all = g.items
  g.items = all.filter((t) => t.pavingY === undefined)
  const previous = radarPickups(g, 64)
  g.items = all
  assert(
    previous.every((it, i) => dots[i] === it),
    name + ' radar',
  )
  g.pickup = (it) => {
    if (it.pavingY === undefined) return
    assert(!taken.has(it.id) && canTake(g.d, it.s))
    taken.add(it.id)
  }
  for (let i = 0; i < time * 60; i++) {
    g.step(1 / 60, 0, 1)
    if (!(i % 10)) {
      map.update((clock += 1 / 6))
      await finishTiles()
    }
  }
  const length = Math.hypot(g.x - x, g.z - z)
  console.log(name, length.toFixed(1) + ' m', taken.size + ' extra picks')
  assert(taken.size >= min && length > 5, name)
}
