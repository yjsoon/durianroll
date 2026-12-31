import assert from 'node:assert/strict'
import { createCanvas } from '@napi-rs/canvas'
import * as T from 'three'
import { Art, gem, mat } from '../../../src/art'
import { LiteRenderer } from '../../../src/lite'
import { StaticArt } from '../../../src/swarm/ark-cull/static-art'

Object.assign(globalThis, {
  innerWidth: 390,
  innerHeight: 844,
  devicePixelRatio: 2,
  document: { createElement: () => Object.assign(createCanvas(8, 8), { style: {}, remove() {} }) },
})

// Compare indexed triangle payloads, including winding and all vertex attributes.
// Serializing values avoids counting different local vertex indices as a change.
function triangles(meshes: T.Mesh[]) {
  return meshes.flatMap(({ geometry: g }) => {
    const { position, normal, color } = g.attributes
    const index = g.index!
    return Array.from({ length: index.count / 3 }, (_, i) => {
      const payload = []
      for (let j = 0; j < 3; j++) {
        const vertex = index.getX(i * 3 + j)
        for (const a of [position, normal, color]) payload.push(a.getX(vertex), a.getY(vertex), a.getZ(vertex))
      }
      return payload.join(',')
    })
  }).sort()
}

const art = new Art(), batched = new StaticArt()
for (const a of [art, batched]) {
  a.ground(0x778932, 0, -0.1, 0, 120, 120)
  a.box(0x449322, -0.125, 0.8, -4, 0.8, 1.6, 0.4, 0.24)
  a.add(gem, 0xce4385, 0.125, 1.4, -4, 0.65, 2.7, 0.6, 0.57, 0.24)
  a.box(0xaa8841, 31, 0.8, 7, 1.1, 1.6, 2.4)
}
const original = art.mesh(), chunks = batched.meshes()
assert.deepEqual(triangles(chunks), triangles([original]))
assert.ok(chunks.length > 1)
for (const chunk of chunks) {
  assert.equal(chunk.material, mat)
  assert.equal(chunk.geometry.userData.closed, original.geometry.userData.closed)
  const { position } = chunk.geometry.attributes
  const p = new T.Vector3()
  for (let i = 0; i < position.count; i++)
    assert.ok(chunk.geometry.boundingSphere!.distanceToPoint(p.fromBufferAttribute(position, i)) < 1e-6)
}

class Meter extends LiteRenderer {
  triangles = 0
  mesh(...args: Parameters<LiteRenderer['mesh']>) {
    this.triangles += args[0].index!.count / 3
    super.mesh(...args)
  }
}
const renderer = new Meter(), scene = new T.Scene()
scene.fog = new T.Fog(0xb1e5ff, 15, 48)
renderer.setSize(195, 422)
const camera = new T.PerspectiveCamera(82, 195 / 422, 0.034, 120)
camera.position.set(0.1, 1.2, 0.6)
scene.add(original)
renderer.render(scene, camera)
const pixels = renderer.buf.slice(), submitted = renderer.triangles
scene.clear().add(...chunks)
renderer.triangles = 0
renderer.render(scene, camera)
assert.deepEqual(renderer.buf, pixels, 'Visible geometry across the cell boundary must rasterize identically')
assert.equal(renderer.triangles, submitted - 12, 'Cull only the off-screen box before triangle submission')

if (process.argv.includes('--integrated')) {
  const { park } = await import('../../../src/swarm/mandai-wings/park')
  const base = new T.Scene(), partitioned = new T.Scene()
  const { walls } = park(base, false)
  const { walls: liteWalls } = park(partitioned, true)
  const monolith = base.children.find((o): o is T.Mesh => o instanceof T.Mesh && o.geometry.index?.count === 45454 * 3)!
  const tiles = partitioned.children.filter((o): o is T.Mesh => o instanceof T.Mesh && o.name === 'Mandai static')
  assert.ok(monolith && tiles.length > 1, 'Only the Lite scene should partition the static batch')
  assert.ok(tiles.length <= 140, 'Keep the static mesh count within budget')
  assert.deepEqual(triangles(tiles), triangles([monolith]))
  assert.deepEqual(triangles([liteWalls]), triangles([walls]), 'The sightline mesh must stay intact')
}
console.log('Ark cull: triangle payloads, conservative bounds, Lite culling and pixel parity passed')
