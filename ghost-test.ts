import assert from 'node:assert/strict'
import { Quaternion } from 'three'
import { Game, trials } from './src/game'
import { TrialGhost, decodeRun } from './src/ghost'
import { saves } from './src/saves'
const q = new Quaternion(),
  g = new Game(),
  goal = trials[0]
function drive(duration: number) {
  const ghost = new TrialGhost(goal)
  g.d = 0.6
  g.x = 0
  g.elapsed = 0
  g.result = ''
  ghost.sample(g, 3, q)
  for (let i = 1; i <= 100; i++) {
    g.x = i
    g.elapsed = (i * duration) / 100
    g.d = 0.6 + i * 0.024
    q.setFromAxisAngle({ x: 0, y: 0, z: 1 }, i / 10)
    if (i === 100) g.result = 'Steady lah!'
    ghost.sample(g, 3, q)
  }
  return ghost
}
const first = drive(10.023)
assert(first.record)
const second = drive(12.45)
assert(!second.record)
assert.equal(second.prior!.length, 202 * 9)
assert.equal(second.prior![27], Math.fround(0.15))
const saved = saves.getItem(first.key)
assert(saved)
assert(decodeRun(saved, goal))
assert(!decodeRun(saved.slice(2), goal))
assert(!decodeRun('aW52YWxpZA==', goal))
assert(!decodeRun(saved, trials[1]))
const next = new TrialGhost(goal)
assert(next.shell && !next.shell.visible)
g.x = 54
g.d = 2
g.elapsed = 5
g.result = ''
next.sample(g, 3, q)
assert(next.shell.visible)
assert(Math.abs(next.shell.position.x - 49.89) < 0.05)
assert(next.gap(5).includes('ahead'))
next.toggle()
assert(!next.shell.visible && !next.gap(5))
next.toggle()
g.x = 49.9
next.sample(g, 3, q)
assert(!next.shell.visible)
assert.equal(g.taken.size, 0)
assert(drive(8.5).record)
assert.notEqual(saves.getItem(first.key), saved)
console.log('20 Hz personal best, replay, split, occlusion and damaged storage checks passed.')
