/** One browser tab's worth of the real entry point, for test.ts.
 * node --import tsx tools/swarm/sticky-save/session.ts in.json out.json
 * Boots src/main.ts under LinkeDOM with the given storage, runs a list of
 * steps, and writes back the storage and what it saw. A reload is a second
 * process started from the first one's storage, so no module state, view or
 * game object can leak from the tab that saved to the tab that restores. */
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { registerHooks } from 'node:module'
import { parseHTML, HTMLCanvasElement, HTMLInputElement, HTMLButtonElement } from 'linkedom'
import { createCanvas, loadImage } from '@napi-rs/canvas'
import { tileReader } from '../../../src/relief'
import { LiteRenderer } from '../../../src/lite'
import { Game, type Item } from '../../../src/game'
import { View } from '../../../src/view'
import { trimCargo } from '../../../src/cargo'

export type Step =
  | ['meet', number] // bump stool n while too small to take it
  | ['grow', number] // set the diameter in metres
  | ['take', number] // collect stool n through Game.take
  | ['wait', number] // let the roll clock run for this many seconds
  | ['fill'] // collect every other market item small enough to take
  | ['save'] // leave the page: the real writer runs on pagehide
  | ['see', string] // record the cargo under this label
export type Piece = { id: string; k: number; reclaimed: boolean; at: number; d: number; s: number }
// `evict` is trimCargo's answer for one arrival of every market kind, now
// and after each cooldown: the ID that would leave, 'room' or 'refused'.
export type Seen = { elapsed: number; cargo: Piece[]; stools: string[]; evict: string[]; notice: string }
export type Result = {
  saved?: Record<string, string> // storage as the last 'save' left it
  seen: Record<string, Seen>
  stools: string[]
}

const [input, output] = process.argv.slice(2)
const { storage, steps } = JSON.parse(readFileSync(input, 'utf8')) as {
  storage: Record<string, string>
  steps: Step[]
}

registerHooks({
  resolve(spec, context, next) {
    if (spec.endsWith('.css')) return { url: 'data:text/javascript,export default {}', shortCircuit: true }
    return next(spec, context)
  },
})
tileReader.read = async (id) =>
  (await loadImage('public/map/atlas/' + id + '.webp')) as unknown as HTMLImageElement
const { window, document } = parseHTML(readFileSync('index.html', 'utf8'))
const data = new Map(Object.entries(storage))
const store = {
  getItem: (k: string) => data.get(k) ?? null,
  setItem: (k: string, v: string) => void data.set(k, v),
  removeItem: (k: string) => void data.delete(k),
}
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
const location = { href: 'https://game.invalid/', search: '', replace() {}, reload() {} }
const matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} })
Object.assign(window, { matchMedia, localStorage: store, sessionStorage: store, location })
Object.assign(document, { fonts: { ready: Promise.resolve(), load: async () => [] } })
Object.assign(window.HTMLElement.prototype, {
  showModal(this: any) {
    this.open = true
  },
  close(this: any) {
    this.open = false
  },
  setPointerCapture() {},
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
// The simulation and cargo bookkeeping run every frame. Only rasterising
// is skipped, as in ui-test.ts.
LiteRenderer.prototype.render = function () {}
const complain = console.error
console.error = (...args: unknown[]) => {
  if (args.length === 1 && String(args[0]).includes('WebGL context')) return
  complain(...args)
}
// main.ts keeps its game and view private. Observe the instances it made.
let game: Game | undefined, view: View | undefined
const tick = Game.prototype.step
Game.prototype.step = function (...args) {
  game = this
  tick.apply(this, args)
}
const draw = View.prototype.draw
View.prototype.draw = function (...args) {
  view = this
  return draw.apply(this, args)
}

await import('../../../src/main.ts')
const el = (id: string) => document.getElementById(id) as any
const deadline = performance.now() + 45000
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
await frame(2)
assert(game && view, 'main.ts never stepped its game or drew its view')
const g = game as Game,
  v = view as View
const key = (type: string, code: string) =>
  window.dispatchEvent(Object.assign(new window.Event(type), { code, repeat: false }))

// The same five market stools in every tab, nearest first. A sixth,
// 'kopistool', stands in the spawn aisle where a rolling fruit can take it.
const from = { x: g.x, z: g.z }
const reach = (t: Item) => Math.hypot(t.x - from.x, t.z - from.z)
const stools = g.stock
  .filter((t) => t.k === 8 && t.id !== 'kopistool')
  .sort((a, b) => reach(a) - reach(b))
  .slice(0, 5)
assert.equal(stools.length, 5)
const ours = new Set(stools.map((t) => t.id))
const seen: Record<string, Seen> = {}
let saved: Record<string, string> | undefined
const kinds = new Map<number, Item>()
for (const t of g.stock) if (!kinds.has(t.k)) kinds.set(t.k, t)
function evictions() {
  const list: string[] = []
  for (const later of [0, 4.5, 11.5, 12.5])
    for (const t of kinds.values())
      for (const priority of [false, true]) {
        const i = trimCargo(v.stickers, t, g.elapsed + later, priority)
        list.push(i === -1 ? 'room' : i === -2 ? 'refused' : v.stickers[i].userData.item.id)
      }
  return list
}
const cargo = (): Piece[] =>
  v.stickers.map((o) => {
    const a = o.userData,
      item = a.item as Item
    return { id: item.id, k: item.k, reclaimed: a.reclaimed === true, at: a.at, d: a.d, s: a.original }
  })

for (const step of steps) {
  const stool = stools[step[1] as number]
  if (step[0] === 'meet') {
    // Game.touch calls this after a hard knock from an object four times
    // too big. Everything from here to the pickup is the shipped code.
    g.hitPower = 0.6
    g.second.bump(g, stool)
    assert.equal(g.second.target, stool, 'the stool is not a second-helping target at ' + g.d)
  } else if (step[0] === 'grow') g.d = step[1]
  else if (step[0] === 'take') {
    const before = g.count
    g.take(stool)
    assert.equal(g.count, before + 1, stool.id + ' is not collectible at ' + g.d)
  } else if (step[0] === 'wait') {
    // One frame of input starts a restored roll's clock, as a player would.
    const until = g.elapsed + step[1]
    key('keydown', 'KeyW')
    await frame(1)
    key('keyup', 'KeyW')
    for (let n = 0; g.elapsed < until; n++) {
      assert(n < 3000, 'the roll clock is not running')
      await frame(1)
    }
  } else if (step[0] === 'fill') {
    for (const t of g.stock) if (t.k !== 8) g.take(t)
  } else if (step[0] === 'save') {
    window.dispatchEvent(new window.Event('pagehide'))
    saved = Object.fromEntries(data)
  } else {
    const list = cargo()
    // Rolling a few centimetres must not pick up a stool of its own.
    for (const p of list) assert(p.k !== 8 || ours.has(p.id), 'stray stool ' + p.id)
    seen[step[1]] = {
      elapsed: g.elapsed,
      cargo: list,
      stools: list.filter((p) => p.k === 8).map((p) => p.id),
      evict: evictions(),
      notice: String(el('toasts')?.textContent ?? ''),
    }
  }
}
const result: Result = { saved, seen, stools: stools.map((t) => t.id) }
writeFileSync(output, JSON.stringify(result))
process.exit(0)
