import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import type { Canvas } from '@napi-rs/canvas'
import * as T from 'three'
import { Buoyancy, surfaceHeight } from '../../../src/buoyancy'
import { Game } from '../../../src/game'
import { LiteRenderer } from '../../../src/lite'
import { RiverSpray, maxBeads } from '../../../src/swarm/river-spray'
import { Shore } from '../../../src/water'
import { play, type Route } from '../../play-route/route'
import { bay, river, swims } from './swims'

type Kind = keyof RiverSpray['flicks']
const total = (s: RiverSpray) => Object.values(s.flicks).reduce((a, b) => a + b)

// The same live frame, drawn with and without the flick. Hidden behind the
// durian or lost under foam counts as no change.
function pixels(renderer: LiteRenderer, scene: T.Scene, camera: T.PerspectiveCamera, s: RiverSpray) {
  // Once integrated, the view has a layer of its own.
  for (const o of scene.children) if (o.name === 'River spray') o.visible = false
  const shot = (visible: boolean) => {
    s.mesh.visible = visible
    LiteRenderer.prototype.render.call(renderer, scene, camera)
    return Uint8Array.from((renderer.domElement as unknown as Canvas).data())
  }
  const a = shot(false),
    b = shot(true)
  let n = 0
  for (let i = 0; i < a.length; i += 4)
    if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 60) n++
  return n
}

// Main game: the real map, View, wake and controls. The layer goes into the
// real scene after each draw, so this runs with or without the patch.
async function swim(route: Route, steady = false, look = -1) {
  const events: { kind: Kind; at: number }[] = []
  let s!: RiverSpray,
    seen = 0,
    splashes = 0,
    wet = 0,
    lastSplash = 0
  const run = await play({
    ...route,
    enter({ game, view }) {
      game.steady = steady
      s = new RiverSpray(view.scene, true)
    },
    done({ game, view, frame, time }) {
      const before = { ...s.flicks }
      const state = JSON.stringify([game.x, game.z, game.vx, game.vz, game.d, game.lastSplash, game.lastHit])
      s.update(game, view.d, surfaceHeight(view.d))
      assert.equal(JSON.stringify([game.x, game.z, game.vx, game.vz, game.d, game.lastSplash, game.lastHit]), state)
      for (const k of Object.keys(before) as Kind[]) if (s.flicks[k] > before[k]) events.push({ kind: k, at: time })
      if (game.lastSplash > lastSplash) splashes++
      lastSplash = game.lastSplash
      wet += +game.waterContact
      if (frame === look) seen = pixels(view.renderer as LiteRenderer, view.scene, view.camera, s)
      return false
    },
  })
  return { events, seen, splashes, wet, end: run.trace.at(-1)! }
}
const seen: Record<string, number> = {}
for (const kind of ['turn', 'brake'] as const) {
  const route = bay[kind]
  const { events, seen: n, splashes, wet, end } = await swim(route, false, route.flick + 6)
  assert(wet > 70, 'Swam throughout')
  assert.deepEqual(events[0], { kind, at: route.flick / route.hz }, 'The first frame of the manoeuvre')
  assert(events.every((e) => e.kind === kind) && events.length <= 2, 'One flick, not a stream')
  assert.equal(splashes, 0, 'No big splash alongside')
  assert(n > 60, `${kind}: only ${n} pixels at 640 × 360`)
  seen[kind] = n
  const still = await swim(route, true, route.flick + 6)
  assert.equal(still.events.length + still.seen, 0, 'Steady mode has no flicks')
  assert.deepEqual([still.end.x, still.end.z, still.end.d], [end.x, end.z, end.d])
}
const quiet: Record<string, Route['controls']> = {
  straight: () => ({ forward: 1, boost: true }),
  coast: ({ time }) => (time < 2 ? { forward: 1 } : {}),
  look: ({ time }) => ({ forward: 1, turn: time > 1 ? 0.6 : 0 }),
}
for (const [name, controls] of Object.entries(quiet))
  assert.equal((await swim({ ...bay.brake, controls })).events.length, 0, `${name} stays calm`)

// River Run: a real bumboat and the wave it leaves.
for (const kind of ['boat', 'wave'] as const) {
  for (const steady of [false, true]) {
    let s: RiverSpray | undefined,
      first = 0,
      n = 0,
      spray = 0
    const start = swims[kind].flick - 1
    const g = river(swims[kind], { steady, paint: () => false }, ({ frame, g, view }) => {
      s ??= new RiverSpray(view.scene, true)
      s.update(g, g.d, surfaceHeight(g.d), g.heave)
      if (s.flicks[kind] && !first) first = frame
      if (frame === start + 7) n = pixels(view.renderer as LiteRenderer, view.scene, view.camera, s)
      if (g.lastSplash >= start / 30) spray++
    })
    assert.equal(spray, 0, 'No original splash at this contact')
    if (steady) assert.equal(total(s!) + n, 0)
    else {
      assert.equal(first, swims[kind].flick)
      assert(n > 60, `${kind}: only ${n} pixels`)
      if (kind === 'boat') assert.equal(g.lastImpact!.id, 'river-run/Bumboat')
      seen[kind] = n
    }
  }
}
console.log('Pixels changed at 640 × 360, 0.2 s after the trigger', seen)

