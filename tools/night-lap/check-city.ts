// Run from the repository root with node --import tsx tools/night-lap/check-city.ts
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { createCanvas } from '@napi-rs/canvas'
import * as T from 'three'
import type { Overview, Sky } from '../../src/game'
import { pocketLandmark } from '../../src/landmarks'
import { NightCity } from '../../src/night-lap/city'
import data from '../../src/night-lap/city-data.json'
import { at, length } from '../../src/night-lap/course'

Object.assign(globalThis, { document: { createElement: () => createCanvas(8, 8) } })
const map = (key: string) => JSON.parse(gunzipSync(readFileSync('public/map/' + key + '.bin')).toString())
const overview: Overview = map('overview'),
  sky: Sky[] = map('sky').sky
const sample = JSON.stringify(data.buildings.map(([i]) => sky[i]))
assert(data.buildings.length > 100 && data.trees.length > 400 && data.roads.length > 400)
for (const id of [77635, 77633, 77652, 81958, 74434]) {
  assert(data.omit.includes(id))
  assert(!data.buildings.some(([key]) => key === id))
}

// Verify entire wall segments against the actual spline, rather than just
// their corners. A metre spacing gives <=.5 m between samples.
const route = Array.from({ length: Math.ceil(length) }, (_, s) => at(s))
let wall = Infinity
for (const [id, ...ring] of data.buildings) {
  assert(sky[id] && ring.length >= 6 && !(ring.length % 2))
  for (let i = 0; i < ring.length; i += 2) {
    const x = ring[i] / 10,
      z = ring[i + 1] / 10
    const dx = ring[(i + 2) % ring.length] / 10 - x,
      dz = ring[(i + 3) % ring.length] / 10 - z
    const l = dx * dx + dz * dz
    if (!l) continue
    for (const p of route) {
      const u = p.x - x,
        v = p.z - z,
        t = Math.min(1, Math.max(0, (u * dx + v * dz) / l))
      wall = Math.min(wall, (u - t * dx) ** 2 + (v - t * dz) ** 2)
    }
  }
}
assert(Math.sqrt(wall) >= 9.1, 'Wall crosses safety margin')

// Include every above-ground vertex in the art, even when culled.
const grid = new Map<number, typeof route>()
const key = (x: number, z: number) => Math.floor(x / 25) * 1000 + Math.floor(z / 25)
for (const p of route) {
  for (let i = -1; i <= 1; i++)
    for (let j = -1; j <= 1; j++) {
      const k = key(p.x, p.z) + i * 1000 + j
      if (!grid.has(k)) grid.set(k, [])
      grid.get(k)!.push(p)
    }
}
const city = new NightCity(overview, sky)
const scene = new T.Scene()
scene.add(city.root)
scene.updateMatrixWorld()
let point = Infinity
const v = new T.Vector3(),
  instance = new T.Matrix4(),
  transform = new T.Matrix4()
city.root.traverse((o) => {
  if (!(o instanceof T.Mesh)) return
  const a = o.geometry.attributes.position
  if (o.name === 'Ripples') return
  const count = o instanceof T.InstancedMesh ? o.count : 1
  for (let k = 0; k < count; k++) {
    transform.copy(o.matrixWorld)
    if (o instanceof T.InstancedMesh) {
      o.getMatrixAt(k, instance)
      transform.multiply(instance)
    }
    for (let i = 0; i < a.count; i++) {
      v.fromBufferAttribute(a, i).applyMatrix4(transform)
      assert(Number.isFinite(v.x + v.y + v.z))
      if (v.y < -0.079) continue
      const nearby = grid.get(key(v.x, v.z))
      if (nearby) for (const p of nearby) point = Math.min(point, (v.x - p.x) ** 2 + (v.z - p.z) ** 2)
    }
  }
})
assert(Math.sqrt(point) >= 8.9, 'Scenery reaches the fence')
console.log(
  'Nearest footprint and raised vertex (m)',
  Math.sqrt(wall).toFixed(2),
  Math.sqrt(point).toFixed(2),
)

const camera = new T.PerspectiveCamera(61, 16 / 9, 0.13, 3250)
for (const lite of [false, true]) {
  const seen = new Set<string>()
  let max = 0,
    sum = 0,
    poses = 0,
    draws = 0
  for (let s = 0; s < length; s += 6) {
    const b = at(s - 10),
      f = at(s + 14)
    camera.position.set(b.x, 4.6, b.z)
    camera.lookAt(f.x, 1.35, f.z)
    city.update(camera, s, s * 0.02, false, lite)
    let n = 0,
      calls = 0
    city.root.traverseVisible((o) => {
      seen.add(o.name)
      if (!(o instanceof T.Mesh)) return
      const g = o.geometry
      n +=
        (Math.min(g.drawRange.count, g.index?.count ?? g.attributes.position.count) / 3) *
        (o instanceof T.InstancedMesh ? o.count : 1)
      calls++
    })
    max = Math.max(max, n)
    draws = Math.max(draws, calls)
    sum += n
    poses++
  }
  for (const name of [
    'Singapore Flyer',
    'Marina Bay Sands',
    'The Fullerton Hotel',
    'Esplanade',
    'Marina shoreline',
    'Reservoir',
  ]) {
    assert(seen.has(name), name + ' never visible')
  }
  console.log(lite ? 'Lite' : 'WebGL', { poses, mean: Math.round(sum / poses), peak: max, draws })
  assert(max < (lite ? 90000 : 100000) && draws < 105)
}

camera.position.set(-250, 4, -210)
camera.lookAt(520, 60, 140)
const water = city.root.getObjectByName('Ripples') as T.Mesh
const reflections = (t: number, steady: boolean) => {
  city.update(camera, -30, t, steady, false)
  assert(water.visible && water.geometry.drawRange.count > 0)
  return water.geometry.attributes.position.array.slice()
}
const steady = reflections(3, true)
assert.deepEqual(reflections(4, true), steady)
assert.notDeepEqual(reflections(5, false), steady)
assert.equal(JSON.stringify(data.buildings.map(([i]) => sky[i])), sample)
let shared = 0,
  own = 0
pocketLandmark('Marina Bay Sands')!.traverse((o) => {
  if (o instanceof T.Mesh) o.geometry.addEventListener('dispose', () => shared++)
})
water.geometry.addEventListener('dispose', () => own++)
city.dispose()
city.dispose()
assert.equal(shared, 0)
assert.equal(own, 1)
assert(!city.root.parent && !city.root.children.length)
