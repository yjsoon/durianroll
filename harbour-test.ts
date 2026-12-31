/** Real port payload. Check physics, renderer, storage and the independent
 * path evaluator, including the mouth of a berth and a moved camera. */
import * as T from 'three'
import assert from 'node:assert/strict'
import { gunzipSync } from 'node:zlib'
import { readFileSync } from 'node:fs'
import { Harbour, ship, crane, stack, type PortItem, harbourTypes } from './src/harbour'
import { Swell } from './src/swell'
import { Wharves } from './src/strait'
import { HarbourView } from './src/harbour-view'
import { portGeometry, portModel } from './src/ships'
import { initialSize, trimCargo } from './src/cargo'
import { Game } from './src/game'
import { surfaces } from './src/contact'
import { cargoManifest, portStart, PortRun } from './src/port-run'
import { objective } from './src/guide'
import { streetStarts, StreetTour } from './src/street-tour'
import { readLocation } from './src/location'
import { cityItems, keepsake } from './src/districts'
import { inventory, readRoll, saves } from './src/saves'
import { mulberry } from './src/geo'

const read = (name: string) => JSON.parse(gunzipSync(readFileSync('public/map/' + name + '.bin')).toString())

// Entering Seng Poh Road used to triangulate every terminal on the island.
// Each end of even the longest quay still needs the right fenders and paint.
{
  const data = read('harbour')
  const wharves = new Wharves(data),
    built = wharves.root.children
  const shown = (name: string) => built.filter((o) => o.visible && o.name === name)
  wharves.update(-2600, 44, 3, 490)
  assert.equal(built.length, 0)
  let count = 0
  for (const [x, z, h, len] of data.quays) {
    const a = Math.PI * (0.5 - h / 1800),
      l = len / 10
    const start = (m: T.Object3D) =>
      m.position.x === x / 10 && m.position.z === z / 10 && Math.abs(m.rotation.y - a) < 1e-8
    for (const u of [0, l / 2, l]) {
      const cx = x / 10 + u * Math.cos(a),
        cz = z / 10 - u * Math.sin(a)
      wharves.update(cx, cz, 12, 440)
      assert(shown('Quay').some(start))
      assert(shown('Quay fittings').some(start))
      if (!count) assert(shown('Quay').length < data.quays.length)
      count++
    }
  }
  assert.equal(built.filter((o) => o.name === 'Quay').length, data.quays.length)
  const numbers = built.length
  const [x, z] = data.quays[0]
  wharves.update(x / 10, z / 10, 80, 440)
  assert.equal(shown('Quay fittings').length, 0)
  wharves.update(-2600, 44, 3, 490)
  assert(!built.some((o) => o.visible))
  wharves.update(x / 10, z / 10, 12, 440)
  assert(shown('Container terminal').length)
  assert(shown('Quay fittings').length)
  assert.equal(built.length, numbers)
}
const g = new Game()
g.port = new Harbour(read('harbour'))
const p = g.port,
  all = [...p.byId.values()]
