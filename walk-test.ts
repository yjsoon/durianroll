// Load the same map as the game, with the tile worker reading from disk.
// No injected animals, steering assistance, forced pickups or growth.
import assert from 'node:assert/strict'
import { createCanvas } from '@napi-rs/canvas'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { Scene } from 'three'
import { finishTiles } from './tiles-test'
import { Game } from './src/game'
import { surfaces } from './src/contact'
import { marinaRail, railStyle } from './src/promenade'
import { clearViewpoint } from './src/location'
import { isRider } from './src/neighbours'
import { castle } from './src/beach-finds'
import { walkName, walkNames, Walk, walkAward, walkRadius } from './src/walks'
import { objective, place } from './src/guide'
import { badge } from './src/finds'
import { specs } from './src/props'
import type { Item } from './src/items'

const read = (name: string) => JSON.parse(gunzipSync(readFileSync('public/map/' + name + '.bin')).toString())
const blocked = new Set<string>()
class DiskWorker {
  onmessage: any
  postMessage(name: string) {
    if (blocked.has(name))
      setImmediate(() => this.onmessage({ data: { name, error: 404, retry: false } }))
    else this.onmessage({ data: { name, data: read(name) } })
  }
}
Object.assign(globalThis, { Worker: DiskWorker, document: { createElement: () => createCanvas(8, 8) } })
const { IslandMap } = await import('./src/map')
const g = new Game(),
  map = new IslandMap(new Scene(), g, read('overview'), read('sky').sky)
