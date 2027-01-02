import { finishTiles } from './tiles-test'
import * as T from 'three'
import { createCanvas } from '@napi-rs/canvas'
import { Game } from './src/game.ts'
import { AerialCity } from './src/aerial'
import { aisle } from './src/market'
import { signMaterial, warmSignAtlas } from './src/signs'
import { warmCbdAtlas } from './src/cbd-atlas'
import { ExpressView } from './src/express-art'
import { RadarBase } from './src/radar'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import assert from 'node:assert/strict'
const read = (key: string) => JSON.parse(gunzipSync(readFileSync('public/map/' + key + '.bin')).toString())
class DiskWorker {
  onmessage: any
  postMessage(name: string) {
    this.onmessage({ data: { name, data: read(name) } })
  }
}
Object.assign(globalThis, {
  Worker: DiskWorker,
  document: { createElement: () => createCanvas(8, 8) },
})
const { IslandMap } = await import('./src/map.ts')
const game = new Game(),
  scene = new T.Scene()
const start = performance.now()
const map = new IslandMap(scene, game, read('overview'), read('sky').sky)
await map.init()
const hotel = map.specials.get('LMarina Bay Sands')!
assert.equal(hotel.children.length, 0, 'off-screen models should not block opening the market')
assert.equal(map.specials.get('LJewel Changi Airport')!.children.length, 0)
console.log('Booted scene', Math.round(performance.now() - start), 'ms')
function stats() {
  let count = 0,
    faces = 0
  const types = new Map<string, number>()
  scene.updateMatrixWorld()
  scene.traverseVisible((o: any) => {
    if (!o.geometry) return
    count++
    const a = o.geometry.attributes.position
    if (!a.count) return
    if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere()
    assert(Number.isFinite(o.geometry.boundingSphere.radius))
    const k = ((o.count ?? 1) * (o.geometry.index?.count ?? a.count)) / 3
    faces += k
    if (o.isInstancedMesh) types.set('prop' + [...map.props.entries()].find(([, mesh]) => mesh === o)?.[0], k)
  })
  console.log(
    'Diameter',
    game.d,
    'draws',
    count,
    'tris',
    Math.round(faces),
    'largest',
    Array.from(types.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4),
  )
}
stats()
// The road outside the hawker centre can be prepared in small sections.
// A prepared ramp must contain exactly the geometry of a direct arrival.
{
  const view = map.highway!
  const start = { x: game.x, z: game.z, onDeck: game.onDeck }
  const signature = (v: ExpressView) => {
    const out: number[][] = []
    v.root.traverseVisible((o) => {
      if (o instanceof T.Mesh)
        out.push([
          o.geometry.attributes.position.count,
          o.geometry.index?.count ?? 0,
          o.position.x,
          o.position.z,
        ])
    })
    return out
  }
  const exit = aisle(50, 0)
  let frames = 0
  while (view.warmExit()) {
    assert(!view.root.visible)
    assert(++frames < 160)
  }
  assert(frames >= 2)
  Object.assign(game, exit, { onDeck: false })
  view.update(game)
  view.prepareLens(game)
  const cold = new ExpressView(game.express!, new T.Scene(), game)
  cold.update(game)
  cold.prepareLens(game)
  const geometry = signature(view)
  assert(geometry.length > 5)
  assert.deepEqual(geometry, signature(cold))
  Object.assign(game, start)
  view.update(game)
  assert(!view.root.visible)
}
// Prepare the street without displaying it, or consuming a single item.
// The first real sign should find a complete sheet, including the last row.
{
  await finishTiles()
  map.update(0)
  assert(game.indoors)
  const counts = () => Array.from(map.props, ([k, m]) => [k, m.count])
  const before = counts()
  const items = [...game.items]
  assert(warmSignAtlas())
  // Eight seconds at 20 frames a second must prepare as much as at 60.
  for (let i = 1; i <= 8 * 20; i++) map.update(i / 20)
  assert(!warmSignAtlas())
  assert(!warmCbdAtlas(), 'the towers must not wait for the exit')
  const sheet = (signMaterial() as T.MeshLambertMaterial).map!.image as HTMLCanvasElement
  const ctx = sheet.getContext('2d')!
  assert.deepEqual([...ctx.getImageData(sheet.width - 1, sheet.height - 1, 1, 1).data], [255, 255, 255, 255])
  assert.equal(signMaterial(), signMaterial())
  assert.deepEqual(counts(), before)
  assert(!map.central.root.visible)
  assert(!map.airport.root.visible)
  assert.deepEqual(game.items, items)
  assert.equal(game.taken.size, 0)
}
// Distance can change the mesh, never the street-level model or collider.
{
  const spans = map.overpasses
  const initial = { x: game.x, z: game.z, d: game.d, onDeck: game.onDeck }
  for (const o of game.footbridges.filter((b) => b.design && !['shelter', 'walk'].includes(b.design.style))) {
    Object.assign(game, { x: o.x, z: o.z, d: 2, onDeck: false })
    const shape = () => {
      spans.update(game, () => 0)
      const mesh = spans.root.children.find(
        (m) => m.visible && m.position.x === o.x && m.position.z === o.z,
      ) as T.Mesh
      assert(mesh?.geometry)
      return mesh.geometry
    }
    const street = shape()
    game.d = 670
    const far = shape()
    assert(far.attributes.position.count < street.attributes.position.count, o.name)
    assert(Array.from(far.attributes.position.array).every(Number.isFinite))
    game.d = 2
    assert(shape() === street)
  }
  Object.assign(game, initial)
  spans.update(game, () => 0)
}
for (const d of [1, 4, 8, 22, 45, 128, 310, 700, 1500, 2000]) {
  game.d = d
  if (d >= 2000) game.sea = true
  const a = performance.now()
  map.update(d * 10)
  if (d > 27) {
    await finishTiles()
    map.update(d * 10 + 0.01)
    assert(map.relief?.overview, 'Atlas did not load')
    assert.equal(map.relief.mesh.visible, d > 56 && !game.sea)
  }
  if (d >= 310) assert(hotel.children.length > 0, 'hotel did not load as Marina Bay came into view')
  if (d === 700) {
    // Find the matching map record by position and span. Include rotated
    // blocks so transpose or handedness mistakes cannot pass unnoticed.
    const expected = new T.Object3D()
    const actual = new T.Matrix4()
    let checked = 0
    const seen = new Set<number>()
    const records = new Map<number, number[]>()
    for (const [id, [x, z]] of game.sky.entries()) {
      const key = x * 1e5 + z
      if (!records.has(key)) records.set(key, [])
      records.get(key)!.push(id)
    }
    for (let i = 0; i < map.horizon.count; i += 19) {
      map.horizon.getMatrixAt(i, actual)
      const a = actual.elements
      const matches = records.get(a[12] * 1e5 + a[14])!
      assert(matches?.length, 'no record at ' + a[12] + ',' + a[14])
      const found = matches.some((j) => {
        const [x, z, , , h, w, l, angle] = game.sky[j]
        expected.position.set(x, a[5] * 0.5, z)
        expected.scale.set(w, a[5], l)
        expected.rotation.set(0, (angle * Math.PI) / 180, 0)
        expected.updateMatrix()
        if (a[5] < h - 1e-4 || !a.every((v, i) => Math.abs(v - expected.matrix.elements[i]) < 0.0001))
          return false
        seen.add(angle)
        return true
      })
      assert(found, 'rotated building misplaced at ' + a[12] + ',' + a[14])
      checked++
    }
    assert(checked > 100 && seen.size > 50)
    console.log('Verified', checked, 'skyline transforms over', seen.size, 'orientations')
  }
  console.log('Refresh', Math.round(performance.now() - a), 'ms')
  stats()
}

