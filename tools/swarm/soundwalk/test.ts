import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { play } from '../../play-route/route'
import { world } from '../../../src/market'
import { clamp } from '../../../src/geo'
import { blocked, entry, Walk, type Sound } from '../../../src/swarm/soundwalk/walk'

const dir = process.env.FRAMES
if (dir) mkdirSync(dir, { recursive: true })
for (const [hz, route] of [
  [30, 'return'],
  [20, 'late'],
  [20, 'first'],
  [30, 'first'],
  [60, 'first'],
] as const) {
  let at = 0,
    count = 0
  const walk = new Walk(route === 'return')
  const costs: number[] = []
  const levels = new Map<Sound, number>()
  let voices = 0,
    missed = false,
    tray = false,
    gone = false
  const path = [
    world(50, -2),
    world(58, 8),
    world(68, 2),
    world(98, -1),
    { x: -2552, z: -6 },
    { x: -2496, z: -40 },
    { x: -2507, z: -57 },
    { x: -2533, z: -82 },
    { x: -2555, z: -88 },
    { x: -2555, z: -115 },
    { x: -2560, z: -115 },
  ]
  if (route === 'return') path.push(path[9], { x: -2546, z: -86 }, path[8])
  const run = await play({
    start: entry,
    hz,
    seconds: route === 'late' ? 210 : 95,
    enter({ game }) {
      game.soundwalk = walk
      game.streetTime = 68
    },
    controls({ game: g, time, dt, frame }) {
      const t = performance.now()
      walk.update(g)
      costs.push(performance.now() - t)
      voices = Math.max(voices, walk.voices.length)
      for (const v of walk.voices) {
        levels.set(v.sound, Math.max(v.gain, levels.get(v.sound) ?? 0))
        if (v.id === 'h25') tray = true
        assert(!g.taken.has(v.id))
      }
      if (tray && g.taken.has('h25')) gone = true
      if (count === 1 && walk.count === 2) {
        assert(blocked(g, world(58, 40)), 'Through the flats')
        assert(!blocked(g, world(58, 2)), 'Across the lane')
      }
      if (walk.count !== count) console.log('found', walk.order[count++], time, g.x, g.z)
      if (process.env.TRACE && frame % hz === 0)
        console.log(
          time,
          at,
          g.x.toFixed(2),
          g.z.toFixed(2),
          g.d.toFixed(2),
          g.actors
            .filter((p) => p.stop === '10149')
            .map((p) => [p.x.toFixed(0), p.z.toFixed(0), p.motion?.boarding]),
        )
      if (route === 'late' && at === 9 && time < 81) {
        if (g.actors.some((p) => p.stop === '10149' && p.motion?.boarding !== undefined)) missed = true
        return {}
      }
      if (route === 'return' && at === 11 && walk.target === 'air') return {}
      const p = path[at]
      if (!p) return {}
      const dx = p.x - g.x,
        dz = p.z - g.z
      if (Math.hypot(dx, dz) < (at === 8 ? 0.75 : 2)) at++
      const a = Math.atan2(dx, -dz) - g.yaw
      const turn = clamp(Math.atan2(Math.sin(a), Math.cos(a)) * 1.6, -1, 1)
      return { side: Math.sin(a - turn * dt * 2), forward: Math.cos(a - turn * dt * 2), turn, boost: true }
    },
    done: () => walk.done,
    capture: ({ frame }) => hz === 20 && route === 'first' && [1, 200, 400, 600].includes(frame),
    png: ({ frame }, data) => {
      if (dir) writeFileSync(`${dir}/${frame}.png`, data)
    },
  })
  const { loadMs, mapBytes, updateMs, viewMs, captures, stalls, seconds } = run
  costs.sort((a, b) => a - b)
  console.log({
    hz,
    route,
    at,
    seconds,
    loadMs,
    mapBytes,
    updateMs,
    viewMs,
    captures,
    stalls,
    scene: run.trace[0].scene,
    levels,
    voices,
    tray,
    gone,
    missed,
    walkMs: [costs.length, ...[0.5, 0.95].map((p) => costs[Math.ceil(p * costs.length) - 1])],
  })
  assert(Math.max(...run.trace.slice(0, -1).map((t) => t.d)) <= 2.1, 'Outgrew the walkway during the hunt')
  assert.equal(walk.count, 5)
  assert.equal(walk.ceiling, Infinity)
  assert(voices <= 6 && levels.size >= 8)
  if (route === 'late') assert(missed && seconds > 100)
  if (route === 'return') assert.equal(walk.order.at(-1), 'echo')
  if (hz === 20 && route === 'first') assert(gone)
}

// A separate giant entry, with the same live map but no audible tiny props.
const giant = new Walk()
await play({
  start: { x: -2555, z: -88, d: 80, yaw: 0 },
  hz: 20,
  seconds: 1,
  controls({ game }) {
    giant.update(game)
    assert.equal(giant.voices.length, 0)
    return { forward: 1 }
  },
})
