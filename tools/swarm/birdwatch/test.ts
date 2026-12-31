// Run from the repository root with integrate.patch applied:
// node --import tsx tools/swarm/birdwatch/test.ts
import assert from 'node:assert/strict'
import * as T from 'three'
import { Actors } from '../../../src/actors'
import { distantAnimal } from '../../../src/crowd'
import { Game } from '../../../src/game'
import { patrol } from '../../../src/motion'
import { mynah, pigeon } from '../../../src/neighbours'
import { bird } from '../../../src/wildlife'
import { play } from '../../play-route/route'

const { PI } = Math
const triangles = (g: T.BufferGeometry) => g.index!.count / 3
const bytes = (g: T.BufferGeometry) =>
  Object.values(g.attributes).reduce((n, a) => n + a.array.byteLength, 0) + g.index!.array.byteLength
function box(g: T.BufferGeometry) {
  g.computeBoundingBox()
  return g.boundingBox!
}

// The meshes this replaces used up to 3,010 near triangles and 116 KB a pose.
const budget = { near: 1700, far: 112, pose: 60_000 }
for (const k of [pigeon, mynah]) {
  const name = k === mynah ? 'myna' : 'pigeon'
  const walk = Array.from({ length: 12 }, (_, i) => bird(k, (i * PI) / 6))
  assert(triangles(walk[0]) <= budget.near, 'apply integrate.patch first')
  const fly = Array.from({ length: 12 }, (_, i) => bird(k, (i * PI) / 6, true))
  const peck = [0.25, 0.5, 0.75, 1].map((p) => bird(k, 0, false, p))
  const reach = [-1, -0.5, 0, 0.5, 1].map((r) => bird(k, r * 1.48, true, 0, 0.54 + 0.46 * r))
  for (const g of [...walk, ...fly, ...peck, ...reach]) {
    assert.deepEqual(g.index!.array, walk[0].index!.array, 'faces change between poses')
    assert.deepEqual(g.attributes.color.array, walk[0].attributes.color.array, 'markings crawl')
    assert(g.attributes.position.array.every(Number.isFinite) && g.attributes.normal.array.every(Number.isFinite))
    assert(box(g).min.y >= -0.002, name + ' foot or bill through the pavement')
    assert(bytes(g) <= budget.pose)
    // The portable renderer drops back faces, so every solid must wind outward.
    assert(g.userData.closed)
    const p = g.attributes.position, i = g.index!, a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3()
    let volume = 0
    for (let j = 0; j < i.count; j += 3)
      volume += a.fromBufferAttribute(p, i.getX(j)).dot(b.fromBufferAttribute(p, i.getX(j + 1)).cross(c.fromBufferAttribute(p, i.getX(j + 2)))) / 6
    assert(volume > 0.015, name + ' turned inside out')
  }
  for (const g of walk) {
    const { min, max } = box(g)
    // About one body length, no wider than half of it, on planted feet.
    assert(max.x - min.x > 0.9 && max.x - min.x < 1.1 && max.z - min.z < 0.5 && min.y < 0.02)
  }
  assert(Math.min(...peck[3].attributes.position.array.filter((y, i, p) => i % 3 === 1 && p[i - 1] > 0.3)) < 0.02, 'bill never reaches a crumb')
  const spans = fly.map((g) => box(g).max.z - box(g).min.z)
  assert(Math.max(...spans) > 1.4 && Math.min(...spans) < 0.6, 'wings should open and close')

  const far = distantAnimal(k)
  assert(triangles(far) <= budget.far && far.userData.closed)
  assert(far.attributes.position.count < walk[0].attributes.position.count * 0.3)
  // Switching LOD must not visibly change the bird's size on the ground.
  const a = box(far), b = box(walk[0])
  for (const axis of ['x', 'y'] as const) assert(Math.abs(a.max[axis] - b.max[axis]) < 0.08 && Math.abs(a.min[axis] - b.min[axis]) < 0.08)

  // Exercise the real actor batches on both sides of the 12 m switch.
  for (const [distance, wanted] of [[11.9, triangles(walk[0])], [12.1, triangles(far)]]) {
    const g = new Game(), actors = new Actors()
    g.x = g.z = 1000
    g.onDeck = false
    const t = patrol('bird', { x: 1000 + distance, z: 1000 }, { x: 1000 + distance, z: 1004 }, 0, 1, 0, false)
    Object.assign(t, { k, s: 0.3, x: 1000 + distance, z: 1000 })
    g.actors = [t]
    actors.update(g, new T.Vector3(997, 2, 1000), 0)
    const drawn = [...actors.active].filter((m) => m.count)
    assert.deepEqual(drawn.map((m) => triangles(m.geometry)), [wanted], `${name} at ${distance} m`)
  }
  const start = performance.now()
  for (let i = 0; i < 100; i++) bird(k, i)
  console.log(name, { near: triangles(walk[0]), far: triangles(far), poseKB: +(bytes(walk[0]) / 1000).toFixed(1),
    bakeMs: +((performance.now() - start) / 100).toFixed(3) })
}

// The usual Birdwatching outing at every supported frame rate.
for (const hz of [20, 30, 60] as const) {
  const run = await play({ start: 'birds', hz, seconds: 14, controls: () => ({ forward: 1 }), done: ({ game }) => !!game.walk!.done })
  const caught = run.pickups.filter((p) => p.kind === pigeon || p.kind === mynah)
  assert(run.completed && run.stalls.length === 0)
  assert(caught.some((p) => p.kind === pigeon) && caught.some((p) => p.kind === mynah))
  assert(caught.every((p) => p.d >= 4 * p.span))
  console.log(hz, 'Hz walk done in', run.completed.toFixed(2), 's,', caught.length, 'birds', { updateMs: run.updateMs, viewMs: run.viewMs, scene: run.trace.at(-1)!.scene })
}
console.log('Birdwatch passed')
