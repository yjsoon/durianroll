// Differential checks against the full triangle and building scans. Run
// after the measured lanes so no preprocessing warms up the timed route.
import assert from 'node:assert/strict'
import * as T from 'three'
import { Boom } from '../../../src/boom'
import { Game, type Item } from '../../../src/game'
import { type Pt, mulberry } from '../../../src/geo'
import { registerWalkUp } from '../../../src/frontage'
import { Field } from '../../../src/swarm/corner-sight/field'
import { CameraCells } from '../../../src/swarm/corner-sight/cells'

const random = mulberry(72068)
const field = new Field()
const reference = new Field()
const wall = new T.Mesh(new T.BoxGeometry(20, 8, 1, 41, 33, 1))
wall.position.set(-13154.2, 3, -5240.6)
// Float64 positions use the unaccelerated path. Copy the same vertices
// and draw ranges, including a partial final run, to check cached bounds.
const full = wall.clone()
full.geometry = wall.geometry.clone()
full.geometry.setAttribute('position', new T.BufferAttribute(new Float64Array(wall.geometry.attributes.position.array), 3))
let rays = 0, hits = 0
for (let pass = 0; pass < 6; pass++) {
  const x = wall.position.x + pass * 2 - 5.5
  const z = wall.position.z
  if (pass === 2) {
    for (const mesh of [wall, full]) mesh.geometry.setDrawRange(51, 15285)
  }
  if (pass === 4) {
    wall.geometry.translate(0.5, 0.1, -0.5)
    full.geometry.attributes.position.copyArray(wall.geometry.attributes.position.array)
    full.geometry.attributes.position.needsUpdate = true
    full.geometry.computeBoundingSphere()
  }
  field.gather([wall], 1, x, z, 5, 0.06, 6)
  reference.gather([full], 1, x, z, 5, 0.06, 6)
  assert.equal(field.count, reference.count)
  assert(field.count > 512)
  for (let i = 0; i < 60; i++) {
    const yaw = 2 * Math.PI * random(), c = Math.cos(yaw), s = Math.sin(yaw)
    const d = 0.55 + random() * 2.45, side = 0.4 * d, edge = Math.min(0.14, 0.22 * d)
    const fx = x + random() - 0.5, fz = z + 6 * random() - 3, cy = 0.065 + d * 0.559
    const tilt = 0.027 + random() * 2.22, reach = 4.8, lane = i % 2 ? 3 : 0
    field.select(lane, fx, fz, s, c, reach, side, edge, tilt > Math.PI / 2 ? reach : 0, cy)
    for (const ratio of [1, 0.82, 0.66]) {
      const back = reach * ratio * Math.cos(tilt)
      const y = cy + reach * ratio * Math.sin(tilt)
      for (const sign of [0, 1, -1, 0]) {
        const args: [number, number, number, number, number, number] = [
          fx - s * back + c * edge * sign, y, fz + c * back + s * edge * sign,
          fx + c * side * sign, cy + (!sign && rays % 4 === 3 ? side : 0), fz + s * side * sign,
        ]
        const which = lane + (sign < 0 ? 2 : sign)
        const direct = reference.first(...args)
        assert.equal(field.first(...args, false, which), direct)
        if (direct < 1) hits++
        rays++
      }
    }
  }
}
assert(hits > 500)
console.log(rays, 'shortlisted rays match a full scan, including', hits, 'obstructions')

// Sweep a block boundary, vary the camera height and approach a bus.
// Membership is cached. Position, shoulder smoothing and collection
// flags must stay live between calls, even on the predicted pose.
const g = new Game()
const cells = new CameraCells()
const fast = new Boom(), plain = new Boom()
const box = (x: number, z: number, w: number, h: number): Pt[] =>
  [[x - w, z - h], [x + w, z - h], [x + w, z + h], [x - w, z + h]]
const bus = { id: 'bus', x: 0, z: 0, k: 19, yaw: 0, motion: { fade: 1 } } as Item
const x0 = -322, z0 = 66
g.actors = [bus]
g.special = [{ id: 'tower', x: x0 - 4, z: z0, r: 2, height: 12, points: box(x0 - 4, z0, 1, 1.5) } as Item]
for (let i = 0; i < 150; i++) {
  const x = x0 + 7 + (i % 15) * 12, z = z0 - 243 + Math.floor(i / 15) * 48
  g.sky.push([x, z, 8, 42, 8, 8, 42, 0])
  const key = Math.floor(x / 256) * 1e5 + Math.floor(z / 256)
  const block = g.blocks.get(key) ?? []
  block.push(i)
  g.blocks.set(key, block)
  const ring = box(x, z, 4, 21)
  registerWalkUp(ring)
  g.footprints.set(i, ring)
}
g.taken.indexBuildings(g.sky.length)
let shifted = 0, shortened = 0
for (let frame = 0; frame < 820; frame++) {
  g.x = x0 + Math.sin(frame * 0.04) * 14
  g.z = z0 + Math.cos(frame * 0.022) * 6
  g.yaw = Math.sin(frame * 0.07) * 3
  g.d = 0.62 + random() * 1.31
  const radius = g.d * 3.8, tilt = -0.12 + random() * 0.48
  const portrait = frame % 2, dt = frame % 3 ? 1 / 60 : 0
  bus.x = g.x
  bus.z = g.z + radius + 0.8
  if (frame % 79 === 0) g.actors = g.actors.length ? [] : [bus]
  if (frame % 41 === 0) g.taken.add('b75').add('tower').add('bus')
  if (frame % 41 === 20) g.taken.clear()
  const args = [g, g.d, radius, tilt, 0, 0, portrait, dt] as const
  const result = fast.measure(...args, cells)
  assert.deepEqual(result, plain.measure(...args))
  assert.equal(fast.shoulder, plain.shoulder)
  assert.equal(fast.clearance, plain.clearance)
  if (fast.shoulder) shifted++
  if (result.radius < radius) shortened++
}
assert(shifted > 10 && shortened > 10)
console.log('820 outlines match direct calls, including', shifted, 'shoulder and', shortened, 'shortened poses')
