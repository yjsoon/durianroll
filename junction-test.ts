/** A downloaded prop has to work on foot, in traffic, in the album and
 * after a map jump. Exercise the same curb checks used by local traffic. */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import * as T from 'three'
import { AtlasView } from './src/atlas-view'
import { Corners, streetItem } from './src/corners'
import { Lamps, poleModel } from './src/crossings'
import { Traffic } from './src/traffic'
import { Game, canTake } from './src/game'
import type { JunctionData } from './src/junctions'
import { signal, crossing, beacon, lampState, lightLimit, nearbySignal } from './src/wayfinding'
import { walkCountdown } from './src/walk-signals'
import { model, smallModel, specs } from './src/props'
import { surfaces } from './src/contact'
import { advance, pathFor, motor } from './src/motion'
import { makeProp } from './src/items'
import { Pavements } from './src/pavements'
import keys from './src/street-files.json'

const read = (s: string) => JSON.parse(gunzipSync(readFileSync('public/map/' + s + '.bin')).toString())
const network = new Traffic(read('life'))
const { poles, corners }: JunctionData = read('junctions')
const g = new Game()
g.onDeck = false
g.traffic = network
const bank = g.pavements.junctions,
  ids = new Set<string>()
const stub = { bollard: [], foot: [], rail: [] }
let schools = 0,
  digital = 0,
  lights = 0,
  stripes = 0,
  red = 0,
  released = 0
g.pavements.loadHeads(poles)
for (const tile of Object.keys(poles)) {
  assert(keys.includes(tile))
  g.pavements.add(tile, stub)
}
for (const tile of Object.keys(poles)) {
  const active = bank.add(tile)
  assert.equal(active.length, poles[tile].length)
  for (const t of active) {
    const { x, z, yaw, k, id } = t
    assert(!ids.has(id), id)
    ids.add(id)
    if (t.school) schools++
    if (t.timer) digital++
    if (t.k === beacon) stripes++
    assert.equal(t.name, specs[k][0])
    assert.equal(t.s, specs[k][1])
    assert(network.verge.allows(t), id)
    assert(nearbySignal(x, z, 0.03, bank.cells))
    assert(g.pavements.around(x, z, 0.6).includes(t))
    assert(surfaces(t, x, z, 0.6)[0].distance < 0)
    assert(!canTake(t.s * 4 - 0.01, t.s))
    assert(canTake(t.s * 4, t.s))
    if (k !== signal) continue
    lights++
    const dx = -Math.sin(yaw),
      dz = -Math.cos(yaw)
    const r = lampState(yaw, 0) === 2 ? 14 : 0
    const braking = (time: number, gone: Set<string>) =>
      lightLimit(x - 4 * dx, z - 4 * dz, Math.atan2(-dz, dx), time, 4, gone, bank.cells)
    if (braking(r, g.taken) === 0 && braking(r + 14, g.taken) === 1) {
      red++
      if (braking(r, new Set([id])) === 1) released++
    }
  }
}
assert(digital > 750 && lights > 5300 && stripes > 3100 && schools > 400)
assert(red > 4200 && released > 2800)
const hardware = ids.size
const heads = Array.from(bank.cells.values()).flat()
assert.equal(hardware, heads.length)
const scene = new T.Scene(),
  lamps = new Lamps(scene)