await map.init()
g.outing = true
g.quick = g.countdown = g.cinematic = false
let tick = 0
for (const bad of [null, '', 'constructor', 'toString', '__proto__', 'cat']) assert(!walkName(bad))
for (const name of walkNames) {
  assert.equal(walkName(name), name)
  const runs: string[] = []
  for (const [hz, idle, boost] of [
    [60, 0, 0],
    [30, 5.37, 0],
    [60, 11.21, 1],
    [45, 28.31, 0],
  ]) {
    const walk = (g.walk = new Walk(name))
    const {
      start: { x, z, yaw, d },
    } = walk.site
    for (const k of walk.site.kinds) assert(badge(specs[k][0]), specs[k][0])
    g.count = g.elapsed = g.bank = g.streetTime = g.points = g.vx = g.vz = 0
    g.traction.momentum = 0
    g.moving = false
    g.book.clear()
    g.taken.clear()
    g.d = d
    g.yaw = yaw
    g.streetTime = idle
    if ((name === 'dragon' || name === 'satay') && !idle) {
      // A detour can put every pickup outside the current street list.
      await map.jump(x + (name === 'dragon' ? 60 : 85), z, true)
      await finishTiles()
      map.update(tick++)
      assert.equal(walk.target(g)?.name, name === 'dragon' ? 'Dragon Playground' : 'Satay Street')
    }
    if (!idle && (name === 'birds' || name === 'tekong')) {
      // A pigeon across the boundary and the mainland market cannot advance these walks.
      const [dx, dz] = name === 'birds' ? [42, 105] : [-139, 27]
      await map.jump(x + dx, z + dz, true)
      await finishTiles()
      map.update(tick++)
      assert(walk.nearby(g))
      const mark = objective(g, -10)
      assert(mark && Math.hypot(mark.x - x, mark.z - z) < 147, name + ' led outside the walk: ' + mark?.name)
    }
    await map.jump(x, z, true)
    if (!idle) assert(walk.hasFinds(g), name + ' missing finds at launch')
    if (!idle && name === 'orchard') {
      // The snack layer is optional: keep real alternatives on the way to Paragon.
      const roll = new Game()
      Object.assign(roll, { x, z, d, yaw, onDeck: false })
      roll.items = g.items.filter((t) => !t.id.startsWith('crumb/'))
      const shopping = new Walk(name)
      assert(shopping.hasFinds(roll))
      const goal = shopping.target(roll)
      assert(roll.items.some((t) => t.id === goal?.id && roll.eligible(t)))
    }
    clearViewpoint(g)
    for (let i = 0; i < 2; i++) {
      await finishTiles()
      map.update(tick++)
    }
    if (name === 'satay') {
      assert.equal(walk.target(g)?.name, 'Sugarcane juice')
      assert.equal(place(g), 'Boon Tat Street')
      assert(!g.eligible(g.items.find((t) => t.name === 'Satay sticks')!))
      const cart = g.items.find((t) => t.name === 'Satay cart')!
      const roll = new Game()
      roll.x = cart.x
      roll.z = cart.z
      roll.d = 9.19
      assert(!roll.eligible(cart))
      roll.d = 9.2
      roll.contact(cart)
      assert(roll.taken.has(cart.id))
    }
    if (name === 'dragon' && !idle) {
      assert.equal(place(g), 'Dragon Playground')
      assert.equal(walk.target(g)?.name, 'Gasing')
      // A roll that misses the spares can still grow into the rope.
      const [top, fish, rope] = walk.site.kinds.map((k) => g.items.find((t) => t.k === k)!)
      for (const order of [[top, fish], [fish, top]]) {
        const roll = new Game()
        roll.d = d
        for (const t of [...order, rope]) {
          assert.equal(roll.eligible(rope), t === rope)
          roll.x = t.x
          roll.z = t.z
          roll.contact(t)
          assert(roll.taken.has(t.id), t.name)
        }
        assert.equal(roll.sets.awardAt(roll.elapsed)?.title, 'Playground treasures')
      }
    }
    if (name === 'otters' && !idle) {
      // Sample the real tile along the opening straight. The new cargo
      // should be reachable by turning, never obstructing the family.
      const quay = g.pavements.around(x, z, d).filter((t) => t.id.startsWith('quay/'))
      assert(quay.some((t) => railStyle(t) === 2))
      assert(quay.some((t) => t.id === 'quay/ice'))
      assert(marinaRail(2, true).index!.count < marinaRail(2).index!.count)
      const probe = new Game()
      for (const t of quay) {
        for (let s = 0; s <= 28; s += 0.25) {
          const hit = surfaces(t, x + s * Math.sin(yaw), z - s * Math.cos(yaw), d)
          assert(hit.every((h) => h.distance > 0.6 * d), 'blocked otter route at ' + t.id)
        }
        probe.x = t.x
        probe.z = t.z
        probe.d = 4 * t.s - 0.01
        assert(!probe.eligible(t), t.id)
        probe.d = 4 * t.s
        probe.contact(t)
        assert(probe.taken.has(t.id), t.id)
      }
      assert.equal(probe.taken.size, quay.length, 'duplicate bench or railing IDs')
    }
    assert(walk.nearby(g))
    assert(!walk.done)
    const initial = objective(g, 0)
    assert(initial, name + ' needs an initial marker')
    const along = (initial.x - x) * Math.sin(yaw) - (initial.z - z) * Math.cos(yaw)
    assert(along > 0, name + ' marker behind player at ' + idle + 's, ' + JSON.stringify(initial))
    const caught: Item[] = []
    let first = -1,
      bonus = 0,
      endId = ''
    const pick = walk.pick.bind(walk)
    walk.pick = (game, t) => {
      const n = walk.count
      const score = game.points
      pick(game, t)
      if (walk.count > n) {
        if (first < 0) first = Math.hypot(game.x - x, game.z - z)
        assert(game.taken.has(t.id))
        caught.push(t)
        if (walk.done) endId = t.id
      }
      bonus += game.points - score
    }
    for (let i = 0; i < 25 * hz; i++) {
      g.step(1 / hz, 0, 1, !!boost)
      if (i % 6 === 0) {
        map.update((tick += 6 / hz))
        await finishTiles()
        const mark = walk.target(g)
        if (walk.site.souvenirs && !walk.done) {
          // Between size gates, follow smaller finds until the next one fits.
          assert(g.items.some((t) => t.id === mark?.id && g.eligible(t)), name + ' needs an accessible find')
        }
        // The last Siloso find lies across the lagoon. A nearer picnic castle
        // must not turn the compass back while the island castle is in reach.
        if (name === 'siloso' && walk.count === 3) {
          const fort = g.items.find((t) => t.k === castle && t.z > z + 55)
          assert(fort, 'missing sandcastle across the lagoon')
          if (g.eligible(fort)) assert.equal(mark?.id, fort.id, 'Siloso turned back towards the picnic')
        }
        if (mark?.id) assert(!g.taken.has(mark.id), 'marker points to already collected neighbour')
      }
      if (walk.done && g.elapsed - walk.completed > 0.4) break
    }
    const label = name + ' idle ' + idle + 's at ' + hz + 'Hz, ' + caught.map((t) => t.name).join(' / ')
    assert(walk.done, label)
    assert(first > 0, label + ' collected at spawn')
    assert.equal(walk.lastId, endId)
    assert.equal(bonus, walkAward)
    assert.equal(new Set(caught.map((t) => t.id)).size, walk.site.kinds.length)
    assert.equal(walk.target(g), undefined)
    assert.equal(walk.mask, 2 ** walk.count - 1)
    if (name === 'orchard') assert(caught.every((t) => isRider(t.k)))
    else assert.deepEqual(caught.map((t) => t.k).sort(), [...walk.site.kinds].sort())
    if (name === 'cats') assert(g.count > 80, 'snacks between cats')
    if (name === 'macritchie') assert(g.d >= 3.76)
    if (name === 'satay') {
      assert.equal(caught.at(-1)?.name, 'Food tray')
      for (const t of caught) assert(g.hasFind(t), `Missing supper find: ${t.name}`)
      assert(g.d >= 1.56)
    }
    runs.push(walk.completed.toFixed(2) + 's (' + g.count + ')')
  }
  console.log(name, runs.join(' · '))
}

