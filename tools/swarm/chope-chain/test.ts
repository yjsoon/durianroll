import assert from 'node:assert/strict'
import { Mesh } from 'three'
import { Game, rollLimit } from '../../../src/game'
import { hallLocal, heading, start as spawn } from '../../../src/market'
import { inventory, readRoll, saves } from '../../../src/saves'
import { play } from '../../play-route/route'

// Default 60 cm market spawn, facing down the aisle. Never place a pickup or
// move the player directly. The lateral axis steers into a lane, like a stick.
function start(quick: boolean, active = true) {
  const g = new Game()
  g.countdown = g.quick = quick
  if (active) g.meal.open(g)
  return g
}

function drive(g: Game, hz: number, end: number, lane?: number) {
  const direction = Math.sign(end - hallLocal(g.x, g.z).u)
  const steps = Math.ceil(90 / hz)
  for (let i = 0; i < hz * 30; i++) {
    const { u, v } = hallLocal(g.x, g.z)
    if ((u - end) * direction >= 0) return
    const target = u < 0.26 ? 0 : u < 3.55 ? lane ?? 0 : u < 6 ? 0 : -1.36
    const side = lane === undefined ? 0 : Math.max(-1, Math.min(1, 3 * (target - v)))
    for (let j = 0; j < steps; j++) g.step(1 / (hz * steps), side, direction)
  }
  assert.fail(`stalled before ${end} at ${JSON.stringify(hallLocal(g.x, g.z))}`)
}

function resume(g: Game) {
  const slot = g.quick ? 'sgSave' : 'sgMarketSave'
  const { x, z, d, count, yaw, elapsed, points, quick, countdown, onDeck, streetTime } = g
  saves.setItem(slot, JSON.stringify({
    version: 4, x, z, d, count, yaw, elapsed, points, quick, countdown, onDeck, streetTime,
    trayReturned: g.meal.returned, ...inventory(g), shifted: g.shunt.save(g),
  }))
  const next = new Game()
  const { taken, shifted, trail, carriage, finds, sticky, rotation, deliveries, drinks, matchWins, ...saved } = readRoll(slot, next)!
  Object.assign(next, saved)
  for (const id of taken) next.taken.add(id)
  next.shunt.restore(next, shifted)
  next.meal.open(next)
  next.step(1 / 90, 0, 0)
  assert.equal(next.elapsed, elapsed)
  assert.equal(next.meal.stage, g.meal.stage)
  return next
}

for (const quick of [false, true]) for (const hz of [20, 30, 60]) {
  for (const [lane, dish, drink] of [[0.85, 3, 2], [-1.05, 25, 27]]) {
    const g = start(quick), plain = start(quick, false)
    drive(g, hz, 10, lane)
    drive(plain, hz, 10, lane)
    assert.equal(g.points - plain.points, 150, `tray return: ${quick}, ${hz}, ${lane}`)
    assert.equal(g.meal.dish, dish)
    assert.equal(g.meal.drink, drink)
    assert.equal(g.d, plain.d)
    assert.equal(g.streak.last, plain.streak.last)
    assert.deepEqual([...g.taken], [...plain.taken])
  }

  const g = start(quick)
  drive(g, hz, 2.52)
  // A pink drink before the puff doesn't count, nor does the green one
  // after it. The latter unlocks directions without cancelling the order.
  assert(g.taken.has('h1') && g.taken.has('h4') && g.taken.has('h5'))
  assert.equal(g.meal.stage, 2)
  assert(g.meal.spare && g.meal.target(g))
  const back = resume(g)
  assert(back.meal.spare)
  drive(back, hz, 11)
  assert.equal(back.meal.drink, 24)
  assert.equal(back.meal.stage, 3, 'missed the rack on the centre line')
  const before = back.points
  drive(back, hz, 7, 0)
  assert.equal(back.points - before, 150)
  const paid = resume(back)
  for (let i = 0; i < 10; i++) drive(paid, hz, i % 2 ? 7 : 11, 0)
  assert.equal(paid.points, back.points, 'same rack cannot pay twice')
  console.log(quick ? 'Countdown' : 'Free Play', hz, 'Hz: three orders, extra drink, reload and reverse')
}

for (const quick of [false, true]) {
  const g = start(quick)
  drive(g, 30, 49.6)
  assert(!g.indoors && g.d > 4 && g.meal.stage === 3)
  drive(g, 30, 10)
  assert(g.indoors && g.meal.returned, 'return upstairs with large cargo')
}

// Boundary fixture: a matched meal is still on the tray at the buzzer.
const late = start(true)
drive(late, 30, 7, 0.85)
late.elapsed = rollLimit - 0.005
late.step(1 / 90, 0, 1)
assert(late.timedOut && !late.meal.returned)
late.freePlay()
drive(late, 30, 10, 0)
assert(late.meal.returned)
console.log('Large-load re-entry and overtime continuation passed')

// Repeat the short return route in the integrated scene. Check the entire
// hall, including hidden objects, so a second dormant sign can't slip by.
let loops = 0, forward = 1, score = 0
let resources: number[] | undefined
const replay = await play({
  start: { ...spawn, d: 0.6, hall: true, yaw: heading },
  seconds: 100,
  hz: 20,
  enter({ game }) {
    game.outing = false
    game.meal.open(game)
  },
  controls({ game, map }) {
    const { u, v } = hallLocal(game.x, game.z)
    if (forward > 0 && u > 11) forward = -1
    if (forward < 0 && u < 7) {
      forward = 1
      assert(game.meal.returned)
      const textures = new Set(), materials = new Set()
      let objects = 0
      map.hall.root.traverse(o => {
        objects++
        if (o instanceof Mesh) {
          materials.add(o.material)
          if (o.material.map) textures.add(o.material.map)
        }
      })
      const counts = [objects, materials.size, textures.size, map.hall.meals.length]
      if (!loops++) {
        resources = counts
        score = game.points
      }
      assert.deepEqual(counts, resources)
      assert.equal(game.points, score)
    }
    return { forward, side: u < 6 ? 0 : Math.max(-1, Math.min(1, 3 * (-1.25 - v))) }
  },
  done: () => loops === 20,
})
assert.equal(loops, 20)
assert.deepEqual(replay.stalls, [])
assert(Math.abs(replay.trace.at(-1)!.elapsed - replay.seconds) < 1e-6)
console.log('20 rack loops: stable objects, materials, textures and diners', resources)