// Rooftop views need a wooded horizon without giant clumps on the street.
{
  const g = new Game()
  Object.assign(g, { x: 19314, z: -13400, d: 25 })
  const city = new AerialCity(new T.Scene(), g, read('canopy'), [])
  city.update(() => 0)
  assert(city.root.visible && city.trees.count > 0, 'no canopy behind Tekong')
  const p = city.trees.instanceMatrix.array
  for (let i = 0; i < city.trees.count * 16; i += 16)
    assert(Math.hypot(p[i + 12] - g.x, p[i + 14] - g.z) > 150)
}

// At intermediate zoom the camera can move within the cached window.
// A collection must still remove the building and its shadow on that frame.
{
  const city = new AerialCity(new T.Scene(), game, read('canopy'))
  const floor = () => 0
  Object.assign(game, { x: -2600, z: -900, d: 2000, sea: true, streetTime: 5 })
  city.update(floor)
  const before = city.blocks.instanceMatrix.version
  const count = city.blocks.count
  game.x += 182
  game.streetTime += 2
  city.update(floor)
  assert.equal(city.blocks.instanceMatrix.version, before)
  const id = city.skyline.find((i) => {
    const [x, z] = game.sky[i]
    return Math.hypot(x - game.x, z - game.z) < 2000 && !game.taken.has('b' + i)
  })
  assert.notEqual(id, undefined)
  game.taken.add('b' + id)
  city.update(floor)
  assert.equal(city.blocks.count, count - 1)
  assert.equal(city.shade.count, count - 1)
  assert.equal(city.blocks.instanceMatrix.version, before + 1)
  game.taken.delete('b' + id)
}

