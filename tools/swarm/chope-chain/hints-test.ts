import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { parseHTML } from 'linkedom'
import { Game } from '../../../src/game'
import { heading, start } from '../../../src/market'
import { play } from '../../play-route/route'

// The ticket uses CSS in the browser. Test its actual elements, bearings
// and projected pins against the normal camera without starting a server.
const styles = registerHooks({
  resolve(id, ctx, next) {
    if (id.endsWith('.css')) return { url: 'data:text/javascript,export default {}', shortCircuit: true }
    return next(id, ctx)
  },
})
const { orderStrip } = await import('../../../src/swarm/chope-chain/strip')
styles.deregister()

function fresh(quick = true) {
  const g = new Game()
  g.countdown = g.quick = quick
  g.meal.open(g)
  return g
}

function advance(g: Game, hz: number, side: number, forward: number) {
  const parts = Math.ceil(90 / hz)
  for (let j = 0; j < parts; j++) g.step(1 / (parts * hz), side, forward)
}

function check(g: Game) {
  const t = g.meal.target(g)
  assert(t && g.items.includes(t) && t.indoor && !g.taken.has(t.id))
  if (g.meal.stage === 3) assert.equal(t, g.meal.rack)
  else {
    assert(!t.lift && !t.table && g.eligible(t) && g.reachable(t))
    const valid = !g.meal.choped ? [1] : !g.meal.dish ? [3, 25] : g.meal.dish === 25 ? [27] : [2, 24]
    assert(valid.includes(t.k), t.id)
  }
  return t
}

// A tap or releasing the stick doesn't run down the controls lesson.
const idle = fresh()
assert.equal(check(idle).id, 'h0')
advance(idle, 30, 0, 1)
for (let n = 0; n < 120; n++) advance(idle, 30, 0, 0)
assert(idle.meal.teaching && idle.elapsed > 4)
for (let n = 0; n < 88; n++) advance(idle, 30, 0, 1)
assert(idle.meal.teaching)
for (let n = 0; n < 2; n++) advance(idle, 30, 0, 1)
assert(!idle.meal.teaching)

// Stock fault cases only. Never keep a pin on an item that just disappeared,
// a dish on a table, or a drink lifted off the floor. The normal runs below
// use only control inputs, including the return after a miss.
const limited = fresh()
const tissue = check(limited)
limited.items = limited.items.filter(t => t !== tissue)
assert.notEqual(check(limited), tissue)
const other = check(limited)
other.lift = 0.8
assert.notEqual(check(limited), other)
limited.items = limited.items.filter(t => t.k !== 1)
assert.equal(limited.meal.target(limited), undefined)
const first = fresh()
for (let i = 0; i < 6; i++) advance(first, 30, 0, 1)
assert(first.meal.choped && first.d < 0.84)
assert.equal(check(first).id, 'h4', 'directly ahead, no U-turn')
first.items = first.items.filter(t => t.k !== 3)
assert(!first.meal.target(first), 'toast requires 84 cm')
first.items = first.stock
first.taken.add(first.meal.rack!.id)
assert(!first.meal.target(first), 'missing cart makes the errand unavailable')

// Reproduce the four historical keyboard traces at both cadences.
const routes: [string, [number, string][], number, number, boolean][] = [
  ['early', [[3.5, 'W'], [0.55, 'WA'], [1.2, 'W']], 3, 24, true],
  ['late', [[4.4, 'W'], [0.55, 'WA'], [1.2, 'W']], 3, 24, false],
  ['reverse', [[5.5, 'W'], [1, 'SA'], [1.3, 'S']], 3, 24, true],
  ['toast', [[0.2, 'W'], [0.55, 'WA'], [2.75, 'W'], [0.55, 'WA'], [1.2, 'W']], 25, 27, true],
]
for (const hz of [30, 60]) for (const [name, beats, dish, drink, returned] of routes) {
  const g = fresh()
  for (const [seconds, keys] of beats) {
    for (let n = 0; n < Math.round(seconds * hz); n++) {
      if (!g.meal.returned) {
        const t = check(g)
        if (name === 'toast' && g.meal.stage === 2) {
          assert.equal(t.k, 27)
          const a = Math.atan2(t.x - g.x, g.z - t.z) - g.yaw
          assert(Math.cos(a) > 0, 'no U-turn on the way to the sugarcane')
        }
      }
      advance(g, hz, keys.includes('A') ? -1 : 0, keys.includes('S') ? -1 : 1)
    }
  }
  assert.equal(g.meal.dish, dish, name)
  assert.equal(g.meal.drink, drink, name)
  assert.equal(g.meal.returned, returned, name)
  assert.equal(!!g.meal.target(g), !returned, name)
  assert(g.meal.spare, 'extra drinks do not reset the order')
}