const any = (idx: number) => all.find((t) => t.idx === idx)!
assert.equal(all.length, 7078)
assert.equal(all.filter((it) => it.k === ship).length, 916)
assert.equal(p.underway.length, 30)
assert.equal(p.cells.size, 582)
assert.equal(new Set(all.map((it) => it.name)).size, 22)
assert.equal(all.filter((it) => it.k === crane).length, 506)
assert.equal(all.filter((it) => it.k === stack).length, 5406)
assert(all.every((t) => t.s === Math.max(t.length, t.width, t.height)))
for (let idx = 0; idx < harbourTypes.length; idx++) {
  const it = any(idx)
  assert(it, idx + ' is present')
  for (let detail = 0; detail < (idx < 16 || idx === 21 ? 4 : 2); detail++) {
    const geom = portGeometry(idx, detail)
    const sphere = geom.boundingSphere!
    assert(sphere.radius > 0 && Number.isFinite(sphere.radius), it.name)
    assert.equal(geom.attributes.position.count, geom.attributes.color.count)
    assert.equal(portGeometry(idx, detail), geom)
  }
  const model = portModel(idx, it)
  const span = new T.Box3().setFromObject(model).getSize(new T.Vector3())
  assert(Math.max(span.x, span.y, span.z) < 1.34, it.name)
  // Contact on the correct part of the loaded model, not on its AABB.
  const a = idx === 12 ? 15 : idx === 13 ? 6 : it.k === crane ? it.length * 0.434 : 0
  const b = it.k === crane ? it.width * 0.415 : 0
  g.x = it.x + a * Math.cos(it.yaw) + b * Math.sin(it.yaw)
  g.z = it.z - a * Math.sin(it.yaw) + b * Math.cos(it.yaw)
  g.d = it.s * 4 - 0.01
  g.contact(it)
  assert(!g.taken.has(it.id), 'too small for ' + it.name)
  g.d = it.s * 4
  g.contact(it)
  assert(g.taken.has(it.id), 'should collect ' + it.name)
  const count = g.count
  g.contact(it)
  assert.equal(g.count, count)
}
assert(g.sets.count > 0)
for (const it of [any(0), any(1), any(6), any(8), any(10)]) {
  const x = it.length * 0.483,
    z = it.width * 0.482,
    c = Math.cos(it.yaw),
    s = Math.sin(it.yaw)
  const hits = surfaces(it, it.x + x * c + z * s, it.z - x * s + z * c, 2)
  assert(
    hits.every((hit) => hit.distance > 1),
    'room beside ' + it.name,
  )
}
for (const it of all.filter((a) => a.k === crane)) {
  assert(
    surfaces(it, it.x, it.z, 3).every((hit) => hit.distance > 2),
    'open under ' + it.name,
  )
  assert(
    surfaces(it, it.x, it.z, it.s).some((hit) => hit.bottom && hit.distance < 0),
    'reach crossbeam',
  )
}
const examples = g.finds
const sticky = examples.map((it) => ({ p: [0, 0, 0.5], q: [0, 0, 0, 1], s: 0.2, d: 880, item: keepsake(it) }))
saves.setItem(
  'port-test',
  JSON.stringify({
    version: 4,
    x: g.x,
    z: g.z,
    count: g.count,
    elapsed: 602,
    yaw: 0,
    d: 1480,
    ...inventory(g),
    finds: g.finds,
    sticky: [...sticky, { ...sticky[0], item: { ...sticky[0].item, idx: 1000 } }],
  }),
)
const recovered = readRoll('port-test', g)!
assert.equal(recovered.sticky.length, 22)
assert.equal(recovered.finds.length, 22)
assert.equal(recovered.taken.length, 22)
const rnd = mulberry(611)
const seen = new Set<string>()
for (let i = 0; i < 140; i++) {
  const t = all[Math.floor(rnd() * all.length)]
  p.update(rnd() * 8400)
  const x = t.x + rnd() * 70 - 35,
    z = t.z + rnd() * 70 - 35,
    r = rnd() ** 2 * 4200
  const gone = new Set(i % 2 ? ['i10', 'i2', t.id] : [])
  seen.clear()
  const visit = (a: PortItem) => {
    assert(!seen.has(a.id))
    seen.add(a.id)
  }
  p.nearMoving(x, z, r, gone, visit)
  p.near(x, z, r, gone, visit)
  for (const a of all) {
    if (gone.has(a.id) || (a.coast && gone.has(a.coast))) {
      assert(!seen.has(a.id))
      continue
    }
    if (Math.hypot(a.x - x, a.z - z) < a.r + r) assert(seen.has(a.id))
  }
}
const at = (time: number) => {
  p.update(time)
  return p.underway.map(({ it }) => [it.x, it.z, it.yaw])
}
const first = at(0)
assert.notDeepEqual(first, at(58))
assert.deepEqual(first, at(0))
for (const { it, path, offset, speed } of p.underway) {
  const t = (path.length - offset) / speed
  p.update(t + 0.01)
  assert(Math.hypot(it.x - path.legs[0].x, it.z - path.legs[0].z) < 0.17)
}
// Stationary camera, hidden and restored port. Validate instance prefixes,
// including the dynamic ferry, by comparing with a new view.
const scene = new T.Scene()
const layer = new HarbourView(scene, g, read('harbour'))
const cam = new T.PerspectiveCamera(66, 1.8, 0.1, 5000)
g.taken.clear()
Object.assign(g, { onDeck: false, x: -720, z: 2580, d: 32 })
cam.position.set(-640, 105, 2735)
cam.lookAt(-870, 7, 2320)
function draw(v = layer) {
  v.update(cam, 1650, -0.4, () => 0)
  assert(v.root.visible)
  const matrices: string[] = []
  v.root.traverseVisible((o) => {
    if (!(o instanceof T.InstancedMesh)) return
    assert(o.count <= o.instanceMatrix.count)
    for (let j = 0; j < o.count; j++) {
      const a = o.instanceMatrix.array
      matrices.push([a[j * 16], a[j * 16 + 5], a[j * 16 + 12], a[j * 16 + 13], a[j * 16 + 14]].join(','))
    }
  })
  assert(matrices.length)
  return matrices.sort()
}
const original = draw()
const versions = () =>
  layer.root.children.filter((o) => o instanceof T.InstancedMesh).map((o) => o.instanceMatrix.version)
