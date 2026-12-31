import './tiles-test'
import { createCanvas } from '@napi-rs/canvas'
import * as T from 'three'
import assert from 'node:assert/strict'
import { Game } from './src/game'
import { bus, model } from './src/props'
import { makeProp } from './src/items'
import { aisle, hallFloor, hallLocal } from './src/market'
import { durian, Expression } from './src/durian'
import { initialSize, landing, positionCargo, trimCargo } from './src/cargo'
import { Ride } from './src/roll-feel'
import { Grounding } from './src/grounding'
import { joinRide, animateRiders, riderPose } from './src/riders'
import { sandCrab } from './src/sand-crab'
import { isAnimal, isLiving, firstRider, macaque } from './src/neighbours'
import { LoadContact } from './src/load-contact'
import { animalCarrySize } from './src/swarm/rider-size/scale'

Object.assign(globalThis, { document: { createElement: () => createCanvas(16, 16) } })
const shell = durian(),
  ground = new Grounding(),
  contact = new LoadContact(shell),
  g = new Game(),
  expression = new Expression(shell)
const ride = new Ride(),
  cam = new T.PerspectiveCamera()
const dir = new T.Vector3(),
  p = new T.Vector3()
const face = shell.getObjectByName('cheeks')!,
  stem = shell.getObjectByName('stem')!
for (let i = 0; i < 4; i++) {
  contact.turn(0, -Math.PI * 0.25, 1)
  g.yaw = -2.83 + i
  expression.update(g, i, 1 / 60)
  const expect = ((i + 1) * Math.PI) / 2
  shell.updateMatrixWorld(true)
  face.getWorldDirection(dir)
  assert(dir.distanceTo(p.set(0, Math.sin(expect), Math.cos(expect))) < 1e-6, 'face fixed to peel')
  stem.getWorldPosition(dir)
  assert(
    dir.normalize().distanceTo(p.set(0, Math.cos(expect), -Math.sin(expect))) < 1e-6,
    'rotating stem pivot',
  )
}
contact.turn(Math.PI * 0.25, 0, 1)
shell.updateMatrixWorld(true)
assert(
  stem
    .getWorldPosition(dir)
    .normalize()
    .distanceTo(p.set(1, 0, 0)) < 1e-6,
)
contact.turn(-Math.PI * 0.25, 0, 1)
assert(Math.abs(shell.quaternion.w) > 0.999999)
const before = shell.quaternion.clone()
for (let i = 0; i < 90; i++) {
  g.yaw += 0.1
  contact.turn(0, 0, 1)
  expression.update(g, i / 60, 1 / 60)
  assert(before.equals(shell.quaternion))
}

let total = 0,
  min = Infinity,
  touched = 0
