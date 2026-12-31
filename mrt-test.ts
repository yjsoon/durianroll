/** Run with node --import tsx mrt-test.ts [output-folder]. */
import * as T from 'three'
import { createCanvas, GlobalFonts, type Canvas } from '@napi-rs/canvas'
import { MRT, MRTView, mrtBounds, mrtModel, mrtPier, mrtConcourse, type RailItem } from './src/mrt'
import { Game } from './src/game'
import { deckRise } from './src/mrt-data'
import { LiteRenderer } from './src/lite'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import assert from 'node:assert/strict'
const path = process.argv[2]
if (path) mkdirSync(path, { recursive: true })
Object.assign(globalThis, {
  document: { createElement: () => Object.assign(createCanvas(8, 8), { style: {} }) },
  innerWidth: 1080,
  innerHeight: 608,
  devicePixelRatio: 1,
})
GlobalFonts.registerFromPath('node_modules/@fontsource/nunito/files/nunito-latin-900-normal.woff', 'Nunito')
const sky = JSON.parse(gunzipSync(readFileSync('public/map/sky.bin')).toString()).sky
const m = new MRT(sky)
const ids = new Set<string>()
for (const a of m.items) {
  assert(!ids.has(a.id), a.id + ' duplicated')
  ids.add(a.id)
  const b = mrtBounds(a)
  assert(
    a.s > 0 && a.r > 0 && b.width > 0 && b.height > 0 && b.bottom >= 0 && b.length === a.s,
    a.id + ' dimensions',
  )
  if (a.k === -6) {
    const hall = mrtConcourse(a)
    assert(Math.hypot(hall.x - a.x, hall.z - a.z) + hall.length * 0.5 <= a.r)
  }
}
assert(m.stations.length === 41 && m.gates.length === 185)
assert(m.replaced.has(46663) && m.replaced.has(53076))
for (const id of m.replaced) assert(sky[id])
assert.equal(m.byId.size, m.items.length)
for (const [id, x, z] of [
  ['mE:EW17:A', -3229, -84],
  ['mE:TE16:1', -2466, -185],
  ['mE:EW16:8', -1990, 296],
  ['mE:TE18:3', -1456, 532],
  ['mS:EW18', -4369, -514],
  ['mS:NS1', -12653, -5317],
] as const) {
  const a = m.byId.get(id)!
  assert(a && Math.hypot(a.x - x, a.z - z) < 9)
  assert(m.near(x, z, 11).includes(a))
}
const supports = m.items.filter((i) => mrtPier(i))
assert(supports.length > 3000)
for (const it of supports) {
  const p = mrtPier(it)!
  assert(p.height >= 1 && p.r > 0 && Math.hypot(p.x - it.x, p.z - it.z) < it.s / 2)
}
for (let t = 0; t < 480; t += 0.8) {
  m.update(t)
  for (const train of m.trains) {
    for (let i = 0; i < 6; i++) {
      const a = train.cars[i]
      if (!a.active) continue
      const span = m.byId.get(a.span!)!
      assert(span && span.k === -7, a.id + ' lost its span')
      assert(Math.hypot(a.x - span.x, a.z - span.z) <= span.r + 5, a.id + ' exceeds span ' + a.span)
      assert(Number.isFinite(a.yaw) && a.box.bottom >= 0 && a.box.height > 0)
      if (!i) continue
      const prev = train.cars[i - 1]
      if (!prev.active) continue
      const gap = Math.hypot(a.x - prev.x, a.z - prev.z)
      assert(gap > 22.59 && gap < 23.33, 'split train ' + a.id + ' ' + gap)
    }
  }
}
// Compare demand-driven updates with a fully advanced network. Probe
// arbitrary times, the edges of tiny query regions, and a second distant
// view at the same time after changing the world under a train.
const local = new MRT([])
const removed = new Set<string>()
for (let i = 0; i < 160; i++) {
  const time = (i * 134.781) % 1400
  m.update(time, removed)
  const car = m.trains[i % m.trains.length].cars[i % 6]
  if (!car.active) continue
  const x = car.x,
    z = car.z
  const check = (x: number, z: number, r: number) => {
    local.schedule(time, removed)
    const expected = m.items.filter((t) => t.k === -8 && t.active && (t.x - x) ** 2 + (t.z - z) ** 2 <= r * r)
    const actual = local.near(x, z, r).filter((t) => t.k === -8)
    assert.deepEqual(actual, expected)
  }
  check(x, z, 0.001)
  check(x + 36, z - 65, 450)
  check(0, -4350, 5500)
  if (i % 3 === 0) {
    removed.add(i % 2 ? car.id : car.span!)
    m.update(time, removed)
    check(x, z, 442)
  }
}
const picked = new Set<string>()
m.update(0, picked)
const carriage = m.byId.get('mC:EW02:0:0')!
assert(carriage.active)
const bridge = carriage.span!
assert(m.near(carriage.x, carriage.z, 1).includes(carriage))
picked.add(bridge)
m.update(0, picked)
assert(!m.near(carriage.x, carriage.z, 1).includes(carriage))
m.update(9, picked)
assert(carriage.active)
picked.add(carriage.id)
m.update(9, picked)
assert(!carriage.active)
assert.equal(supports.length, 3702)
assert.equal(m.items.filter((it) => it.k === -7).length, 5031)
assert.equal(m.items.filter((it) => it.k === -8).length, 420)
assert.equal(m.items.length, 5677)
assert.equal(m.byId.size, m.items.length)
assert.equal(m.replaced.size, 249)
assert.equal(m.items.filter((it) => it.end).length, 35)
// A projection onto every platform berth must be level, including
// Expo's tunnel approach and the double-deck station at Gul Circle.
for (const { path } of m.trains) {
  for (const pause of path.pauses) {
    const rail = path.data
    const samples = [-66, 0, 66].map((shift) => {
      const at = pause + shift
      const i = path.dist.findIndex((value: number) => value >= at) - 1
      const f = (at - path.dist[i]) / (path.dist[i + 1] - path.dist[i])
      return (rail[i * 4 + 2] * (1 - f) + rail[i * 4 + 6] * f) * 0.1
    })
    assert(
      Math.max(...samples) - Math.min(...samples) < 0.14,
      path.key + ' sloping platform ' + pause + ' ' + samples,
    )
  }
}
// At the Tuas stations each platform must still be exactly beside its
// train after raising the three halls above the road layer.
for (const key of ['EW02', 'EW12']) {
  const path = m.trains.find((t) => t.path.key === key)!.path
  for (const [i, code] of ['EW30', 'EW31', 'EW32', 'EW33'].entries()) {
    const at = path.pauses.at(i - 4)!
    const n = path.dist.findIndex((d) => d > at) - 1
    const y = 10.5 + deckRise(code) + (code === 'EW30' && key === 'EW02' ? 7.6 : 0)
    assert(Math.abs(path.data[n * 4 + 2] * 0.1 - y) < 0.01, key + ' at ' + code)
  }
}
// The Tanah Merah shuttle stops on one track. Collect one of its cars
// before the switch and verify that it stays gone in both directions.
const shuttle = m.trains.find((t) => t.path.key === 'CG00')!
const atTurn = (shuttle.cycle - shuttle.offset) / shuttle.speed
function checkTurn(delta: number) {
  m.update(atTurn + delta)
  const car = shuttle.cars[0]
  const station = m.byId.get('mS:EW4')!
  assert(car.active)
  return {
    x: car.x,
    z: car.z,
    span: car.span,
    reversed: car.reversed,
    d: Math.hypot(car.x - station.x, car.z - station.z),
  }
}
const early = checkTurn(-25),
  start = checkTurn(-3),
  back = checkTurn(3),
  departed = checkTurn(25)
