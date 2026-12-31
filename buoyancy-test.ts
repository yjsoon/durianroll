import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import * as T from 'three'
import { mat } from './src/art'
import { Buoyancy, displaced } from './src/buoyancy'
import { Game, type Overview } from './src/game'
import { lotusPools } from './src/lotus-pools'
import { flyerPool } from './src/flyer-plan'
import { Wake } from './src/wake'
import { Shore } from './src/water'
import { Waterline } from './src/waterline'

const water = { land: [[-40, -480, 0, -480, 0, -360, -40, -360]], water: [] }
const dry = { land: [[-80, -480, 80, -480, 80, -360, -80, -360]], water: [] }
function make(d: number, x: number, ground = water) {
  const g = new Game()
  Object.assign(g, { x, z: -415, d, onDeck: false, countdown: false, yaw: Math.PI / 2 })
  g.buoyancy = new Buoyancy(new Shore(ground))
  return g
}

assert.equal(displaced(-1), 0)
assert.equal(displaced(0.5), 0.5)
assert.equal(displaced(2), 1)
for (let i = 1; i <= 100; i++) assert(displaced(i / 100) > displaced((i - 1) / 100))

// Perform one dry/wet/dry crossing twice, with and without visual updates.
// All forces are in the physics tick, including the very first entry.
function race(hz: number, renderEvery: number, ground = water) {
  const g = make(2, -2, ground),
    sim = g.buoyancy!
  const wake = new Wake(ground, [], sim)
  const samples: number[] = []
  let entry = -1,
    leave = -1,
    dip = 0,
    rebound = 1,
    prior = 0
  let atSpeed = 0,
    coast = 0,
    rest = 0,
    bank = 0
  for (let i = 0; i < hz * 9; i++) {
    const t = i / hz
    const ahead = t < 3 ? 1 : t < 5 ? 0 : -1
    g.step(1 / hz, 0, ahead)
    if (renderEvery && i % renderEvery === 0) {
      wake.update(g, 0)
      const before = sim.submerged
      wake.update(g, 0)
      assert.equal(before, sim.submerged)
    }
    if (i === hz * 3 - 1) atSpeed = g.x
    if (i === hz * 4 - 1) coast = g.x - atSpeed
    if (i === hz * 5 - 1) rest = sim.submerged
    if (g.waterContact) {
      if (entry < 0) entry = t
      assert(g.x >= 0 && sim.wet && sim.submerged >= 0 && sim.submerged < 0.47)
      if (t - entry < 0.55) dip = Math.max(dip, sim.submerged)
      if (t - entry > 0.56 && t - entry < 0.93) rebound = Math.min(rebound, sim.submerged)
      if (t > 5) bank = Math.max(bank, sim.bankLift)
    } else if (entry >= 0 && leave < 0) {
      leave = t
      assert.equal(sim.submerged, 0)
      assert.equal(sim.resistance, 0)
      assert(prior < 0.15, 'excessive climb at bank ' + prior)
    }
    prior = sim.submerged
    assert(Number.isFinite(g.x + g.z + sim.submerged + sim.velocity))
    samples.push(g.x, sim.submerged, sim.resistance)
  }
  return { entry, leave, dip, rebound, atSpeed, coast, rest, bank, samples }
}
const primary = race(120, 0)
for (const every of [1, 2, 4, 13]) assert.deepEqual(race(120, every), primary)
for (const hz of [120, 60, 30, 20]) {
  const { entry, leave, dip, rebound, atSpeed, coast, rest, bank } = race(hz, 2)
  const control = race(hz, 0, dry)
  console.log(
    hz,
    'Hz',
    [entry, leave, dip, rebound, atSpeed, coast, rest, bank].map((v) => v.toFixed(3)).join(' '),
  )
  assert(entry > 0.3 && entry < 1.2 && leave > 5 && leave < 9)
  assert(dip > 0.31 && rebound < dip - 0.045 && rest > 0.27 && rest < 0.35)
  assert(atSpeed < control.atSpeed * 0.96 && coast > control.coast * 1.35)
  assert(Math.abs(primary.leave - leave) < 0.25 && bank > 0.7)
}