// Crossing the opening line sideways, turn for more food only if the
// finds we've already picked up won't carry us through the size gate.
for (const [name, along, gate, enough] of [
  ['macritchie', 10, 3.76, false],
  ['orchard', 17, 6.24, true],
  ['orchard', 18, 6.24, false],
] as const) {
  g.walk = new Walk(name)
  const { x, z, yaw, d } = g.walk.site.start
  g.d = d
  g.yaw = yaw
  g.bank = 0
  g.taken.clear()
  await map.jump(x + along * Math.sin(yaw), z - along * Math.cos(yaw), true)
  await finishTiles()
  map.update(tick++)
  g.step(1 / 90, 1, 0)
  assert(g.taken.size > 0 && g.d < gate)
  assert.equal(g.d + g.bank >= gate, enough)
  const mark = g.walk.target(g)
  assert(mark)
  if (enough)
    assert((mark.x - g.x) * Math.sin(yaw) - (mark.z - g.z) * Math.cos(yaw) > 0, 'U-turn while growing')
  else assert(g.items.some((t) => t.id === mark.id && g.eligible(t)), name + ' needs a remaining pickup')
}

// The ferry must still be in reach after smaller pavement props retire.
g.walk = new Walk('tekong')
const pier = g.walk.site.start
for (const diameter of [95.99, 96]) {
  g.d = diameter
  g.bank = 0
  g.taken.clear()
  await map.jump(pier.x, pier.z, true)
  await finishTiles()
  map.update(++tick)
  g.step(1 / 90, 0, 1)
  assert.equal(g.taken.has('tekong/ferry'), diameter === 96)
}

// A parasol can stand over a find. Boosting straight back from the Siloso
// spawn and then following the compass parks the durian on top of a beach
// ball it cannot reach from there. After four seconds without getting any
// closer, the compass points at another ball and the walk finishes.
{
  const stroll = (g.walk = new Walk('siloso'))
  const shore = stroll.site.start
  g.count = g.elapsed = g.bank = g.streetTime = g.points = g.vx = g.vz = 0
  g.traction.momentum = 0
  g.moving = false
  g.book.clear()
  g.taken.clear()
  g.d = shore.d
  g.yaw = shore.yaw
  await map.jump(shore.x, shore.z, true)
  await finishTiles()
  map.update(tick++)
  for (let i = 0; i < 39 * 90 && Math.hypot(g.x - shore.x, g.z - shore.z) < 50; i++) {
    g.step(1 / 90, 0, -1, true)
    if (i % 6 === 0) {
      await finishTiles()
      map.update((tick += 0.07))
    }
  }
  let parked = false,
    switched = false
  for (let i = 0; i < 39 * 90 && !stroll.done; i++) {
    // The stick points where the compass does, as a player would hold it.
    const mark = stroll.target(g)
    const toy = g.items.find((t) => t.id === 'siloso/picnic/3/toy')
    const reach = Math.hypot((toy?.x ?? 1e9) - g.x, (toy?.z ?? 1e9) - g.z)
    if (toy && !g.taken.has(toy.id) && reach < 0.6 && !parked) {
      parked = true
      // Resting under the compass is no sign of a blockage.
      const guide = mark?.id
      for (let wait = 0; wait < 6 * 90; wait++) {
        g.step(1 / 90, 0, 0, false)
        if (wait % 30 === 0) assert.equal(stroll.target(g)?.id, guide, 'resting moved the compass')
      }
    }
    if (parked && toy && !g.taken.has(toy.id) && mark?.id && mark.id !== toy.id) switched = true
    const dx = (mark?.x ?? g.x) - g.x,
      dz = (mark?.z ?? g.z) - g.z,
      length = Math.hypot(dx, dz) || 1
    const f = Math.sin(g.yaw),
      c = Math.cos(g.yaw)
    g.step(1 / 90, (dx * c + dz * f) / length, (dx * f - dz * c) / length, false)
    if (i % 6 === 0) {
      await finishTiles()
      map.update((tick += 0.07))
    }
  }
  assert(parked, 'the detour did not park the durian on the parasol')
  assert(switched, 'the compass kept pointing at the ball under the parasol')
  assert(stroll.done, 'the walk did not finish after the compass moved on')
}

