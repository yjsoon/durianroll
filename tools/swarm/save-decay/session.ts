/** One browser tab of the real entry point, for test.ts.
 * node --import tsx tools/swarm/save-decay/session.ts in.json out.json
 * Boots src/main.ts under LinkeDOM at the given URL and storage, runs a list
 * of steps and writes back the storage, any navigation and what it saw. A
 * reload is a second process started from the first one's storage, so no
 * module state, HUD or game object leaks from the tab that saved. */
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { registerHooks } from 'node:module'
import { parseHTML, HTMLCanvasElement, HTMLInputElement, HTMLButtonElement } from 'linkedom'
import { createCanvas, loadImage } from '@napi-rs/canvas'
import ts from 'typescript'
import { entry, mainUrl } from './patch'
import { tileReader } from '../../../src/relief'
import { LiteRenderer } from '../../../src/lite'
import type { Hud } from '../../../src/hud'
import type { Game } from '../../../src/game'

export type Step =
  | ['roll', number] // hold W until the roll clock gains this many seconds or the roll ends
  | ['clock', number] // set the roll clock, standing in for minutes of rolling
  | ['click', string] // activate the menu button with this label
  | ['escape'] // dismiss the open menu as Escape does
  | ['leave'] // leave the page: the real writer runs on pagehide
  | ['see', string] // record the roll, HUD and storage under this label
export type Slot = { countdown?: boolean; quick?: boolean; elapsed: number; version?: number } | null
export type Seen = {
  countdown: boolean
  quick: boolean
  elapsed: number
  remaining: number
  result: string
  timedOut: boolean
  panel: string
  title: string
  actions: string[]
  primary: string
  pace: string
  clock: string
  pressed: string
  market: Slot
  street: Slot
  preference: string | null
}
export type Tab = {
  url: string
  local: Record<string, string>
  steps: Step[]
  baseline?: boolean
}
export type Result = { local: Record<string, string>; replaced: string[]; seen: Record<string, Seen> }

const [input, output] = process.argv.slice(2)
const tab = JSON.parse(readFileSync(input, 'utf8')) as Tab

// Run the entry point with or without integrate.patch, whichever the
// checkout holds. The patch is applied in memory and never written to src/.
const source = entry(!!tab.baseline)
registerHooks({
  resolve(spec, context, next) {
    if (spec.endsWith('.css')) return { url: 'data:text/javascript,export default {}', shortCircuit: true }
    return next(spec, context)
  },
  load(url, context, next) {
    if (url !== mainUrl.href || source === undefined) return next(url, context)
    return {
      format: 'module',
      shortCircuit: true,
      source: ts.transpile(source, { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext }),
    }
  },
})
tileReader.read = async (id) =>
  (await loadImage('public/map/atlas/' + id + '.webp')) as unknown as HTMLImageElement
const { window, document } = parseHTML(readFileSync('index.html', 'utf8'))
const stored = (data: Map<string, string>) => ({
  getItem: (k: string) => data.get(k) ?? null,
  setItem: (k: string, v: string) => void data.set(k, v),
  removeItem: (k: string) => void data.delete(k),
})
const local = new Map(Object.entries(tab.local))
const backings = new WeakMap<object, any>()
HTMLCanvasElement.prototype.getContext = function (this: any, kind: string) {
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
const replaced: string[] = []
const location = {
  href: tab.url,
  search: new URL(tab.url).search,
  replace: (url: string) => void replaced.push(String(url)),
  reload() {},
}
const matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} })
Object.assign(window, {
  matchMedia,
  localStorage: stored(local),
  sessionStorage: stored(new Map()),
  location,
})
Object.assign(document, { fonts: { ready: Promise.resolve() } })
Object.assign(window.HTMLElement.prototype, {
  showModal(this: any) {
    this.open = true
  },
  close(this: any) {
    this.open = false
  },
  setPointerCapture() {},
  getClientRects: () => [{}],
})
class Worker {
  onmessage: any
  postMessage(name: string) {
    const data = JSON.parse(gunzipSync(readFileSync('public/map/' + name + '.bin')).toString())
    setImmediate(() => this.onmessage({ data: { name, data } }))
  }
}
const callbacks: ((n: number) => void)[] = []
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
  requestAnimationFrame: (fn: (t: number) => void) => callbacks.push(fn),
  cancelAnimationFrame: () => {},
  Worker,
})
// The simulation, HUD and save bookkeeping run every frame. Only
// rasterising is skipped, as in ui-test.ts.
LiteRenderer.prototype.render = function () {}
const complain = console.error
console.error = (...args: unknown[]) => {
  if (args.length === 1 && String(args[0]).includes('WebGL context')) return
  complain(...args)
}
// main.ts keeps its game and HUD private. It draws the HUD once before the
// first frame, also when a restored roll opens straight on its result.
let hud: Hud | undefined
const view = (await import('../../../src/hud')).Hud.prototype
const update = view.update
view.update = function (...args) {
  hud = this
  return update.apply(this, args)
}

