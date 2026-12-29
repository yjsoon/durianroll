import { finishTiles } from './tiles-test'
import * as T from 'three'
import { createCanvas } from '@napi-rs/canvas'
import { Game } from './src/game.ts'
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
    if (o.isInstancedMesh)
      types.set('prop' + [...map.props.entries()].find(([, mesh]) => mesh === o)?.[0], k)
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
