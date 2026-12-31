import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createCanvas } from '@napi-rs/canvas'
import { Mesh } from 'three'
import { inPoly, type Pt } from '../../../src/geo'
import { LiteRenderer } from '../../../src/lite'
import { Ferry, boatAt, local, world } from '../../../src/swarm/southern-ferry/trip'
import { Crossing } from '../../../src/swarm/southern-ferry/view'

const rings: Pt[][] = JSON.parse(readFileSync('public/swarm/southern-ferry/shore.json', 'utf8'))
// A clear centreline isn't enough: the outer bench clipped Lazarus on the turn.
for (let i = 0; i <= 660; i++) {
  const b = boatAt(10 + i / 30)
  for (const u of [-4.6, 0, 4.6])
    for (const v of [-6, 0, 6]) {
      const p = world(b, u, v)
      assert(!rings.some((r) => inPoly(...p, r)), `Hull over land at ${p}`)
    }
}

for (const hz of [20, 30, 60]) {
  // Start at (65,-242), southbound with an empty 2.2 m shell. All moves
  // below are stick inputs; the only switches are Pause and Cut across.
  const r = new Ferry(rings),
    g = r.g
  const roll = (seconds: number, x = 0, z = 1, boost = true) => {
    for (let i = 0; i < Math.round(seconds * hz); i++) r.step(1 / hz, x, z, boost)
  }
  roll(1.9)
  assert(r.ramp && r.pieces === 1 && g.count >= 6)
  const snapshot = () => [g.streetTime, g.x, g.z, g.vx, g.vz, r.floor(g.x, g.z), r.boat.y]
  const before = snapshot()
  r.paused = true
  roll(10)
  assert.deepEqual(snapshot(), before)
  r.paused = false
  roll(1.1)
  assert(r.aboard && g.d > 2.5)
  roll(9)
  roll(1, 1, 0)
  assert(!r.aboard && r.chasing && g.waterContact)
  assert(Math.abs(r.boat.turn) > 0.1 && g.vz > 0, 'carry velocity into the sea')
  roll(2)
  assert(r.aboard && !r.chasing)
  roll(10)
  assert(Math.hypot(...local(r.boat, g.x, g.z)) < 1 && r.floor(g.x, g.z) === r.boat.y)
  roll(17)
  assert(r.sailed && r.crossed && r.low && r.atBay)
  r.shortcut = true
  roll(10)
  assert.equal(r.pieces, 3)
  assert(r.stamped < 0 && Math.abs(g.x - 72) < 1 && g.z < -30)
  roll(4)
  assert(r.stamped > 52 && !r.washedOut)
  roll(43)
  assert(r.aboard && r.boat.dock === 1 && g.d > 3.7, 'broad load up the island ramp')
  roll(36)
  assert(r.returned && r.homeward && g.z < -235 && !g.won && !g.countdown)

  // Free steer around the basket, up the ramp and onto the ferry.
  // Re-enable the guide after sailing and finish via the spare on the jetty.
  const bypass = new Ferry(rings)
  bypass.guide = false
  for (const [x, z] of [[61, -240], [61, -233], [65, -232], [65, -220]]) {
    for (let i = 0; i < hz * 2; i++) {
      const dx = bypass.g.x - x, dz = z - bypass.g.z, length = Math.hypot(dx, dz)
      if (length < 0.6) break
      const scale = Math.max(1.7, length)
      bypass.step(1 / hz, dx / scale, dz / scale, true)
    }
  }
  assert(bypass.aboard && bypass.needsBasket)
  while (bypass.g.streetTime < 12) bypass.step(1 / hz)
  bypass.guide = true
  while (bypass.g.streetTime < 33) bypass.step(1 / hz, 0, 1, true)
  assert(bypass.sailed && bypass.needsBasket)
  assert.deepEqual(bypass.target, [0, 15])
  while (bypass.g.streetTime < 68) bypass.step(1 / hz, 0, 1, true)
  assert(!bypass.needsBasket && bypass.stamped > 0 && bypass.pieces === 3)

  const late = new Ferry(rings),
    missed = new Ferry(rings),
    dry = new Ferry(rings),
    tide = new Ferry(rings)
  for (let i = 0; i < 100 * hz; i++) {
    const t = i / hz
    if (t < 33) late.step(1 / hz, 0, Number(t >= 7.6), true)
    missed.step(1 / hz, 0, Number(t < 0.35 || t >= 10.5), true)
    if (t === 10) assert(!missed.aboard && missed.available(missed.cat))
    if (t === 68) assert(missed.g.taken.has(missed.cat.id) && missed.aboard)
    if (t === 49) tide.shortcut = true
    if (t === 60) assert(tide.low && tide.g.x > 68 && tide.pieces === 3)
    if (t === 62) assert(!tide.low && tide.washedOut && !tide.shortcut && tide.floor(72, -42) === 0)
    if (t < 69) {
      tide.step(1 / hz, 0, 1, false)
      dry.step(1 / hz, 0, 1, true)
    }
  }
  assert(late.sailed && missed.sailed)
  assert(dry.stamped > r.stamped && tide.stamped > 61)
  console.log(
    hz,
    'Hz: shortcut / beach / flooded recovery (s)',
    ...[r, dry, tide].map((s) => s.stamped.toFixed(2)),
  )
}

Object.assign(globalThis, {
  innerWidth: 320,
  innerHeight: 180,
  devicePixelRatio: 1,
  document: { createElement: () => Object.assign(createCanvas(1, 1), { style: {}, remove() {} }) },
})
for (let i = 0; i < 20; i++) {
  const trip = new Ferry(rings),
    view = new Crossing(trip, new LiteRenderer())
  for (let j = 0; j < 90; j++) trip.step(1 / 30, 0, 1, true)
  view.draw(1 / 30)
  const live = new Set()
  view.scene.traverse((o) => {
    if (!(o instanceof Mesh) || live.has(o.geometry)) return
    const geometry = o.geometry
    live.add(geometry)
    function disposed() {
      live.delete(geometry)
      geometry.removeEventListener('dispose', disposed)
    }
    geometry.addEventListener('dispose', disposed)
  })
  const actors = view.scene.children.length,
    geometries = live.size
  const clock = trip.g.streetTime
  view.dispose()
  trip.step(1, 0, 1, true)
  assert.equal(trip.g.streetTime, clock)
  assert.equal(live.size + view.scene.children.length + view.shell.children.length, 0)
  if (!i || i === 19)
    console.log('Cycle', i + 1, actors, 'roots,', geometries, 'geometries → 0; clock stopped')
}