const before = versions()
assert.deepEqual(original, draw())
assert.deepEqual(before, versions(), 'standing still should not upload the harbour twice')
// Keep several colourful lifts. A large yard used to leave at most one
// stack on the durian, hiding a long sequence of actual pickups.
const lifts = all.filter((t) => t.k === stack)
const rind: T.Group[] = []
for (const it of lifts.slice(0, 9)) {
  assert.equal(trimCargo(rind, it, 2), -1)
  const group = new T.Group()
  group.userData = { item: keepsake(it), at: 2 }
  rind.push(group)
}
assert.equal(trimCargo(rind, lifts[10], 3), -2)
assert.equal(trimCargo(rind, lifts[10], 9), 0)
assert(initialSize(any(8), 196) >= 0.4)
assert(all.some((t) => t.id === 'hs782'))
g.taken.add('hs782')
g.streetTime += 55
const after = draw()
assert(after.length < original.length)
assert.deepEqual(after, draw(new HarbourView(new T.Scene(), g, read('harbour'))))
g.streetTime = 0
g.taken.delete('hs782')
assert.deepEqual(original, draw())
console.log(
  'Port and shipping passed',
  p.byId.size,
  'items, 22 models, 30 moving hulls, 140 contact sweeps, save and renderer',
)

function outing() {
  const game = new Game()
  game.configure(read('overview'), read('sky').sky, cityItems())
  game.port = new Harbour(read('harbour'))
  Object.assign(game, { ...portStart, onDeck: false, outing: true, items: [] })
  return game
}
for (const hz of [20, 30, 60]) {
  const game = outing()
  const run = (game.portRun = new PortRun())
  game.streetTime = hz === 60 ? 0 : hz * 1.47
  game.port!.update(game.streetTime)
  let mark
  for (let i = 0; i < hz * 200 && run.count(game) < cargoManifest.length; i++) {
    if (i % Math.round(hz / 10) === 0) mark = objective(game, -10)
    assert(mark, 'there should be a reachable mark')
    assert(
      run.focus && run.focus.id === mark.id && game.d >= run.focus.s * 4,
      'indicate a collectible ship or cargo',
    )
    const a = Math.atan2(mark.x - game.x, game.z - mark.z) - game.yaw
    game.yaw += Math.max(-4 / hz, Math.min(4 / hz, Math.atan2(Math.sin(a), Math.cos(a))))
    game.step(1 / hz, 0, 1)
  }
  console.log(hz, 'Hz, port call', run.count(game), 'in', game.elapsed.toFixed(1), 's')
  assert.equal(run.count(game), cargoManifest.length)
  assert(!run.objective(game))
  assert(!run.focus)
}
{
  const game = outing()
  Object.assign(game, readLocation(new URLSearchParams(streetStarts.ferry)))
  const tour = new StreetTour(game, 'ferry')
  const ferry = game.port!.byId.get('hm27')!
  for (let i = 0; i < 60 * 23; i++) {
    tour.tick(1 / 60)
    const dist = Math.hypot(game.x - ferry.x, game.z - ferry.z)
    assert(dist > 22 && dist < 49, 'stay alongside, distance ' + dist)
    assert(!game.taken.has(ferry.id))
  }
  console.log('Held alongside the fast ferry at sea')
}

