import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { Game, type Item } from './src/game'
import { AfterSchool, sessionName, type Session } from './src/after-school'
import { Volley, type Whistle } from './src/kick'
import grounds from './src/grounds.json'
import { fixture, type Grounds } from './src/grounds'
import { inventory, readRoll, saves } from './src/saves'

const fixtures: Item[] = []
for (const key of grounds) {
  const [a, b] = key.split('_').map((n) => +n * 2048)
  const entries: Grounds = JSON.parse(
    gunzipSync(readFileSync('public/map/grounds/' + key + '.bin')).toString(),
  )
  for (const row of entries.g ?? [])
    if ([72, 75, 78, 82, 84].includes(row[2])) fixtures.push(fixture(a + row[0] / 10, b + row[1] / 10, row))
}

assert(sessionName('football') === 'football' && !sessionName('constructor') && !sessionName('goalfest'))
function launch(name: Session) {
  const g = new Game()
  const a = (g.afterSchool = new AfterSchool(name))
  g.onDeck = false
  Object.assign(g, a.start)
  g.items = g.stock = fixtures.filter((t) => Math.hypot(g.x - t.x, g.z - t.z) < 64).map((t) => ({ ...t }))
  assert(a.bind(g))
  return { g, a, ball: a.item! }
}

for (const name of ['hoops', 'football', 'slide'] as const) {
  const scores = new Set<number>()
  for (const boost of [false, true])
    for (const hz of [20, 30, 60, 90, 120]) {
      const { g, a, ball } = launch(name)
      const sounds: Whistle[] = []
      g.play.sound = (id) => sounds.push(id)
      let peak = 0,
        airborne = false
      for (let n = 0; n < hz * 16 && !a.done; n++) {
        let forward = g.play.last && g.elapsed - g.play.kicked > 0.63 ? 0 : 1,
          side = 0
        if (a.scored && a.focus) {
          const dir = Math.atan2(a.focus.x - g.x, g.z - a.focus.z) - g.yaw
          side = Math.sin(dir)
          forward = Math.cos(dir)
        }
        g.step(1 / hz, side, forward, boost)
        if (!a.scored) assert.equal(g.d, 0.6)
        if (ball.lift && ball.lift > g.d) {
          airborne = true
          assert(!g.taken.has(ball.id))
        }
        peak = Math.max(peak, ball.lift || g.roof)
      }
      assert(a.done && !a.missed, name + ' @ ' + hz)
      scores.add(g.points)
      if (name === 'slide') {
        assert(peak > 1 && g.points === 250)
      } else {
        assert(airborne && a.scored && a.ready && g.taken.has(ball.id))
        assert(peak > (name === 'hoops' ? 3.15 : 1))
        assert(g.play.wins.has(ball.id) && g.d >= 4 * ball.s)
        assert.equal(sounds.filter((k) => k === 'goal').length, 1)
        assert.equal(sounds.filter((k) => k === 'kick').length, 1)
        assert(g.points >= 1000)
      }
    }
  console.log(name + ' × 5 frequencies × 2 speeds', [...scores])
  assert.equal(scores.size, 1)
}

// Test every mapped frame, even if the other end is across a tile seam.
// The launch is on its playing side and aligned to the surveyed orientation.
const g = new Game()
let hoops = 0,
  goals = 0