// Fixture: open water, exact velocities.
function pond(lite = false) {
  const g = new Game()
  Object.assign(g, { onDeck: false, x: 0, z: 0, d: 2, vx: 0, vz: 0, waterContact: true })
  g.buoyancy = new Buoyancy(new Shore({ land: [], water: [] }))
  const s = new RiverSpray(new T.Scene(), lite)
  const tick = (dt: number, vx = g.vx, vz = g.vz, wave?: number) => {
    g.streetTime += dt
    g.elapsed += dt
    g.vx = vx
    g.vz = vz
    g.x += vx * dt
    g.z += vz * dt
    s.update(g, g.d, surfaceHeight(g.d), wave)
  }
  return { g, s, tick }
}
const centre = (s: RiverSpray) => {
  let x = 0
  for (let i = 0; i < s.mesh.count; i++) x += s.mesh.instanceMatrix.array[i * 16 + 12] / s.mesh.count
  return x
}
// Heading north, so +x is starboard. Water leaves the outside of the turn.
for (const side of [-1, 1])
  for (const hz of [20, 30, 60, 120]) {
    const { g, s, tick } = pond()
    for (let i = 0; i < hz / 2; i++) tick(1 / hz, 0, -5)
    const x = g.x
    for (let i = 0; i < hz * 0.15; i++) tick(1 / hz, side * 5 * Math.sin((i + 1) / hz / 0.3), -5 * Math.cos((i + 1) / hz / 0.3))
    assert.equal(s.flicks.turn, 1, `One flick at ${hz} Hz`)
    assert((centre(s) - x) * side < -0.8, 'Outside of the turn')
  }
// A small lateral drift and a slow paddle are not fast turns.
for (const v of [1.2, 5]) {
  const { s, tick } = pond()
  for (let i = 0; i < 60; i++) tick(1 / 30, 0, -v)
  for (let i = 0; i < 60; i++) tick(1 / 30, v * Math.sin(i * (v > 2 ? 0.02 : 0.2)), -v * Math.cos(i * (v > 2 ? 0.02 : 0.2)))
  assert.equal(total(s), 0)
}
// Original splashes and hits keep the moment to themselves.
for (const key of ['lastSplash', 'lastHit'] as const) {
  const { g, s, tick } = pond()
  for (let i = 0; i < 30; i++) tick(1 / 30, 0, -5)
  g[key] = key === 'lastHit' ? g.elapsed : g.streetTime
  for (let i = 0; i < 6; i++) tick(1 / 30, 0, 0)
  assert.equal(total(s), 0, key)
}
// Weave hard for a minute: a bounded pool, finite, and frozen on pause.
{
  const { g, s, tick } = pond()
  const buffer = s.mesh.instanceMatrix.array
  let most = 0
  for (let i = 0; i < 1800; i++) {
    const a = Math.sin(i / 9) * 1.5
    tick(1 / 30, 5 * Math.sin(a), -5 * Math.cos(a), 0.5 + 0.5 * Math.sin(i / 5))
    most = Math.max(most, s.mesh.count)
  }
  assert(most > 12 && most <= maxBeads && s.mesh.instanceMatrix.array === buffer && buffer.every(Number.isFinite))
  assert(total(s) <= 60 / 0.2)
  while (!s.mesh.count) tick(1 / 30, g.vz, g.vx)
  const old = buffer.slice(),
    count = s.mesh.count
  s.update(g, 2, surfaceHeight(2))
  assert.deepEqual([buffer, s.mesh.count], [old, count], 'Paused')
  g.steady = true
  tick(1 / 30)
  assert(!s.mesh.visible, 'Turning steady on clears the air')
  g.steady = false
  const n = total(s)
  g.x += 500
  tick(1 / 30, 0, 5)
  assert(!s.mesh.visible && total(s) === n, 'An arrival brings no water')

  const costs = [0, 0]
  for (const [j, weave] of [false, true].entries()) {
    const { tick, s } = pond()
    const start = performance.now()
    for (let i = 0; i < 20000; i++) {
      const a = weave ? Math.sin(i / 9) * 1.5 : 0
      tick(1 / 30, 5 * Math.sin(a), -5 * Math.cos(a))
    }
    costs[j] = (performance.now() - start) / 20
    if (!weave) assert.equal(total(s), 0)
  }
  console.log(`At most ${most} of ${maxBeads} beads (${most * 8} triangles), 1 draw; ${costs.map((c) => c.toFixed(1)).join(' / ')} µs a frame straight / weaving`)
}
for (const file of ['src/view.ts', 'src/swarm/river-run/view.ts'])
  if (!readFileSync(file, 'utf8').includes('RiverSpray')) {
    execFileSync('git', ['apply', '--check', 'tools/swarm/river-spray/integrate.patch'])
    break
  }
console.log('River spray passed')
