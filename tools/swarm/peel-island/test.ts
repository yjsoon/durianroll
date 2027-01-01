import assert from 'node:assert/strict'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { play, type World } from '../../play-route/route'
import { Game } from '../../../src/game'
import { Expressways } from '../../../src/expressways'
import { AerialCity, type Forest } from '../../../src/aerial'
import { showAt } from '../../../src/swarm/light-load'
import { inventory, saves, readRoll } from '../../../src/saves'
import { LiteRenderer } from '../../../src/lite'
import * as T from 'three'
import type { Canvas } from '@napi-rs/canvas'

function anchors(mesh: T.InstancedMesh) {
  const result = new Array<string>()
  const a = mesh.instanceMatrix.array
  for (let i = 0; i < mesh.count * 16; i += 16) result.push(`t${a[i + 12]}/${a[i + 14]}`)
  return result
}

// Before broad trail stamps begin, real individual tree contacts must also
// retire the corresponding canopy anchor on the frame it is collected.
for (const hz of [20, 30, 60] as const) {
  const visible = new Set<string>(), stale = new Set<string>()
  const result = await play({
    hz, seconds: 3, start: { x: -2600, z: -150, yaw: Math.PI, d: 86 },
    controls: ({ time }) => time < 0.25 ? {} : { forward: 1, boost: true },
    done({ game, map }) {
      for (const id of anchors(map.aerial!.trees)) {
        visible.add(id)
        if (game.taken.has(id)) stale.add(id)
      }
      return false
    },
  })
  const matches = result.pickups.filter(t => visible.has(t.id))
  console.log({ hz, matched: matches.length, stale: [...stale], end: result.trace.at(-1)?.d })
  assert(matches.length > 0)
  assert.equal(stale.size, 0)
}

const read = (k: string) => JSON.parse(gunzipSync(readFileSync(`public/map/${k}.bin`)).toString())
const overview = read('overview')
const out = process.argv[2]
if (out) mkdirSync(out, { recursive: true })

// At 1,600 m Tekukor is still too large. Turn back for it after both Sisters.
const stops = ['i27', 'i29', 'i25', 'i27']
let stop = 0
const portrait = await play({
  start: { x: 520, z: 140, d: 1600, yaw: 0 }, hz: 30, seconds: 15, size: [360, 640],
  controls({ game: g }) {
    const target = g.islands.find(i => i.id === stops[stop])!
    const angle = Math.atan2(target.x - g.x, g.z - target.z)
    return { side: Math.sin(angle), forward: Math.cos(angle) }
  },
  capture({ game: g }) {
    const target = g.islands.find(i => i.id === stops[stop])!
    if (stop === 0 ? Math.hypot(target.x - g.x, target.z - g.z) > 130 : !g.taken.has(target.id)) return false
    if (!stop) assert(!g.eligible(target) && !g.taken.has(target.id))
    console.log(target.name, g.d, g.taken.has(target.id))
    stop++
    return !!out
  },
  png(_, image) { writeFileSync(`${out}/portrait-${stop}.png`, image) },
  done: () => stop === stops.length,
})
assert.deepEqual(portrait.pickups.filter(t => t.kind === -3).map(t => t.id), stops.slice(1))

// Boundary fixtures only. Land at the actual marker with forward input.
for (const [name, threshold] of [['Jurong Island', 38560], ['Pulau Tekong', 51176]] as const) {
  for (const delta of [-1, 0]) {
    const g = new Game()
    g.configure(overview, [], [])
    const target = g.islands.find(i => i.name === name)!
    assert.equal(target.s * 4, threshold)
    Object.assign(g, { sea: true, d: threshold + delta, x: target.x, z: target.z, onDeck: false })
    g.step(1 / 90, 0, 1)
    assert.equal(g.taken.has(target.id), delta === 0, name)
  }
}