for (const post of fixtures.filter((t) => t.k === 75 || t.k === 84)) {
  const basket = post.k === 75
  const s = Math.sin(post.yaw),
    c = Math.cos(post.yaw)
  const dist = basket ? 5.8 : 9.1
  const x = post.x + s * dist,
    z = post.z + c * dist
  const ball = fixture(x, z, [0, 0, basket ? 78 : 82, 0])
  g.items = [ball, post]
  const shot = new Volley(ball, g, -s, -c, 1.39)
  assert(shot.target === post)
  const points = g.points
  for (let i = 0; i < 120; i++)
    if (shot.advance(g, 0.05)) {
      shot.stop(false)
      break
    }
  assert(shot.scored && g.points === points + 500 && ball.x === x && ball.z === z && ball.lift === 0, post.id)
  if (basket) hoops++
  else goals++
}
console.log({ hoops, goals })
assert(hoops >= 900 && goals >= 250)
for (const name of ['hoops', 'football'] as const) {
  const { g, a, ball } = launch(name)
  g.afterSchool = undefined
  const { x, z } = ball,
    s = Math.sin(a.start.yaw),
    c = Math.cos(a.start.yaw)
  const at = (gap: number) => {
    g.x = ball.x - gap * s
    g.z = ball.z + gap * c
  }
  at(0.32)
  g.contact(ball)
  assert(!g.play.last, 'no stationary kick')
  g.vx = -s
  g.vz = c
  g.contact(ball)
  assert(!g.play.last, 'no backwards kick')
  g.vx = 1.4 * s
  g.vz = -1.4 * c
  g.roof = 2
  g.contact(ball)
  assert(!g.play.last, 'no kick from above')
  g.roof = 0
  g.contact(ball)
  assert(g.play.moving.has(ball.id))
  for (let i = 0; i < 180; i++) {
    g.elapsed += 0.025
    g.play.step(g, 0.025)
  }
  assert(g.play.wins.has(ball.id) && g.points === 500 && ball.x === x && ball.z === z && !g.play.moving.size)
  saves.setItem(
    'test',
    JSON.stringify({
      version: 4,
      x,
      z,
      yaw: g.yaw,
      d: 0.6,
      count: 0,
      elapsed: g.elapsed,
      points: g.points,
      ...inventory(g),
    }),
  )
  const saved = readRoll('test', g)!
  assert.deepEqual(saved.matchWins, [ball.id])
  assert.equal(saved.points, 500)
  g.play.clear()
  g.contact(ball)
  for (let i = 0; i < 180; i++) g.play.step(g, 0.025)
  assert.equal(g.points, 500)
  g.d = 4 * ball.s - 0.001
  g.take(ball)
  assert(!g.taken.has(ball.id))
  g.d += 0.001
  g.contact(ball)
  assert(g.taken.has(ball.id))

  const retry = launch(name)
  const t = retry.ball
  const bad = new Volley(t, retry.g, c, s, 1.38)
  assert(!bad.target)
  for (let j = 0; j < 250; j++)
    if (bad.advance(retry.g, 0.025)) {
      bad.stop(false)
      break
    }
  assert(!bad.scored && t.x === x && t.z === z && retry.g.points === 0)
  retry.g.items = retry.g.items.map((it) => ({ ...it }))
  assert(retry.a.item?.id === t.id && retry.a.item !== t && retry.a.focus === retry.a.item)
  retry.g.d = t.s * 4
  retry.g.take(retry.a.item!)
  retry.a.update(retry.g)
  assert(retry.a.missed && !retry.a.scored && !retry.a.finish.includes('+500'))
}

// A miss on either rim or upright must rebound even on rotated lots.
for (const k of [78, 82]) {
  const basket = k === 78
  for (const angle of [0, 0.75, 2.8, -1.12])
    for (const side of [-1, 1]) {
      const g = new Game(),
        s = Math.sin(angle),
        c = Math.cos(angle)
      const ball = fixture(0, 0, [0, 0, k, 0])
      const d = basket ? 5 : 11
      const frame = fixture(d * s, d * c, [0, 0, basket ? 75 : 84, Math.round((angle + Math.PI) * 1000)])
      g.items = [ball, frame]
      let bounced = false
      g.play.sound = (s) => {
        if (s === 'rim') bounced = true
      }
      const a = angle + (basket ? 0.212 : 0.4) * side
      const v = new Volley(ball, g, Math.sin(a), Math.cos(a), 1.4)
      for (let i = 0; i < 280; i++) if (v.advance(g, 0.01)) break
      assert(
        v.target && !v.scored && bounced,
        k + ' ' + angle + ' ' + side + ' ' + !!v.target + ' ' + v.scored + ' ' + bounced,
      )
    }
}
// A loose ball should bounce off solid architecture. Already taken
// architecture no longer blocks it.
for (const solid of [false, true]) {
  const g = new Game()
  g.configure({ land: [], water: [], green: [], chunks: [], islands: [] }, [[0, 3, 6, 1, 12, 6, 1, 0]], [])
  const ball = fixture(0, 0, [0, 0, 82, 0])
  if (!solid) g.taken.add('b0')
  const v = new Volley(ball, g, 0, 1, 1.52)
  let max = 0
  // Sample every contact substep, including the instant of reflection.
  for (let j = 0; j < 480; j++) {
    if (v.advance(g, 1 / 160)) break
    max = Math.max(max, ball.z)
  }
  if (solid) assert(Math.abs(max - (2.5 - ball.s * 0.5)) < 1e-7 && v.vz < 0)
  else assert(max > 2.5)
}
console.log('Front, side, overflight, reset, reuse, solid walls, rewards and save checks passed')
