import assert from 'node:assert/strict'
import { isTrip, tripLink } from '../../../src/day-trips'
import { Volley } from '../../../src/kick'
import { shade, Stadium, tau } from '../../../src/swarm/kallang-wave/trip'

assert(isTrip('kallang-wave'))
assert.equal(new URL(tripLink('kallang-wave', 'https://game.invalid/?save=street&trial=2')).search,
  '?trip=kallang-wave&save=street')
assert.equal(new URL(tripLink(undefined, 'https://game.invalid/?trip=kallang-wave')).search, '')

for (const hz of [12, 20, 30, 60]) {
  for (const side of [-1, 1]) {
    const t = new Stadium(), g = t.game
    const until = (done: () => boolean, x: number, y: number, boost = true) => {
      for (let i = 0; i < 150 * hz && !done(); i++) t.step(1 / hz, x, y, boost)
      assert(done(), `${hz} Hz ${g.x},${g.z}: ${t.hint}`)
    }
    if (side < 0) {
      until(() => t.hits === 1, 0, 1)
      assert(t.light(0, 0) > 0.9 && !t.light(0, 0.9))
      assert.equal(t.light(1, 0), 0, 'gold must stay dark until the second line')
      for (let i = 0; i < 7 * hz; i++) t.step(1 / hz)
      assert.equal(t.hits, 0, 'late wave died')
      assert(t.light(0, 0) > 0, 'first bank folds down rather than disappearing')
      for (let i = 0; i < hz; i++) t.step(1 / hz)
      assert.equal(t.light(0, 0), 0)
      assert(!g.play.balls.length)
      until(() => g.z > 51, 0, -1)
    }
    g.steady = side > 0
    until(() => t.lit, 0, 1)
    if (g.steady) assert.equal(t.light(2, 0.99), 1)
    assert(!t.complete && !g.eligible(t.ball))
    until(() => !!g.play.moving.size, 0, 1)
    const shot = g.play.last!, start = [g.streetTime, shot.time, t.ball.z]
    t.paused = true
    for (let i = 0; i < hz; i++) t.step(1 / hz, 0, 1, true)
    assert.deepEqual([g.streetTime, shot.time, t.ball.z], start)
    t.paused = false
    until(() => t.scored, 0, 1)
    assert(shot.scored && !t.caught)
    until(() => !g.play.moving.size, 0, 1)
    until(() => t.caught, 0, -1)
    assert(g.d >= 0.88 && !t.complete)
    until(() => g.z >= 70, 0, -1)
    until(() => t.complete, side, 0)
    assert(Math.abs(g.x) < 4 && g.z > 63 && g.count > 1)
    console.log({ hz, side, finish: +g.elapsed.toFixed(2), size: g.d, finds: g.count })
  }
}

// Isolate the frame/ball alignment from steering. A gentle centre strike
// should score; a glancing shot must meet steel, not award a goal.
for (const angle of [0, 0.4, -0.4]) {
  const t = new Stadium(), g = t.game
  g.items = [t.goal, t.ball]
  let post = false
  g.play.sound = cue => { if (cue === 'rim') post = true }
  const shot = new Volley(t.ball, g, Math.sin(angle), -Math.cos(angle), angle ? 1.6 : 0.9)
  for (let i = 0; i < 300 && !shot.advance(g, 1 / 90); i++) {}
  assert.equal(shot.scored, !angle)
  assert.equal(post, !!angle)
  assert(Math.hypot(t.ball.x, t.ball.z + 42.15) < 0.1, 'a missed shot also returns')
}

for (const side of [-1, 1]) {
  const t = new Stadium(), g = t.game
  for (let i = 0; i < 160; i++) {
    t.step(1 / 20, side, 1, true)
    if (g.z > 76) assert(Math.abs(g.x) + g.d * 0.68 <= 5.001)
  }
  assert(g.z < 76 && g.x * side > 4, 'oblique exit past the jamb')
}
{
  const t = new Stadium(), g = t.game
  for (let i = 0; i < 20 * 30 && g.z > 69; i++) t.step(1 / 30, 0, 1, true)
  for (let i = 0; i < 30 * 130 && t.lap < tau; i++) t.step(1 / 30, 1, 0, true)
  assert(t.lap >= tau && !t.complete, 'lap first does not bypass the wave')
  for (let i = 0; i < 30 * 20; i++) t.step(1 / 30, 0, 1, true)
  assert(t.lit && t.lap >= tau, 'completed lap survives leaving the track')
}
{
  const t = new Stadium(), g = t.game
  g.d = 12; g.z = 60 // Boundary fixture: too large even for the open tunnel.
  for (let i = 0; i < 100; i++) t.step(1 / 12, 0, -1, true)
  assert(g.z > 64 && g.z + 0.68 * g.d <= 76.001)
  assert.equal(shade(0, 83), 1)
  assert.equal(shade(0, 70), 0)
  for (let z = 70; z < 96; z += 0.1) assert(Math.abs(shade(0, z) - shade(0, z + 0.1)) < 0.023)
}