// Adjacent anchors sharing a texture pixel and a pair of estate blocks
// sharing a skyline cell. A stamp is never permission to take a building.
{
  const g = new Game()
  g.configure(overview, [[10, 20, 35, 27, 57, 35, 27, 0, 4], [70, 65, 18, 33, 63, 18, 33, 0, 5]], [])
  const rows: Forest['canopy'] = [[499, 0, 51, 25, 1, 0], [501, 0, 63, 21, 1, 0]]
  const scene = new T.Scene()
  const city = new AerialCity(scene, g, { street: rows.slice(), canopy: rows, coast: {} })
  g.express = new Expressways(read('expressways'))
  Object.assign(g, { sea: true, x: 0, z: 0, d: 1600 })
  const update = () => city.update(() => 0)
  update()
  assert.equal(city.blocks.count, 2)
  g.trail.write([0, 0, 500])
  update()
  assert.deepEqual(anchors(city.trees), ['t501/0'])
  assert.equal(city.blocks.count, 2)
  const resources = () => city.root.children.map(o => {
    const m = o as T.Mesh<T.BufferGeometry, T.Material>
    return [m.uuid, m.geometry.uuid, m.material.uuid]
  })
  const original = resources()
  assert.equal(original.length, 4)
  const chart = (city.root.getObjectByName('Island expressways') as T.Mesh).geometry
  const bytes = Object.values(chart.attributes).reduce((sum, a) => sum + a.array.byteLength, chart.index!.array.byteLength)
  console.log('Chart bytes', bytes, 'triangles', chart.index!.count / 3)
  for (let pass = 0; pass < 20; pass++) {
    g.taken.add('b0')
    update()
    assert.deepEqual(anchors(city.blocks), ['t70/65'])
    assert.equal(city.shade.count, 1)
    g.taken.add('b1')
    update()
    assert.equal(city.blocks.count + city.shade.count, 0)
    Object.assign(g, { sea: false, d: showAt })
    update()
    assert(!city.root.visible)
    g.d = 100
    update()
    assert(city.root.visible)
    assert.deepEqual(anchors(city.trees), ['t501/0'])
    Object.assign(g, { sea: true, d: 1600 })
    update()
    assert.equal(city.blocks.count, 0)
    g.taken.clear()
    update()
    assert.equal(city.blocks.count, 2)
    assert.deepEqual(resources(), original)
    assert.equal(scene.children.length, 1)
  }
  assert.equal(g.elapsed, 0)
}

const places = [[-3500, 760], [-8740, 1340], [-9400, -3870], [-5950, -8400]]
const after = new Set<number>()
let evicted = false
let changed = 0
let incremental = 0
const before = new Set<number>()
function inspect(world: World, phase: string) {
  const { game: g, map } = world
  assert(g.sea && map.aerial && map.harbour)
  const city = map.aerial
  const roads = city.root.getObjectByName('Island expressways') as T.Mesh
  assert(roads.visible && roads.geometry.index!.count > 3000)
  const live = anchors(city.blocks), trees = anchors(city.trees)
  assert.equal(city.shade.count, city.blocks.count)
  assert(city.skyline.length <= city.blocks.instanceMatrix.count)
  // Distinct buildings can share a centre. Compare multiplicities inside
  // the cached sea window, and track actual pickups by ID across evictions.
  const expected: string[] = []
  const radius = city.lastD * 12.5
  for (const id of city.skyline) {
    const [x, z] = g.sky[id]
    if (phase === 'cut' && before.has(id) && g.taken.buildings[id]) after.add(id)
    if (g.taken.buildings[id] || (city.coast[id] && g.taken.has(`i${city.coast[id]}`))) continue
    if (Math.max(Math.abs(x - city.lastX), Math.abs(z - city.lastZ)) > radius) continue
    if (phase === 'before') before.add(id)
    expected.push(`t${Math.fround(x)}/${Math.fround(z)}`)
  }
  assert.equal(live.length, expected.length)
  expected.sort()
  live.sort().forEach((key, i) => assert.equal(key, expected[i]))
  for (const id of trees) assert(!g.taken.has(id), `stale ${id}`)
  if (phase !== 'before') assert(after.size > 300)
  for (const id of after) assert(g.taken.has(`b${id}`))
  console.log(phase, { x: g.x, z: g.z, blocks: live.length, crowns: trees.length, removed: after.size })
  if (!out) return
  // Survey cameras inspect the live layers without the player hiding the cut.
  // Do not move the game or edit the gameplay camera for these comparisons.
  const renderer = new LiteRenderer()
  renderer.setSize(576, 324)
  const scene = new T.Scene()
  scene.fog = new T.Fog(0xb9eaff, 22000, 48000)
  scene.background = new T.Color(0x39bed2)
  scene.children.push(map.terrain, city.root, map.harbour.root, map.central.root)
  for (const [i, [x, z]] of places.entries()) {
    const camera = new T.PerspectiveCamera(45, 16 / 9, 10, 20000)
    camera.position.set(x + 540, 2800, z + 1880)
    camera.lookAt(x, 0, z)
    map.harbour.update(camera, 48000, 0, () => 0)
    renderer.render(scene, camera)
    writeFileSync(`${out}/${i}-${phase}.png`, (renderer.domElement as unknown as Canvas).toBuffer('image/png'))
  }
}

