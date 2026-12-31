import { strict as assert } from 'node:assert'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import * as T from 'three'
import { Beaches, nearBeach, type BeachData } from './src/beaches'
import { createCanvas } from '@napi-rs/canvas'
import { finishTiles } from './tiles-test'
import { Game } from './src/game'
import { start } from './src/market'
import { Shore } from './src/water'
import { inPoly, type Pt } from './src/geo'

const read = (name: string) => JSON.parse(gunzipSync(readFileSync('public/map/' + name + '.bin')).toString())
const data: BeachData = read('beaches')
// Each beach cell owns its right and lower edge as well. Query exactly
// on the seam even when the adjoining cell contains no sand.
const edges = new Beaches([
  [-1024, 0, [101400, 0, 1, 102400, 1000, 1, 102400, 0, 1], [0, 1, 2]],
  [0, -1024, [0, 101400, 1, 0, 102400, 1, 1000, 102400, 1], [0, 1, 2]],
])
edges.update(0, 0, 0.6, 0)
for (const [x, z] of [
  [0, 5],
  [5, 0],
]) {
  assert(edges.onSand(x, z), 'Dry beach ends on the grid line')
  assert(!edges.onSand(x + 0.01, z + 0.01), 'One centimetre beyond is clear')
}
const shore = new Shore(read('overview'))
const taken = new Set<string>()
const probes: [number, number, 'sand' | 'shoal' | 'clear'][] = [
  [-5100, 3187, 'sand'],
  [-5100, 3194, 'shoal'],
  [-5100, 3218, 'clear'],
  [-5100, 3243, 'sand'],
  [7700, -2061, 'sand'],
  [7700, -2051, 'shoal'],
  [7700, -2030, 'clear'],
  [409.3, -195.45, 'clear'],
  [-167, -204, 'clear'],
  [9597, -2244, 'clear'],
]
const samples = probes.map(() => 'clear')
let count = 0,
  sand = 0,
  shoal = 0
for (const [x, z, vertices, indices] of data) {
  const points: Pt[] = []
  for (let i = 0; i < vertices.length; i += 3) points.push([x + vertices[i] / 100, z + vertices[i + 1] / 100])
  assert(indices.every((i) => i >= 0 && i < points.length))
  for (let i = 0; i < indices.length; i += 3) {
    const a = points[indices[i]],
      b = points[indices[i + 1]],
      c = points[indices[i + 2]]
    const area = ((b[1] - a[1]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[1] - a[1])) / 2
    assert(area > 0, 'inverted beach face')
    const water = vertices[indices[i] * 3 + 2] < 0
    assert.equal(vertices[indices[i + 1] * 3 + 2] < 0, water)
    assert.equal(vertices[indices[i + 2] * 3 + 2] < 0, water)
    const u = (a[0] + b[0] + c[0]) / 3,
      v = (a[1] + b[1] + c[1]) / 3
    assert(nearBeach(u, v), 'coverage index missed a shoreline triangle')
    assert.equal(shore.wet(u, v, taken), water, 'shore disagreement at ' + u + ',' + v)
    if (water) shoal += area
    else sand += area
    count++
    for (const [j, [x, z]] of probes.entries()) {
      if (inPoly(x, z, [a, b, c])) samples[j] = water ? 'shoal' : 'sand'
    }
  }
}
assert.deepEqual(
  samples,
  probes.map((p) => p[2]),
)
assert(sand > 400000 && shoal > 400000 && count < 45000)

