import assert from 'node:assert/strict'
import { parseHTML } from 'linkedom'
import { CableRide, chosenLine } from '../../../src/cable-ride'
import { Game } from '../../../src/game'
import { CableTouch } from '../../../src/swarm/cable-touch'

function faber() {
  const { document } = parseHTML('<div id="wires"></div>')
  Object.assign(globalThis, { document })
  const wires = document.getElementById('wires')!
  let paused = false
  const touch = new CableTouch(wires, () => !paused)
  const [brake, boost] = wires.querySelectorAll('button')
  const captured = new Set<number>()
  for (const button of [brake, boost]) {
    button.setPointerCapture = (id) => { captured.add(id) }
    button.hasPointerCapture = (id) => captured.has(id)
    button.releasePointerCapture = (id) => { captured.delete(id) }
  }
  const event = (pointerId: number) => ({ pointerId, button: 0, preventDefault() {} }) as PointerEvent
  const game = new Game()
  const ride = (game.cableRide = new CableRide(chosenLine('faber')!))
  Object.assign(game, ride.start)
  ride.place(game)
  return {
    ride, touch, brake, boost, captured, event,
    pause() { paused = true; touch.clear() },
    resume() { paused = false },
    tick(seconds: number) {
      for (let i = 0; !paused && i < seconds * 60; i++) {
        const pace = touch.pace
        game.step(1 / 60, 0, pace === -1 ? -1 : 0, pace === 1)
      }
    },
  }
}

const distances = []
for (const mode of ['brake', 'coast', 'boost'] as const) {
  const run = faber()
  if (mode !== 'coast') run[mode].onpointerdown!(run.event(17))
  run.ride.press(1)
  run.tick(1)
  assert.equal(run.ride.lane, 1, `${mode}: second finger can hop to the right`)
  run.ride.press(-1)
  run.tick(2)
  assert.equal(run.ride.lane, -1, `${mode}: second finger can hop back`)
  const limit = { brake: 14, coast: 34, boost: 50 }[mode]
  assert(Math.abs(run.ride.velocity - limit) < 0.01, `${mode}: wrong speed ${run.ride.velocity}`)
  distances.push(run.ride.s.toFixed(1))
  if (mode !== 'coast') run[mode].onpointerup!(run.event(17))
  run.tick(3)
  assert(Math.abs(run.ride.velocity - 34) < 0.01, `${mode}: release must coast`)
}

const run = faber()
const { brake, boost, captured, event, touch } = run
boost.onpointerdown!(event(3))
brake.onpointerdown!(event(4))
assert.equal(touch.pace, -1, 'Brake takes priority when both are held')
brake.onpointercancel!(event(9))
assert.equal(touch.pace, -1, 'Cancelling another finger does not release Brake')
brake.onpointercancel!(event(4))
assert.equal(touch.pace, 1)
assert(!brake.hasAttribute('data-held'))
boost.onlostpointercapture!(event(3))
assert.equal(touch.pace, 0)
assert(!boost.hasAttribute('data-held'))
boost.onpointerdown!(event(5))
run.tick(1)
const before = run.ride.s
run.pause()
assert(!captured.has(5), 'Pause releases pointer capture')
assert(!boost.hasAttribute('data-held'))
brake.onpointerdown!(event(6))
assert.equal(touch.pace, 0, 'Pause rejects new pace input')
run.tick(1)
assert.equal(run.ride.s, before)
run.resume()
run.tick(3)
assert(Math.abs(run.ride.velocity - 34) < 0.01, 'Resume does not restore the old hold')
boost.onpointerdown!(event(7))
boost.onlostpointercapture!(event(5))
assert.equal(touch.pace, 1, 'Late loss from a cleared hold does not release the new hold')
boost.onpointerup!(event(7))
assert.equal(touch.pace, 0)
console.log(`Faber after 3 s with two wire changes: brake/coast/boost ${distances.join('/')} m; release, cancel, capture loss and pause passed.`)
