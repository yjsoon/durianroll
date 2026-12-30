/** Validate the streamed street layer against the actual vehicle lanes.
 * The Python generation pass also checks asphalt, water and landmarks. */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { createCanvas } from '@napi-rs/canvas'
import * as T from 'three'
import { Corners, streetItem, type CornerLayer } from './src/corners'
import { specs, model, smallModel } from './src/props'
import { canTake, Game } from './src/game'
import { Expressways } from './src/expressways'
import { RoadDirectory } from './src/road-directory'
import { Traffic } from './src/traffic'
import { StreetPlates } from './src/plates'
import { surfaces } from './src/contact'
import { label } from './src/guide'
import { AtlasView } from './src/atlas-view'
const read = (key: string) => JSON.parse(gunzipSync(readFileSync('public/map/' + key + '.bin')).toString())
const data: CornerLayer = read('corners')
const all = Object.values(data).flat()
const layer = new Corners(data)
const traffic = new Traffic(read('life'))
const g = new Game()
g.corners = layer
g.traffic = traffic
g.onDeck = false
const keys = new Set<string>()
let names = 0,
  taxis = 0,
  heritage = 0,
  snacks = 0
for (const row of all) {
  const it = streetItem(row)
  assert(!keys.has(it.id), 'duplicate ' + it.id)
  keys.add(it.id)
  assert(traffic.verge.allows(it), 'in traffic ' + it.id)
  assert(it.s > 0 && Number.isFinite(it.yaw))
  if (it.s < 0.4) {
    assert.equal(it.s, specs[it.k][1])
    snacks++
  }
  if (it.k === 63 || it.k === 64) {
    if (it.k === 63) {
      names++
      if (it.idx) heritage++
    } else taxis++
    assert(label(it).includes(it.stop!))
    const x = it.x + 1.25 * Math.cos(it.yaw),
      z = it.z - 1.25 * Math.sin(it.yaw)
    assert(surfaces(it, x, z, 0.6)[0].distance > 1)
    if (it.k === 63) assert(surfaces(it, x, z, 3.2)[0].distance <= 0)
    assert(!canTake(it.s * 4 - 0.01, it.s))
    assert(canTake(it.s * 4, it.s))
    if (row[7] !== undefined) {
      const [, , , , , , , bx, bz] = row
      assert(traffic.verge.allows({ x: bx!, z: bz!, s: 0.6 }))
      assert(Math.hypot(bx! - it.x, bz! - it.z) < 8)
    }
  }
}
assert(names > 3000 && taxis > 100 && heritage > 40 && snacks > 2300)
assert(layer.signs.length > 1450)
const near = layer.around(-705.59, 718.73, 0.6)
assert(near.filter((t) => t.s <= 0.15 && Math.hypot(t.x + 705.59, t.z - 718.73) < 15).length >= 6)
assert(near.every((t) => t.s > 0.4 || Math.hypot(t.x + 705.59, t.z - 718.73) > 9))
for (const k of [63, 64, 65, 66, 67]) {
  for (const m of [model(k), smallModel(k)]) {
    m.computeBoundingBox()
    const v = m.boundingBox!.getSize(new T.Vector3())
    assert(Math.max(...v.toArray()) <= 1.05 && v.y > 0.85, specs[k][0] + ' ' + v.toArray())
    assert(m.attributes.position.array.every(Number.isFinite))
  }
}
Object.assign(globalThis, { document: { createElement: () => createCanvas(1, 1) } })
const plates = new StreetPlates()
const signs = all.filter((t) => t[0] === 63).map(streetItem)
for (let n = 0; n < signs.length; n += 48) {
  plates.begin()
  const current = signs.slice(n, n + 72)
  for (const sign of current) plates.show(sign, 0.039)
  plates.finish(current[0].x, current[0].z)
  const m = plates.root.children[0] as T.Mesh
  assert.equal(plates.root.children.length, 1)
  assert(m.geometry.drawRange.count === Math.min(64, current.length) * 12)
  const positions = m.geometry.attributes.position
  const old = positions.getX(0)
  plates.setMatrix(current[0])
  assert.equal(positions.getX(0), 0)
  plates.setMatrix(
    current[0],
    new T.Matrix4()
      .makeRotationY(current[0].yaw)
      .scale(new T.Vector3().setScalar(3.16))
      .setPosition(current[0].x, 0.039, current[0].z),
  )
  assert.equal(positions.getX(0), old)
}
plates.begin()
plates.finish(0, 0)
assert(!plates.root.visible)
// Exercise search without constructing an interactive canvas.
g.x = -705.59
g.z = 718.73
const directory = new RoadDirectory(traffic.data, new Expressways(read('expressways')))
const search = AtlasView.prototype.search.bind({
  map: { game: g, roads: directory },
  anchors: [],
} as unknown as AtlasView)
assert.equal(search('Shenton Way', 'all')[0], directory.find('Shenton Way'))
assert.equal(search('PIE Changi', 'all')[0], directory.find('PIE Changi'))
assert.equal(search('Chin Swee Tunnel', 'all')[0], directory.find('Chin Swee Tunnel'))
const roads = search('', 'sign')
assert.equal(new Set(roads.map((t) => t.name)).size, roads.length)
const shenton = search('shenton way street sign', 'all')
assert(shenton.some((t) => t.name === 'Shenton Way' && t.landing))
for (const t of roads) {
  const [x, z] = t.landing!
  const angle = Math.atan2(t.x - x, z - t.z)
  assert(Math.abs(angle - t.yaw!) < 1e-5)
}
console.log(
  all.length,
  'unique curb objects,',
  snacks,
  'small pickups,',
  names,
  'street signs,',
  heritage,
  'brown signs,',
  taxis,
  'taxi signs,',
  roads.length,
  'distinct sign search results',
)
