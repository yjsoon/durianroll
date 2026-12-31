import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { registerHooks } from 'node:module'
import { parseHTML } from 'linkedom'
import ts from 'typescript'

// Exercise the integration patch without touching the checkout.
const hudUrl = new URL('../../../src/hud.ts', import.meta.url)
const baseline = process.argv.includes('--baseline')
const source = baseline
  ? undefined
  : execFileSync('patch', ['--batch', '--silent', '--forward', '-o', '-', hudUrl.pathname], {
      input: readFileSync(new URL('integrate.patch', import.meta.url)),
      encoding: 'utf8',
    })
registerHooks({
  resolve(spec, context, next) {
    if (spec.endsWith('.css')) return { url: 'data:text/javascript,export {}', shortCircuit: true }
    return next(spec, context)
  },
  load(url, context, next) {
    if (url === hudUrl.href && source)
      return {
        format: 'module', shortCircuit: true,
        source: ts.transpile(source, { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext }),
      }
    return next(url, context)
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

// Drive the real controller through a held A, then a deliberate D-pad/A choice.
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
frame(13)
frame(0)
assert.equal(title(), 'Start a new countdown?')
for (let i = 0; i < 40; i++) frame(0)
assert.equal(resets, 0)
frame()
frame(13)
frame(0)
assert.equal(resets, 1)
assert.equal(data.get('sgPace'), 'countdown')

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
console.log('Safe restart: timeout cancel/confirm, double-click, held A, pause cancel/confirm, outing/trial/win controls')