function roll(d: number, kinds: number[], hall: boolean) {
  const list: T.Group[] = []
  g.d = d
  g.onDeck = hall
  contact.reset()
  shell.quaternion.identity()
  for (const [i, k] of kinds.entries()) {
    const it = makeProp('load' + i, k, 0, 0, i * 1.7)
    const piece = new T.Group()
    piece.name = it.name
    piece.add(new T.Mesh(k === 19 ? bus('33', 'Bedok') : model(k)))
    piece.userData = { item: it, d, at: 0, original: initialSize(it, d) }
    if (isLiving(k)) joinRide(piece, it.id, k)
    piece.scale.setScalar(piece.userData.original)
    landing(piece, shell, list, it, 0, 0, -1, d, 0.32)
    shell.add(piece)
    list.push(piece)
  }
  const n = 360
  let high = 0
  for (let i = 0; i < n; i++) {
    const dt = i % 2 ? 1 / 60 : 1 / 90
    g.elapsed += dt
    Object.assign(g, aisle(hall ? 33 + (i * 16) / n : 80, 0))
    const terrain = 3.27
    const offset = ground.update(g, d, terrain, false)
    const height = hall ? hallFloor(ground.hallU) : 0
    contact.turn(d * 0.021 * Math.cos(i * 0.036), -0.048 * d, d)
    shell.position.set(g.x, terrain + height + offset + d * 0.511, g.z)
    ride.shape(g, shell, d, 0.041 * Math.cos(i * 0.01) ** 8, cam)
    expression.update(g, g.elapsed, dt)
    animateRiders(list, g.elapsed)
    positionCargo(list, d, false, g)
    if (list.length && i === 251) {
      // A free piece passing below the equator cannot lever the fruit up.
      list[0].userData.flying = true
      list[0].position.set(0, -0.85, 0).applyQuaternion(shell.quaternion.clone().invert())
    }
    contact.place(ground, list, d, dt, false)
    if (list.length) list[0].userData.flying = false
    high = Math.max(high, contact.lift)
    shell.updateMatrixWorld(true)
    let nearest = Infinity
    shell.traverseVisible((mesh) => {
      if (!(mesh instanceof T.Mesh)) return
      const v = mesh.geometry.attributes.position
      for (let j = 0; j < v.count; j++) {
        p.fromBufferAttribute(v, j).applyMatrix4(mesh.matrixWorld)
        const u = hall ? hallLocal(p.x, p.z).u : 0
        const floor = terrain + (hall ? hallFloor(u) + 0.063 + (u > 35 && u < 46 ? 0.031 : 0) : 0.039)
        const gap = (p.y - floor) / d
        if (gap < -1e-5)
          assert.fail(
            JSON.stringify({ i, d, kinds, mesh: mesh.name || mesh.parent?.name, gap, u, floor, y: p.y }),
          )
        nearest = Math.min(gap, nearest)
      }
      total += v.count
    })
    if (nearest < 1e-4) touched++
    min = Math.min(min, nearest)
    for (const piece of list) {
      const { item, original } = piece.userData
      assert(piece.visible)
      if (isAnimal(item.k)) {
        const expected = animalCarrySize(item.s, d)
        assert(expected > 0.08)
        for (const axis of ['x', 'y', 'z'] as const)
          assert(Math.abs(piece.scale[axis] - expected) < 1e-7, `${item.name} scale at ${d} m, frame ${i}`)
      } else assert(piece.scale.x >= original - 1e-7)
    }
  }
  assert(high > 0.08 && high < 0.66, 'lift ' + high)
  contact.place(ground, list, d, 1 / 60, true)
  assert(contact.lift === 0 && contact.radius === 0.5, 'reset on water')
  for (const piece of list) piece.removeFromParent()
}
roll(0.6, [], true)
roll(0.64, [1, 2, 3, 4, 22], true)
roll(2.82, [2, 9, 7, 8, 1, 8], true)
roll(0.68, [130, 131, 132, 133, 134, 135, 136, 137], false)
roll(2.73, [135, 138, 139, 140, 141], false)
roll(3.17, [147, 148, 149, 150, 151, 152, sandCrab], false)
roll(8.53, [153, 151, 150], false)
roll(51, [19, 9, 18, 15, 13, 20, 11], false)
const riders = [9, 10, sandCrab, ...Array.from({ length: macaque - firstRider + 1 }, (_, i) => i + firstRider)]
for (const k of riders) {
  const a = riderPose(k, 0)
  const b = riderPose(k, 5)
  assert.equal(a, riderPose(k, 0))
  const p = a.attributes.position,
    q = b.attributes.position
  assert.equal(p.count, q.count, 'moving vertex count at ' + k)
  let moving = 0
  for (let i = 0; i < p.count; i++) {
    const dist = Math.hypot(p.getX(i) - q.getX(i), p.getY(i) - q.getY(i), p.getZ(i) - q.getZ(i))
    assert(Number.isFinite(dist))
    if (dist > 0.032) moving++
  }
  assert(moving > p.count * 0.05, 'still rider at ' + k + ' ' + moving + '/' + p.count)
  assert.deepEqual(a.attributes.color.array, b.attributes.color.array, 'markings shift at ' + k)
}
roll(7.24, riders, false)
// Everybody who fills a place in Shopping spree or Otter family should
// still be aboard when the last one joins.
const party: T.Group[] = []
for (const [base, limit] of [
  [firstRider, 8],
  [10, 4],
]) {
  const start = party.length
  for (let i = 0; i < limit; i++) {
    const item = makeProp('guest' + party.length, base === 10 ? base : base + (i % 6), 0, 0)
    assert.equal(trimCargo(party, item, 2, true), -1)
    const o = new T.Group()
    o.userData = { item, at: 2 }
    party.push(o)
  }
  const extra = makeProp('late' + base, base, 0, 0)
  assert.equal(trimCargo(party, extra, 3), -2)
  assert.equal(trimCargo(party, extra, 14), start)
}
roll(
  7.24,
  party.map((o) => o.userData.item.k),
  false,
)
assert(touched > 100)
console.log('Checked moving limbs, coat colours and ground support on', riders.length, 'animated riders.')
console.log(
  'Verified rolling face, sideways stem, unchanged cargo and ' +
    total.toLocaleString('en-US') +
    ' vertices over flat ground and both ramp hinges. Contact frames',
  touched,
  'worst normalized gap',
  min,
)
