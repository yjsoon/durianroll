import assert from 'node:assert/strict'
import { dress, wardrobe, walkerPose } from '../../../src/crowd'
import { Game } from '../../../src/game'
import { aisle, hallLocal } from '../../../src/market'
import { advance } from '../../../src/motion'
import { counterOrder, counterYaw, orderFrame, orderPose } from '../../../src/swarm/shop-chope'

const player = { ...aisle(-4, 0), d: 0.6 }
const game = new Game()
const patrons = game.stock.filter(it => it.id.startsWith('patron'))
const observed = []
for (const item of patrons) {
  const motion = item.motion!
  const original = { ...item, motion: { ...motion } }
  const { line, length } = motion.path
  const a = hallLocal(line[0], line[1]), b = hallLocal(line[2], line[3])
  const counter = [a, b].find(p => p.v < -2 && p.u >= 3 && p.u <= 33)
  const time = counter === a ? (2 * length - motion.offset) / motion.speed : (length - motion.offset) / motion.speed
  if (!counter) {
    advance(item, 10, 0, player)
    advance(original, 10, 0, player)
    assert.deepEqual(item, original, 'through traffic should stay unchanged')
    continue
  }
  advance(item, time, 0, player)
  advance(original, time, 0, player)
  assert.deepEqual([item.x, item.z], [original.x, original.z], 'stop on the original turn, not a new waypoint')
  const at = [item.x, item.z]
  for (const after of [0.25, 1, 2]) {
    advance(item, time + after, 0, player)
    assert.ok(motion.velocity < 1e-10, 'the customer should wait long enough to give an order')
    assert.deepEqual([item.x, item.z], at, 'a waiting customer should have planted feet')
  }
  const order = counterOrder(motion)!
  // A patron must keep the same clothes and prop when stopping to order.
  const choice = wardrobe(item.id)
  const basePose = orderPose(motion.walk!, orderFrame(order, false))
  const still = dress(basePose, motion.walk!, choice)
  const walking = walkerPose(motion.walk!, 0, false, choice)
  assert.equal(still, dress(basePose, motion.walk!, choice), 'reuse dressed order geometry')
  assert.deepEqual(still.attributes.color.array, walking.attributes.color.array, item.id + ' changed clothes')
  assert.ok(basePose.userData.fit.hand.every(Number.isFinite), 'workday hand anchor')
  assert.ok(basePose.userData.fit.hand.some((v: number) => v !== 0), 'bag anchor cannot be at the origin')
  const probe = aisle(counter.u, -3.8)
  const yaw = counterYaw(item.yaw, order)
  const bearing = Math.atan2(item.z - probe.z, probe.x - item.x)
  assert.ok(Math.cos(yaw - bearing) > 0.61, 'gesture should face the counters rather than the through lane')
  assert.equal(orderFrame(order, true), 0)
  assert.notEqual(orderFrame(order, false), 0)
  advance(item, time + 6, 0, player)
  assert.ok(motion.velocity > 0 && Math.hypot(item.x - at[0], item.z - at[1]) > 1)
  assert.deepEqual([item.k, item.s, item.r, item.indoor], [original.k, original.s, original.r, original.indoor])
  // Compare against the same baseline route at equal travel time, on the
  // way back across, at the other turn and on approach the next lap.
  const wait = [3.12, 3.58, 3.38, 2.86][observed.length]
  for (const phase of [1.4, length / motion.speed, (2 * length - 0.2) / motion.speed]) {
    advance(item, time + wait + phase, 0, player)
    advance(original, time + phase, 0, player)
    assert.ok(Math.hypot(item.x - original.x, item.z - original.z) < 1e-9)
  }
  advance(item, time + wait + 2 * length / motion.speed + 1.5, 0, player)
  assert.ok(motion.velocity < 1e-10)
  game.x = item.x
  game.z = item.z
  game.d = 4 * item.s - 0.01
  game.contact(item)
  assert.equal(game.taken.has(item.id), false)
  game.d = 4 * item.s
  game.contact(item)
  assert.equal(game.taken.has(item.id), true)
  observed.push(Math.round(counter.u))
}
assert.deepEqual(observed, [4, 16, 26, 32])

const buffers = new Set<ArrayBufferLike>()
for (const style of [0, 3, 5]) {
  const rest = orderPose(style, 0)
  const signal = orderPose(style, 6)
  // Foot and leg coordinates precede the first sleeve in the existing mesh.
  assert.deepEqual(signal.attributes.position.array.slice(0, 120), rest.attributes.position.array.slice(0, 120))
  assert.notDeepEqual(signal.attributes.position.array, rest.attributes.position.array)
  assert.equal(signal.index!.count, rest.index!.count, 'no extra triangles for a gesture')
  for (let frame = 0; frame < 16; frame++) {
    const g = orderPose(style, frame)
    buffers.add(g.index!.array.buffer)
    for (const a of Object.values(g.attributes)) buffers.add(a.array.buffer)
  }
}
const bytes = [...buffers].reduce((sum, b) => sum + b.byteLength, 0)
assert.ok(bytes <= 2 * 1024 * 1024, `over the geometry budget: ${bytes} bytes`)
console.log(`Four counter approaches order and leave; six through routes stay unchanged. Pickup thresholds unchanged. ${bytes} B max pose buffers.`)