const beach = new Beaches(data)
beach.update(0, 0, 3, 0)
assert.equal(beach.root.children.length, 0, 'do not build geometry downtown')
beach.update(-5100, 3187, 4.2, 0)
const active = beach.root.children as T.Mesh<T.BufferGeometry, T.MeshLambertMaterial>[]
assert(active.length && active.length < 12)
assert(active.every((m) => m.material === active[0].material && !m.material.depthWrite))
const first = active[0].geometry
beach.update(-5100, 3187, 48, 1)
assert.equal(active[0].material.opacity, 0.5)
beach.update(-5100, 3187, 56, 1)
assert(!beach.root.visible)
beach.update(-5100, 3187, 4.2, 2)
assert(beach.root.visible && first === active[0].geometry)
for (const [x, z, kind] of probes) {
  beach.update(x, z, 2, 0)
  assert.equal(beach.onSand(x, z), kind === 'sand', 'wrong support under ' + x + ',' + z)
}
beach.update(7700, -2061, 3, 3)
assert(!active[0].visible)
console.log(
  count,
  'shore triangles,',
  Math.round(sand),
  'm² of sand,',
  Math.round(shoal),
  'm² of shallow water',
)

// Make beaches the last worker response. The first draw after a jump
// must already have the sand without waiting for another animation tick.
let calls = 0
let fail = true
let release: (() => void) | undefined
class DiskWorker {
  onmessage!: (event: unknown) => void
  postMessage(name: string) {
    if (name !== 'beaches') {
      this.onmessage({ data: { name, data: read(name) } })
      return
    }
    calls++
    assert(!release)
    release = () => {
      release = undefined
      this.onmessage({ data: fail ? { name, error: 'missing', retry: false } : { name, data } })
    }
  }
}
Object.assign(globalThis, { Worker: DiskWorker, document: { createElement: () => createCanvas(8, 8) } })
const { IslandMap } = await import('./src/map')
function createMap() {
  const g = new Game()
  return { g, map: new IslandMap(new T.Scene(), g, read('overview'), read('sky').sky) }
}
async function delayed(action: Promise<unknown>) {
  let done = false
  const result = action.then(() => {
    done = true
  })
  await new Promise<void>((resolve) => setImmediate(resolve))
  assert(!done && release, 'arrival did not wait for the sand')
  release()
  await result
}
const { g, map } = createMap()
await map.init()
for (const [x, z] of [
  [-130, 140],
  [409, -194],
  [-3303, -256],
  [7700, -3100],
]) {
  assert(!nearBeach(x, z))
  await map.jump(x, z, true)
}
g.d = 60
await map.jump(-5100, 3183, true)
assert.equal(calls, 0)
g.d = 4.2
await delayed(map.jump(-5100, 3183, true))
assert(!map.beaches)
for (let i = 0; i < 20; i++) map.update(i)
assert.equal(calls, 1, 'optional layer failure retries on every frame')
fail = false

const { g: second, map: trip } = createMap()
await trip.init()
second.d = 4.2
await delayed(trip.jump(-5100, 3183, true))
const sandRoot = trip.beaches!.root
assert(sandRoot.visible && sandRoot.children.some((c) => c.visible))
const firstBuild = sandRoot.children.length
await trip.jump(7700, -2061, true)
assert(sandRoot.visible && sandRoot.children.length > firstBuild)
const both = sandRoot.children.length
await trip.jump(start.x, start.z)
await trip.jump(-5100, 3183, true)
assert(sandRoot.visible && sandRoot.children.length === both && trip.beaches!.root === sandRoot)
assert.equal(calls, 2)
// Save restores call request() at the game's actual position. Two
// simultaneous waiters must share the same delayed worker response.
const saved = createMap()
Object.assign(saved.g, { x: 7700, z: -2061, d: 2.5, onDeck: false })
await delayed(Promise.all([saved.map.request('3_-2'), saved.map.request('3_-2')]))
assert(saved.map.beaches!.root.visible)
assert.equal(calls, 3)

// Starting at the beach can also bypass travel entirely.
const initial = createMap()
Object.assign(initial.g, { x: -5100, z: 3183, d: 4.2, onDeck: false })
await delayed(initial.map.init())
assert(initial.map.beaches!.root.visible)
assert.equal(calls, 4)
await finishTiles()
console.log('Optional beach loading, save, initial arrival and Siloso–East Coast round trip passed')