for (const size of [0.6, 2.2, 36, 155, 1900, 16000, 206026]) {
  const g = make(size, 10),
    sim = g.buoyancy!
  const stationary: number[] = []
  for (let i = 0; i < 360; i++) {
    g.step(1 / 60, 0, 0)
    assert(sim.wet && sim.submerged >= 0.18 && sim.submerged < 0.37)
    stationary.push(sim.submerged)
  }
  assert(Math.max(...stationary) - Math.min(...stationary) > 0.018)
  if (size > 115) assert.equal(sim.resistance, 0)
  assert(!g.moving && g.elapsed === 0)
  const initial = sim.submerged
  g.count += 15
  for (let i = 0; i < 17; i++) g.step(1 / 60, 0, 0)
  assert(sim.submerged > initial + 0.006, 'no added displacement at ' + size + 'm')
  g.x = -15
  g.step(1 / 60, 0, 0)
  assert(!sim.wet && sim.submerged === 0 && sim.velocity === 0)
  g.x = 15
  sim.reset()
  sim.update(g)
  assert(sim.wet && sim.submerged > 0.18)
}
// Resume during the first downward stroke. The first paused draw must
// have the old waterline, without giving the player a second launch.
for (const size of [2, 9200]) {
  const live = make(size, -0.2)
  live.step(1 / 60, 0, 0)
  live.x = 0.1
  live.step(1 / 60, 0, 0)
  const pose = live.buoyancy!.save()!
  assert(pose && live.buoyancy!.submerged < 0.1)
  const back = make(size, live.x)
  back.streetTime = live.streetTime
  const sim = back.buoyancy!
  sim.restore(back, pose)
  assert(back.waterContact && sim.wet)
  const wake = new Wake(water, [], sim)
  wake.update(back, 0)
  assert.equal(wake.immersion, live.buoyancy!.submerged)
  assert.equal(back.vx, 0)
  assert.equal(back.vz, 0)
  back.step(1 / 60, 0, 0)
  assert(sim.submerged > pose[5] && !back.moving && back.elapsed === 0)
  const land = make(size, -10)
  land.buoyancy!.restore(land, pose)
  assert(!land.waterContact && !land.buoyancy!.wet)
  assert.equal(land.buoyancy!.save(), undefined)
}

const overview = JSON.parse(gunzipSync(readFileSync('public/map/overview.bin')).toString()) as Overview
const coast = new Shore(overview, [...lotusPools, flyerPool])
const garden = make(0.6, 803)
garden.configure(overview, [], [])
garden.z = -488
garden.step(1 / 60, 0, 0)
assert(garden.waterContact, 'Singapore Flyer garden pond')
garden.z += 7.4
garden.step(1 / 60, 0, 0)
assert(!garden.waterContact, 'stone coping at Flyer')
garden.d = 70
garden.z = -488
garden.step(1 / 60, 0, 0)
assert(!garden.waterContact, 'skip pond after courtyard detail disappears')
const g = make(2.4, 100)
g.buoyancy = new Buoyancy(coast)
const wake = new Wake(overview, [], g.buoyancy)
const sheet = wake.surface.mesh
const p = sheet.geometry.attributes.position
const c = sheet.geometry.attributes.color
const line = new Float32Array(129)
let tested = 0,
  covered = 0
for (const [x, z, d] of [
  [-149, -197, 2.2],
  [410, -194, 4.2],
  [419, -146, 2.1],
  [803, -488, 2.7],
  [-5100, 3187, 4.2],
  [1000, -20000, 900],
  [0, 0, 6400],
]) {
  Object.assign(g, { x, z, d })
  const step = d / 16
  for (let j = -32; j <= 32; j++) {
    const v = z + j * step
    coast.scan(g, x - d * 4, v, step, line, 0, line.length)
    for (let i = 0; i < line.length; i++) {
      assert.equal(
        !!line[i],
        coast.contactAt(g, x - d * 4 + i * step, v),
        [x - d * 4 + i * step, v, d].join(', '),
      )
      tested++
    }
  }
  g.buoyancy!.reset()
  g.step(1 / 60, 0, 0)
  const wet = wake.update(g, 0)
  if (!wet) continue
  covered++
  assert(sheet.visible && sheet.material.transparent && !sheet.material.depthWrite)
  assert.equal(p, sheet.geometry.attributes.position)
  assert.equal(c, sheet.geometry.attributes.color)
  assert(p.array.every(Number.isFinite))
  assert(c.array.some((v, i) => i % 4 === 3 && v > 11 && v < 239))
  assert(sheet.geometry.drawRange.count > 0 && sheet.geometry.drawRange.count <= 32 * 32 * 6)
  const frozen = p.array.slice()
  wake.update(g, 0)
  assert.deepEqual(p.array, frozen)
}
assert(covered > 2)
const lineMaterial = new Waterline(),
  hero = new T.Mesh(new T.BoxGeometry(), mat)
const other = hero.clone()
lineMaterial.use(hero)
const copy = hero.material
lineMaterial.use(hero)
assert.equal(other.material, mat)
assert.notEqual(copy, mat)
assert.equal(copy, hero.material)
lineMaterial.update(0, 0, 0, 1, 0.26, 100)
assert.equal(copy.userData.waterline.w, 1)
assert.equal(mat.userData.waterline, undefined)
lineMaterial.update(0, 0, 0, 1, 0, 101)
assert.equal(copy.userData.waterline.w, 0)
console.log(
  'Physics/render isolation, buoyancy, cargo, release, bank, reset, shared materials and',
  tested,
  'shore vertices passed',
)
