import { strict as assert } from 'node:assert'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import * as T from 'three'
import { Beaches, type BeachData } from './src/beaches'
import { Shore } from './src/water'
import { inPoly, type Pt } from './src/geo'

const read = (name: string) => JSON.parse(gunzipSync(readFileSync('public/map/' + name + '.bin')).toString())
const data: BeachData = read('beaches')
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
