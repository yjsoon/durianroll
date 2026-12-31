import assert from 'node:assert/strict'
import { createCanvas } from '@napi-rs/canvas'
import { writeFileSync } from 'node:fs'
import * as T from 'three'
import { isTrip, tripLink } from '../../../src/day-trips'
import { LiteRenderer } from '../../../src/lite'
import { Trail, birds, height, flight } from '../../../src/swarm/mandai-wings/trail'
import { Aviary } from '../../../src/swarm/mandai-wings/view'

assert(isTrip('mandai-wings'), 'Mandai is available in Day trips')
assert.equal(
  new URL(tripLink('mandai-wings', 'https://game.invalid/?watch=mbs&save=street')).search,
  '?trip=mandai-wings&save=street',
)

Object.assign(globalThis, {
  devicePixelRatio: 1,
  document: { createElement: () => Object.assign(createCanvas(8, 8), { style: {}, remove() {} }) },
})

function roll(hz: number, portrait = false, stamped = false) {
  Object.assign(globalThis, { innerWidth: portrait ? 390 : 864, innerHeight: portrait ? 844 : 486 })
  const g = new Trail(stamped),
    renderer = new LiteRenderer(),
    view = new Aviary(g, renderer)
  const n = Math.ceil(90 / hz)
  let peak = 0
  let previousPitch: number | undefined
  function input(side = 0, forward = 0, boost = false) {
    for (let i = 0; i < n; i++) view.step(1 / (hz * n), side, forward, boost)
    view.update(1 / hz)
    const pitch = view.camera.rotation.x
    if (previousPitch !== undefined)
      assert(Math.abs(pitch - previousPitch) < 1.4 / hz, 'camera snapped at gust entry or landing')
    previousPitch = pitch
    peak = Math.max(peak, g.roof)
    assert(g.streetTime < 240, `stalled at ${g.x},${g.z}`)
  }
  function to(x: number, z: number) {
    for (let i = 0; Math.hypot(x - g.x, z - g.z) > 0.12; i++) {
      const dx = x - g.x,
        dz = g.z - z,
        gap = Math.hypot(dx, dz)
      const angle = Math.atan2(dx, dz) - g.yaw,
        stick = Math.min(1, gap * 1.6)
      assert(i < hz * 15, `missed ${x},${z} at ${g.x},${g.z}`)
      input(stick * Math.sin(angle), stick * Math.cos(angle), gap > 2)
    }
  }
  function watch(i: number) {
    const b = birds[i]
    // The same yaw as tapping the heading cue. Wait a full circuit if needed.
    g.yaw = Math.atan2(b.x - g.x, g.z - b.z)
    for (let f = 0; f < (b.period + 1) * hz && !g.seen.has(i); f++) input()
    assert(g.seen.has(i), `${b.name} out of sight from ${g.x},${g.z}`)
  }
  function proof(name: string) {
    if (!process.argv[2] || hz !== 30) return
    renderer.render(view.scene, view.camera)
    writeFileSync(`${process.argv[2]}/${name}.png`, (renderer.domElement as any).toBuffer('image/png'))
  }
  return { g, view, input, to, watch, proof, peak: () => peak }
}

if (process.argv[2]) {
  const card = roll(30)
  for (let i = 0; i < 51; i++) card.input(0, 1)
  card.proof('ibis')
  card.view.dispose()
}

