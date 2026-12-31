// Run the real entry point and Game with the same local DOM, canvas and disk
// worker approach as ui-test.ts, without relying on a browser or a GPU.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { registerHooks } from 'node:module'
import { gunzipSync } from 'node:zlib'
import { createCanvas } from '@napi-rs/canvas'
import { parseHTML, HTMLCanvasElement, HTMLInputElement, HTMLButtonElement } from 'linkedom'
import { Game } from '../../../src/game'
import { LiteRenderer } from '../../../src/lite'

const devices = ['keyboard', 'touch', 'gamepad']
const device = process.argv[2]
if (!device) {
  const failures = devices.filter((name) => {
    const child = spawnSync(process.execPath, ['--import', 'tsx', import.meta.filename, name], { stdio: 'inherit' })
    if (child.error) throw child.error
    return child.status !== 0
  })
  assert.deepEqual(failures, [], 'Visible-blur regression failures')
  process.exit(0)
}
assert(devices.includes(device))
registerHooks({
  resolve(spec, context, next) {
    if (spec.endsWith('.css')) return { url: 'data:text/javascript,export default {}', shortCircuit: true }
    return next(spec, context)
  },
})
const { document, window } = parseHTML(readFileSync('index.html', 'utf8'))
const location = { href: 'https://game.invalid/?pace=countdown', search: '?pace=countdown' }
const matchMedia = (query: string) => ({ matches: device === 'touch' && query === '(pointer: coarse)' })
const storage = new Map<string, string>()
Object.assign(window, {
  location,
  matchMedia,
  localStorage: {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => storage.set(key, value),
    removeItem: (key: string) => storage.delete(key),
  },
})
Object.assign(document, { hidden: false, fonts: { ready: Promise.resolve() } })
Object.assign(window.HTMLElement.prototype, {
  showModal() { this.open = true },
  close() { this.open = false },
  setPointerCapture() {},
  getClientRects() { return [{}] },
})
const backings = new WeakMap<HTMLCanvasElement, ReturnType<typeof createCanvas>>()
HTMLCanvasElement.prototype.getContext = function (kind: string) {
  if (kind !== '2d') return null
  const w = this.width || Number(this.getAttribute('width')) || 1
  const h = this.height || Number(this.getAttribute('height')) || 1
  let backing = backings.get(this)
  if (!backing || backing.width !== w || backing.height !== h) {
    backing = createCanvas(w, h)
    backings.set(this, backing)
  }
  return backing.getContext('2d')
}
class Worker {
  onmessage!: (event: { data: unknown }) => void
  postMessage(name: string) {
    const data = JSON.parse(gunzipSync(readFileSync(`public/map/${name}.bin`)).toString())
    setImmediate(() => this.onmessage({ data: { name, data } }))
  }
}
const callbacks: FrameRequestCallback[] = []
Object.assign(globalThis, {
  window, document, location, matchMedia, Worker, HTMLInputElement, HTMLButtonElement,
  Event: window.Event,
  addEventListener: window.addEventListener.bind(window),
  innerWidth: 393,
  innerHeight: 852,
  devicePixelRatio: 1,
  requestAnimationFrame: (fn: FrameRequestCallback) => callbacks.push(fn),
  cancelAnimationFrame: () => {},
})
const pad = {
  index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0],
  buttons: Array.from({ length: 16 }, () => ({ pressed: false, value: 0 })),
}
Object.defineProperty(navigator, 'getGamepads', { value: () => device === 'gamepad' ? [pad] : [] })
LiteRenderer.prototype.render = () => {}
let game!: Game
const gameStep = Game.prototype.step
Game.prototype.step = function (...args) {
  game = this
  return gameStep.apply(this, args)
}

await import('../../../src/main.ts')
const el = (id: string) => document.getElementById(id)!
const deadline = performance.now() + 45000
while (el('hud').hidden && el('retry').hidden && performance.now() < deadline)
  await new Promise((resolve) => setTimeout(resolve, 4))
assert.equal(el('hud').hidden, false, el('loadtext').textContent ?? 'Game did not launch')

let now = performance.now()
async function frames(count: number) {
  for (let i = 0; i < count; i++) {
    assert(callbacks.length, 'The frame loop must keep scheduling while blurred or paused')
    now += 1000 / 30
    for (const fn of callbacks.splice(0)) fn(now)
    if (i % 15 === 0) await new Promise<void>((resolve) => setImmediate(resolve))
  }
}
const event = (type: string, props = {}) => window.dispatchEvent(Object.assign(new window.Event(type), props))
const position = () => [game.x, game.z]
const sample = () => ({ elapsed: game.elapsed, position: position() })
const canvas = el('view') as unknown as HTMLCanvasElement
const menu = el('menu') as unknown as HTMLDialogElement
function roll(pointerId: number) {
  if (device === 'keyboard') event('keydown', { code: 'KeyW', repeat: false })
  else if (device === 'touch') {
    const touch = { pointerType: 'touch', pointerId, clientX: 80, clientY: 590 }
    event('pointerdown')
    canvas.onpointerdown!(touch as PointerEvent)
    canvas.onpointermove!({ ...touch, clientY: 450 } as PointerEvent)
  } else pad.axes[1] = -1
}

await frames(4)
assert(game.countdown && !game.moving)
event('blur')
await frames(4)
assert(!menu.open && game.elapsed === 0, `${device}: idle Countdown must not open the pause menu`)
event('focus')
await frames(2) // Let the controller observe neutral after blur's release().

const start = sample()
roll(1)
await frames(30)
const before = sample()
assert(before.elapsed > 0.9 && game.moving, `${device}: Countdown never started`)
assert.notDeepEqual(before.position, start.position, `${device}: input did not move the durian`)
assert(Math.hypot(game.vx, game.vz) > 0.1, `${device}: blur must interrupt active movement`)
assert.equal(el('tips').classList.contains('using-pad'), device === 'gamepad')
if (device === 'touch') assert(!el('stick').hidden)

event('blur') // Window event only: no visibilitychange, no input release.
await frames(45)
assert.equal(document.hidden, false)
assert.deepEqual(sample(), before, `${device}: visible blur must freeze timer and position`)
assert(menu.open && !el('recover').open, `${device}: blur must open the ordinary pause menu`)
assert(el('stick').hidden)

pad.axes[1] = 0
event('focus')
await frames(12)
assert(menu.open, `${device}: focus alone must not resume`)
assert.deepEqual(sample(), before, `${device}: still frozen after focus, before explicit resume`)
const resume = [...menu.querySelectorAll('button')].find((button) => button.textContent?.trim() === 'Resume')
assert(resume, 'Missing Resume action')
resume.click()
assert(!menu.open)
await frames(25)
assert(game.elapsed > before.elapsed, `${device}: Resume did not restart Countdown`)
assert(Math.hypot(game.vx, game.vz) < 0.02, `${device}: held input leaked through Resume`)
const resumed = sample()
roll(2)
await frames(30)
assert.notDeepEqual(position(), resumed.position, `${device}: fresh input did not move after resume`)
console.log(`${device}: timer and position froze for 45 blurred + 12 refocused frames, then resumed`)

el('pace').click()
assert(!game.countdown && game.moving)
const free = sample()
event('blur')
await frames(4)
if (device === 'gamepad') {
  assert(menu.open, 'Free Play must keep the existing gamepad blur pause')
  assert.deepEqual(sample(), free)
} else {
  assert(!menu.open, `${device}: visible blur must not pause Free Play`)
  assert(game.elapsed > free.elapsed)
}