// Rolling away from a find on purpose is a detour, not a blockage. With the
// island castle left to find, backing away keeps the compass on it.
{
  const stroll = (g.walk = new Walk('siloso'))
  const shore = stroll.site.start
  g.count = g.elapsed = g.bank = g.streetTime = g.points = g.vx = g.vz = 0
  g.traction.momentum = 0
  g.moving = false
  g.book.clear()
  g.taken.clear()
  g.d = shore.d
  g.yaw = shore.yaw
  await map.jump(shore.x, shore.z, true)
  await finishTiles()
  map.update(tick++)
  for (let i = 0; i < 5 * 90 && stroll.target(g)?.id !== 'siloso/fort/2'; i++) {
    g.step(1 / 90, 0, 1, false)
    if (i % 6 === 0) {
      await finishTiles()
      map.update((tick += 0.07))
    }
  }
  assert.equal(stroll.target(g)?.id, 'siloso/fort/2', 'the island castle never became the guide')
  for (let i = 0; i < 6 * 90; i++) {
    g.step(1 / 90, 0, -1, false)
    if (i % 6 === 0) {
      await finishTiles()
      map.update((tick += 0.07))
    }
    if (i % 90 === 89) {
      const guide = stroll.target(g)?.id
      assert.equal(guide, 'siloso/fort/2', 'a detour moved the compass off the island castle')
    }
  }
}

// Orchard's own street and its neighbourhood survey can both fail to load.
// Seven shoppers stand in the live window at launch and the rest stream in
// as the roll moves. Count them along the route instead of refusing the walk.
blocked.add('streets/-2_-1')
blocked.add('habitats/0_-1')
const late = new Game(),
  sparse = new IslandMap(new Scene(), late, read('overview'), read('sky').sky)
await sparse.init()
late.outing = true
late.quick = late.countdown = late.cinematic = false
late.walk = new Walk('orchard')
const orchard = late.walk.site.start
late.d = orchard.d
late.yaw = orchard.yaw
await sparse.jump(orchard.x, orchard.z, true)
await finishTiles()
await sparse.settleStreets(walkRadius)
sparse.update(tick++)
assert(!late.walk.hasFinds(late), 'the live window already holds eight shoppers')
const listed = late.actors.length
assert(late.walk.hasFinds(late, true), 'Orchard refused the shoppers ahead of the live window')
assert.equal(late.actors.length, listed)
assert.equal(late.walk.count + late.taken.size, 0, 'a launch check collected a find')
const streamed = new Set<string>()
for (let i = 0; i < 12 * 60; i++) {
  late.step(1 / 60, 0, 1)
  if (i % 6 === 0) {
    await finishTiles()
    sparse.update((tick += 0.1))
  }
  const near = (t: Item) => Math.hypot(t.x - orchard.x, t.z - orchard.z) < walkRadius
  for (const t of late.actors)
    if ((t.k === -4 || isRider(t.k)) && !t.indoor && near(t)) streamed.add(t.id)
}
assert(streamed.size >= 8, 'only ' + streamed.size + ' shoppers stream in along Orchard')
console.log('Orchard launches with ' + streamed.size + ' shoppers streaming in ahead')

// A pickup may be at most a quarter of the durian's diameter. Roll over both
// placements of each playground toy a millimetre below four times its height
// and again at that size. Leave until the tile drops the toy, then return.
for (const [kind, height] of [
  [161, 0.145],
  [162, 0.115],
  [163, 0.17],
]) {
  const stroll = new Walk('dragon'),
    { start } = stroll.site
  const placed = () => g.items.filter((t) => t.id.startsWith(`dragon/${kind}/`))
  const visit = async (x: number, z: number) => {
    await map.jump(x, z, true)
    await finishTiles()
    map.update(tick++)
  }
  const touch = (t: { x: number; z: number }, d: number) => {
    g.d = d
    g.vx = g.vz = g.bank = 0
    g.x = t.x
    g.z = t.z
    g.step(1 / 90, 0, 0.01)
  }
  await visit(start.x, start.z)
  assert.equal(placed().length, 2)
  for (const { id, x, z } of placed()) {
    g.walk = new Walk('dragon')
    g.count = g.points = 0
    g.book.clear()
    g.taken.clear()
    const toy = { x, z }
    touch(toy, height * 4 - 0.001)
    assert.equal(g.count, 0, `${id} picked up below ${height * 4} m`)
    touch(toy, height * 4)
    assert.deepEqual([...g.taken], [id], `${id} missing at ${height * 4} m`)
    assert.equal(g.walk.count, 1)
    const { points } = g
    await visit(start.x + 900, start.z)
    assert.equal(placed().length, 0)
    await visit(start.x, start.z)
    touch(toy, height * 4)
    assert.deepEqual([g.count, g.walk.count, g.points], [1, 1, points], `${id} counted twice`)
  }
}
