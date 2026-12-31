/** node --import tsx district-roads-test.ts */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { createCanvas } from '@napi-rs/canvas'
import * as T from 'three'
import { DistrictRoads } from './src/district-roads'
import { Game, type Chunk } from './src/game'
import { LiteRenderer } from './src/lite'
import { Relief } from './src/relief'
const read = (id: string) => JSON.parse(gunzipSync(readFileSync('public/map/' + id + '.bin')).toString())
Object.assign(globalThis, {
  document: { createElement: () => Object.assign(createCanvas(8, 8), { style: {} }) },
})
const g = new Game()
const roads = new DistrictRoads(g.trail),
  geo = roads.mesh.geometry
const relief = new Relief(read('relief').h)
const scene = new T.Scene(),
  w = 336,
  h = 189
const cam = new T.PerspectiveCamera(64, w / h, 1, 2800)
scene.fog = new T.Fog(0xbdeeff, 760, 2200)
scene.add(roads.mesh)
const renderer = new LiteRenderer()
renderer.setSize(w, h)
const chunks: Chunk[] = ['-2_-1', '-2_0', '-1_-1', '-1_0'].map(read)
g.x = -2129
g.z = 117

let pieces = 0
for (const d of [9, 34, 62, 67.99, 68, 92, 142, 150, 154, 205, 239, 240]) {
  g.d = d
  relief.mesh.visible = d > 56
  relief.mesh.scale.y = Math.max(0.00001, (d - 150) / 125)
  roads.prepare(g, chunks, relief)
  const full = geo.drawRange.count
  if (d < 12 || d >= 240) {
    assert.equal(full, 0)
    assert(!roads.mesh.visible)
    continue
  }
  assert(full > 0 && full <= 14000 * 6)
  assert.equal(full % 6, 0)
  pieces += full / 6
  const v = geo.attributes.position,
    uv = geo.attributes.uv
  for (const i of geo.index!.array.subarray(0, full)) {
    assert(i < v.count && i * 3 + 2 < geo.userData.positionLength)
    const x = v.getX(i),
      y = v.getY(i),
      z = v.getZ(i)
    assert(Number.isFinite(x + y + z + uv.getX(i) + uv.getY(i)))
    if (d > 145) assert(Math.abs(y * roads.mesh.scale.y - relief.at(x, z)) < 0.001)
    else if (d < 68) assert(Math.max(Math.abs(x - g.x), Math.abs(z - g.z)) > 225)
  }
  let last: T.TypedArray | undefined
  for (let i = 0; i <= 8; i++) {
    const t = ((i % 8) * Math.PI) / 4
    cam.position.set(g.x + Math.sin(t) * 2.8 * d, 2.05 * d, g.z + Math.cos(t) * 2.8 * d)
    cam.lookAt(g.x, 0.5 * d, g.z)
    roads.select(cam)
    assert(roads.mesh.visible && geo.drawRange.count <= full)
    const view = geo.index!.array.slice(0, geo.drawRange.count)
    if (i === 8) assert.deepEqual(view, last, 'a complete turn must restore all road spans')
    else if (!i) last = view
  }
}

// Exercise perspective-correct clearing against the CPU atlas. The lane
// markings repeat every 7.6 m, the wear patch must appear exactly once.
g.d = 160
relief.mesh.visible = false
roads.prepare(g, chunks)
const before = () => {
  roads.update(g)
  roads.select(cam)
  renderer.render(scene, cam)
  return renderer.buf.slice()
}
const a = before()
g.trail.stamp(g.x, g.z, g.d)
const b = before()
let marked = 0
const ray = new T.Raycaster(),
  pos = new T.Vector3()
const plane = new T.Plane(new T.Vector3(0, 1, 0), -roads.mesh.position.y)
for (let i = 0; i < a.length; i++)
  if (a[i] !== b[i]) {
    ray.setFromCamera(new T.Vector2(((i % w) / w) * 2 - 1, 1 - (2 * Math.floor(i / w)) / h), cam)
    assert(ray.ray.intersectPlane(plane, pos))
    assert(g.trail.sample(pos.x, pos.z) > 0, 'repeated texture duplicated the trail')
    marked++
  }
assert(marked > 42)
g.sea = true
roads.update(g)
roads.select(cam)
assert(!roads.mesh.visible)
console.log(pieces, 'road segments verified across all scale transitions,', marked, 'marked pixels')
