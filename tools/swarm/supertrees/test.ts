import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { bearing, Grove, half, height, platform, pond, trail } from '../../../src/swarm/supertrees/grove'
import { dist, type Pt } from '../../../src/geo'

const survey = JSON.parse(readFileSync('public/swarm/supertrees/paths.json', 'utf8'))
for (const hz of [20, 30, 60]) {
  const n = Math.ceil(90 / hz)
  function run(giant = false) {
    const r = new Grove(survey, giant),
      { g, walk } = r
    let frames = 0
    const pos = (): Pt => [g.x, g.z]
    function input(side = 0, forward = 1, boost = true) {
      for (let i = 0; i < n; i++) {
        g.step(1 / (hz * n), side, forward, boost)
        if (r.mode === 'sky') {
          assert.equal(g.roof, height)
          assert(walk.project(g.x, g.z).gap + g.d / 2 <= half + 0.01)
        }
      }
      assert(++frames < hz * 155, `stuck at ${pos()}, ${r.mode}, ${r.s} m`)
    }
    function to(p: Pt, radius = 0.75) {
      // Stick in camera coordinates. Ease off at the end of a leg.
      for (let i = 0; dist(pos(), p) > radius; i++) {
        assert(i < hz * 30, `missed ${p} at ${pos()}`)
        const a = bearing(pos(), p) - g.yaw
        input(Math.sin(a), Math.cos(a), dist(pos(), p) > 4)
      }
    }
    return { r, g, walk, pos, input, to }
  }
  const dry = run(),
    { r, g, walk, input, to } = dry
  assert.equal(Math.round(walk.length * 10), 1274)
  assert(!g.eligible(r.finds.at(-1)!), 'A 60 cm fruit cannot take the picnic basket')
  let boarded = 0
  for (let i = 0; i < hz * 15; i++) {
    input()
    if (!boarded && r.mode === 'lift') boarded = g.d
  }
  assert(boarded > 0 && g.d > boarded, 'Growth from the last flower continues on the moving floor')
  assert.equal(g.roof, 22, 'Following the planted approach should take the lift to the Skyway')
  while (!r.crossed) input()
  assert(r.complete && !r.splashed && g.roof === 0 && r.orchids === 7)
  assert(g.book.has('Javan myna') && g.book.has('Picnic basket'))
  const score = g.points,
    earned = r.earned
  // Clear the exit lock, then board the other way with the same cargo.
  while (r.locked !== -1) input()
  to(walk.lifts[1], 1.05)
  while (r.mode !== 'sky') input()
  const returnScore = g.points
  assert.equal(r.direction, -1)
  while (r.s > 70) input()
  for (let i = 0; i < hz; i++) input(0, 0, false)
  assert(Math.hypot(g.vx, g.vz) < 0.1)
  const bend = r.s
  r.turn()
  for (let i = 0; i < hz; i++) input()
  assert(r.s > bend + 2)
  r.turn()
  for (let i = 0; i < hz; i++) input(1, 0)
  assert(r.railHits > 0 && g.roof === 22)
  while (r.mode !== 'path') input()
  assert.equal(r.lift, 0)
  assert.equal(r.earned, earned)
  assert.equal(g.points, returnScore, 'No second award or duplicate deck pickups')
  const ground = run()
  ground.r.garden = true
  while (!ground.r.complete) ground.input()
  assert.equal(ground.r.ground.size, 3)
  assert(ground.walk.project(...ground.pos()).gap < 1 && ground.g.roof === 0)
  const giant = run(true)
  giant.r.guide = false
  for (let i = 0; i < hz * 2; i++) giant.input()
  assert(giant.g.d >= 10 && giant.r.mode === 'path')
  assert(dist(giant.pos(), walk.lifts[0]) >= platform + giant.g.d / 2 - 0.01)
  giant.to(trail[2], 3)
  giant.to(trail[3], 3)
  assert(giant.r.complete)
  // Miss the lift to its north and roll back over the circle.
  const miss = run()
  miss.to([854, 370])
  assert.equal(miss.r.mode, 'path')
  miss.to(walk.lifts[0], 1.06)
  while (miss.r.mode !== 'sky') miss.input()
  assert.equal(miss.g.roof, height)
  const hits = []
  for (const bank of [0, -1]) {
    const { r, g, input } = run()
    while (!r.open) input()
    r.ride = true
    while (r.mode !== 'flight') input(0, 1, bank !== 0 || r.s < 116)
    const x = g.x
    while (!r.splashed) input(bank, 1, bank !== 0)
    if (!bank) assert(Math.abs(g.x - x) < 0.01, 'Camera turn must not steer the launch')
    assert(g.waterContact && r.complete)
    assert.equal(r.bullseye, bank === 0)
    hits.push([+(g.x - pond.x).toFixed(2), +(g.z - pond.z).toFixed(2)])
    while (g.waterContact) input()
    assert.equal(g.roof, 0)
  }
  console.log({ hz, earned, score, railHits: r.railHits, ground: ground.r.earned, hits })
}