// The entire archipelago fits in range at the last zoom. No moving the
// camera should re-upload the city. Compare incremental edits with a full
// rebuild, including partial crowns on the peels of overlapping tracks.
{
  const data = read('canopy')
  const city = new AerialCity(new T.Scene(), game, data)
  const floor = () => 0
  Object.assign(game, { x: -29800, z: -21900, d: 15500, sea: true })
  city.update(floor)
  const batches = (a: AerialCity) => [a.blocks, a.shade, a.trees]
  const versions = () => batches(city).map((m) => m.instanceMatrix.version)
  const before = versions()
  assert(city.blocks.count > 12000 && city.trees.count > 20000)
  Object.assign(game, { x: 27500, z: 15000, d: 28000, streetTime: 60 })
  city.update(floor)
  assert.deepEqual(versions(), before)
  const n = city.blocks.count
  game.taken.add('b' + city.skyline[0])
  city.update(floor)
  assert.equal(city.blocks.count, n - 1)
  assert.equal(city.shade.count, n - 1)
  assert.equal(city.trees.instanceMatrix.version, before[2])
  const blocks = city.blocks.instanceMatrix.version
  const trees = city.trees.count
  for (const x of [-2600, -850, 1200]) {
    game.trail.write([x, -3500, 3600])
    city.update(floor)
  }
  assert(city.trees.count < trees)
  assert.equal(city.blocks.instanceMatrix.version, blocks)
  game.collectedIslands++
  game.taken.add('i2')
  city.update(floor)
  const rebuilt = new AerialCity(new T.Scene(), game, data)
  rebuilt.update(floor)
  // Slot order changes when instances disappear. Match by translation.
  function snapshot(m: T.InstancedMesh) {
    const rows: number[][] = []
    for (let j = 0; j < m.count; j++) {
      const v = m.instanceMatrix.array
      const a = Array.from(v.subarray(j * 16, j * 16 + 16))
      if (m.instanceColor) a.push(...m.instanceColor.array.subarray(j * 3, j * 3 + 3))
      rows.push(a)
    }
    return rows.sort((a, b) => a[12] - b[12] || a[14] - b[14] || a[5] - b[5])
  }
  for (const [i, m] of batches(city).entries()) {
    const real = snapshot(m),
      expected = snapshot(batches(rebuilt)[i])
    assert.equal(real.length, expected.length)
    for (let j = 0; j < real.length; j++)
      assert(
        real[j].every((v, k) => Math.abs(v - expected[j][k]) < 0.0002),
        'Aerial layer ' + i + ' instance ' + j,
      )
  }
  assert(city.trees.count > 0)
  console.log('Incremental skyline, shadows and trail match a clean rebuild')
}

// A collected building must vanish from a stationary minimap before
// the next pan. Repeat with the island underneath, then swap chunks.
const radar = new RadarBase(),
  sample = createCanvas(150, 150).getContext('2d')
const player = new Game()
player.taken.indexBuildings(2)
player.x = 0
player.z = 0
player.onDeck = false
const square = [-30, -30, 30, -30, 30, 30, -30, 30]
const land = [-100, -100, 100, -100, 100, 100, -100, 100]
const chunk = { r: [], b: [[10, '', '', square, 0]] }
const chunks = new Map([['a', chunk]])
const fixture = { game: player, chunks, data: { land: [land], water: [] } }
function centre() {
  sample.setTransform(1, 0, 0, 1, 75 - player.x, 75 - player.z)
  radar.paint(sample as unknown as CanvasRenderingContext2D, fixture as unknown as typeof map, 75)
  return [...sample.getImageData(75, 75, 1, 1).data].slice(0, 3)
}
const block = [238, 217, 179],
  grass = [182, 223, 137],
  sea = [106, 210, 231]
assert.deepEqual(centre(), block)
player.x = 4
assert.deepEqual(centre(), block)
player.taken.add('b0')
player.count++
assert.deepEqual(centre(), grass)
chunks.set('a', { r: [], b: [[10, '', '', square, 1]] })
assert.deepEqual(centre(), block)
player.taken.add('b1')
player.count++
assert.deepEqual(centre(), grass)
player.taken.add('i0')
player.collectedIslands++
player.count++
assert.deepEqual(centre(), sea)
console.log('Radar patch reflects both buildings, tile swap and offshore pickups')