await import('../../../src/main.ts')
const el = (id: string) => document.getElementById(id) as any
const deadline = performance.now() + 60000
while (!callbacks.length && performance.now() < deadline) await new Promise((r) => setTimeout(r, 4))
assert(callbacks.length, 'No playable frame · ' + el('loadtext')?.textContent)
let now = performance.now()
const frame = async (n: number) => {
  for (let i = 0; i < n; i++) {
    now += 1000 / 30
    for (const fn of callbacks.splice(0)) fn(now)
    if (i % 15 === 0) await new Promise<void>((r) => setImmediate(r))
  }
}
assert(hud, 'main.ts never drew its HUD')
const h = hud as Hud,
  g = h.g as Game
const key = (type: string, code: string) =>
  window.dispatchEvent(Object.assign(new window.Event(type), { code, repeat: false }))
const buttons = () => [...document.querySelectorAll('#menu button.action')] as HTMLButtonElement[]
const slot = (name: string): Slot => {
  const s = JSON.parse(local.get(name) ?? 'null')
  return s && { countdown: s.countdown, quick: s.quick, elapsed: s.elapsed, version: s.version }
}
const seen: Record<string, Seen> = {}
for (const step of tab.steps) {
  if (step[0] === 'roll') {
    // One held key starts a restored roll's clock, as a player would.
    const until = g.elapsed + step[1]
    key('keydown', 'KeyW')
    for (let n = 0; g.elapsed < until && !g.result; n++) {
      assert(n < 3000, 'the roll clock is not running')
      await frame(1)
    }
    key('keyup', 'KeyW')
    await frame(1)
  } else if (step[0] === 'clock') g.elapsed = step[1]
  else if (step[0] === 'click') {
    const button = buttons().find((b) => b.textContent === step[1])
    assert(
      button,
      'no “' +
        step[1] +
        '” to click · ' +
        el('pace').textContent +
        ' · ' +
        (h.dialog.open ? 'menu “' + el('menuTitle')?.textContent + '”' : 'no menu open'),
    )
    button.click()
    await frame(2)
  } else if (step[0] === 'escape') {
    assert(h.dialog.open && typeof h.dialog.oncancel === 'function', 'no menu to dismiss')
    h.dialog.oncancel(new window.Event('cancel') as unknown as Event)
    await frame(2)
  } else if (step[0] === 'leave') window.dispatchEvent(new window.Event('pagehide'))
  else {
    const open = h.dialog.open
    seen[step[1]] = {
      countdown: g.countdown,
      quick: g.quick,
      elapsed: g.elapsed,
      remaining: g.remaining,
      result: g.result,
      timedOut: g.timedOut,
      panel: open ? h.panel : '',
      title: open ? String(el('menuTitle')?.textContent ?? '') : '',
      actions: open ? buttons().map((b) => String(b.textContent)) : [],
      primary: open ? String(document.querySelector('#menu button.primary')?.textContent ?? '') : '',
      pace: String(el('pace').textContent).replace(String(el('clock')?.textContent), ''),
      clock: String(el('clock')?.textContent ?? ''),
      pressed: String(el('pace').getAttribute('aria-pressed')),
      market: slot('sgMarketSave'),
      street: slot('sgSave'),
      preference: local.get('sgPace') ?? null,
    }
  }
}
const result: Result = { local: Object.fromEntries(local), replaced, seen }
writeFileSync(output, JSON.stringify(result))
process.exit(0)
