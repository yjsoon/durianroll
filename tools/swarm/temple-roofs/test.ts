// node --import tsx tools/swarm/temple-roofs/test.ts
// Shape, contact and phone budget always run. The rolls need integrate.patch.
import assert from 'node:assert/strict'
import * as T from 'three'
import { surfaces } from '../../../src/contact'
import * as districts from '../../../src/districts'
import { Batch } from '../../../src/landmarks'
import { height, outline, roofs, temple } from '../../../src/swarm/temple-roofs'
import { drive, id, name } from './play'

// Phone budget: what this one building may cost.
const budget = { near: 14_000, far: 520, bytes: 1.2e6, buildMs: 250 }

function build(far: boolean) {
  const b = new Batch()
  temple(b, far)
  const root = b.build(name)
  const mesh = root.children[0] as T.Mesh
  mesh.geometry.computeBoundingBox()
  root.updateMatrixWorld()
  return { root, g: mesh.geometry, n: mesh.geometry.attributes.position.count / 3 }
}
const before = performance.now()
const near = build(false)
const buildMs = performance.now() - before
const far = build(true)
const bytes = Object.values(near.g.attributes).reduce((n, a) => n + (a as T.BufferAttribute).array.byteLength, 0)
console.log('near', near.n, 'far', far.n, 'triangles;', bytes, 'bytes; cold build', buildMs.toFixed(0), 'ms')
assert(near.n <= budget.near && bytes <= budget.bytes && buildMs < budget.buildMs)
assert(far.n <= budget.far)
for (const { root } of [near, far]) assert.equal(root.children.length, 1, 'one draw call')
assert(!(near.root.children[0] as T.Mesh<T.BufferGeometry, T.MeshToonMaterial>).material.map, 'no texture')

// Contact is untouched: a 41.48 m circle, 45 m tall. Everything drawn fits in it.
const item = districts.cityItems().find((t) => t.id === id)!
for (let i = 0; i < 48; i++) {
  const a = (i * Math.PI) / 24
  const hits = surfaces(item, item.x + 60 * Math.cos(a), item.z + 60 * Math.sin(a), 3)
  assert.equal(hits.length, 1)
  assert(Math.abs(hits[0].distance - 18.52) < 1e-6 && hits[0].top === 45)
}
for (const { g } of [near, far]) {
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    assert([p.getX(i), p.getY(i), p.getZ(i)].every(Number.isFinite))
    assert(Math.hypot(p.getX(i), p.getZ(i)) < item.r - 3, 'outside the contact circle')
  }
  assert(g.boundingBox!.min.y >= 0 && Math.abs(g.boundingBox!.max.y - 30.8) < 0.05, 'surveyed 30 m height')
}

// Both models share one outline, so the switch does not pop.
for (const axis of ['x', 'y', 'z'] as const)
  for (const end of ['min', 'max'] as const)
    assert(Math.abs(near.g.boundingBox![end][axis] - far.g.boundingBox![end][axis]) < 1, `${axis} ${end} jumps`)

// Look straight down each roof: tiles face the sky, and the corners sweep up.
const down = new T.Vector3(0, -1, 0)
const place = (u: number, v: number) =>
  [-2 + Math.cos(0.497) * u - Math.sin(0.497) * v, Math.sin(0.497) * u + Math.cos(0.497) * v] as const
const top = (root: T.Object3D, u: number, v: number) => {
  const [x, z] = place(u, v)
  return new T.Raycaster(new T.Vector3(x, 80, z), down).intersectObject(root)[0]
}
for (const { root } of [near, far])
  for (const r of roofs) {
    const [w, d] = [r.w / 2, r.d / 2]
    // Off the ridge and hips, just in from an outward-facing eave.
    const out = r.u >= 0 && r.w !== 52 ? 1 : -1
    const mid = top(root, r.u + out * (w - 0.6), r.v + 0.3)
    const corner = top(root, r.u + out * (w - 0.45), r.v + (r.v < 0 ? -1 : 1) * (d - 0.45))
    assert(mid.face!.normal.y > 0.3, 'tiles face up')
    assert(corner.point.y - mid.point.y > r.lift * 0.35, `corner of ${r.w} x ${r.d} is flat`)
  }
assert.equal(roofs.length, 11)

type Site = { height: number; points: number[][] }
const site = (districts as { standIns?: Map<string, Site> }).standIns?.get(name)
if (!site) {
  console.log('Shape, contact and budget pass. NOT RUN: rolls, because integrate.patch is not applied.')
  process.exit(0)
}
assert.equal(site.height, height)
assert.deepEqual(site.points[0], [outline[0][0] + item.x, outline[0][1] + item.z])

for (const hz of [20, 30, 60] as const) {
  const gate = await drive('gate', hz)
  assert(gate.nearest > 41.3 && gate.nearest < 41.9, `stops at the wall: ${gate.nearest}`)
  assert(gate.trace.at(-1)!.x > gate.trace[4].x + 5, 'backs away freely')
  assert(gate.seen.every((n) => n === near.n), 'street model near by')

  const approach = await drive('approach', hz)
  const swap = approach.seen.findIndex((n) => n === near.n)
  assert(swap > 0 && approach.seen.slice(0, swap).every((n) => n === far.n), 'starts on the distant model')
  assert(approach.seen.slice(swap).every((n) => n === near.n), 'swaps once, never both or neither')

  const giant = await drive('giant', hz)
  const taken = giant.pickups.filter((p) => p.id === id)
  assert.equal(taken.length, 1)
  assert(taken[0].d >= 272, 'four times its span')
  assert.equal(giant.seen.at(-1), 0, 'gone from the street')
  assert.equal(giant.sticker, far.n, 'the husk carries the cheap model')
  console.log(hz, 'Hz: stops at', gate.nearest.toFixed(2), 'm; swaps at frame', swap, '; taken at', taken[0].d.toFixed(0), 'm')
}
