import assert from 'node:assert/strict'
import { createCanvas } from '@napi-rs/canvas'
import { LiteRenderer } from '../../../src/lite'
import { Boardwalk } from '../../../src/swarm/seletar/scene'
import { Trail } from '../../../src/swarm/seletar/trail'

Object.assign(globalThis, {
  devicePixelRatio: 1,
  document: { createElement: () => Object.assign(createCanvas(8, 8), { style: {}, remove() {} }) },
})
for (const giant of [false, true]) {
  const g = new Trail(giant)
  Object.assign(globalThis, { innerWidth: 393, innerHeight: 852 })
  const view = new Boardwalk(g, new LiteRenderer())
  function roll(seconds: number, forward = 0) {
    for (let i = 0; i < Math.round(seconds * 90); i++) view.step(1 / 90, 0, forward, true)
  }
  roll(3.2, 1)
  assert(g.atGate)
  roll(2.5)
  assert.equal(g.spots.size, 1, 'the default phone camera should spot the first plane')
  view.dispose()
  assert(!g.visiblePass)
}
for (const hz of [20, 30, 60]) {
  Object.assign(globalThis, { innerWidth: 912, innerHeight: 464 })
  const g = new Trail(false)
  const v = new Boardwalk(g, new LiteRenderer())
  let blocked = 0
  v.tilt = 0.65
  const n = Math.ceil(90 / hz)
  for (let i = 0; i < 40 * hz; i++) {
    if (i === 7 * hz) v.tilt = 0
    for (let k = 0; k < n; k++) {
      v.step(1 / (n * hz), 0, i < 3 * hz ? 1 : 0, true)
      if (!g.inFrame) blocked++
    }
    if (i === 6 * hz) assert(g.atGate && g.facing && !g.spots.size)
  }
  assert(blocked > 0)
  assert.deepEqual([...g.spots], [0], 'same pad, sight line restored')
  v.dispose()
}
// Two short glimpses separated by an obstruction cannot add up to a sighting.
const g = new Trail()
let seconds = 0
g.visiblePass = () => Math.floor(seconds * 10) % 2 === 1
for (let i = 0; i < 7 * 90; i++) {
  seconds = i / 90
  g.step(1 / 90, 0, i < 270 ? 1 : 0, true)
}
assert(Math.abs(g.x) < 2 && g.z <= 2 && g.spots.size === 0)
console.log(
  'Seletar flight spotting checks passed for phone and landscape, interrupted views and a return pass.',
)