// Deliberately ignore the first offshore marker. Sweep west, turn north,
// cross the catchment and travel far enough east to evict the western port.
const goals = [[-9400, 1450], [-9400, -8400], [-2550, -8400], [16600, -8400], [-2550, -8400]]
let leg = 0
const slots = ['sgMarketSave', 'sgSave']
const drive = await play({
  hz: 30, seconds: 55, start: { x: 520, z: 140, d: 1600, yaw: 0 },
  controls({ game: g }) {
    const [x, z] = goals[leg]
    const angle = Math.atan2(x - g.x, g.z - z) - g.yaw
    const turn = leg === 4 && g.yaw < Math.PI ? 1 : 0
    return { side: Math.sin(angle), forward: Math.cos(angle), turn, boost: true }
  },
  done(world) {
    const { game: g, map, frame } = world
    if (frame === 3) inspect(world, 'before')
    const city = map.aerial!
    // Simulate a GL upload after each presented frame. Lite itself never
    // consumes Three's pending ranges. Count only the aerial attributes.
    let bytes = 0, rebuilt = false
    for (const m of [city.blocks, city.shade, city.trees]) {
      for (const a of [m.instanceMatrix, m.instanceColor]) {
        if (!a) continue
        assert(a.updateRanges.length <= 31)
        if (a.updateRanges.some(r => r.start === 0 && r.count === a.itemSize * m.count)) rebuilt = true
        bytes += a.updateRanges.reduce((sum, r) => sum + r.count * 4, 0)
        a.clearUpdateRanges()
      }
    }
    changed = Math.max(changed, bytes)
    if (!rebuilt) incremental = Math.max(incremental, bytes)
    const [x, z] = goals[leg]
    if (Math.hypot(g.x - x, g.z - z) > 200) return false
    leg++
    if (leg === 3) inspect(world, 'cut')
    if (leg === 4) evicted = ![...anchors(city.blocks)].some(k => Number(k.slice(1).split('/')[0]) < -8500)
    if (leg < goals.length) return false
    inspect(world, 'return')
    const { x: u, z: v, d, yaw, count, elapsed, sea, streetTime } = g
    const saved = JSON.stringify({ version: 4, x: u, z: v, d, yaw, count, elapsed, sea, streetTime,
      ...inventory(g), trail: g.trail.strokes })
    for (const slot of slots) saves.setItem(slot, saved)
    return true
  },
})
assert.equal(leg, goals.length)
assert(evicted)
assert.equal(new Set(drive.pickups.map(t => t.id)).size, drive.pickups.length)
console.log('Unique pickups', drive.pickups.length, 'max pending aerial bytes', changed, 'incremental', incremental)
const end = drive.trace.at(-1)!
await play({
  start: end, hz: 30, seconds: 0.2, controls: () => ({}),
  enter({ game: g }) {
    const saved = readRoll(slots[0], g)!
    assert.deepEqual(readRoll(slots[1], g), saved)
    assert.equal(saved.taken.length, drive.pickups.length)
    g.sea = saved.sea
    g.streetTime = saved.streetTime
    for (const id of saved.taken) g.taken.add(id)
    for (const stroke of saved.trail) g.trail.write(stroke)
  },
  done(world) {
    inspect(world, 'reload')
    return true
  },
})