for (const hz of [20, 30, 60]) {
  const low = roll(hz, true),
    g = low.g
  low.to(0, 5.6)
  assert(g.count > 0 && g.d > 0.6 && !g.stamped)
  low.watch(0)
  low.to(0, -6)
  assert.equal(g.roof, 0)
  assert(g.fruit.filter((t) => t.lift === height).every((t) => !g.taken.has(t.id)))
  low.to(0, -8)
  assert(g.sightline(1).perch, 'look towards the perch at the low observation point')
  low.watch(1)
  assert(!g.stamped)
  low.to(0, -19)
  low.watch(2)
  assert(g.stamped)
  assert(g.sightline(-1).z < -22, 'pass the divider before turning onto the high path')
  assert.deepEqual([...g.seen], [0, 1, 2])
  low.proof('falls')
  low.to(-5.5, -19)
  low.to(-5.5, 6)
  low.to(0, 6)
  assert.equal(low.peak(), 0)
  assert(g.count >= 20)
  low.to(0, -6)
  assert.equal(g.roof, 0, 'the loaded durian must still pass under the bridge')
  low.proof('loaded')
  low.view.dispose()

  const high = roll(hz),
    h = high.g
  high.to(6, 8)
  high.to(6, -6)
  high.to(0, -6)
  high.proof('spur')
  assert.equal(h.roof, height)
  assert(h.fruit.some((t) => t.lift === height && h.taken.has(t.id)))
  assert(h.sightline(1).perch, 'view the hornbill from the bridge')
  high.watch(1)
  high.to(6, -6)
  high.to(7.2, -6)
  high.to(7.2, -9)
  assert.equal(h.wind, 0)
  assert(h.missedUntil > h.streetTime)
  high.proof('miss')
  high.to(6, -6)
  h.yaw = 0
  while (h.z > -10.8) high.input(0, 1)
  assert.equal(h.wind, -1)
  high.proof('gust')
  const peakPitch = high.view.camera.rotation.x
  high.view.update(0)
  assert.equal(high.view.camera.rotation.x, peakPitch, 'paused draw keeps the camera angle')
  h.steady = true
  high.view.update(0)
  assert(Math.abs(high.view.camera.rotation.x - peakPitch - 0.21) < 0.001, 'steady skips the gust tilt')
  h.steady = false
  high.view.update(0)
  high.to(6, -23.6)
  assert.equal(h.glides, 1)
  assert(high.peak() > 6.19 && !h.upper)
  high.to(1, -23.6)
  high.watch(2)
  high.to(1, 5)
  high.watch(0)
  assert.deepEqual([...h.seen], [1, 2, 0])
  assert(h.stamped)
  high.view.dispose()

  const back = roll(hz, false, true)
  back.to(6, 7)
  back.to(6, -16)
  back.g.yaw = Math.PI
  back.to(6, -6)
  assert(!back.g.reverseWon, 'straight through misses the offset hoop')
  back.to(6, -16)
  while (!back.g.wind) back.input(0, 1)
  assert.equal(back.g.wind, 1)
  while (back.g.z < -11.8) back.input(Math.min(1, (back.g.x - 5.15) * 2), 1)
  back.proof('return')
  back.to(5.15, -6)
  assert(back.g.reverseWon)
  back.view.dispose()
  console.log(hz, 'Hz: both orders, missed gust, recovery and reverse hoop;', g.count, 'low pickups')
}

// Boundary fixtures, separate from all driven routes. The blind lies
// directly between a nearby player and the ibis on its perch.
const fixture = roll(30, true),
  { g, view } = fixture
g.x = -4.9
g.z = -2
assert(g.sightline(0).x < -4 && g.sightline(0).z > 2, 'go around the blind')
g.yaw = Math.atan2(birds[0].x - g.x, g.z - birds[0].z)
view.update(0)
assert(!view.visible(0))
g.x = 0
g.z = 5.5
g.yaw = Math.PI
for (let k = 0; k < 120; k++) fixture.input(0, 0.0001)
assert(!g.seen.size)
g.yaw = Math.atan2(-1.82, 3.5) + 0.21
for (let k = 0; k < 210; k++) fixture.input()
assert(g.seen.has(0), 'portrait: bird returns with 12 degrees of aim error')
view.dispose()

for (let run = 0; run < 20; run++) {
  const { g, view, input } = roll(20)
  const disposed = new Set<T.BufferGeometry>(),
    shapes = new Set<T.BufferGeometry>()
  view.scene.traverse((o) => {
    if (o instanceof T.Mesh) shapes.add(o.geometry)
  })
  for (const geo of shapes) geo.addEventListener('dispose', () => disposed.add(geo))
  const flock = birds.map((b) => view.scene.getObjectByName(b.name))
  for (let j = 0; j < 240; j++) input(0, j < 60 ? 1 : 0)
  assert.equal(view.scene.children.filter((o) => birds.some((b) => b.name === o.name)).length, 3)
  assert(flock.every((o, i) => o && o === view.scene.getObjectByName(birds[i].name)))
  assert(g.streetTime > 11 && g.count > 0)
  view.dispose()
  assert.equal(view.scene.children.length, 0)
  assert.equal(disposed.size, shapes.size)
}
for (let t = 0; t < 11; t += 0.01) {
  const p = flight(1, t)
  if (p.x >= 4) assert(p.y > height + 1.1, 'hornbill clips the canopy rail')
}
console.log('20 fresh scenes released; portrait return and occlusion passed')