const digits = scene.getObjectByName('Green man and crossing countdown') as T.InstancedMesh
const light = scene.getObjectByName('Zebra crossing beacons') as T.InstancedMesh
const sign = heads.find((t) => t.timer)!
const globe = heads.find((t) => t.k === beacon)!
for (const t of [sign, globe]) {
  g.x = t.x
  g.z = t.z
  g.items = [t]
  const m = t.timer ? digits : light
  g.streetTime = t.timer && lampState(t.yaw, 0) === 0 ? 14 : 0
  lamps.update(g)
  assert.equal(m.count, t.timer ? 10 : 1)
  if (t.timer) {
    assert.equal(walkCountdown(t.yaw, g.streetTime), 11)
    g.streetTime += 3.12
    lamps.update(g)
    assert.equal(walkCountdown(t.yaw, g.streetTime), 8)
    assert.equal(m.count, 13)
    g.streetTime += 8.1
    lamps.update(g)
    assert.equal(walkCountdown(t.yaw, g.streetTime), 0)
    assert.equal(m.count, 6)
  } else {
    g.streetTime = 0.65
    lamps.update(g)
    assert.equal(m.count, 0)
    g.streetTime = 0
  }
  lamps.hidden.add(t.id)
  lamps.update(g)
  assert.equal(m.count, 0)
  lamps.hidden.clear()
  g.d = t.s * 4
  g.contact(t)
  assert(g.taken.has(t.id))
  lamps.update(g)
  assert.equal(m.count, 0)
}
for (const key of keys) g.pavements.remove(key)
assert.equal(bank.cells.size, 0)
const viewTile = Object.keys(poles).find((k) => poles[k].length > 5)!
const [x, z] = poles[viewTile][0]
const pavement = new Pavements()
pavement.add(viewTile, stub)
pavement.around(x, z, 0.6)
pavement.loadHeads(poles)
const late = pavement.around(x, z, 0.6).map((t) => t.id)
pavement.remove(viewTile)
pavement.add(viewTile, stub)
assert.deepEqual(
  late.sort(),
  pavement
    .around(x, z, 0.6)
    .map((t) => t.id)
    .sort(),
)
assert(new Set(late).size === late.length && late.some((n) => n.startsWith('lta/')))
for (const k of [beacon, crossing, signal]) {
  const near = model(k)
  const small = smallModel(k)
  assert.equal(model(k), near)
  assert.equal(smallModel(k), small)
  assert(small.attributes.position.count < near.attributes.position.count)
  for (const m of [near, small, poleModel(k, false, true, true)]) {
    assert(m.attributes.position.array.every(Number.isFinite))
    m.computeBoundingBox()
    const h = m.boundingBox!.getSize(new T.Vector3()).y
    assert(h > 0.93 && h < 1.055)
  }
}
// Use the actual physics and a red light as the durian grows. Parking
// a small car at a head must survive the instant it becomes collectible.
for (const hz of [20, 30, 60]) {
  const car = makeProp('test', 15, 0, 0)
  const hardware = new Pavements()
  const origin = 50000
  const owner = '24_24'
  hardware.loadHeads({ [owner]: [[origin, origin, 270, 0, 23, 0]] })
  hardware.add(owner, stub)
  const light = hardware.junctions.add(owner)[0]
  const run = new Game()
  run.pavements = hardware
  run.d = light.s * 4
  run.x = origin
  run.z = origin + 15
  run.onDeck = false
  car.motion = motor(
    pathFor([
      { x: origin - 50, z: origin + 3 },
      { x: origin + 50, z: origin + 3 },
    ]),
    8,
    26,
  )
  advance(car, 0, 0, run)
  for (let i = 1; i <= hz * 5; i++) advance(car, i / hz, 1 / hz, run)
  assert(car.x < origin - 4 && car.x > origin - 6 && car.motion.velocity < 0.52)
  run.z = origin + 2
  run.contact(light)
  assert(run.taken.has(light.id))
  for (let i = hz * 5 + 1; i <= hz * 7; i++) advance(car, i / hz, 1 / hz, run)
  assert(car.x > origin + 5 && car.motion.velocity > 7.5)
}
const collection = new Corners(read('corners'), corners)
g.corners = collection
let views = 0
for (const row of Object.values(corners).flat()) {
  const t = streetItem(row)
  assert(!ids.has(t.id))
  ids.add(t.id)
  assert(network.verge.allows(t), t.id)
  assert(t.stop)
  if (row[7] !== undefined) {
    const u = row[7]!,
      v = row[8]!
    assert(network.verge.allows({ x: u, z: v, s: 0.6 }))
    assert(Math.hypot(t.x - u, t.z - v) < 8)
    assert(collection.around(u, v, 0.6).some((a) => a.id === t.id))
    views++
  }
}
assert.equal(collection.supplemental.size, views)
const search = AtlasView.prototype.search.bind({ map: { game: g }, anchors: [] } as unknown as AtlasView)
const results = search('', 'sign')
const extra = results.filter((t) => t.source?.includes('data.gov.sg'))
assert.equal(new Set(results.map((t) => t.name)).size, results.length)
assert(extra.length > 1300 && extra.some((t) => t.note?.includes('Estimated label')))
assert(results.some((t) => t.source?.includes('singaride.com')))
console.log({
  hardware,
  schools,
  digital,
  lights,
  stripes,
  red,
  released,
  signs: ids.size - hardware,
  views,
  additionalResults: extra.length,
})
