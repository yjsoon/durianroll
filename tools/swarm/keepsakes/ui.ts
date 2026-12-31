// Reuse the entry-point harness and its four real Flick pickups. Continue in
// the very same tab, with the same game, after the haul test resumes play.
import assert from 'node:assert/strict'
import { loadImage } from '@napi-rs/canvas'
import { Game } from '../../../src/game'

let live: Game
const step = Game.prototype.step
Game.prototype.step = function (...args) {
  live = this
  step.apply(this, args)
}
process.argv[2] = 'haul'
await import('../../../ui-test')
const byId = (id: string) => document.getElementById(id)!
const click = (id: string) => byId(id).click()
const stored = () => JSON.parse(window.localStorage.getItem('sgKeepsakes')!)
const baseline = () => ['sgGuide', 'sgMarketSave', 'sgSave'].map((k) => window.localStorage.getItem(k))
window.dispatchEvent(new window.Event('pagehide'))
const original = baseline()
const state = () => [
  live.x,
  live.z,
  live.yaw,
  live.d,
  live.count,
  live.elapsed,
  live.streetTime,
  live.actors.length,
  document.querySelectorAll('canvas').length,
]
const before = state()
click('book')
assert(byId('keepsakes'), 'missing shelf in Collection')
const pick = (name: string) => {
  const row = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-exhibit]')).find(
    (b) => b.querySelector('b')?.textContent === name,
  )
  assert(row)
  row.click()
  click('keep-pin')
}
pick('Chope tissue')
pick('Bandung')
pick('Curry puff')
const first = ['Chope tissue', 'Bandung', 'Curry puff']
assert.deepEqual(stored().pins, first)
assert(byId('keepsakes').textContent?.includes('Tiong Bahru Market'))
pick('Sweet wrapper')
click('keep-cancel')
assert.deepEqual(stored().pins, first)
pick('Sweet wrapper')
click('keep-1')
click('keep-left')
assert.deepEqual(stored().pins, ['Sweet wrapper', 'Chope tissue', 'Curry puff'])
click('keep-reset')
click('keep-cancel')
click('keep-card')
click('keep-cancel')
await new Promise((resolve) => setTimeout(resolve, 50))
assert(!byId('keepsakes').querySelector('canvas'))
click('keep-card')
for (let i = 0; i < 100 && !byId('keep-save'); i++) await new Promise((resolve) => setTimeout(resolve, 10))
const preview = byId('keepsakes').querySelector('canvas')!
assert(preview, byId('keepsakes').textContent!)
const backing = (preview.getContext('2d') as any).canvas
const png = backing.toBuffer('image/png')
const decoded = await loadImage(png)
assert.equal(decoded.width, 1200)
assert.equal(decoded.height, 800)
preview.toDataURL = () => {
  throw Error('interrupted')
}
click('keep-save')
assert.match(byId('keepsakes').textContent!, /try again/i)
assert.equal(document.querySelectorAll('a[download]').length, 0)
click('keep-cancel')
click('keep-0')
click('keep-unpin')
assert.deepEqual(stored().pins, ['Chope tissue', 'Curry puff'])
click('close')
for (let i = 0; i < 20; i++) {
  click('book')
  assert.equal(byId('keep-0').querySelector('b')?.textContent, 'Chope tissue')
  click('close')
  assert.equal(byId('menu').childElementCount, 0)
  assert.deepEqual(state(), before)
}
click('book')
click('keep-reset')
click('keep-confirm')
assert.deepEqual(stored().pins, [])
click('close')
assert.deepEqual(baseline(), original)
console.log('Before and after: pose, count, elapsed, street clock, actors, canvases', before, state())
console.log('Shelf: replace, cancel, order, PNG, interruption, unpin, 20 re-entries, reset, unchanged saves')
