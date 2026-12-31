/** Roll straight through each mapped row at both speeds. The route,
 * traffic, street objects, active walls and timer all run in metres. */
import './tiles-test'
import { Game } from './src/game'
import { teaWays, rowVisit, rowViews } from './src/row-visits'
import { AfterSchool, parcelId } from './src/after-school'
import { pastries } from './src/kueh'
import { Turn } from './src/controller'
import { clearViewpoint } from './src/location'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { createCanvas } from '@napi-rs/canvas'
import * as T from 'three'
import assert from 'node:assert/strict'

const read = (key: string) => JSON.parse(gunzipSync(readFileSync('public/map/' + key + '.bin')).toString())
class Disk {
  onmessage!: (e: { data: { name: string; data: unknown } }) => void
  postMessage(name: string) {
    setImmediate(() => this.onmessage({ data: { name, data: read(name) } }))
  }
}
Object.assign(globalThis, { Worker: Disk, document: { createElement: () => createCanvas(8, 8) } })
const { IslandMap } = await import('./src/map')
const g = new Game(),
  map = new IslandMap(new T.Scene(), g, read('overview'), read('sky').sky)
await map.init()
g.quick = g.countdown = false
const start = async (x: number, z: number, yaw: number, clock: number) => {
  g.taken.clear()
  g.book.clear()
  Object.assign(g, {
    d: 0.6,
    yaw,
    elapsed: 0,
    result: '',
    onDeck: false,
    bank: 0,
    streetTime: clock,
    count: 0,
    moving: false,
    points: 0,
  })
  await map.jump(x, z, true)
  clearViewpoint(g)
  assert(Math.hypot(g.x - x, g.z - z) < 0.02, 'initial terrain')
  assert(g.underLink?.source.startsWith('five/'), 'camera under lintel')
}
assert.equal(teaWays.length, new Set(teaWays.map(([s]) => s)).size)
assert(teaWays.length >= 75)
for (const key of [null, '', '   ', 'Random Street', 'constructor']) assert.equal(rowVisit(key), undefined)
for (const v of rowViews) {
  assert.deepEqual(rowVisit(' ' + v.name.toUpperCase() + ' '), { ...v, hall: false })
  assert(!teaWays.some(([s]) => s === v.name))
}
let tries = 0
for (const [street, x, z, yaw, id] of teaWays) {
  assert.deepEqual(rowVisit(street), { name: street, x, z, yaw, d: 0.6, hall: false, pitch: -0.16 })
  assert.equal(g.rows?.byIndex.get(id)?.street, street)
  for (const boost of [false, true]) {
    await start(x, z, yaw, boost ? 3 : 0)
    for (let j = 0; j < 60 * (boost ? 13 : 25); j++) {
      if (j % 15 === 0) map.update(g.streetTime)
      g.step(1 / 60, 0, 1, boost)
      if (pastries.every(([s]) => g.book.has(s))) break
    }
    assert(
      pastries.every(([s]) => g.book.has(s)),
      street + ' missed one or more flavours',
    )
    assert(g.lastHit < 0, street + ' impact')
    tries++
  }
}
console.log(tries, 'straight runs with four flavours, across', teaWays.length, 'streets')
// A clean turn with momentum now earns the sprint even without boost.
// Also roll back after a deliberate stop to exercise the base award.
for (const { boost, pause, award } of [
  { boost: false, pause: 0.3, award: 750 },
  { boost: true, pause: 0.3, award: 750 },
  { boost: false, pause: 1.8, award: 500 },
])
  for (const hz of [30, 60, 120]) {
    const a = (g.afterSchool = new AfterSchool('kueh'))
    const { x, z, yaw } = a.start
    await start(x, z, yaw, 5)
    assert(a.bind(g) && a.item && a.focus)
    assert.equal(a.item.id, parcelId)
    assert(!g.eligible(a.item))
    const turn = new Turn()
    let reverse = -1
    for (let j = 0; j < hz * 45 && !a.done; j++) {
      if (j % (hz / 5) === 0) map.update(g.streetTime)
      if (a.ready && reverse < 0) {
        assert(!a.boxed && g.eligible(a.item))
        turn.start()
        reverse = g.elapsed
      }
      g.yaw += turn.advance(1 / hz, false)
      g.step(1 / hz, 0, reverse < 0 || g.elapsed - reverse > pause ? 1 : 0, boost)
    }
    assert(a.done && a.boxed && a.collected === 4)
    assert(g.taken.has(parcelId))
    assert.equal(a.completed <= 20, award === 750)
    assert.equal(a.finish, 'Dabao! +' + award)
    const before = g.points
    for (let j = 0; j < 30; j++) a.update(g)
    assert.equal(g.points, before, 'a single bonus')
    console.log(
      hz,
      boost ? 'boost' : pause > 0.3 ? 'delayed' : 'roll',
      g.d.toFixed(3),
      a.finish,
      a.completed.toFixed(2),
    )
  }