assert(early.d > start.d + 100 && departed.d > back.d + 100)
assert.equal(start.span, back.span)
assert(Math.hypot(start.x - back.x, start.z - back.z) < 0.11)
assert.notEqual(start.reversed, back.reversed)
assert(early.span?.startsWith('mV:CG10:') && departed.span?.startsWith('mV:CG00:'))
const reserved = shuttle.cars[0]
m.update(atTurn - 1, new Set([reserved.id]))
assert(!reserved.active)
m.update(atTurn + 2, new Set([reserved.id]))
assert(!reserved.active)
m.update(atTurn + 2, new Set(['other']))
assert(reserved.active)

console.log(
  m.stations.length,
  'elevated stations,',
  m.gates.length,
  'entrances,',
  m.trains.length,
  'trains,',
  m.items.length,
  'collectibles',
)
const r = new LiteRenderer()
r.setSize(984, 554)
const c = new T.PerspectiveCamera(36, 984 / 554, 0.025, 1600)
const sc = new T.Scene()
sc.fog = new T.Fog(0xbbe6ee, 530, 1320)
sc.background = new T.Color(0xc5eee8)
const write = (name: string) => {
  r.render(sc, c)
  assert(new Set(r.buf).size > 12, name + ' blank')
  if (path)
    writeFileSync(path + '/' + name + '.png', (r.domElement as unknown as Canvas).toBuffer('image/png'))
}
function modelFrame(id: string, lod: 'detail' | 'sticker' | 'far', sine: number, yaw: number) {
  const a = m.byId.get(id)!
  assert(a)
  const model = mrtModel(a, lod)
  const bounds = new T.Box3().setFromObject(model, true)
  const extent = bounds.getSize(new T.Vector3())
  assert(extent.x > 0 && extent.z > 0 && extent.y > 0)
  if (lod === 'sticker') assert(Math.abs(extent.x - 1) < 0.06, id + ' sticker scale ' + extent.x)
  const x = bounds.getCenter(new T.Vector3())
  const len = Math.max(extent.x, extent.z, extent.y)
  model.position.sub(x)
  model.scale.multiplyScalar(8 / len)
  model.position.multiplyScalar(8 / len)
  sc.add(model)
  const eye = new T.Vector3(Math.sin(yaw), sine, Math.cos(yaw))
  eye.normalize().multiplyScalar(extent.y > 0.37 * len ? 10.8 : 9.25)
  c.position.copy(eye)
  c.lookAt(0, 0, 0)
  write(lod + '-' + id.replaceAll(':', '-'))
  model.removeFromParent()
}
for (const id of [
  'mE:TE16:1',
  'mE:EW17:A',
  'mE:EW16:8',
  'mE:NS26:B',
  'mE:TE18:3',
  'mS:NS1',
  'mS:EW18',
  'mS:CG1',
  'mS:EW22',
  'mS:EW4',
  'mC:EW02:0:0',
  'mC:EW02:1:0',
  'mC:EW02:1:2',
  'mV:EW02:75',
]) {
  const gate = id[1] === 'E'
  modelFrame(id, 'detail', gate ? 0.19 : 0.405, gate ? 1.18 : 0.56)
  if (path) modelFrame(id, 'sticker', 0.389, 0.62)
}
const view = new MRTView(sc, m)
const floor = new T.Mesh(new T.PlaneGeometry(4400, 4400), new T.MeshBasicMaterial({ color: 0xaed486 }))
floor.rotation.x = -Math.PI / 2
floor.position.y = -0.05
sc.add(floor)
const test = (it: RailItem, d: number, t: number, taken: Set<string>, name?: string) => {
  const { x, z } = it
  view.update(x, z, d, t, taken)
  if (!name) return
  floor.position.set(x, -0.05, z)
  const yaw = it.yaw
  const angle = it.k === -5 ? 1.222 + yaw : 0.51 + yaw
  const eye = it.k === -5 ? it.s * 1.42 : 154
  const y = it.k === -5 ? it.s * 0.18 : 10
  c.position.set(x + eye * Math.sin(angle), y + eye * 0.24, z + eye * Math.cos(angle))
  c.lookAt(x, y, z)
  write(name)
}
const empty = new Set<string>()
for (const a of m.stations.concat(m.gates)) {
  for (const d of [0.6, 54, 215, 1670]) test(a, d, 0, empty)
}
for (const id of ['mS:NS1', 'mS:EW18', 'mS:EW4', 'mS:CG1', 'mE:EW17:A', 'mE:EW16:8', 'mE:NS26:A']) {
  const a = m.byId.get(id)!
  test(a, 0.8, 0, empty, 'world-' + id.replaceAll(':', '-'))
  test(a, 0.8, 0, new Set([id]))
  for (const k of view.root.children)
    if (k instanceof T.InstancedMesh && k.visible)
      for (let j = 0; j < k.count; j++) {
        const p = new T.Matrix4()
        k.getMatrixAt(j, p)
        assert(Math.hypot(p.elements[12] - a.x, p.elements[14] - a.z) > 0.009, 'ghost ' + id)
      }
}
function visibleAt(it: RailItem) {
  const p = new T.Matrix4()
  for (const child of view.root.children) {
    if (!child.visible || !(child instanceof T.InstancedMesh)) continue
    for (let i = 0; i < child.count; i++) {
      child.getMatrixAt(i, p)
      if (Math.hypot(p.elements[12] - it.x, p.elements[14] - it.z) < 0.009) return true
    }
  }
  return false
}
const gate = m.byId.get('mE:TE16:1')!
const point = (a: RailItem, x: number, y: number, z: number) =>
  new T.Vector3(
    a.x + x * Math.cos(a.yaw) + z * Math.sin(a.yaw),
    y,
    a.z - x * Math.sin(a.yaw) + z * Math.cos(a.yaw),
  )
