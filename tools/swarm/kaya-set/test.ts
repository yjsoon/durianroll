// node --import tsx tools/swarm/kaya-set/test.ts (after applying integrate.patch)
import assert from 'node:assert/strict'
import { createCanvas } from '@napi-rs/canvas'
import * as T from 'three'
import { mat } from '../../../src/art'
import { LiteRenderer } from '../../../src/lite'
import { model, smallModel, specs } from '../../../src/props'
import { farPlate, kayaSet } from '../../../src/swarm/kaya-set'
import { play } from '../../play-route/route'

// Triangle ceilings [near, far]. The four near models on the base commit
// totalled 2,518; this set must stay inside that allowance.
const budget: Record<number, [string, number, number]> = {
  2: ['Kopi peng', 540, 125],
  3: ['Curry puff', 480, 112],
  25: ['Kaya toast', 830, 172],
  58: ['Golden kopi', 640, 144],
}
const count = (g: T.BufferGeometry) => g.index!.count / 3
const box = (g: T.BufferGeometry) => (g.computeBoundingBox(), g.boundingBox!)
let total = 0
for (const [key, [name, near, far]] of Object.entries(budget)) {
  const k = +key
  assert.equal(specs[k][0], name)
  const full = model(k), small = smallModel(k)
  assert.equal(count(full), count(kayaSet(k)!), 'integrate.patch is not applied')
  assert.equal(count(small), count(kayaSet(k, true)!), 'integrate.patch is not applied')
  assert.equal(model(k), full, 'every table, stall and pickup shares one geometry')
  assert.equal(smallModel(k), small)
  assert(count(full) <= near && count(small) <= far, `${name}: ${count(full)} / ${count(small)}`)
  total += count(full)
  for (const g of [full, small]) {
    const { position: p, normal: n } = g.attributes
    for (let i = 0; i < p.count; i++) {
      assert(Math.hypot(p.getX(i), p.getZ(i)) < 0.54, name + ' outgrew its pickup radius')
      assert(Math.abs(Math.hypot(n.getX(i), n.getY(i), n.getZ(i)) - 1) < 0.01, name + ' has a flat triangle')
    }
    assert(Math.abs(box(g).min.y) < 0.012 && box(g).max.y <= 1.01, name + ' should rest on the floor')
  }
  // The swap to the far model must not visibly change the outline.
  for (const side of ['min', 'max'] as const)
    for (const axis of ['x', 'y', 'z'] as const)
      assert(Math.abs(box(full)[side][axis] - box(small)[side][axis]) < 0.05, `${name} pops on ${side} ${axis}`)
}
assert(total <= 2518, `near models: ${total}`)

// Real vessels have open handles: a level ray passes between cup and grip.
for (const [k, gap, grip, y] of [[2, 0.345, 0.43, 0.42], [58, 0.38, 0.473, 0.385]])
  for (const make of [model, smallModel]) {
    const hits = (x: number) =>
      new T.Raycaster(new T.Vector3(x, y, 2), new T.Vector3(0, 0, -1)).intersectObject(new T.Mesh(make(k), mat)).length
    assert.equal(hits(gap), 0, specs[k][0] + ' handle is filled in')
    if (make === model) assert(hits(grip) > 0, specs[k][0] + ' handle is missing')
  }

// Every distant plate keeps the rim colour of its near dish.
for (const k of [22, 42, 43]) assert(farPlate(k) && count(smallModel(k)) <= 155)

// Draw the toast 56 pixels wide, its size on a phone during the first roll,
// and count the fillings from eight sides at the chase camera's pitch.
Object.assign(globalThis, {
  innerWidth: 60,
  innerHeight: 60,
  document: { createElement: () => Object.assign(createCanvas(8, 8), { style: {} }) },
})
const lite = new LiteRenderer()
lite.setSize(60, 60)
lite.backdrop = 0xffff00ff
const camera = new T.PerspectiveCamera(20, 1, 0.1, 20)
const scene = new T.Scene()
scene.fog = new T.Fog(0, 18, 19)
const toast = new T.Mesh(model(25), mat)
scene.add(toast)
camera.position.set(0, 1.55, 2.6)
camera.lookAt(0, 0.18, 0)
const least = { kaya: 999, butter: 999, crust: 999 }
for (let i = 0; i < 8; i++) {
  toast.rotation.y = (i * Math.PI) / 4
  lite.render(scene, camera)
  const seen = { kaya: 0, butter: 0, crust: 0 }
  const data = new Uint8Array(lite.buf.buffer)
  for (let p = 0; p < data.length; p += 4) {
    const [r, g, b] = data.subarray(p, p + 3)
    if (g > r * 1.08 && g > b * 2) seen.kaya++
    else if (r > 150 && g > r * 0.83 && b < g * 0.62) seen.butter++
    else if (r > g * 1.4 && r > b * 2) seen.crust++
  }
  for (const key of ['kaya', 'butter', 'crust'] as const) least[key] = Math.min(least[key], seen[key])
}
console.log('Fewest visible pixels from eight sides at 60 px:', least)
// The base commit's toast showed 34 kaya, 38 butter and 227 crust pixels.
assert(least.kaya >= 75 && least.butter >= 120 && least.crust >= 320, 'layers are not legible at play size')

// Finally collect all four from the ordinary market start, using only a stick.
const { route } = await import('./play')
for (const hz of [20, 30, 60] as const) {
  const run = await play(route([640, 360], hz))
  const kinds = new Set(run.pickups.map((p) => p.kind))
  for (const k of Object.keys(budget)) assert(kinds.has(+k), `${hz} Hz missed ${specs[+k][0]}`)
  assert.equal(new Set(run.pickups.map((p) => p.id)).size, run.pickups.length)
  assert.deepEqual(run.stalls, [])
  console.log(hz, 'Hz:', run.pickups.length, 'pickups, all four in the set, no stalls')
}
console.log('Near triangles', total, 'of 2518. Kaya set passed')
