/** Boot the real entry point under LinkeDOM, the way ui-test.ts does, and
 * expose the live Game, IslandMap, View and Hud that main.ts builds.
 * Disk tiles, a manual frame clock and an in-memory localStorage with the
 * browser's 5 MiB character budget. No production hooks and no browser. */
import { finishTiles } from '../../../tiles-test'
import { parseHTML, HTMLCanvasElement, HTMLInputElement, HTMLButtonElement } from 'linkedom'
import { registerHooks } from 'node:module'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { createCanvas, Path2D, GlobalFonts } from '@napi-rs/canvas'
import type * as T from 'three'
import { LiteRenderer } from '../../../src/lite'
import { Game } from '../../../src/game'
import type { IslandMap } from '../../../src/map'
import type { View } from '../../../src/view'
import type { Hud } from '../../../src/hud'

export const quota = 5 * 1024 * 1024
export type Rig = Awaited<ReturnType<typeof boot>>

export async function boot(query = '', seed: Record<string, string> = {}, enforceQuota = false) {
  // Standalone day trips fetch one local JSON file and never start the island worker.
  const standalone = /[?&]trip=(mandai-wings|supertrees|skyville|container-port|seletar|river-run|kallang-wave|southern-ferry|jewel-interior)\b/.test(
    query,
  )
  registerHooks({
    resolve(spec, context, next) {
      if (spec.endsWith('.css')) return { url: 'data:text/javascript,export default {}', shortCircuit: true }
      return next(spec, context)
    },
  })
  const { window, document } = parseHTML(readFileSync('index.html', 'utf8'))
  const data = new Map<string, string>(Object.entries(seed))
  const used = () => {
    let n = 0
    for (const [k, v] of data) n += k.length + v.length
    return n
  }
  const store = { writes: 0, written: 0, peak: 0, rejected: 0, largest: 0, used }
  const storage = {
    getItem: (k: string) => data.get(k) ?? null,
    setItem(k: string, v: string) {
      store.writes++
      store.written += v.length
      store.largest = Math.max(store.largest, k.length + v.length)
      const next = used() - (data.has(k) ? k.length + data.get(k)!.length : 0) + k.length + v.length
      if (next > quota) {
        store.rejected++
        // Chromium and WebKit throw and keep the previous value.
        if (enforceQuota) throw new DOMException('quota', 'QuotaExceededError')
      }
      data.set(k, v)
      store.peak = Math.max(store.peak, next)
    },
    removeItem: (k: string) => void data.delete(k),
  }
  for (const [font, w] of [
    ['Fredoka', '700'],
    ['Nunito', '900'],
  ])
    GlobalFonts.registerFromPath(
      `node_modules/@fontsource/${font.toLowerCase()}/files/${font.toLowerCase()}-latin-${w}-normal.woff`,
      font,
    )
  const backings = new WeakMap<object, ReturnType<typeof createCanvas>>()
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
  } as never
  let changed = ''
  const location = {
    href: 'https://game.invalid/' + query,
    search: query,
    replace: (s: string) => void (changed = s),
    reload: () => void (changed = 'reload'),
  }
  const matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} })
  Object.assign(window, { matchMedia, localStorage: storage, sessionStorage: storage, location })
  Object.assign(document, { fonts: { ready: Promise.resolve(), load: async () => [] } })
  Object.assign(window.HTMLElement.prototype, {
    showModal(this: { open: boolean }) {
      this.open = true
    },
    close(this: { open: boolean }) {
      this.open = false
    },
    setPointerCapture() {},
  })
  class Worker {
    onmessage!: (event: { data: unknown }) => void
    postMessage(name: string) {
      const data = JSON.parse(gunzipSync(readFileSync('public/map/' + name + '.bin')).toString())
      setImmediate(() => this.onmessage({ data: { name, data } }))
    }
  }
  const callbacks: ((n: number) => void)[] = []
  Object.assign(globalThis, {
    window,
    document,
    Path2D,
    Event: window.Event,
    HTMLInputElement,
    HTMLButtonElement,
    location,
    history: { replaceState() {} },
    addEventListener: window.addEventListener.bind(window),
    innerWidth: 640,
    innerHeight: 360,
    devicePixelRatio: 1,
    matchMedia,
    requestAnimationFrame: (fn: (t: number) => void) => callbacks.push(fn),
    cancelAnimationFrame: () => {},
    Worker,
    fetch: async (path: string) => new Response(readFileSync('public' + path), { status: 200 }),
  })
  // Count submissions instead of rasterising. The caller installs `drawn`.
  const live: {
    drawn?: (scene: T.Scene, camera: T.PerspectiveCamera) => void
    /** Replaces the keyboard for one physics step, e.g. the replay Driver. */
    pilot?: (g: Game, dt: number) => void
    frames: number
  } = { frames: 0 }
  LiteRenderer.prototype.render = function (scene: T.Scene, camera: T.PerspectiveCamera) {
    if (this.backdrop !== undefined) return
    live.frames++
    live.drawn?.(scene, camera)
  }
  const found: { game?: Game; map?: IslandMap; view?: View; hud?: Hud } = {}
  const tick = Game.prototype.step
  let steering = false
  Game.prototype.step = function (...args) {
    found.game = this
    if (!live.pilot || steering) return tick.apply(this, args)
    steering = true
    try {
      live.pilot(this, args[0])
    } finally {
      steering = false
    }
  }
  const { IslandMap: Island } = await import('../../../src/map')
  const { View: Camera } = await import('../../../src/view')
  const { Hud: Panel } = await import('../../../src/hud')
  const update = Island.prototype.update
  Island.prototype.update = function (...args) {
    found.map = this
    update.apply(this, args)
  }
  const draw = Camera.prototype.draw
  Camera.prototype.draw = function (...args) {
    found.view = this
    draw.apply(this, args)
  }
  const refresh = Panel.prototype.update
  Panel.prototype.update = function (...args) {
    found.hud = this
    refresh.apply(this, args)
  }
  await import('../../../src/main')
  const wait = () => new Promise<void>((r) => setImmediate(r))
  const deadline = performance.now() + 120000
  while (!callbacks.length && performance.now() < deadline) await new Promise((r) => setTimeout(r, 4))
  if (!callbacks.length) throw Error('launch: ' + document.getElementById('loadtext')?.textContent)
  let now = performance.now()
  async function step(n: number, ms = 1000 / 30) {
    for (let i = 0; i < n; i++) {
      now += ms
      for (const fn of callbacks.splice(0)) fn(now)
      if (i % 15 === 14) await wait()
    }
    await finishTiles()
    await wait()
  }
  function key(type: 'keydown' | 'keyup', code: string) {
    window.dispatchEvent(Object.assign(new window.Event(type), { code, repeat: false }))
  }
  await step(2)
  const { game, map, view, hud } = found
  if (!standalone && (!game || !map || !view || !hud)) throw Error('entry did not reach the first frame')
  return {
    game: game!,
    map: map!,
    view: view!,
    hud: hud!,
    standalone,
    step,
    key,
    wait,
    data,
    store,
    window,
    document,
    live,
    changed: () => changed,
  }
}