test(gate, 0.8, 0, empty)
assert(visibleAt(gate))
view.cover(point(gate, 9, 2, 0), point(gate, -7, 0.7, 0), 0.8)
assert(!visibleAt(gate), 'could not see through obscuring gate')
test(gate, 0.8, 0, empty)
assert(visibleAt(gate))
const span = m.byId.get('mV:EW02:75')!
test(span, 0.8, 0, empty)
assert(visibleAt(span))
view.cover(point(span, 0, 1.1, -7), point(span, 0, 0.72, 7), 0.8)
assert(visibleAt(span), 'overhead bridge was hidden from street view')
test(span, 0.8, 0, new Set([span.id]))
assert(!visibleAt(span), 'collected bridge still visible')
if (path) {
  for (const id of ['mV:EW02:0', 'mV:NS04:0', 'mV:EW00:0', 'mV:CG00:80']) {
    const it = m.byId.get(id)!
    const side = Math.sign(it.end!)
    test(it, 2, 0, empty)
    floor.position.set(it.x, -0.05, it.z)
    c.position.copy(point(it, -22 * side, it.railY! + 6.061, 14))
    c.lookAt(point(it, 0.08 * side * it.s, it.railY! + 1, 0))
    write('portal-' + id.replaceAll(':', '-'))
  }
}

