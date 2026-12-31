// Optional full-page replay. Start a fresh, idle trip in a disposable browser.
// Send the controller tape through the built game's normal Gamepad API.
import { execFileSync } from 'node:child_process'
import assert from 'node:assert/strict'
import { SkyVille } from '../../../src/swarm/skyville/trip'
import { drive } from './drive'

const tape: [number, number, boolean][] = []
const t = new SkyVille(), step = t.step.bind(t)
t.step = (dt, x = 0, y = 0, boost = false) => {
  // Invert the standard controller's radial dead zone and response curve.
  const r = Math.hypot(x, y), u = (Math.sqrt(0.56 ** 2 + 1.76 * r) - 0.56) / 0.88
  const scale = r ? (0.18 + 0.8 * u) / r : 0
  tape.push([x * scale, -y * scale, boost])
  step(dt, x, y, boost)
}
drive(t, 20).lap()

const browser = (...args: string[]) => execFileSync('agent-browser', ['--session', process.argv[2] || 'skyville', '--restore', ...args], { encoding: 'utf8' })
browser('eval', `(() => {
  if (!document.querySelector('#skyville') || !document.body.innerText.includes('60 cm · 0 finds')) throw Error('Start a fresh SkyVille trip')
  const inputs = ${JSON.stringify(tape)}
  const saves = () => JSON.stringify([localStorage.sgSave, localStorage.sgMarketSave])
  const before = saves(), writes = [], save = Storage.prototype.setItem
  Storage.prototype.setItem = function (k, v) { writes.push(k); return save.call(this, k, v) }
  const next = window.requestAnimationFrame, pads = navigator.getGamepads
  const pad = {connected: true, index: 0, mapping: 'standard', buttons: Array.from({length:16}, () => ({pressed:false,value:0})), axes: [0,0,0,0]}
  let time = performance.now(), prev = 0, skip = 3
  window.requestAnimationFrame = fn => next(now => {
    if (prev !== now) { prev = now; time += 50 }
    fn(time)
  })
  navigator.getGamepads = () => {
    if (skip-- > 0) return [pad]
    if (!inputs.length) {
      window.requestAnimationFrame = next
      navigator.getGamepads = pads
      Storage.prototype.setItem = save
      window.skyResult = {hud:document.body.innerText, writes, saved:before === saves(), stamp:localStorage['sgTrip/skyville']}
      return []
    }
    const [x,y,boost] = inputs.shift()
    pad.axes = [x,y,0,0]
    pad.buttons[0].pressed = boost
    return [pad]
  }
  if (document.querySelector('dialog').open) document.querySelector('.resume').click()
})()`)
browser('wait', '--fn', '!!window.skyResult', '--timeout', '120000')
const result = JSON.parse(browser('eval', 'window.skyResult'))
console.log(result)
assert.match(result.hud, /2\/2 blooms · 320 cm · 85 finds/)
assert.match(result.hud, /Both blooms home!/)
assert(result.saved && result.stamp === '1')
assert.deepEqual(result.writes, ['sgTrip/skyville'])
