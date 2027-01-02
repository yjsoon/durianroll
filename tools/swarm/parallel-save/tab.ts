// One browser tab in its own process, running the real entry point
// (src/main.ts) under LinkeDOM, as ui-test.ts does. Local storage is a
// directory shared with the other tabs, one file per key, so every read sees
// what another process wrote last. The parent (test.ts) plays the player.
import { parseHTML, HTMLCanvasElement, HTMLInputElement, HTMLButtonElement } from 'linkedom'
import { registerHooks } from 'node:module'
import { readFileSync, writeFileSync, rmSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { createCanvas } from '@napi-rs/canvas'
import assert from 'node:assert/strict'

const [dir, query = ''] = process.argv.slice(2)
registerHooks({
  resolve(spec, context, next) {
    if (spec.endsWith('.css')) return { url: 'data:text/javascript,export default {}', shortCircuit: true }
    return next(spec, context)
  },
})
const { LiteRenderer } = await import('../../../src/lite')
const { Game } = await import('../../../src/game')
const { Hud } = await import('../../../src/hud')
const { planeHunt } = await import('../../../src/changi')
const { window, document } = parseHTML(readFileSync('index.html', 'utf8'))
const file = (key: string) => dir + '/' + encodeURIComponent(key)
const localStorage = {
  getItem(key: string) {
    try {
      return readFileSync(file(key), 'utf8')
    } catch {
      return null
    }
  },
  setItem: (key: string, text: string) => writeFileSync(file(key), text),
  removeItem: (key: string) => rmSync(file(key), { force: true }),
}
const tabOnly = new Map<string, string>()
const sessionStorage = {
  getItem: (key: string) => tabOnly.get(key) ?? null,
  setItem: (key: string, text: string) => void tabOnly.set(key, text),
  removeItem: (key: string) => void tabOnly.delete(key),
}
let navigated = ''
const location = {
  href: 'https://game.invalid/' + query,
  search: query,
  replace: (to: string) => {
    navigated = to
  },
  reload: () => {
    navigated = 'reload'
  },
}
const matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} })
let hidden = false,
  focused = false
Object.defineProperty(document, 'hidden', { get: () => hidden })
Object.assign(document, { fonts: { ready: Promise.resolve(), load: async () => [] }, hasFocus: () => focused })
Object.assign(window, { matchMedia, localStorage, sessionStorage, location })
Object.assign(window.HTMLElement.prototype, {
  showModal() {
    this.open = true
  },
  close() {
    this.open = false
  },
  setPointerCapture() {},
})
const backings = new WeakMap()
HTMLCanvasElement.prototype.getContext = function (kind: string) {
  if (kind !== '2d') return null
  if (!backings.has(this) && this.getAttribute('width')) {
    this.width = Number(this.getAttribute('width'))
    this.height = Number(this.getAttribute('height'))
  }
  let c = backings.get(this)
  if (!c || c.width !== this.width || c.height !== this.height) {
    c = createCanvas(this.width || 1, this.height || 1)
    backings.set(this, c)
  }
  return c.getContext('2d')
} as any
class Worker {
  onmessage: any
  postMessage(name: string) {
    const data = JSON.parse(gunzipSync(readFileSync('public/map/' + name + '.bin')).toString())
    setImmediate(() => this.onmessage({ data: { name, data } }))
  }
}
const frames: ((n: number) => void)[] = []
Object.assign(globalThis, {
  window,
  document,
  Event: window.Event,
  HTMLInputElement,
  HTMLButtonElement,
  location,
  addEventListener: window.addEventListener.bind(window),
  innerWidth: 393,
  innerHeight: 852,
  devicePixelRatio: 2,
  matchMedia,
  requestAnimationFrame: (fn: (t: number) => void) => frames.push(fn),
  cancelAnimationFrame: () => {},
  Worker,
})
// The update loop runs in full. Only the raster step is skipped.
LiteRenderer.prototype.render = function () {}
let game: InstanceType<typeof Game> | undefined
const tick = Game.prototype.step
Game.prototype.step = function (...args) {
  game = this
  tick.apply(this, args)
}
let hud: InstanceType<typeof Hud> | undefined
const paint = Hud.prototype.update
Hud.prototype.update = function (...args) {
  hud = this
  return paint.apply(this, args)
}
const complain = console.error
console.error = (...args: unknown[]) => {
  // No GPU here. The game falls back to its canvas renderer by itself.
  if (!String(args[0]).includes('WebGL context')) complain(...args)
}
await import('../../../src/main.ts')
const $ = (id: string) => document.getElementById(id) as any
const deadline = performance.now() + 60000
while (!frames.length && performance.now() < deadline) await new Promise((r) => setTimeout(r, 4))
assert(frames.length, 'No playable frame · ' + $('loadtext')?.textContent)
let now = performance.now()
const step = async (n: number) => {
  for (let i = 0; i < n; i++) {
    now += 1000 / 30
    for (const fn of frames.splice(0)) fn(now)
    if (i % 15 === 0) await new Promise<void>((r) => setImmediate(r))
  }
}
const key = (type: string, code: string) =>
  window.dispatchEvent(Object.assign(new window.Event(type), { code, repeat: false }))
const action = (label: string) => {
  const node = Array.from(document.querySelectorAll('dialog button')).find((b) =>
    b.textContent?.includes(label),
  )
  assert(node, label + ' button missing')
  ;(node as any).click()
}
const show = (visible: boolean) => {
  hidden = !visible
  document.dispatchEvent(new window.Event('visibilitychange'))
}
const focus = (on: boolean) => {
  focused = on
  window.dispatchEvent(new window.Event(on ? 'focus' : 'blur'))
}
const moves: Record<string, (seconds: number) => unknown> = {
  state() {},
  // The player clicks this tab, or switches away from it.
  arrive() {
    show(true)
    focus(true)
    // Hiding a rolling tab pauses it.
    if (!navigated && $('menu').open) action('Resume')
  },
  leave() {
    focus(false)
    show(false)
  },
  // The browser reports a write from another tab.
  notice: () => window.dispatchEvent(new window.Event('storage')),
  // Another window takes the focus. This one stays on screen.
  blur: () => focus(false),
  // A frozen tab runs no frames, so only the events reach it.
  async roll(seconds) {
    key('keydown', 'KeyW')
    await step(seconds * 30)
    key('keyup', 'KeyW')
  },
  // The clock of a visible tab keeps running without input.
  drift: (seconds) => step(seconds * 30),
  // A map jump, as picking Changi from the map does. The roll clock stays put.
  changi: () => hud!.jump(...planeHunt.at),
  trip() {
    $('pause').click()
    action('Day trips')
    action('Jewel after landing')
  },
  reset() {
    $('pause').click()
    action('Start over')
    action('Restart roll')
  },
  close: () => window.dispatchEvent(new window.Event('pagehide')),
}
const report = () => ({ elapsed: game!.elapsed, count: game!.count, x: game!.x, z: game!.z, navigated })
process.on('message', async ([move, seconds]: [string, number]) => {
  await moves[move](seconds)
  process.send!(report())
})
await step(1)
process.send!(report())