// Use the game's actual contact path. Objects overhead must stay clear
// of the street, and even a centred hit needs the full pickup diameter.
const game = new Game()
const overview = JSON.parse(gunzipSync(readFileSync('public/map/overview.bin')).toString())
game.configure(overview, sky, [])
for (const id of [
  'mE:TE16:1',
  'mE:EW16:8',
  'mE:EW17:A',
  'mE:TE18:3',
  'mE:CC34:A',
  'mE:NS26:A',
  'mS:EW18',
  'mS:NS1',
  'mV:EW02:75',
  'mC:EW02:0:0',
  'mC:EW02:0:1',
]) {
  const it = game.mrt!.byId.get(id)!
  const box = it.k === -6 ? mrtConcourse(it) : { ...mrtBounds(it), x: it.x, z: it.z }
  const touch = (d: number, x: number) => {
    const c = Math.cos(it.yaw),
      s = Math.sin(it.yaw)
    game.x = box.x + x * c
    game.z = box.z - x * s
    game.d = d
    game.vx = -4 * c
    game.vz = 4 * s
    const px = game.x,
      pz = game.z
    game.contact(it)
    return Math.hypot(game.x - px, game.z - pz)
  }
  const shift = touch(0.73, box.length / 2 + 0.15)
  if (it.k === -6 || it.k === -5) assert(shift > 0.11, 'missed a solid entrance ' + id)
  else assert(shift === 0, 'blocked under the viaduct ' + id)
  if (it.k === -7) {
    // A large fruit can overlap the viaduct in plan without its curved
    // underside touching the deck. The train still needs its track.
    const d = Math.max(200, it.s * 4)
    touch(d, box.length / 2 + d * 0.4)
    assert(!game.taken.has(id), 'span disappeared before contact')
  }
  touch(it.s * 4 - 0.051, 0)
  assert(!game.taken.has(id), 'pickup too soon ' + id)
  touch(it.s * 4, 0)
  assert(game.taken.has(id), 'cannot collect ' + id)
  assert(
    game.finds.some((i) => i.name === it.name),
    'missing from collection ' + id,
  )
}
assert.equal(game.count, 11)
console.log(
  'Verified station collisions, pickup thresholds, train turnbacks, removable spans, camera clearance and model bounds.',
)
