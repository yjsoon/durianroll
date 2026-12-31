import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { parseHTML } from 'linkedom'

registerHooks({
  resolve(spec, context, next) {
    if (spec.endsWith('.css')) return { url: 'data:text/javascript,export {}', shortCircuit: true }
    return next(spec, context)
  },
})

const { window, document } = parseHTML('<html><body><main id="root"></main></body></html>')
const data = new Map([['sgPace', 'free']])
Object.assign(window, { localStorage: {
  getItem: (key: string) => data.get(key) ?? null,
  setItem: (key: string, value: string) => data.set(key, value),
} })
Object.assign(globalThis, { window, document, location: { search: '' } })
Object.assign(window.HTMLElement.prototype, {
  showModal(this: HTMLDialogElement) { this.open = true },
  close(this: HTMLDialogElement) { this.open = false },
  getClientRects() { return [{}] },
})
// LinkeDOM fires focus events but does not track the active element.
let focused: HTMLElement | undefined
Object.defineProperty(document, 'activeElement', {
  get: () => focused?.isConnected ? focused : document.body,
})
Object.assign(window.HTMLElement.prototype, {
  focus() {
    focused = this
    this.dispatchEvent(new window.Event('focus'))
  },
  getClientRects() {
    return [{}]
  },
})

const { Hud, setup } = await import('../../../src/hud')
const { Game, rollLimit, trials } = await import('../../../src/game')
let resets = 0
function start(game: InstanceType<typeof Game>, panel: string) {
  setup()
  resets = 0
  const hud = new Hud(game, null!, () => resets++, () => {}, {}, false, () => {}, () => {}, null!)
  hud.show(panel)
  return hud
}
const title = () => document.querySelector('#menuTitle')?.textContent
function click(label: string, detail = 0) {
  const button = [...document.querySelectorAll<HTMLButtonElement>('#menu button')].find(b => b.textContent === label)
  assert(button, `missing ${label}`)
  if (detail) {
    const event = new window.Event('click', { bubbles: true })
    button.dispatchEvent(Object.assign(event, { detail }))
  } else button.click()
}
function timeout() {
  return Object.assign(new Game(), { countdown: true, elapsed: rollLimit, result: 'Time’s up!', count: 15 })
}

const game = timeout()
const hud = start(game, 'result')
click('Try another 4 minutes', 1)
assert.equal(resets, 0, 'opening timeout retry must not request a restart')
assert.equal(data.get('sgPace'), 'free')
assert.equal(title(), 'Start a new countdown?')
assert.equal(hud.dialog.querySelector('.primary')?.textContent, 'Back to results')
click('Start new countdown', 2)
click('Start new countdown', 1)
assert.equal(resets, 0, 'a fast second pointer click must not confirm')
assert.equal(data.get('sgPace'), 'free')
click('Back to results')
assert.equal(title(), 'Time’s up!')
click('Try another 4 minutes')
hud.dialog.oncancel?.(new window.Event('cancel') as unknown as Event)
assert.equal(title(), 'Time’s up!')
assert.equal(resets, 0)
assert.equal(game.count, 15)
assert.equal(data.get('sgPace'), 'free')

// A rising on the same sample as a direction falls is discarded. Verify
// the guard on both prompts, then release and deliberately press A again.
const controller = hud.controller
const pad = {
  index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0],
  buttons: Array.from({ length: 16 }, () => ({ pressed: false, value: 0 })),
} as Gamepad
function frame(...pressed: number[]) {
  pad.buttons.forEach((b, i) => Object.assign(b, { pressed: pressed.includes(i) }))
  controller.read([pad])
  controller.menu(hud.dialog, 1 / 60)
}
frame()
assert.equal(document.activeElement?.textContent, 'Continue in Free Play')
frame(13)
assert.equal(document.activeElement?.textContent, 'Try another 4 minutes')
frame(0)
assert.equal(title(), 'Time’s up!', 'D-pad release must not open retry')
frame()
frame(0)
assert.equal(title(), 'Start a new countdown?')
assert.equal(document.activeElement?.textContent, 'Back to results')
for (let i = 0; i < 40; i++) frame(0)
assert.equal(title(), 'Start a new countdown?', 'held A must not activate Back to results')
assert.equal(resets, 0)
frame()
frame(13)
assert.equal(document.activeElement?.textContent, 'Start new countdown')
frame(0)
for (let i = 0; i < 40; i++) frame(0)
assert.equal(title(), 'Start a new countdown?')
assert.equal(resets, 0, 'neither D-pad release nor a held A may discard the roll')
assert.equal(data.get('sgPace'), 'free')
assert.equal(game.count, 15)
frame()
frame(0)
for (let i = 0; i < 40; i++) frame(0)
assert.equal(resets, 1)
assert.equal(data.get('sgPace'), 'countdown')

// Cancelling a retry must leave the very same run available to continue.
const saved = timeout()
const back = start(saved, 'result')
click('Try another 4 minutes')
click('Back to results')
click('Continue in Free Play')
assert(!back.dialog.open)
assert.equal(saved.result, '')
assert.equal(saved.countdown, false)
assert.equal(saved.count, 15)
assert.equal(saved.elapsed, rollLimit)
assert.equal(resets, 0)

const pause = start(Object.assign(new Game(), { elapsed: 12 }), 'pause')
click('Start over')
assert.equal(resets, 0)
assert.match(pause.dialog.querySelector('p')!.textContent!, /deletes your current roll/)
click('Keep rolling')
assert(!pause.dialog.open)
assert.equal(resets, 0)
pause.show('pause')
click('Start over')
click('Restart roll')
assert.equal(resets, 1)

for (const [g, label] of [
  [Object.assign(timeout(), { outing: true }), 'Try another 4 minutes'],
  [Object.assign(new Game(), { won: true, result: 'You win!' }), 'Roll again'],
  [Object.assign(new Game(), { trial: trials[0], result: 'Time’s up!' }), 'Try again'],
] as const) {
  start(g, 'result')
  click(label)
  assert.equal(resets, 1, `${label} in a non-destructive mode should stay one tap`)
}
console.log('Safe restart: timeout cancel/confirm, double-click, D-pad release, held A, Free Play, pause and one-tap modes')