// The wake reaches a mooring after the fruit passes. Measure against
// identical weather without a wake to separate waves from the response.
{
  const it = p.byId.get('hu247')!
  const original = { ...it }
  const run = (hz: number, offset: number) => {
    const g = new Game(),
      waves = new Swell(),
      still = new Swell()
    Object.assign(g, { d: 3, z: it.z + offset, vx: 5, waterContact: true, waterSpeed: 0.91 })
    let peak = 0,
      strength = 0,
      tail = 0
    for (let n = 0; n <= 3 * hz; n++) {
      const t = (g.streetTime = n / hz)
      g.x = it.x + 5 * (t - 0.77)
      if (t >= 1) g.waterContact = false
      waves.begin(g, t)
      waves.pose(it, g, 3)
      const wet = g.waterContact
      g.waterContact = false
      still.begin(g, t)
      still.pose(it, g, 3)
      g.waterContact = wet
      const diff = Math.abs(waves.roll - still.roll)
      strength = Math.max(strength, waves.surge)
      peak = Math.max(peak, diff)
      if (t > 1.1) tail = Math.max(tail, diff)
      assert(Math.abs(waves.roll) < 0.35 && Math.abs(waves.pitch) < 0.26 && Math.abs(waves.heave) < 0.4)
    }
    assert.equal(waves.surge, 0)
    return { peak, strength, tail }
  }
  const near = run(30, 3),
    far = run(30, 8)
  assert(near.peak > 0.045 && near.tail > 0.02)
  assert(near.strength > far.strength && far.strength > 0)
  assert.equal(run(30, 22).peak, 0)
  assert(Math.abs(run(60, 3).peak - near.peak) < 0.014)
  assert(Math.abs(run(20, 3).peak - near.peak) < 0.014)
  assert.deepEqual(it, original)
}

// A stationary camera must still show the moored hull and lamp rocking,
// with no scale change, and immediately remove all three on collection.
{
  const g = new Game()
  const data = read('harbour')
  g.port = new Harbour(data)
  const it = g.port.byId.get('hu247')!
  Object.assign(g, { d: 2, x: it.x, z: it.z + 8, hall: false, onDeck: false })
  const view = new HarbourView(new T.Scene(), g, data)
  const cam = new T.PerspectiveCamera(75, 1.7, 0.1, 1024)
  cam.position.set(it.x, 5, it.z + 14)
  cam.lookAt(it.x, 1, it.z)
  const frame = (t: number) => {
    g.streetTime = t
    view.update(cam, 460, -0.26, () => 0)
    const matrices: T.Matrix4[] = []
    view.root.traverseVisible((m) => {
      if (!(m instanceof T.InstancedMesh)) return
      for (let j = 0; j < m.count; j++) {
        const a = new T.Matrix4()
        m.getMatrixAt(j, a)
        if (a.elements[12] === it.x && a.elements[14] === it.z) matrices.push(a)
      }
    })
    return matrices
  }
  const before = frame(0)
  const wash = view.root.getObjectByName('Harbour wash') as T.Mesh
  assert(wash.visible)
  const pos = wash.geometry.attributes.position
  assert.equal(before.length, 3)
  const after = frame(0.5)
  assert.equal(pos, wash.geometry.attributes.position)
  const moving = after.filter((m, i) => !m.equals(before[i]))
  assert.equal(moving.length, 2)
  assert(moving[0].equals(moving[1]), 'lens follows the slope of the marker')
  assert(Math.abs(moving[0].determinant() - 1) < 1e-6)
  assert.deepEqual(after, frame(0.5))
  g.taken.add(it.id)
  assert.equal(frame(0.5).length, 0)
}
console.log('Marker sway, delayed wash, lens tracking, fixed hull scale and pickup removal passed')