// Sample the bearing infrequently, as a person might when steering.
// Test a continuous stick and its nearest eight-way keyboard direction.
let passed = 0
for (const hz of [30, 60]) for (const quick of [true, false]) for (const keys of [true, false]) {
  for (const seconds of [0.1, 0.17, 0.25, 0.34, 0.45, 0.54, 0.7]) {
    const g = fresh()
    let side = 0, forward = 1
    for (let n = 0; n < hz * 10 && !g.meal.returned; n++) {
      const t = check(g)
      if (n % Math.round(hz * seconds) === 0) {
        const a = Math.atan2(t.x - g.x, g.z - t.z) - g.yaw
        const snap = Math.round(4 * a / Math.PI) * Math.PI / 4
        side = keys ? Math.round(Math.sin(snap)) : Math.sin(a)
        forward = keys ? Math.round(Math.cos(snap)) : Math.cos(a)
      }
      advance(g, hz, side, forward)
    }
    assert(g.meal.returned, JSON.stringify({ hz, quick, keys, seconds }))
    passed++
  }
}
console.log('Breakfast bearings:', passed, 'stick/key runs and eight historic traces passed')

const { document } = parseHTML('<div id="chope" hidden></div>')
const row = document.getElementById('chope')!
const labels = new Set<string>()
const result = await play({
  start: { ...start, yaw: heading, d: 0.6, hall: true },
  size: [360, 640],
  seconds: 8,
  hz: 30,
  enter({ game: g }) {
    g.outing = false
    g.countdown = g.quick = true
    g.meal.open(g)
  },
  controls({ game: g, view, frame }) {
    if (!frame) {
      assert(!orderStrip(g, row, false, view) && row.hidden)
      assert(!g.meal.showing)
    }
    const t = orderStrip(g, row, true, view)
    assert(!row.hidden)
    const arrow = row.querySelector('i')!
    const pin = row.querySelector<HTMLElement>('.meal-pin')!
    const label = row.querySelector('.step')!.textContent!
    labels.add(label)
    if (g.meal.returned) {
      assert(!t && pin.hidden && arrow.hidden && g.meal.showing)
    } else {
      assert(t && t === check(g) && !arrow.hidden)
      const degrees = parseFloat(arrow.style.transform.slice(7))
      const error = degrees * Math.PI / 180 + g.yaw - Math.atan2(t.x - g.x, g.z - t.z)
      assert(Math.cos(error) > 0.9999, label)
      if (g.meal.stage < 3) {
        assert(!pin.hidden && pin.dataset.item === t.id)
        assert(pin.querySelector('svg') && !g.taken.has(t.id))
      } else assert(pin.hidden)
    }
    if (frame < 165) return { forward: 1 }
    return { side: frame < 195 ? -1 : 0, forward: -1 }
  },
})
assert.deepEqual([...labels], [
  '1/4 Chope with tissues', '2/4 Choped! Find curry puff', '3/4 Puff + kopi or bandung',
  '4/4 Puff + bandung · Find TRAYS', '4/4 Back to TRAYS', '✓ +150 Tray returned!',
])
assert.deepEqual(result.stalls, [])
console.log('Portrait field of view, floor pins, matching pair, overshoot and reverse passed')
