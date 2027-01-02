/** Exercise the entry point, HUD and replay controls under a local DOM.
 * LinkeDOM handles markup and events but has no layout or graphics engine.
 * We substitute disk tiles, dialog methods, a canvas backing and a clock.
 * This test is deliberately independent of a browser or a live site. */
import { finishTiles } from './tiles-test'
import { tileReader } from './src/relief'
import { parseHTML, HTMLCanvasElement, HTMLInputElement, HTMLButtonElement } from 'linkedom'
import { registerHooks } from 'node:module'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { radarPickups } from './src/radar'
import { createCanvas, Path2D, GlobalFonts } from '@napi-rs/canvas'
import { LiteRenderer } from './src/lite'
import { Game } from './src/game'
import { relaxed as turns } from './src/drive'
import { aisle, world, heading } from './src/market'
import { Vector3, type Object3D } from 'three'
import { spawnSync } from 'node:child_process'
import assert from 'node:assert/strict'
import { mock } from 'node:test'
if (
  ['erp', 'cruise', 'roads', 'shared', 'controls', 'detour', 'freeRoll', 'onCourse', 'offshore'].includes(
    process.argv[2],
  )
)
  Object.assign(globalThis, { Path2D })
const mode = process.argv[2]
const production = mode === 'bundle' || process.argv.includes('--built')
// Each dynamic route has to exercise the real launch and return path in a
// fresh DOM. Use the registry slugs on the CLI except for the three legacy
// scenarios, whose original names remain supported.
const tripCases: Record<string, string> = {
  jewel: 'jewel-interior',
  orchard: 'orchard-underground',
  river: 'river-run',
  skyville: 'skyville',
  seletar: 'seletar',
  'container-port': 'container-port',
  supertrees: 'supertrees',
  'trick-lines': 'trick-lines',
  'kallang-wave': 'kallang-wave',
  'little-india': 'little-india',
  'kopi-lab': 'kopi-lab',
  'junction-rally': 'junction-rally',
  soundwalk: 'soundwalk',
  'southern-ferry': 'southern-ferry',
  'mandai-wings': 'mandai-wings',
  'night-lap': 'night-lap',
}
const solo: Record<string, { root: string; pause: string; resume: string; url?: string }> = {
  'southern-ferry': { root: 'ferry', pause: '#sf-pause', resume: '#sf-resume', url: 'shore.json' },
  'night-lap': { root: 'nightLap', pause: '.pause', resume: '.resume' },
  'mandai-wings': { root: 'mandai', pause: '.pause', resume: '.resume' },
  skyville: { root: 'skyville', pause: '.actions button:last-child', resume: '.resume', url: 'dawson.json' },
  seletar: { root: 'seletar', pause: '.pause', resume: '.go' },
  'container-port': { root: 'port', pause: '#pt-pause', resume: '#pt-resume', url: 'quay.json' },
  supertrees: { root: 'grove', pause: '#sg-pause', resume: '#sg-resume', url: 'paths.json' },
  'kallang-wave': { root: 'kallang', pause: '.pause', resume: '.resume' },
}
const specials: Record<string, string> = {
  'little-india': 'tekka',
  'kopi-lab': 'kopiOrder',
  'trick-lines': 'timer',
  'junction-rally': 'rally',
  soundwalk: 'soundwalk',
}
if (!mode || mode === '--trips') {
  const trips = Object.keys(tripCases)
  const all = [
    'controls',
    'detour',
    'dayTrips',
    ...trips,
    'trial',
    'shared',
    'postal',
    'terrace',
    'roads',
    'cruise',
    'erp',
    'wrongPostal',
    'pace',
    'rallyStart',
    'rallyRestart',
    'countdown',
    'airport',
    'ferry',
    'port',
    'faber',
    'sentosa',
    'walks',
    'catWalk',
    'beachWalk',
    'walkNetwork',
    'walkNeighbour',
    'walkLate',
    'walkSlow',
    'walkSlowBack',
    'walkChunkFail',
    'parks',
    'kueh',
    'hoops',
    'football',
    'slide',
    'flick',
    'controller',
    'controllerClues',
    'haul',
    'streetBoard',
    'electric',
    'replay',
    'train',
    'lunch',
    'rank',
    'troop',
    'shenton',
    'bugis',
    'deck',
    'restore',
    'reset',
    'offshore',
    'invalid',
    'interrupted',
    'paceLaunch',
    'network',
    'night',
    'nightLink',
    'nightVisit',
    'freeRoll',
    'onCourse',
  ]
  const suite = mode === '--trips' ? (production ? trips : ['dayTrips', ...trips]) : all
  for (const name of suite) {
    const proc = spawnSync(
      process.execPath,
      ['--import', 'tsx', 'ui-test.ts', name, ...(production ? ['--built'] : [])],
      { stdio: 'inherit' },
    )
    assert.equal(proc.status, 0, 'Test failed ' + name)
  }
  process.exit(0)
}
const chunk = new RegExp('/(' + Object.values(tripCases).join('|') + ')-[\\w-]+\\.js$')
const loadedTrips = new Set<string>()
registerHooks({
  resolve(spec, context, next) {
    if (production) {
      const scene = chunk.exec(spec)
      if (scene) loadedTrips.add(scene[1])
    }
    if (spec.endsWith('.css')) return { url: 'data:text/javascript,export default {}', shortCircuit: true }
    return next(spec, context)
  },
})
const html = readFileSync(production ? 'dist/index.html' : 'index.html', 'utf8')
const { window, document } = parseHTML(html)
const $ = (id: string) => document.getElementById(id) as any
assert(document.querySelector('#waking .board .logo'), 'the inline signboard must be available before the game loads')
const wait = () => new Promise<void>((r) => setImmediate(r))
const data = new Map<string, string>()
if (mode === 'paceLaunch') data.set('sgPace', 'free')
// A preference from Free Play must not hide a special objective.
if (['airport', 'port', 'walks', 'hoops', 'offshore'].includes(mode)) data.set('sgDirections', 'off')
const existing = JSON.stringify({
  x: -2637,
  z: 0,
  d: 1.24,
  bank: 0,
  count: 15,
  elapsed: 3,
  taken: ['h0', 'h1'],
  onDeck: true,
  yaw: 2.479,
})
if (mode === 'rallyRestart')
  data.set('sgMarketSave', JSON.stringify({ ...JSON.parse(existing), rallyClock: { left: 0.25, hits: 0, attempts: 0 } }))
if (
  [
    'replay',
    'train',
    'lunch',
    'rank',
    'troop',
    'shenton',
    'bugis',
    'deck',
    'roads',
    'cruise',
    'erp',
    'restore',
    'trial',
    'shared',
    'airport',
    'ferry',
    'port',
    'faber',
    'sentosa',
    'walks',
    'catWalk',
    'beachWalk',
    'parks',
    'kueh',
    'hoops',
    'football',
    'slide',
    'streetBoard',
    'electric',
    'postal',
    'terrace',
    'wrongPostal',
  ].includes(mode)
)
  data.set('sgMarketSave', existing)
const tiles: string[] = []
if (mode === 'detour')
  data.set('sgMarketSave', JSON.stringify({ ...JSON.parse(existing), x: -2613, z: -34, d: 20, onDeck: false, elapsed: 36 }))
if (mode === 'offshore') {
  const read = tileReader.read
  tileReader.read = (id) => {
    tiles.push(id)
    return read(id)
  }
  data.set(
    'sgMarketSave',
    JSON.stringify({
      ...JSON.parse(existing),
      x: -4550,
      z: 3400,
      d: 3500,
      sea: true,
      onDeck: false,
      count: 3800,
      collectedIslands: 1,
      taken: ['i40', 'LMarina Bay Sands'],
      sticky: [
        null,
        { item: { k: 9999 } },
        {
          item: { k: -3, id: 'i40', idx: 40, name: 'Pulau Jong', s: 239, r: 60, yaw: 0 },
          p: [0, 0.45, 0],
          q: [0, 0, 0, 1],
          d: 2800,
          s: 0.34,
        },
      ],
      rotation: [0, 0, 0, 1],
      moving: true,
      won: true,
      step: null,
    }),
  )
}
if (mode === 'invalid') {
  data.set('sgGuide', '["one", "two"]')
  data.set('sgMarketSave', JSON.stringify({ ...JSON.parse(existing), d: 0, step: null }))
}
const raceMode = mode === 'night-lap'
const riverMode = mode === 'river'
// Siloso's local survey arrives late, without failing, on a walk link.
const slowWalk = mode === 'walkSlow' || mode === 'walkSlowBack'
const survey =
  riverMode || slowWalk
    ? { requested: Promise.withResolvers<void>(), release: Promise.withResolvers<void>() }
    : undefined
const tripMode = Object.hasOwn(tripCases, mode)
const standalone = riverMode || Object.hasOwn(solo, mode)
const custom = solo[mode]
if (standalone && !raceMode)
  Object.assign(globalThis, {
    fetch: async (path: string) => {
      const expected = riverMode
        ? '/swarm/river-run/river.json'
        : custom.url && '/swarm/' + mode + '/' + custom.url
      assert(expected)
      assert.equal(path, expected)
      if (survey) {
        survey.requested.resolve()
        await survey.release.promise
      }
      return new Response(readFileSync((production ? 'dist' : 'public') + path), { status: 200 })
    },
    Worker: class {
      constructor() {
        throw Error('Standalone trips must not boot the island worker')
      }
    },
  })
const orchardWalk = ['walkNetwork', 'walkNeighbour', 'walkLate'].includes(mode)
const savedRoll = orchardWalk || slowWalk || mode === 'walkChunkFail'
if (tripMode || savedRoll) {
  data.set('sgMarketSave', existing)
  data.set('sgSave', 'remember-street-slot')
  data.set('sgTrial', '0')
}
const storage = {
  getItem: (key: string) => data.get(key) ?? null,
  setItem: (k: string, v: string) => data.set(k, v),
  removeItem: (k: string) => data.delete(k),
}
for (const [font, w] of [
  ['Fredoka', '700'],
  ['Nunito', '900'],
]) {
  GlobalFonts.registerFromPath(
    'node_modules/@fontsource/' +
      font.toLowerCase() +
      '/files/' +
      font.toLowerCase() +
      '-latin-' +
      w +
      '-normal.woff',
    font,
  )
}
const backings = new WeakMap()
HTMLCanvasElement.prototype.getContext = function (kind: string) {
  if (kind !== '2d') return null
  // LinkeDOM does not copy the dimensions on a parsed canvas to the
  // backing element until these IDL properties are explicitly set.
  if (!backings.has(this) && this.getAttribute('width')) {
    this.width = Number(this.getAttribute('width'))
    this.height = Number(this.getAttribute('height'))
  }
  let c = backings.get(this)
  if (!c || c.width !== this.width || c.height !== this.height) {
    c = createCanvas(this.width || 1, this.height || 1)
    backings.set(this, c)
  }
  const ctx = c.getContext('2d')
  if (!ctx.testImages) {
    ctx.testImages = true
    const draw = ctx.drawImage.bind(ctx)
    ctx.drawImage = (v: any, ...rest: any[]) => draw(backings.get(v) ?? v, ...rest)
  }
  return ctx
} as any
const shortRide = ['train', 'lunch', 'rank', 'troop'].includes(mode)
const initialQuery =
  slowWalk || mode === 'walkChunkFail' ? '?walk=siloso&save=street' :
  orchardWalk ? '?walk=orchard&save=street' :
  mode === 'nightVisit' ? '?at=1.2914905,103.8642718&heading=27.85&d=1.8&night=1' :
  mode === 'nightLink' ? '?night=1' :
  mode === 'streetBoard'
    ? '?sign=Sennett+Ave'
    : mode === 'electric'
      ? '?bus=107&stop=03129'
      : mode === 'port'
        ? '?port=1'
        : mode === 'erp'
          ? '?road=ERP+ECP&cruise=1'
          : mode === 'cruise'
            ? '?road=PIE+Exit+12+Tuas&cruise=1&exit=1'
            : mode === 'roads'
              ? '?road=PIE'
              : shortRide || mode === 'ferry' || mode === 'deck' || mode === 'shenton' || mode === 'bugis'
                ? '?watch=' + mode + (mode === 'lunch' ? '&save=street' : '')
                : mode === 'postal'
                  ? '?postal=521619'
                  : mode === 'wrongPostal'
                    ? '?postal=000000'
                    : mode === 'shared'
                      ? '?at=1.27850,103.84966&heading=30&d=2'
                      : mode === 'airport'
                        ? '?changi=1'
                        : mode === 'replay'
                          ? '?watch=mbs'
                          : mode === 'trial'
                            ? '?trial=0'
                            : mode === 'freeRoll'
                              ? '?pace=free'
                              : ''
const afterSchool = ['kueh', 'hoops', 'football', 'slide'].includes(mode)
const rideMode = ['faber', 'sentosa'].includes(mode)
const query = tripMode
  ? '?trip=' + tripCases[mode] + '&save=street'
  : mode === 'beachWalk'
    ? '?walk=siloso'
    : mode === 'walks'
      ? '?walk=macritchie'
      : mode === 'parks'
        ? '?park=Bishan-Ang+Mo+Kio+Park'
        : mode === 'catWalk'
          ? '?walk=cats'
          : mode === 'terrace'
            ? '?row=Koon+Seng+Road'
            : rideMode
              ? '?cable=' + mode
              : afterSchool
                ? '?play=' + mode
                : ['paceLaunch', 'countdown', 'onCourse'].includes(mode)
                  ? '?pace=countdown'
                  // These two fixtures measure the fast dash and its exact four-item haul.
                  : mode === 'flick' || mode === 'haul'
                    ? '?pace=turbo'
                    : initialQuery
let changed = ''
const location = {
  href: 'https://game.invalid/' + query,
  search: query,
  replace: (s: string) => {
    changed = s
  },
  reload: () => {
    changed = 'replay'
  },
}
if (tripMode || shortRide)
  Object.assign(globalThis, {
    history: {
      replaceState(_: unknown, __: unknown, s: string) {
        location.href = s
        location.search = new URL(s).search
      },
    },
  })
if (shortRide) {
  Object.assign(window, { history })
  data.set('sgSave', existing)
  if (mode === 'lunch' || mode === 'troop') data.set('sgSound', 'off')
}
const touchTrip = raceMode || ['mandai-wings', 'southern-ferry', 'kallang-wave'].includes(mode)
const matchMedia = (query = '') => ({
  matches: touchTrip && /pointer:\s*coarse/.test(query),
  addEventListener() {},
  removeEventListener() {},
})
Object.assign(window, { matchMedia, localStorage: storage, sessionStorage: storage, location })
Object.assign(document, { fonts: { ready: Promise.resolve(), load: async () => [] } })
Object.assign(window.HTMLElement.prototype, {
  showModal() {
    this.open = true
  },
  close() {
    this.open = false
  },
  setPointerCapture() {},
})
class Worker {
  onmessage: any
  postMessage(name: string) {
    // Orchard has five fallback shoppers. Without passages, the next
    // street's shoppers arrive in the background instead of before landing.
    if (
      (mode === 'network' && name === 'overview') ||
      (mode === 'walkNetwork' && name.startsWith('streets/')) ||
      (mode === 'walkNeighbour' && (name === 'streets/-2_-1' || name === 'passages')) ||
      (mode === 'walkChunkFail' && name === '-3_1') ||
      // Orchard keeps only the walkers of the next street. The rest stream in.
      (mode === 'walkLate' && (name === 'streets/-2_-1' || name === 'habitats/0_-1'))
    ) {
      setImmediate(() => this.onmessage({ data: { name, error: 404, retry: false } }))
      return
    }
    const data = JSON.parse(gunzipSync(readFileSync('public/map/' + name + '.bin')).toString())
    if (slowWalk && name === 'streets/-3_1') {
      survey!.requested.resolve()
      void survey!.release.promise.then(() => this.onmessage({ data: { name, data } }))
      return
    }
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
  ...(!standalone || raceMode ? { Worker } : {}),
})
const gp = {
  index: 0,
  connected: true,
  mapping: 'standard',
  axes: [0.09, 0.08, 0, 0],
  buttons: Array.from({ length: 16 }, () => ({ pressed: false, value: 0 })),
  vibrationActuator: {
    async playEffect(type: string, opts: GamepadEffectParameters) {
      assert.equal(type, 'dual-rumble')
      pulses.push(opts)
    },
  },
}
let pulses: GamepadEffectParameters[] = []
const tripQuota = process.argv.includes('--trip-quota')
if (raceMode || tripQuota || ['controller', 'controllerClues', 'jewel', 'replay', 'train'].includes(mode)) {
  Object.defineProperty(navigator, 'getGamepads', { value: () => (gp.connected ? [gp] : []) })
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
}
// Render paths are exercised by test-render / test-angles. This test runs
// the update loop with an empty raster step so it can cover a full replay.
let frames = 0
// Observe the draw call, not just the physics primitive. Both the user
// controls and the replay driver must deliver real orientation changes.
let cheek: Object3D | undefined, stem: Object3D | undefined
const toEye = new Vector3(),
  base = new Vector3(),
  top = new Vector3(),
  normal = new Vector3()
const tour = { closest: -1, away: 1, upright: -1, under: 1 }
const watchShell = mode === 'replay' || mode === 'controls' || mode === 'walks'
function checkShell() {
  console.log(
    mode,
    'first turns, face and stem:',
    Object.values(tour)
      .map((x) => x.toFixed(2))
      .join(' '),
  )
  assert(tour.closest > 0.87 && tour.away < -0.81, 'face must travel over the top and away from the camera')
  assert(tour.upright > 0.91 && tour.under < -0.87, 'stem should pass underneath the durian')
}
let paintingPause = false
let sceneNight = false
const paint = LiteRenderer.prototype.render
LiteRenderer.prototype.render = function (...args) {
  if (this.backdrop === undefined) sceneNight = !!args[0].userData.night
  if (watchShell && frames < 128 && this.backdrop === undefined) {
    const [scene, cam] = args
    cheek ??= scene.getObjectByName('cheeks')!
    stem ??= cheek.parent!.getObjectByName('stem')!
    const peel = cheek.parent!.parent!
    assert.equal(peel.getObjectByName('husk')?.parent, peel)
    peel.getWorldPosition(base)
    cam.getWorldPosition(toEye).sub(base).normalize()
    cheek.getWorldDirection(normal)
    stem.getWorldPosition(top).sub(base).normalize()
    const dot = toEye.dot(normal)
    tour.closest = Math.max(tour.closest, dot)
    tour.away = Math.min(tour.away, dot)
    tour.upright = Math.max(tour.upright, top.y)
    tour.under = Math.min(tour.under, top.y)
  }
  if (paintingPause || (mode === 'haul' && this.backdrop !== undefined)) paint.apply(this, args)
  frames++
}
let game: Game
const tick = Game.prototype.step
Game.prototype.step = function (...args) {
  game = this
  tick.apply(this, args)
}
const oldError = console.error
console.error = (...args: any[]) => {
  if (mode === 'network' && String(args[0]).includes('Failed to load overview')) return
  if (args.length === 1 && String(args[0]).includes('WebGL context')) return
  oldError(...args)
}
if (survey) mock.timers.enable({ apis: ['setTimeout'] })
if (production) {
  // Exercise the exact hashed entry, preload graph, and fallback rendering
  // path. Keeps a bad production module cycle from hiding in source tests.
  const entry = document.querySelector('script[type=module]')?.getAttribute('src')
  assert(entry?.startsWith('/assets/index-'))
  assert(document.querySelector('link[rel=stylesheet]'))
  const modulePreload = (document.createElement('link') as any).relList
  if (!modulePreload?.supports)
    Object.defineProperty(window.HTMLLinkElement.prototype, 'relList', {
      get: () => ({ supports: () => true }),
    })
  // Vite waits for each route's dynamically installed stylesheet. LinkeDOM
  // has no network or layout, so verify the file and acknowledge its load.
  const append = document.head.appendChild.bind(document.head)
  document.head.appendChild = ((element: HTMLLinkElement) => {
    const result = append(element)
    if (element.tagName === 'LINK' && element.rel === 'stylesheet') {
      assert.match(element.href, /^\/assets\/[\w-]+\.css$/)
      assert(readFileSync('dist' + element.href).byteLength > 100)
      queueMicrotask(() => element.dispatchEvent(new window.Event('load')))
    }
    return result
  }) as typeof document.head.appendChild
  await import('./dist' + entry)
} else await import('./src/main.ts')
assert(!$('waking') && !$('bootRetry'))
if (survey) {
  // A slow trip still launches if the player waits instead of leaving or retrying.
  await survey.requested.promise
  const choices = () => [...$('splash').querySelectorAll('button:not([hidden])')].map((b) => b.textContent)
  mock.timers.tick(14999)
  assert.deepEqual(choices(), [])
  mock.timers.tick(1)
  assert.deepEqual(choices(), ['Back to my roll', 'Try again'])
  assert.equal(changed, '')
  if (mode === 'walkSlowBack') {
    // Retry once, then return. A late survey must not change either roll.
    const before = [...data.entries()]
    $('retry').click()
    $('retry').click()
    assert.equal(changed, 'replay', 'a second retry changed the destination')
    assert.equal(callbacks.length, 0, 'retry started a game beside the splash')
    assert.deepEqual([...data.entries()], before, 'retry changed the saves')
    $('launchBack').click()
    assert.equal(changed, 'https://game.invalid/?save=street')
    assert(!data.has('sgTrial'))
    const left = [...data.entries()]
    mock.timers.reset()
    survey.release.resolve()
    // The harness page lives on after leaving, so the late survey can finish
    // its launch here. Neither saved roll nor a walk stamp may change.
    for (let n = 0; n < 200 && !callbacks.length; n++) await wait()
    for (let n = 0; n < 30; n++) {
      for (const fn of callbacks.splice(0)) fn(performance.now())
      await wait()
    }
    assert.deepEqual([...data.entries()], left, 'a late survey changed the saves')
    assert(!data.has('sgWalk_siloso'))
    console.log('Slow walk: one retry, a way back, and a late survey changed nothing')
    process.exit(0)
  }
  assert.equal(data.get('sgTrial'), '0')
  mock.timers.reset()
  survey.release.resolve()
}
if (!standalone) assert($('splash').querySelector('.board'), 'the loading view repeats the signboard')
for (const panel of standalone ? [] : ['hud', 'splash']) {
  const brand = $(panel).querySelector('.logo')!
  assert.equal(brand.getAttribute('aria-label'), 'Durian Roll')
  assert.equal(Array.from(brand.querySelectorAll('span'), (s) => s.textContent).join(' '), 'Durian Roll')
}
// A retry button can appear while the disk worker is still loading. Wait
// for the first frame, including the second scene of the Jewel handoff.
const launched = async (fromJewel = false) => {
  const deadline = performance.now() + 45000
  const pending = () => (mode === 'network' || mode === 'walkChunkFail')
    ? !$('loadtext').textContent.includes('connection')
    : orchardWalk
      ? !callbacks.length && !$('loadtext').textContent.includes('some finds')
      : !callbacks.length || (fromJewel && (!!$('jewel') || $('hud').hidden))
  while (pending() && performance.now() < deadline) await new Promise((resolve) => setTimeout(resolve, 4))
  if (pending()) assert.fail('Launch timed out for ' + mode + ' · ' + $('loadtext')?.textContent)
}
await launched()
if (mode === 'walkNetwork') {
  assert(!callbacks.length && $('hud').hidden && !$('splash').hidden, 'started an incomplete walk')
  assert.match($('loadtext').textContent, /Shopping spree/)
  assert(!$('retry').hidden && !$('launchBack').hidden && $('firstTip').hidden)
  assert.equal(changed, '')
  $('retry').click()
  assert.equal(changed, 'replay')
  assert.equal(data.get('sgTrial'), '0')
  $('launchBack').click()
  assert.equal(changed, 'https://game.invalid/?save=street')
  assert(!data.has('sgTrial'))
  assert.equal(data.get('sgSave'), 'remember-street-slot')
  assert.equal(data.get('sgMarketSave'), existing)
  assert(!data.has('sgWalk_orchard'))
  console.log('Incomplete walk, retry and return to the saved street roll passed')
  process.exit(0)
}
if (mode === 'walkChunkFail') {
  // The walk's own map tile failed for good. The saved roll is still a way out.
  assert(!callbacks.length && $('hud').hidden && !$('splash').hidden)
  assert.match($('loadtext').textContent, /Couldn’t load Singapore/)
  assert(!$('retry').hidden && !$('launchBack').hidden && $('firstTip').hidden)
  assert.equal(changed, '')
  $('launchBack').click()
  assert.equal(changed, 'https://game.invalid/?save=street')
  assert.equal(data.get('sgSave'), 'remember-street-slot')
  assert.equal(data.get('sgMarketSave'), existing)
  console.log('A walk whose map fails to load offers a way back')
  process.exit(0)
}
if (mode === 'network') {
  assert(!callbacks.length)
  assert($('hud').hidden && !$('splash').hidden)
  assert(!$('retry').hidden && $('loadtext').textContent.includes('connection'))
  $('retry').click()
  assert.equal(changed, 'replay')
  assert(!data.has('sgMarketSave'))
  console.log('Network failure and retry button passed')
  process.exit(0)
}
assert(callbacks.length, $('loadtext')?.textContent)
if (!standalone) assert($('splash').hidden && (mode === 'jewel' ? $('hud').hidden : !$('hud').hidden))
let now = performance.now()
const step = async (n: number, ms = 1000 / 30) => {
  for (let i = 0; i < n; i++) {
    now += ms
    for (const fn of callbacks.splice(0)) fn(now)
    if (i % 15 === 0) await wait()
  }
}
if (mode === 'walkNeighbour') {
  await step(3)
  assert.match($('timer').textContent, /Shopping spree · 0\/8/)
  assert(!data.has('sgWalk_orchard'))
  console.log('Orchard opened with shoppers from the next street')
  process.exit(0)
}
if (mode === 'walkSlow') {
  await step(3)
  assert.match($('timer').textContent, /0\/4/)
  assert.equal(data.get('sgMarketSave'), existing)
  assert.equal(data.get('sgSave'), 'remember-street-slot')
  assert(!data.has('sgWalk_siloso'))
  console.log('Slow walk opened intact after waiting')
  process.exit(0)
}
if (mode === 'walkLate') {
  await step(3)
  assert.match($('timer').textContent, /Shopping spree · 0\/8/)
  assert.equal(data.get('sgMarketSave'), existing)
  assert(!data.has('sgWalk_orchard'))
  console.log('Orchard opened with the shoppers that stream in ahead')
  process.exit(0)
}
if (tripQuota) {
  const { testTrip } = await import('./tools/swarm/trip-quota/scene')
  await testTrip(mode, () => changed, step)
  process.exit(0)
}
function key(type: string, code: string) {
  window.dispatchEvent(Object.assign(new window.Event(type), { code, repeat: false }))
}
function action(label: string) {
  const node = Array.from(document.querySelectorAll('dialog button')).find((b) =>
    b.textContent?.includes(label),
  )
  assert(node, label + ' button missing')
  ;(node as any).click()
}
const close = () => $('close').click()
const jump = async () => {
  for (let n = 0; n < 50 && $('menu').open; n++) await wait()
  assert(!$('menu').open, 'jump did not resume')
}
if (production) {
  // The built entry has its own Game and renderer. Drive the real callbacks
  // and observe its DOM independently of the source-level probes above.
  const slug = new URL(location.href).searchParams.get('trip')
  assert.deepEqual([...loadedTrips], slug ? [slug] : [])
  if (tripMode) {
    assert(slug)
    if (mode !== 'little-india' && mode !== 'trick-lines')
      assert(document.querySelector('link[href^="/assets/' + slug + '-"][rel=stylesheet]'))
    assert.equal(document.querySelectorAll('#view').length, 1)
    if (!custom && !specials[mode]) {
      const panel = $(mode)
      assert(panel && !panel.hidden)
      const control = riverMode
        ? $('rr-pause')
        : mode === 'jewel'
          ? panel.querySelector('.pause')
          : $('pause')
      key('keydown', 'KeyW')
      await step(7, 65)
      key('keyup', 'KeyW')
      control.click()
      const menu = mode === 'orchard' ? $('menu') : panel.querySelector('dialog')
      assert(menu.open)
      if (riverMode) $('rr-exit').click()
      else if (mode === 'jewel') panel.querySelector('.back').click()
      else action('Back to my roll')
      assert.equal(new URL(changed).search, '?save=street')
      assert.equal(data.get('sgMarketSave'), existing)
      assert.equal(data.get('sgSave'), 'remember-street-slot')
      console.log('Built ' + slug + ' route, local CSS, controls and exit passed')
      process.exit(0)
    }
  }
}
if (raceMode) {
  const panel = $('nightLap')
  assert(panel && $('view') && !$('splash'))
  const get = (selector: string) => panel.querySelector(selector)
  const menu = get('dialog')
  const canvas = $('view')
  const begin = get('.start')
  const audio = get('.mute')
  const stamp = 'sgTrip/night-lap'
  const fire = (obj: HTMLElement, name: string, id = 1, x = 133) =>
    obj.dispatchEvent(Object.assign(new window.Event(name, { bubbles: true }), {
      pointerId: id, button: 0, clientX: x, clientY: 350, pointerType: 'touch',
    }))
  const tap = async (code: string) => {
    key('keydown',code)
    await step(1,200)
    key('keyup',code)
  }
  await step(3)
  assert(!menu.open && !get('.grid').hidden && get('.drive').hidden)
  assert(!data.has(stamp))
  assert.equal(audio.getAttribute('aria-pressed'),'true')
  audio.click()
  assert.equal(data.get('sgSound'),'off')
  await tap('KeyM')
  assert.equal(data.get('sgSound'),'on')
  get('.pause').click()
  assert(menu.open && get('.again').hidden)
  get('.steady').click()
  assert.equal(data.get('sgSteady'),'on')
  get('.ghost').click()
  assert.equal(data.get('sgLapGhost'),'off')
  get('.resume').click()
  assert(!menu.open)
  begin.click()
  await step(4,200)
  assert(get('.grid').hidden && !get('.drive').hidden && !data.has(stamp))
  await step(13,200)
  assert.equal(get('output').textContent,'Go!')
  fire(canvas,'pointerdown')
  fire(canvas,'pointermove',1,83)
  fire(get('.brake'),'pointerdown',2)
  fire(get('.boost'),'pointerdown',3)
  assert(!get('.stick').hidden && get('.brake').classList.contains('held'))
  await step(2,200)
  fire(get('.brake'),'pointercancel',2)
  assert(!get('.stick').hidden && !get('.brake').classList.contains('held'))
  fire(canvas,'lostpointercapture')
  assert(get('.stick').hidden)
  key('keydown','KeyD')
  await step(2,200)
  window.dispatchEvent(new window.Event('blur'))
  assert(menu.open)
  const paused = get('.report').textContent
  await step(5,900)
  assert.equal(get('.report').textContent,paused)
  get('.resume').click()
  await step(1,200)
  key('keydown','Escape')
  assert(menu.open && get('.report').textContent === paused)
  key('keyup','Escape')
  fire(canvas,'webglcontextlost')
  assert(menu.open && get('.resume').disabled)
  await step(2)
  gp.buttons[0].pressed=true
  fire(canvas,'webglcontextrestored')
  await step(3)
  assert(menu.open && !get('.resume').disabled && !changed)
  gp.buttons[0].pressed=false
  await step(2)
  gp.buttons[0].pressed=true
  await step(1)
  gp.buttons[0].pressed=false
  assert(!menu.open)
  await tap('KeyP')
  assert(menu.open)
  get('.again').click()
  assert(!menu.open && !data.has(stamp))
  await step(3,200)
  if (!production) {
    // Coast from lights to the chequered flag at 5 rendered frames per
    // second. Check the real stopwatch, not the simulation's wall clock.
    await step(595,200)
    assert(data.has(stamp) && data.get('sgMarinaLap1'))
    assert(!menu.open, 'show the flag and the celebration first')
    await step(12,200)
    assert(menu.open && !get('.finish').hidden)
    assert.match(get('.time').textContent, /^1:55[.]58[0-9]$/)
    assert.equal(get('.splits').childElementCount,3)
    const ghost = data.get('sgMarinaLap1')
    get('.ghost').click()
    get('.again').click()
    assert(!menu.open)
    await step(26,200)
    assert.equal(data.get('sgMarinaLap1'),ghost)
    assert.equal(data.get('sgLapGhost'),'on')
  }
  get('.pause').click()
  get('.exit').click()
  assert.equal(new URL(changed).search,'?save=street')
  assert(!data.has('sgTrial'))
  assert.equal(data.get('sgMarketSave'),existing)
  assert.equal(data.get('sgSave'),'remember-street-slot')
  assert(!data.has('sgNight'))
  console.log(production?'Built':'Source', 'Night Lap controls, guard, recovery, reset and street exit passed')
  process.exit(0)
}
if (custom || specials[mode]) {
  const canvas = $('view')
  assert.equal(document.querySelectorAll('#view').length, 1)
  const panel = $(custom?.root ?? specials[mode])
  assert(panel, mode + ' missing scene HUD')
  const pause = custom ? panel.querySelector(custom.pause) : $('pause')
  const dialog = custom ? panel.querySelector('dialog') : $('menu')
  const status = () => panel.textContent
  const before = status()
  if (mode === 'junction-rally') panel.querySelector('.drive').click()
  if (touchTrip) {
    const ferry = mode === 'southern-ferry'
    const stick = ferry ? $('sf-stick') : canvas
    const touch = { pointerId: 8, pointerType: 'touch', clientX: 70, clientY: 625 }
    if (ferry) {
      assert(panel.classList.contains('phone'))
      stick.getBoundingClientRect = () => ({ left: 13, top: 568, width: 114, height: 114 })
      $('sf-boost').onpointerdown({ ...touch, pointerId: 9 })
    }
    stick.onpointerdown(touch)
    stick.onpointermove({ ...touch, clientY: 539 })
    await step(production ? 8 : 52, 1000 / 30)
    stick.onpointercancel(touch)
    if (ferry) {
      $('sf-boost').onpointerup({ ...touch, pointerId: 9 })
      assert.equal(stick.firstElementChild.style.transform, '')
    } else assert(panel.querySelector('.thumb, .stick').hidden)
  } else {
    key('keydown', 'KeyW')
    key('keydown', 'ShiftLeft')
    await step(production ? 8 : 52, 1000 / 30)
    key('keyup', 'KeyW')
    key('keyup', 'ShiftLeft')
  }
  if (!production) {
    assert(game?.outing && !game.countdown && !game.trial, 'clock or trial leaked into ' + mode)
    assert(!game.won)
    if (mode === 'mandai-wings') {
      const log = panel.querySelector('.log')
      const aim = panel.querySelector('.aim')
      assert.match(log.textContent, /1\/3 birds/)
      log.click()
      assert(dialog.open && dialog.querySelector('.here').getAttribute('cy'))
      assert.equal(dialog.querySelectorAll('.species.seen').length, 1)
      panel.querySelector('.resume').click()
      for (const [count, stop] of [
        [2, -8],
        [3, -19],
      ]) {
        // Use the actual wayfinding button to follow the low loop, then
        // face the branch and wait through a flight if necessary.
        aim.click()
        key('keydown', 'KeyW')
        for (let i = 0; i < 100 && game.z > stop + 0.4; i++) await step(1, 100)
        key('keyup', 'KeyW')
        await step(5, 100)
        assert(Math.abs(game.z - stop) < 1.5, 'missed the lookout')
        key('keydown', 'KeyR')
        key('keyup', 'KeyR')
        for (let i = 0; i < 120 && !log.textContent.includes(count + '/3'); i++) await step(1, 100)
        assert(log.textContent.includes(count + '/3'), 'missing bird ' + count)
      }
      assert.equal(data.get('sgTrip/mandai-wings'), '1')
      assert.match(aim.textContent, /falls/)
    } else if (mode === 'southern-ferry') {
      assert.match(status(), /1\/3/)
      assert(game.book.has('Picnic basket'))
      key('keydown', 'KeyW')
      key('keydown', 'ShiftLeft')
      await step(198, 100)
      assert(!$('sf-beach').hidden, 'offer the sandbar on reaching Lazarus')
      key('keydown', 'KeyF')
      key('keyup', 'KeyF')
      await step(96, 100)
      assert.match(status(), /Race across/)
      await step(45, 100)
      assert.equal(data.get('sgTrip/southern-ferry'), '1')
      key('keyup', 'KeyW')
      key('keyup', 'ShiftLeft')
    } else if (mode === 'seletar') {
      await step(135)
      assert.match(status(), /1\/3 spotted/)
    } else if (mode === 'skyville') {
      await step(60)
      assert.notEqual(status(), before)
    } else if (mode === 'kallang-wave') {
      assert(game.count > 0 && game.z < 89, 'roll through the CC6 entrance')
      panel.querySelector('nav button').click()
      assert.equal(data.get('sgSound'), 'off')
      pause.click()
      panel.querySelector('.steady').click()
      assert(game.steady)
      panel.querySelector('.resume').click()
      key('keydown', 'ShiftLeft')
      key('keydown', 'KeyW')
      for (let i = 0; i < 440 && !status().includes('Catch the return'); i++) await step(1, 1000 / 12)
      assert.match(status(), /Catch the return/)
      key('keyup', 'KeyW')
      key('keydown', 'KeyS')
      for (let i = 0; i < 200 && game.z < 68; i++) await step(1, 1000 / 12)
      assert(!data.has('sgTrip/kallang-wave'))
      key('keyup', 'KeyS')
      key('keydown', 'KeyA')
      await step(420, 1000 / 12)
      assert.equal(data.get('sgTrip/kallang-wave'), '1')
    } else if (mode === 'soundwalk') {
      assert(game.soundwalk && game.indoors)
      assert.match(status(), /Soundwalk [01]\/5/)
    } else if (mode === 'junction-rally') assert(game.rally && game.carriage)
    else if (mode === 'kopi-lab') assert(game.counter && game.indoors && game.count > 0)
    else if (mode === 'little-india') assert(game.tekka && game.count > 0)
    else if (mode === 'trick-lines') assert(game.tricks && game.count > 0)
  }
  pause.click()
  assert(dialog.open)
  const paused = status()
  if (mode === 'kallang-wave') {
    const c = backings.get(canvas)
    // Resizing the backing clears it even when simulation is suspended.
    c.getContext('2d').clearRect(0, 0, c.width, c.height)
    paintingPause = true
    window.dispatchEvent(new window.Event('resize'))
    paintingPause = false
    const restored = backings.get(canvas)
    const data = restored.getContext('2d').getImageData(restored.width >> 1, restored.height >> 1, 1, 1).data
    assert(data[3], 'blank stadium after rotating a paused phone')
  }
  await step(5, 100)
  assert.equal(status(), paused, 'simulation changed during pause')
  const resume = () => (custom ? panel.querySelector(custom.resume).click() : action('Resume'))
  resume()
  assert(!dialog.open)
  if (!production && custom) {
    window.dispatchEvent(new window.Event('resize'))
    canvas.dispatchEvent(new window.Event('webglcontextlost', { cancelable: true }))
    await step(4)
    assert(dialog.open)
    resume()
    assert(dialog.open && panel.querySelector(custom.resume).disabled, 'resumed during WebGL loss')
    canvas.dispatchEvent(new window.Event('webglcontextrestored'))
    assert(!panel.querySelector(custom.resume).disabled)
    resume()
    assert(!dialog.open)
  }
  key('keydown', 'Escape')
  key('keyup', 'Escape')
  assert(dialog.open)
  action('Back to my roll')
  assert.equal(new URL(changed).search, '?save=street')
  assert(!data.has('sgTrial'))
  assert.equal(data.get('sgMarketSave'), existing)
  assert.equal(data.get('sgSave'), 'remember-street-slot')
  console.log(production ? 'Built' : 'Source', mode, 'entry, controls, pause, exit and save isolation passed')
  process.exit(0)
}
if (riverMode) {
  assert($('river') && $('rr-score').textContent.includes('0/4 cargo'))
  assert.equal(document.querySelectorAll('#view').length, 1)
  const space = Object.assign(new window.Event('keydown', { bubbles: true, cancelable: true }), {
    code: 'Space',
    repeat: false,
  })
  $('rr-pause').dispatchEvent(space)
  assert.equal(space.defaultPrevented, false)
  const stick = $('rr-stick')
  stick.getBoundingClientRect = () => ({ left: 10, top: 10, width: 100, height: 100 })
  const finger = (pointerId: number, clientX: number) => ({ pointerId, pointerType: 'touch', clientY: 60, clientX })
  const offset = () => stick.firstElementChild.style.transform
  stick.onpointerdown(finger(1, 94))
  stick.onpointerdown(finger(2, 60))
  stick.onpointermove(finger(2, 26))
  assert.equal(offset(), 'translate(34px,0px)')
  stick.onpointerup(finger(1, 94))
  stick.onlostpointercapture(finger(1, 94))
  assert.equal(offset(), 'translate(-34px,0px)')
  stick.onpointercancel(finger(2, 26))
  assert.equal(offset(), '')
  const start = $('rr-score').textContent
  key('keydown', 'KeyW')
  key('keydown', 'ShiftLeft')
  await step(185)
  key('keyup', 'ShiftLeft')
  key('keyup', 'KeyW')
  assert.notEqual($('rr-score').textContent, start)
  assert.match($('rr-score').textContent, /1\/4 cargo/)
  $('rr-pause').click()
  const dialog = $('river').querySelector('dialog')
  assert(dialog.open)
  const paused = $('rr-score').textContent
  window.dispatchEvent(new window.Event('resize'))
  await step(25)
  assert.equal($('rr-score').textContent, paused)
  $('rr-resume').click()
  $('view').dispatchEvent(new window.Event('webglcontextlost', { cancelable: true }))
  await step(5)
  assert(dialog.open)
  $('rr-resume').click()
  assert(dialog.open && $('rr-resume').disabled)
  assert.match($('rr-total').textContent, /graphics/i)
  $('view').dispatchEvent(new window.Event('webglcontextrestored'))
  assert(!$('rr-resume').disabled)
  assert.match($('rr-total').textContent, /pickups/)
  $('rr-resume').click()
  assert(!dialog.open)
  key('keydown', 'KeyW')
  key('keydown', 'ShiftLeft')
  await step(1300, 100)
  assert.equal(data.get('sgTrip/river-run'), '1')
  assert.match($('rr-score').textContent, /4\/4 cargo/)
  $('rr-pause').click()
  $('rr-exit').click()
  assert.equal(new URL(changed).search, '?save=street')
  assert(!data.has('sgTrial'))
  assert.equal(data.get('sgMarketSave'), existing)
  assert.equal(data.get('sgSave'), 'remember-street-slot')
  console.log('River, pause, context restoration, 4 parcels, day stamp and exit OK')
  process.exit(0)
}
if (mode === 'dayTrips') {
  const { trips, tripLink, isTrip, stampTrip } = await import('./src/day-trips')
  assert.deepEqual(new Set(trips.map((t) => t.id)), new Set(Object.values(tripCases)))
  assert(!isTrip('constructor') && !isTrip(null) && !isTrip(''))
  for (const { id } of trips) {
    const url = new URL(
      tripLink(id, 'https://game.invalid/?trial=1&watch=mbs&trip=other&save=street&d=90#hash'),
    )
    assert.equal(url.search, '?trip=' + id + '&save=street')
    assert.equal(url.hash, '')
    assert(readFileSync('public/trips/' + id + '.webp').length < 100000)
  }
  stampTrip(trips[0].id)
  $('challenge').click()
  action('Day trips')
  assert.equal(document.querySelectorAll('button.trip-card').length, trips.length)
  assert.equal(document.querySelectorAll('button.trip-card.explored').length, 1)
  const visibleTrips = () => document.querySelectorAll('.trip-grid button:not([hidden])')
  const filters = (id: string) => document.querySelector<HTMLButtonElement>('[data-trips="' + id + '"]')!
  assert($('menu').classList.contains('trips-open'))
  assert.equal(visibleTrips().length, trips.length)
  filters('done').click()
  assert.equal(filters('done').getAttribute('aria-pressed'), 'true')
  assert.equal(visibleTrips().length, 1)
  assert(visibleTrips()[0].classList.contains('explored'))
  filters('new').click()
  assert.equal(filters('done').getAttribute('aria-pressed'), 'false')
  assert.equal(visibleTrips().length, trips.length - 1)
  assert(!Array.from(visibleTrips()).some((n) => n.classList.contains('explored')))
  filters('all').click()
  assert.equal(visibleTrips().length, trips.length)
  action('Back')
  assert(!$('menu').classList.contains('trips-open'))
  for (const t of trips) stampTrip(t.id)
  action('Day trips')
  assert(filters('new').hasAttribute('disabled'))
  assert.match($('menu').textContent, /All stamps collected/)
  action('Back')
  assert.match($('menu').textContent, /Time trials/)
  close()
  key('keydown', 'KeyW')
  await step(45)
  key('keyup', 'KeyW')
  $('pause').click()
  assert.match($('menu').textContent, /Resume.*Day trips.*Switch to Turbo.*Switch to Countdown.*Start size rally/s)
  action('Day trips')
  action('Jewel after landing')
  assert.equal(new URL(changed).search, '?trip=jewel-interior')
  assert.ok(JSON.parse(data.get('sgMarketSave')!).elapsed > 0)
  console.log('Menu cards, stamp, launch link, clock and return slot checked')
  process.exit(0)
}
if (tripMode) {
  const canvas = $('view')
  if (mode === 'jewel') {
    assert($('jewel'))
    const $j = (q: string) => $('jewel').querySelector(q)
    assert(!$j('dialog').open)
    // The keyboard, controller and touch buttons must never resume into a blank canvas.
    await step(3)
    const before = [game.streetTime, game.x, game.z, game.yaw]
    canvas.dispatchEvent(new window.Event('webglcontextlost', { cancelable: true }))
    await step(2)
    assert($j('dialog').open)
    $j('.primary').click()
    assert($j('dialog').open)
    assert.match($j('dialog p').textContent, /graphics/i)
    assert(!$j('.back').disabled && $j('.exit').disabled && $j('.steady').disabled)
    key('keydown', 'Escape')
    key('keydown', 'KeyW')
    key('keydown', 'KeyE')
    window.dispatchEvent(new window.Event('resize'))
    await step(4)
    assert($j('dialog').open)
    canvas.dispatchEvent(new window.Event('webglcontextrestored'))
    await step(4)
    assert($j('dialog').open && !$j('.primary').disabled && !$j('.exit').disabled)
    assert.deepEqual([game.streetTime, game.x, game.z, game.yaw], before)
    assert.match($j('dialog p').textContent, /0\/3 stamps/)
    // Restoring the display must reselect Resume, not abandon the trip
    // via the only enabled button during the interruption.
    assert($j('dialog .pad-focus') === $j('.primary'))
    gp.buttons[0].pressed = true
    await step(1)
    gp.buttons[0].pressed = false
    await step(3)
    assert(!$j('dialog').open)
    assert.deepEqual([game.x, game.z, game.yaw], before.slice(1))
    key('keyup', 'KeyW')
    key('keyup', 'KeyE')
    const tap = async (x: number, cancel = false) => {
      const fire = (type: string) =>
        canvas.dispatchEvent(
          Object.assign(new window.Event(type), {
            pointerId: 60,
            pointerType: 'touch',
            clientX: x,
            clientY: 420,
          }),
        )
      fire('pointerdown')
      await step(1)
      if (cancel) fire('pointercancel')
      fire('lostpointercapture')
      await step(2)
    }
    await tap(242)
    await tap(385)
    await step(20)
    assert.equal(game.yaw, before[3])
    await tap(301)
    await tap(301, true)
    await tap(308)
    await step(20)
    assert.equal(game.yaw, before[3])
    await tap(300)
    await tap(321)
    await step(20)
    assert(Math.cos(game.yaw - before[3]) < -0.999)
    await tap(321)
    await tap(300)
    await step(20)
    assert(Math.cos(game.yaw - before[3]) > 0.999)
    $j('.audio').click()
    assert.equal(data.get('sgSound'), 'off')
    key('keydown', 'KeyW')
    key('keydown', 'ShiftLeft')
    await step(100)
    key('keyup', 'KeyW')
    key('keyup', 'ShiftLeft')
    assert(game.count > 7 && !game.trial && game.outing)
    key('keydown', 'Escape')
    const paused = game.streetTime
    assert($j('dialog').open)
    await step(25)
    assert.equal(game.streetTime, paused)
    $j('.steady').click()
    assert(game.steady && !$j('dialog').open)
    window.dispatchEvent(new window.Event('resize'))
    key('keydown', 'KeyW')
    key('keydown', 'ShiftLeft')
    for (let n = 0; n < 650 && game.z > 11; n++) await step(1)
    key('keyup', 'KeyW')
    key('keyup', 'ShiftLeft')
    assert.equal($j('.route b').textContent, 'Rain Vortex')
    const first = game.count,
      size = game.d
    assert(first >= 24)
    $j('.pause').click()
    $j('.exit').click()
    await step(1)
    await launched(true)
    assert(!$('jewel') && !$('hud').hidden && $('splash').hidden)
    assert.equal($('view'), canvas)
    assert.equal(game.count, first)
    assert(Math.abs(size - game.d) < 0.001)
    assert(game.outing && !game.trial && !game.countdown && game.x > 14000 && game.z < -8100)
    assert.equal(new URL(location.href).searchParams.get('save'), 'street')
    assert(!new URL(location.href).searchParams.has('trip'))
    key('keydown', 'KeyW')
    await step(21)
    key('keyup', 'KeyW')
    assert(!game.trial)
    $('pause').click()
    action('On my durian')
    assert($('menu').querySelectorAll('[data-pile]').length > 1)
    close()
  } else {
    assert($('orchard') && $('orchard').textContent.includes('ION Orchard'))
    key('keydown', 'KeyW')
    key('keydown', 'ShiftLeft')
    await step(156)
    key('keyup', 'KeyW')
    key('keyup', 'ShiftLeft')
    assert(game.orchard?.inside)
    assert(game.count && game.outing && !game.trial && !game.countdown)
    const paused = game.streetTime
    $('pause').click()
    assert.match($('menu').textContent, /Resume.*Back to my roll.*Lift to street.*Lost & found/s)
    window.dispatchEvent(new window.Event('resize'))
    await step(35)
    assert.equal(game.streetTime, paused)
    action('On my durian')
    assert.match($('notes').textContent, /Orchard MRT/)
    close()
    $('pause').click()
    action('Lift to street')
    await step(12)
    assert(!game.orchard?.inside && game.x < -2600)
  }
  $('pause').click()
  action('Back to my roll')
  assert.equal(new URL(changed).search, '?save=street')
  assert(!data.has('sgTrial'))
  assert.equal(data.get('sgMarketSave'), existing)
  assert.equal(data.get('sgSave'), 'remember-street-slot')
  console.log(mode, game.count, 'pickups, departure, menu and saves OK')
  process.exit(0)
}
if (production && mode === 'beachWalk') {
  // The built walk has no source probe. Read the beach HUD and drive it for real.
  assert.equal($('size').textContent.trim(), '2.76 m')
  assert.match($('firstTip').textContent, /sandcastle/i)
  assert.match($('target').textContent, /pail/i)
  assert.equal($('timer').textContent.trim(), '0/4')
  assert.equal($('timer').querySelectorAll('.thumb').length, 4)
  assert.equal(data.get('sgMarketSave'), existing)
  key('keydown', 'KeyW')
  const seen = new Set<string>()
  for (let i = 0; i < 490 && !/\+500/.test($('timer').textContent); i++) {
    await step(1, 1000 / 20)
    seen.add($('timer').textContent.match(/\d\/4/)?.[0] ?? '')
  }
  key('keyup', 'KeyW')
  await step(4, 50)
  // Four real contacts: every count on the way to the cheer.
  for (const count of ['1/4', '2/4', '3/4']) assert(seen.has(count), 'the walk skipped ' + count)
  assert.match($('timer').textContent, /High tide! \+500/)
  assert.equal(data.get('sgWalk_siloso'), '1', 'no stamp for the finished walk')
  assert.equal(data.get('sgMarketSave'), existing)
  $('pause').click()
  action('Neighbourhood walks')
  assert.equal(document.querySelectorAll('button.walk-row.explored').length, 1)
  action('Back')
  action('Back to my roll')
  assert.equal(changed, 'https://game.invalid/')
  assert.equal(data.get('sgMarketSave'), existing)
  console.log('Built beach walk: beach HUD, four pickups, stamp and return passed')
  process.exit(0)
}
if (production) {
  assert(
    !['walks', 'catWalk'].includes(mode),
    'Only beachWalk has a built check. Run ' + mode + ' without --built.',
  )
  await step(1)
  assert($('size').textContent.includes('60'))
  key('keydown', 'KeyW')
  await step(16, 50)
  key('keyup', 'KeyW')
  assert(!$('hud').hidden && !$('recover').open)
  assert($('tips').hidden)
  $('pause').click()
  action('After school')
  action('Shoot hoops')
  assert(changed.includes('play=hoops'))
  console.log('Production entry, preload, 17 raster frames, first input and menu navigation passed')
  process.exit(0)
}
await step(3)
if (mode === 'haul') {
  const g = game!
  key('keydown', 'KeyB')
  await step(24)
  key('keyup', 'KeyB')
  await step(19)
  const d = g.d,
    count = g.count,
    time = g.elapsed
  assert.equal(count, 4)
  $('pause').click()
  action('On my durian')
  assert.equal($('displayName').textContent, 'My durian')
  assert($('displaySize').textContent.includes(count + ' pickups'))
  assert($('notes').textContent.includes('Tiong Bahru Market'))
  $('newer').click()
  assert($('card').hidden)
  const pickups = Array.from(document.querySelectorAll('[data-pile] b'), (b) => b.textContent)
  assert.deepEqual(pickups, ['Curry puff', 'Sweet wrapper', 'Bandung', 'Chope tissue'])
  assert.equal($('displayName').textContent, 'Curry puff')
  $('older').click()
  $('older').click()
  assert.equal($('displayName').textContent, 'Chope tissue')
  $('whole').click()
  const canvas = $('exhibit').querySelector('canvas')
  canvas.onkeydown({ code: 'ArrowDown', preventDefault() {} })
  await step(5)
  $('card').click()
  const stamp = $('paper').querySelector('canvas')
  assert(stamp && stamp.width === 1440 && stamp.height === 1080)
  assert($('paper').textContent.includes('Save PNG'))
  assert($('paper').querySelector('canvas').getAttribute('aria-label').includes('Tiong Bahru Market'))
  const anchors = document.querySelectorAll('a').length
  let downloads = 0
  const link = Object.getPrototypeOf(document.createElement('a'))
  const realClick = link.click
  link.click = function () {
    assert(this.isConnected)
    assert.equal(this.download, 'durian-roll.png')
    assert(this.href.startsWith('data:image/png;base64,iVBOR'))
    assert(this.href.length > 50_000)
    downloads++
  }
  stamp.toDataURL = (kind: string) => backings.get(stamp).toDataURL(kind)
  $('paper').querySelector('button').click()
  link.click = realClick
  assert.equal(downloads, 1)
  assert.equal(document.querySelectorAll('a').length, anchors)
  $('listView').click()
  const picker = $('setList')
  // A save can merge another tab's discoveries while this list is open.
  data.set('sgGuide', JSON.stringify({ 'Kaya toast': true }))
  window.dispatchEvent(new window.Event('pagehide'))
  picker.open = true
  $('findExhibit').value = 'bandung'
  action('Kopi break')
  assert(!picker.open, 'the set checklist should replace the long chooser')
  const clue = $('setClue')
  assert(!clue.hidden && clue.textContent.includes('Tiong Bahru'))
  assert(clue.textContent.includes('1/3'))
  assert(clue.querySelector('[aria-label="Chope tissue collected"]'))
  assert(clue.querySelector('[aria-label="Kaya toast missing"]'))
  const visible = () =>
    Array.from(document.querySelectorAll('#entries .row:not([hidden]) b'), (b) => b.textContent)
  assert.deepEqual(visible(), ['Chope tissue', 'Kopi peng', 'Kaya toast'])
  // Both are empty. The pictures should change even when the count doesn't.
  picker.open = true
  action('Park treasures')
  assert(clue.querySelector('[aria-label="Ixora missing"]'))
  picker.open = true
  action('Playground treasures')
  assert(clue.textContent.includes('Toa Payoh'))
  assert(clue.querySelector('[aria-label="Gasing missing"]'))
  assert.deepEqual(visible(), ['Gasing', 'Kuti-kuti', 'Zero point rope'])
  $('bookFilters').querySelector('[data-section="found"]').click()
  assert(clue.hidden && visible().includes('Chope tissue') && !visible().includes('Kaya toast'))
  action('On my durian')
  assert($('paper').hidden)
  $('listView').click()
  $('setList').open = true
  action('Kopi break')
  assert($('setClue').textContent.includes('2/3'))
  assert($('setClue').querySelector('[aria-label="Kaya toast collected"]'))
  assert.equal(g.elapsed, time)
  assert.equal(g.count, count)
  assert.equal(g.d, d)
  close()
  await step(2)
  assert(g.elapsed > time)
  console.log('On my durian, turntable, pickup list, postcard and resume passed')
}
if (mode === 'controller') {
  const g = game!,
    yaw = g.yaw
  const tap = async (button: number, frames = 1) => {
    gp.buttons[button].pressed = true
    await step(frames)
    gp.buttons[button].pressed = false
    await step(3)
  }
  await step(10)
  assert(!g.moving)
  gp.axes[2] = 0.8
  await step(17)
  assert(g.yaw > yaw + 0.68 && !g.moving)
  gp.axes[2] = 0
  await tap(11)
  assert(Math.abs(g.yaw - yaw) < 1e-5)
  await tap(1, 10)
  assert(Math.abs(g.yaw - yaw - Math.PI) < 1e-5)
  key('keydown', 'KeyT')
  await step(11)
  key('keyup', 'KeyT')
  assert(Math.abs(g.yaw - yaw - Math.PI * 2) < 1e-5)
  const palm = { pointerType: 'touch', pointerId: 76, clientX: 283, clientY: 380 }
  for (let j = 0; j < 2; j++) {
    $('view').onpointerdown(palm)
    await step(2)
    $('view').onlostpointercapture(palm)
    await step(2)
  }
  await step(11)
  assert(Math.abs(g.yaw - yaw - Math.PI * 3) < 1e-5)
  await tap(11)
  await tap(9)
  assert($('menu').open)
  const focus = () => document.querySelector('dialog .pad-focus')?.textContent || ''
  assert.equal(focus(), 'Resume')
  await tap(13)
  assert(focus() !== 'Resume')
  await tap(12)
  assert.equal(focus(), 'Resume')
  for (let i = 0; i < 7 && !focus().includes('Watch & play'); i++) await tap(13)
  assert.match(focus(), /Watch & play/)
  await tap(0)
  assert.equal($('menu').querySelector('.pad-focus'), $('menu').querySelector('.ride-card'))
  assert.match(focus(), /Last carriage/)
  assert.equal(g.elapsed, 0, 'the picker must not start the roll clock')
  await tap(1)
  assert(!changed && !$('menu').open)
  await tap(9)
  await tap(0)
  assert(!$('menu').open)
  await tap(3)
  assert($('menu').open && $('atlas'))
  await tap(1)
  await tap(8)
  assert($('menu').open)
  await tap(1)
  assert(!$('menu').open && !g.moving)
  assert.equal(pulses.length, 0)
  await tap(9)
  action('Enable vibration')
  await step(4)
  await tap(2, 24)
  assert(g.flick.running && pulses.length > 0 && g.flick.power === 1)
  await step(10)
  assert(g.flick.progress === 3)
  await tap(9)
  action('On my durian')
  await step(2)
  assert.equal($('displayName').textContent, 'My durian')
  gp.axes[2] = -0.8
  gp.axes[3] = 0.92
  const angle = g.yaw
  const scroll = $('menu').scrollTop
  await step(9)
  assert.equal(g.yaw, angle)
  assert.equal($('menu').scrollTop, scroll)
  gp.axes[2] = gp.axes[3] = 0
  await tap(5)
  assert.notEqual($('displayName').textContent, 'My durian')
  await tap(4)
  assert.equal($('displayName').textContent, 'My durian')
  await tap(1)
  gp.axes[1] = -1
  gp.buttons[7].value = 0.7
  await step(36)
  assert(g.boosting && g.moving && g.count > 3)
  gp.buttons[7].value = 0
  gp.buttons[2].pressed = true
  await step(12)
  assert(g.flick.drawing)
  gp.connected = false
  const fired = g.flick.fired
  await step(12)
  assert(!g.flick.drawing && $('menu').open)
  action('Resume')
  await step(10)
  assert.equal(g.flick.fired, fired)
  assert(!g.boosting)
  key('keydown', 'KeyB')
  await step(25)
  assert.equal(g.flick.fill, 1)
  key('keyup', 'KeyB')
  await step(2)
  assert(g.flick.fired > fired)
  console.log(
    'Standard pad, turn, phone double tap, pause, menu, map, vibration, analog boost and disconnect passed',
  )
}
if (mode === 'controllerClues') {
  // Clue rows carry no button. A pad must still page to the end of a long set.
  const menu = $('menu') as HTMLDialogElement
  const focused = () => document.activeElement as HTMLElement
  const padFocus = () => document.querySelector('dialog .pad-focus')
  const tap = async (button: number) => {
    gp.buttons[button].pressed = true
    await step(2)
    gp.buttons[button].pressed = false
    await step(4)
  }
  const reach = async (button: number, text: string, tries = 12) => {
    for (let i = 0; i < tries && !(focused().textContent || '').includes(text); i++) await tap(button)
    assert((focused().textContent || '').includes(text), 'the pad did not reach ' + text)
  }
  await step(10)
  await tap(8)
  assert(menu.open && $('setList'), 'View opens the collection')
  await reach(13, 'Singapore sets')
  await tap(0)
    assert(focused() === $('setList').querySelector('summary'), 'A lands on the summary')
  // LinkeDOM neither toggles a details element for a summary click nor
  // reflects its open property to the attribute the pad's selector reads.
  const details = $('setList') as any
  Object.defineProperty(details, 'open', {
    configurable: true,
    get: () => details.hasAttribute('open'),
    set: (open: boolean) => (open ? details.setAttribute('open', '') : details.removeAttribute('open')),
  })
  details.open = true
  await reach(13, 'Hawker classics')
  // The measured layout of a 640 × 320 landscape window for this set.
  Object.defineProperties(menu, { clientHeight: { value: 267 }, scrollHeight: { value: 1138 } })
  ;(details as any).scrollIntoView = () => {
    menu.scrollTop = 692
  }
  await tap(0)
  assert(!($('setClue') as HTMLElement).hidden && !details.open)
    assert(focused() === details.querySelector('summary'), 'a new selection returns focus to the picker')
  assert.equal(menu.scrollTop, 692)
  await tap(13)
    assert(focused() === details.querySelector('summary'), 'the pad wrapped past the unread clues')
  assert.equal(menu.scrollTop, 871, 'down pages towards the final clue')
  await tap(13)
    assert(focused() === $('close'), 'the pad wraps once the last clue is in view')
  assert(padFocus() === $('close'), 'the visible focus follows the pad')
  assert.equal(menu.scrollTop, 871)
  await tap(12)
    assert(focused() === $('close'), 'up pages before leaving the top')
  // One page is three quarters of the window: 267 × 0.75 = 200.25.
  assert.equal(menu.scrollTop, 670.75)
  for (let i = 0; i < 5; i++) await tap(12)
  assert.equal(menu.scrollTop, 0)
    assert(focused() === details.querySelector('summary'), 'up wraps from the top to the last action')
  // Leave the set with the pad. The clue closes and focus stays on the choice.
  await reach(14, 'All')
  await tap(0)
  assert(($('setClue') as HTMLElement).hidden)
  assert((focused().textContent || '').startsWith('All'))
  console.log('Pad pages to the final clue of a long set and back')
  process.exit(0)
}
if (mode === 'flick') {
  const g = game!,
    canvas = $('view'),
    palm = { pointerType: 'touch', pointerId: 12, clientX: 292, clientY: 532 }
  const startX = g.x,
    startZ = g.z,
    yaw = g.yaw
  key('keydown', 'KeyB')
  await step(16)
  assert(g.flick.fill > 0.7 && g.flick.fill < 1)
  key('keydown', 'Escape')
  await step(2)
  key('keyup', 'KeyB')
  assert(!g.flick.drawing)
  action('Resume')
  await step(2)
  assert(!g.flick.running)
  canvas.onpointerdown(palm)
  canvas.onpointermove({ ...palm, clientX: 317 })
  await step(26)
  assert(!g.flick.drawing && g.yaw > yaw + 0.1)
  canvas.onpointermove(palm)
  canvas.onlostpointercapture(palm)
  canvas.onpointerdown(palm)
  await step(20)
  assert(g.flick.drawing)
  canvas.onpointercancel(palm)
  canvas.onlostpointercapture(palm)
  await step(4)
  assert(!g.flick.running && g.flick.fired < 0)
  canvas.onpointerdown(palm)
  await step(32)
  assert(g.flick.fill === 1 && $('combo').textContent.includes('Release!'))
  assert(Math.hypot(startX - g.x, startZ - g.z) < 0.02)
  canvas.onlostpointercapture(palm)
  await step(12)
  assert(g.flick.running && g.flick.progress === 3 && g.flick.scored > 0 && g.points >= 300)
  assert($('combo').textContent.includes('+300'))
  assert(Math.hypot(startX - g.x, startZ - g.z) > 1.4)
  key('keydown', 'KeyS')
  await step(1)
  assert(!g.flick.running)
  key('keyup', 'KeyS')
  console.log('Flick aim, menu, touch cancel, drag, launch, variety bonus and brake passed')
}
if (mode === 'erp') {
  const g = game!
  assert(g.outing && !g.countdown && g.cruise)
  assert.equal(g.carriage?.road.code, 'ECP')
  for (let i = 0; i < 55 && !$('toasts').textContent.includes('exempt'); i++) await step(6)
  assert($('toasts').textContent.includes('$0.00') && !$('toasts').hidden)
  assert(!g.taken.has('erp/52'))
  assert.equal(data.get('sgMarketSave'), existing)
}
if (mode === 'cruise') {
  const g = game!
  assert(g.outing && !g.quick && !g.countdown && !g.indoors && g.cruise)
  assert.equal(g.carriage?.road.code, 'PIE')
  assert.equal(g.turnOff?.name, 'KPE')
  assert($('tips').hidden, 'Cruise starts with road controls, not free-steering and flick tips')
  await step(5)
  assert.equal($('slip').getAttribute('aria-pressed'), 'true')
  assert($('slip').textContent.includes('12'))
  await step(420)
  assert(g.cruise && !g.turnOff)
  assert.equal(g.carriage?.road.link?.label, 'KPE')
  key('keydown', 'KeyX')
  await step(2)
  assert(!g.cruise)
  assert.equal(data.get('sgMarketSave'), existing)
}
if (mode === 'roads') {
  const g = game!
  assert(g.outing && !g.quick && !g.countdown && !g.indoors)
  assert.equal(g.d, 2)
  assert.equal(g.express!.nearest(g.x, g.z)?.road.code, 'PIE')
  assert.equal(g.carriage?.road.code, 'PIE')
  await step(2)
  assert(!$('cruise').hidden)
  const firstAt = g.carriage!.at
  key('keydown', 'KeyX')
  await step(40)
  assert(g.cruise && g.carriage!.at > firstAt + 13)
  assert($('cruise').textContent.includes('km/h'))
  assert(!$('slip').hidden && $('slip').textContent.includes('Exit 12'))
  key('keydown', 'KeyZ')
  await step(1)
  assert(g.turnOff?.name === 'KPE')
  assert.equal($('slip').getAttribute('aria-pressed'), 'true')
  $('slip').click()
  await step(1)
  assert(!g.turnOff)
  $('slip').click()
  key('keydown', 'KeyA')
  await step(9)
  key('keyup', 'KeyA')
  assert(g.carriage!.lateral < -0.25)
  await step(360)
  assert(g.cruise)
  assert.equal(g.carriage?.road.link?.label, 'KPE')
  assert(!g.turnOff && $('slip').hidden)
  assert($('target').textContent.includes('Join KPE'))
  key('keydown', 'KeyS')
  await step(2)
  key('keyup', 'KeyS')
  assert(!g.cruise)
  const snapshot = async (id: string) => {
    await step(2)
    if (process.env.ATLAS_DIR) {
      mkdirSync(process.env.ATLAS_DIR, { recursive: true })
      writeFileSync(process.env.ATLAS_DIR + '/' + id + '.png', backings.get($('atlas')).toBuffer('image/png'))
    }
  }
  key('keydown', 'KeyM')
  await snapshot('nation')
  action('Roads')
  await snapshot('roads')
  const names = Array.from($('placeMatches').querySelectorAll('b'), (b: any) => b.textContent.split(' ')[0])
  assert.equal(names.slice(0, 10).sort().join(' '), 'AYE BKE CTE ECP KJE KPE MCE PIE SLE TPE')
  for (const [q, first] of [
    ['pan island expwy', 'PIE · Pan-Island'],
    ['CTE Exit 2', 'CTE Exit 2 · Havelock Road'],
    ['Benjamin Sheares Bridge', 'ECP · Benjamin Sheares Bridge'],
    ['Chin Swee Tunnel', 'CTE · Chin Swee Tunnel'],
    ['PIE Changi', 'PIE · Pan-Island Expressway (Changi)'],
    ['KPE', 'KPE · Kallang'],
    ['MCE', 'MCE · Marina Coastal'],
    ['Merdeka Bridge', 'Merdeka Bridge · Nicoll Highway'],
    ['Fort Canning Tunnel', 'Fort Canning Link'],
    ['West Coast Hwy East', 'West Coast Highway Viaduct'],
    ['ERP BKE', 'ERP · BKE'],
    ['Eco Link', 'Eco-Link@BKE'],
    ['Mandai bridge', 'Mandai Wildlife Bridge'],
    ['Bidadari bridge', 'Eco-Link @ Bidadari'],
    ['Bedok arch', 'Bedok Town Park Bridge'],
    ['Orchard Gateway link', 'Orchard Gateway Bridge'],
    ['Helix', 'Helix Bridge'],
    ['Henderson Waves', 'Henderson Waves'],
    ['J-Walk', 'J-Walk at Boon Lay Way'],
    ['Orchard Rd', 'Orchard Road'],
  ]) {
    const input = $('atlasSearch')
    input.value = q
    input.oninput()
    const match = $('placeMatches').querySelector('button')
    assert(match?.textContent.includes(first), q + ' -> ' + match?.textContent)
    match.click()
    await snapshot(q.includes(' ') ? q.replaceAll(' ', '_') : first.split(' ')[0])
    assert($('selection').textContent.includes(first))
    if (q === 'Orchard Rd') {
      // Select a spot 120 m east along the visible road stroke on a
      // half-size canvas. Follow the new landing, not the default result.
      const atlas = $('atlas')
      atlas.getBoundingClientRect = () => ({ left: 0, top: 0, width: 475, height: 320 })
      atlas.setPointerCapture = () => {}
      // Wait through the map's short drag debounce and read the distant
      // block layer without moving the simulation to Orchard yet.
      const before = [g.x, g.z, g.count]
      await new Promise((resolve) => setTimeout(resolve, 180))
      await snapshot('orchard_blocks')
      assert.deepEqual([g.x, g.z, g.count], before)
      const at = { clientX: 275, clientY: 181, pointerId: 1 }
      atlas.onpointerdown(at)
      atlas.onpointerup(at)
      await snapshot('orchard_tap')
      assert.match($('selection').textContent, /Orchard Road.*Heading south-east/)
    }
    $('goTo').click()
    await jump()
    await step(3)
    if (q === 'Orchard Rd') {
      assert.equal(g.traffic!.nearest(g.x, g.z, 12), 'Orchard Road')
      assert(Math.hypot(g.x + 2026.4, g.z + 1856.6) < 4)
    } else if (q === 'Bedok arch') {
      assert.equal(g.carriage?.road.code, 'PIE')
      assert.equal(g.carriage?.road.to, 'Tuas')
    } else if (q === 'Eco Link') {
      assert.equal(g.carriage?.road.code, 'BKE')
      assert.equal(g.carriage?.road.to, 'Woodlands')
    } else if (
      [
        'Mandai bridge',
        'Bidadari bridge',
        'Orchard Gateway link',
        'Helix',
        'Henderson Waves',
        'J-Walk',
      ].includes(q)
    ) {
      const point = g.footbridges.find((o) => o.name === first)!
      assert(point)
      assert(Math.cos(g.yaw - Math.atan2(point.x - g.x, g.z - point.z)) > 0.98)
      assert(Math.hypot(g.x - point.x, g.z - point.z) < 112)
      assert(!g.carriage)
    } else if (q === 'ERP BKE') assert.equal(g.carriage?.road.code, 'BKE')
    else if (g.carriage?.road.arterial) {
      assert.equal(g.tunnel, q === 'Fort Canning Tunnel')
      assert.equal($('cruise').hidden, false)
      if (q === 'West Coast Hwy East') assert(g.highwayY > 10 && g.carriage.road.to === 'East')
    } else {
      assert(g.express!.nearest(g.x, g.z, 10, (road) => road.code === first.slice(0, 3)))
      assert.equal(g.carriage?.road.code, first.slice(0, 3))
    }
    if (q === 'Benjamin Sheares Bridge') assert(g.highwayY > 18)
    if (q === 'Chin Swee Tunnel') assert(g.tunnel && g.highwayY < -10)
    if (q === 'PIE Changi') assert.equal(g.carriage?.road.to, 'Changi')
    if (q === 'KPE') {
      $('cruise').click()
      await step(490)
      assert(g.cruise && g.tunnel && g.highwayY < -1)
      assert($('district').textContent.includes('KPE'))
      key('keydown', 'KeyM')
      action('Share my view')
      assert($('spotLink').value.includes('&carriage=' + g.carriage!.road.id))
      close()
      $('cruise').click()
      await step(2)
      assert(!g.cruise && g.tunnel)
    }
    if (q === 'Orchard Rd') assert($('cruise').hidden)
    key('keydown', 'KeyM')
  }
  for (const [q, key] of [
    ['Eco Link', 'Eco-Link@BKE'],
    ['Orchard Road', 'Orchard Road'],
    ['ERP BKE', 'ERP Bukit Timah Expressway'],
    ['TPE Exit 2 Tampines Ave 7 SLE', 'TPE Exit 2 Tampines Avenue 7 SLE'],
    ['TPE Punggol Rd SLE', 'TPE Punggol Road SLE'],
    ['Cavenagh Bridge', 'Cavenagh Bridge'],
  ]) {
    action('Roads')
    const input = $('atlasSearch')
    input.value = q
    input.oninput()
    $('placeMatches').querySelector('button').click()
    const before = [g.x, g.z, g.d, g.count, g.elapsed]
    $('driveLink').click()
    const link = new URL($('spotLink').value)
    assert.equal(link.searchParams.get('road'), key)
    assert.equal(link.searchParams.has('cruise'), !['Cavenagh Bridge', 'Orchard Road'].includes(q))
    assert.equal(link.searchParams.has('exit'), q.startsWith('TPE'))
    assert.equal(link.searchParams.has('at'), false)
    assert(!link.searchParams.has('pace') && !link.searchParams.has('d'))
    action('Back to map')
    assert.deepEqual([g.x, g.z, g.d, g.count, g.elapsed], before)
  }
  action('Shophouses')
  const rowsQuery = $('atlasSearch')
  rowsQuery.value = 'Joo Chiat Road'
  rowsQuery.oninput()
  const row = $('placeMatches').querySelector('button')
  assert(row?.textContent.includes('Kueh trail'))
  row.click()
  assert.match($('selection').textContent, /Five-foot way/)
  $('driveLink').click()
  const url = new URL($('spotLink').value)
  assert.equal(url.searchParams.get('row'), 'Joo Chiat Road')
  assert.equal(url.searchParams.size, 1)
  action('Back to map')
  action('Malls')
  const mallSearch = $('atlasSearch')
  for (const [q, first] of [
    ['Tangs', 'Tang Plaza'],
    ['ION Orchard', 'ION Orchard'],
    ['Takashimaya', 'Ngee Ann City'],
    ['Swissotel', 'Raffles City'],
    ['Bugis plus', 'Bugis+'],
  ]) {
    mallSearch.value = q
    mallSearch.oninput()
    const match = $('placeMatches').querySelector('button')
    assert(match?.textContent.includes(first), q + ' -> ' + match?.textContent)
    match.click()
    await snapshot('mall_' + q)
    assert.match($('selection').textContent, /Shopping · Collect at/)
  }
  $('goTo').click()
  await jump()
  await step(2)
  assert(Math.hypot(g.x + 123, g.z + 1597) < 4)
  assert(Math.cos(g.yaw + 1.27143) > 0.998)
  assert.equal(data.get('sgMarketSave'), existing)
  $('pause').click()
  action('Back to my roll')
  assert(changed && !changed.includes('road='))
}
if (mode === 'terrace') {
  const g = game!
  assert(g.outing && !g.countdown && !g.indoors && !g.trial)
  assert(Math.hypot(g.x - 5171.5, g.z + 2786.3) < 0.25)
  assert.equal(g.d, 2.3)
  assert.equal(g.yaw, 2.971)
  assert.equal(data.get('sgMarketSave'), existing)
  $('pause').click()
  action('Back to my roll')
  assert(changed && !changed.includes('row='))
}
if (mode === 'postal') {
  const g = game!
  assert(g.outing && !g.countdown && !g.indoors && !g.trial)
  assert(Math.hypot(g.x - 9228, g.z + 8520.3) < 0.1)
  assert.equal(g.sky[118780][4], 49.5)
  assert.equal(g.d, 0.85)
  assert(Math.cos(g.yaw) < -0.99)
  key('keydown', 'KeyW')
  key('keydown', 'ShiftLeft')
  await step(160)
  assert.equal(g.underBlock?.home[3], '521619')
  assert(g.count > 0)
  assert(g.items.some((t) => t.motion && t.k === -4 && t.id.startsWith('vd118780')))
  assert(g.items.some((t) => t.motion && t.k === 9 && t.id.startsWith('vd118780')))
  await step(240)
  assert(!g.underBlock && g.z > -8490)
  key('keyup', 'KeyW')
  key('keyup', 'ShiftLeft')
  $('pause').click()
  action('Back to my roll')
  assert(!changed.includes('postal=') && changed.length > 0)
  assert.equal(data.get('sgMarketSave'), existing)
}
if (mode === 'wrongPostal') {
  assert(!game!.outing)
  assert.equal(data.get('sgMarketSave'), existing)
}
if (mode === 'shared') {
  const g = game!
  assert(g.outing && !g.indoors && !g.countdown && !g.trial)
  assert(Math.abs(g.x + 705.59) < 0.1 && Math.abs(g.z - 718.73) < 0.1)
  assert.equal(g.d, 2)
  const launchHeading = g.yaw
  key('keydown', 'KeyQ')
  await step(7)
  key('keyup', 'KeyQ')
  assert.notEqual(g.yaw, launchHeading)
  key('keydown', 'KeyR')
  key('keyup', 'KeyR')
  assert.equal(g.yaw, launchHeading)
  key('keydown', 'KeyM')
  action('Share my view')
  assert($('spotLink').value.includes('heading=30.00&d=2'))
  close()
  key('keydown', 'KeyM')
  const field = $('atlasSearch')
  const matches = $('placeMatches')
  field.value = 'jewel'
  field.oninput()
  // Tab from the field should reach a match before the category buttons.
  assert(field.nextElementSibling === matches)
  assert(matches.textContent.includes('Jewel Changi Airport'))
  assert($('selection').hidden)
  field.value += 'zzz'
  field.oninput()
  assert.equal(matches.textContent, 'No places found.')
  field.value = ''
  field.oninput()
  assert(matches.hidden)
  close()
  for (const [query, entry, url] of [
    ['shenton way street sign', 'Shenton Way', 'singaride.com/map-data/'],
    ['Tanamera Coffee', 'Tanamera Coffee', 'openstreetmap.org/node/11668402658'],
    ['160071', 'Blk 71 Seng Poh Road', 'data.gov.sg/datasets/d_17f5382f26140b1fdae0ba2ef6239d2f'],
    [
      'Blk 619A Tampines St 61',
      'Blk 619A Tampines Street 61',
      'data.gov.sg/datasets/d_17f5382f26140b1fdae0ba2ef6239d2f',
    ],
    ['ht-2016-274', 'Mango', 'nparks.gov.sg'],
    ['former telok ayer market', 'Lau Pa Sat', 'roots.gov.sg'],
  ]) {
    key('keydown', 'KeyM')
    const search = $('atlasSearch')
    search.value = query
    search.oninput()
    const result = $('placeMatches').querySelector('button')
    assert(result?.textContent.includes(entry), entry)
    result.click()
    assert(
      $('selection').querySelector('a').href.includes(url),
      query + ' at ' + $('selection').querySelector('a').href,
    )
    if (query === 'Blk 619A Tampines St 61') {
      $('goTo').click()
      await jump()
      await step(3)
      assert(Math.hypot(g.x - 9228, g.z + 8520.3) < 0.5)
      assert.equal(g.sky[118780][4], 49.5)
      assert.equal(g.elapsed, 0)
    } else if (query === 'ht-2016-274') {
      $('goTo').click()
      await jump()
      await step(3)
      assert(Math.hypot(g.x + 2759.22, g.z - 268.41) < 7)
      assert(g.items.some((t) => t.k === 62))
      assert.equal(g.elapsed, 0)
    } else close()
  }
  key('keydown', 'KeyM')
  action('Void decks')
  const open = $('placeMatches').querySelectorAll('.atlas-result small')
  assert(
    open.length === 16 && [...open].every((e: any) => e.textContent.includes('Open void deck up to 2.5 m')),
  )
  $('atlasSearch').value = '570308'
  $('atlasSearch').oninput()
  $('placeMatches').querySelector('button').click()
  $('goTo').click()
  await jump()
  const seam = g.housing!.byPostal.get('570308')!
  assert(g.deck(seam[0]), 'missing adjacent footprint')
  assert(Math.hypot(g.x - seam[8], g.z - seam[9]) < 0.25)
  await step(2)
  const before = g.z
  key('keydown', 'KeyW')
  await step(100, 75)
  key('keyup', 'KeyW')
  assert(Math.abs(g.z - before) > 0.01)
  $('pause').click()
  action('Back to my roll')
  assert(!changed.includes('at=') && changed.length > 0)
  assert.equal(data.get('sgMarketSave'), existing)
}
if (mode === 'nightVisit') {
  assert(game!.outing && game!.night)
  key('keydown', 'KeyN')
  key('keyup', 'KeyN')
  await step(3)
  assert(!game!.night && data.get('sgNight') === 'off')
  $('pause').click()
  action('Back to my roll')
  assert.equal(new URL(changed).search, '', 'a viewing link overrode the new daylight preference')
}
if (mode === 'night' || mode === 'nightLink') {
  const bar = () => document.querySelector('meta[name="theme-color"]')?.getAttribute('content')
  const night = mode === 'nightLink'
  assert.equal(bar(), night ? '#12214a' : '#75d6f4')
  const g = game!
  await step(5)
  assert.equal(g.night, night)
  assert.equal(sceneNight, night)
  assert(!data.has('sgNight'), 'opening a night link changed the daylight preference')
  assert(!g.countdown && !g.quick && !g.elapsed)
  const keep = [g.count,g.d,g.x,g.z]
  key('keydown','KeyN')
  window.dispatchEvent(Object.assign(new window.Event('keydown'), {code:'KeyN',repeat:true}))
  key('keyup','KeyN')
  await step(5)
  assert.equal(g.night, !night)
  assert.equal(bar(), night ? '#75d6f4' : '#12214a')
  assert.equal(sceneNight, !night)
  assert.equal(data.get('sgNight'), night ? 'off' : 'on')
  $('pause').click()
  assert($('menu').open)
  action(night ? 'Switch to night' : 'Switch to daylight')
  await step(5)
  assert(!$('menu').open)
  assert.equal(sceneNight,night)
  assert.equal(bar(), night ? '#12214a' : '#75d6f4')
  assert.equal(data.get('sgNight'), night ? 'on' : 'off')
  assert.deepEqual([g.count,g.d,g.x,g.z],keep)
  assert.equal(g.elapsed,0)
  console.log(mode,'light, persisted controls, repeat filtering, game clock and pickup state OK')
}
if (mode === 'pace') {
  const g = game!
  assert(!g.countdown && !g.fast && $('clock').textContent === '0:00')
  $('pause').click()
  action('Start size rally')
  await step(5)
  assert($('split').textContent.includes('2 m') && !g.elapsed)
  key('keydown', 'KeyF')
  key('keyup', 'KeyF')
  assert(g.fast && !g.countdown && $('pace').textContent.includes('Turbo'))
  key('keydown', 'KeyW')
  await step(105, 60)
  key('keyup', 'KeyW')
  assert(g.d >= 2 && $('split').textContent.includes('✓'))
  const keep = [g.d, g.bank, g.count, g.elapsed]
  const left = g.rallyClock!.left
  assert(left > 0 && left < 1)
  $('pace').click()
  assert.equal(g.rallyClock!.left, left)
  assert.deepEqual([g.d, g.bank, g.count, g.elapsed], keep)
  assert(!g.fast && !g.countdown && data.get('sgPace') === 'free')
  // Even at rest the last few pickups can still grow the fruit past 4 m.
  await step(620, 60)
  assert($('split').textContent.includes('Missed') && !g.result)
  window.dispatchEvent(new window.Event('pagehide'))
  assert.equal(JSON.parse(data.get('sgMarketSave')!).rallyClock.left, 0)
  const missed = g.rallyClock!.target
  key('keydown', 'KeyW')
  for (let i = 0; i < 350 && g.d < missed; i++) await step(1, 60)
  key('keyup', 'KeyW')
  assert(g.d >= missed && g.rallyClock!.target > missed && g.rallyClock!.left > 0.95)
  assert.equal(g.rallyClock!.hits, g.rallyClock!.attempts - 1)
  $('pause').click()
  action('End size rally')
  assert($('split').hidden && !g.result)
}
if (mode === 'countdown') {
  const g = game!
  assert(g.countdown && g.quick && $('clock').textContent === '4:00')
  const meal = $('chope')
  const ticket = meal.querySelector('.step')
  assert(!meal.hidden && ticket.textContent === '1/4 Chope with tissues')
  assert(meal.classList.contains('teaching') && $('tips').hidden && $('target').hidden)
  assert(meal.querySelector('.touch').textContent.includes('roll'))
  assert(meal.querySelector('.keys').textContent.includes('Shift'))
  assert(!meal.querySelector('i').hidden && meal.querySelector('.meal-pin').dataset.item === 'h0')
  $('pause').click()
  action('Hide route hints')
  await step(5)
  assert($('target').hidden && meal.hidden && !$('tips').hidden)
  $('pause').click()
  action('Show route hints')
  await step(5)
  assert($('target').hidden && !meal.hidden && $('tips').hidden)
  await step(25, 60)
  assert.equal(g.elapsed, 0)
  key('keydown', 'KeyW')
  await step(25, 60)
  key('keyup', 'KeyW')
  assert(g.elapsed >= 1.49 && $('clock').textContent === '3:59')
  assert(!meal.hidden && meal.classList.contains('teaching') && !ticket.querySelector('i').hidden)
  const elapsed = g.elapsed
  $('pause').click()
  await step(45, 60)
  assert.equal(g.elapsed, elapsed)
  assert($('menu').querySelector('details summary')?.textContent === 'How to play')
  action('Use steady camera')
  assert(g.steady)
  $('pace').click()
  assert(!g.countdown && !g.quick && g.elapsed === elapsed)
  await step(3)
  assert($('target').hidden)
  $('pause').click()
  action('Switch to Countdown')
  assert(g.countdown && g.elapsed > elapsed)
  g.elapsed = 239.95
  await step(3, 60)
  assert(g.timedOut && $('menu').open)
  // The hawker's chit reads this roll and leaves both choices alone.
  const chit = $('menu').querySelector('.chit')
  assert(chit.querySelector('q').textContent && !chit.querySelector('button'))
  assert.equal(chit.querySelector('small').textContent, 'Auntie Gao · Order ' + String(g.count).padStart(4, '0'))
  assert.deepEqual(
    [...$('menu').querySelectorAll('.keep-actions .action')].map((b) => b.textContent),
    ['Continue in Free Play', 'Try another 4 minutes'],
  )
  const count = g.count
  action('Continue in Free Play')
  assert(!g.result && !g.fast && !$('menu').open)
  assert.equal(count, g.count)
  await step(20, 60)
  assert(g.elapsed > 241 && $('clock').textContent === '4:01')
  // A 79 cm durian can take 19 cm, but rounding the limit would claim 20 cm.
  // Exercise both live and paused labels just below and at that exact gate.
  for (const [d, cap] of [[0.70, '17 cm'], [0.79, '19 cm'], [0.80, '20 cm']] as const) {
    g.d = d
    await step(5)
    const label = 'Pick up to ' + cap
    assert.equal($('guideLimit').textContent, label)
    $('pause').click()
    assert.equal($('menu').querySelector('.status')?.textContent, Math.round(d * 100) + ' cm across · ' + label)
    action('Resume')
  }
}
if (mode === 'streetBoard') {
  const g = game!
  assert(g.outing && !g.countdown && !g.indoors)
  assert.equal(g.d, 0.81)
  const s = g.items.find((t) => t.stop === 'Sennett Avenue' && Math.hypot(t.x - g.x, t.z - g.z) < 7)!
  assert(s && Math.cos(g.yaw - Math.atan2(s.x - g.x, g.z - s.z)) > 0.999)
  assert(g.corners?.find('Sennett Avenue')?.sign.id === s.id)
  assert.equal(g.corners?.find('Unknown blank sign'), undefined)
  assert($('firstTip').textContent?.includes('Sennett Avenue'))
  $('challenge').click()
  action('After school')
  action('Shoot hoops')
  assert(changed.includes('play=hoops') && !changed.includes('sign'))
  await step(33)
  assert.equal(data.get('sgMarketSave'), existing)
}
if (mode === 'electric') {
  const g = game!
  assert(g.outing && !g.countdown && !g.indoors && !g.trial && !g.spotting)
  assert.equal(g.d, 1.15)
  const bus = () =>
    g.actors.find(
      (t) => t.route === '107' && Math.hypot(t.x - g.x, t.z - g.z) < 30 && t.motion?.boarding !== undefined,
    )
  let arrived = false
  for (let i = 0; i < 150; i++) {
    await step(1, 50)
    if (bus()) arrived = true
  }
  assert(arrived, '107 did not open its doors')
  assert(!bus(), '107 did not leave the UIC platform')
  assert.equal(data.get('sgMarketSave'), existing)
  $('location').click()
  action('Bus stops')
  $('findStop').value = '97e 03509'
  $('findStop').oninput()
  const btn = $('stops').querySelector('.link-bus')
  assert.equal(btn.textContent, 'Share 97e')
  btn.click()
  const url = new URL($('spotLink').value)
  assert.equal(url.search, '?bus=97e&stop=03509')
  action('Back to stops')
  assert.equal($('findStop').value, '97e 03509')
  close()
  await step(2)
  $('pause').click()
  action('Back to my roll')
  assert(changed && !changed.includes('bus') && !changed.includes('stop='))
}
if (rideMode) {
  const g = game!,
    ride = g.cableRide!
  assert(ride && g.outing && !g.countdown)
  assert.equal(ride.s, 0)
  const started = g.streetTime
  await step(42)
  assert(ride.s === 0 && g.elapsed === 0 && g.streetTime > started)
  assert($('pace').hidden && $('challenge').hidden && !$('wires').hidden)
  key('keydown', 'KeyF')
  assert(!g.countdown)
  $('pause').click()
  action('Resume')
  $('view').onpointerdown({
    clientX: ride.lane < 0 ? 10 : innerWidth - 10,
    pointerId: 2,
    pointerType: 'touch',
  })
  await step(6)
  assert(g.streetTime > started)
  const start = ride.s
  assert(start > 0)
  key('keydown', 'KeyM')
  assert($('menu').open)
  await step(45)
  assert.equal(ride.s, start)
  action('Resume')
  key('keydown', 'Space')
  let last = -1
  let i = 0
  while (!g.result && i < 900) {
    if (ride.next && ride.next.index !== last) {
      last = ride.next.index
      $(ride.next.lane > 0 ? 'rightWire' : 'leftWire').click()
    }
    await step(1, 50)
    i++
  }
  assert(g.result && $('menu').open)
  assert.equal(g.count, ride.rings.length)
  assert.equal(data.get(ride.key), String(g.count))
  assert(JSON.parse(data.get('sgGuide')!)['Jade bell'])
  action('On my durian')
  assert($('displaySize').textContent.includes(g.count + ' pickups'))
  close()
  assert($('menu').open)
  action('Back to my roll')
  assert(!new URL(changed).searchParams.has('cable'))
  assert.equal(data.get('sgMarketSave'), existing)
  console.log(
    ride.line.title,
    'touch, pause, arrows, ' + g.count + ' bells, personal best, haul and save isolation passed',
  )
  process.exit(0)
}
if (mode === 'parks') {
  const g = game!
  assert(g.outing && !g.countdown && !g.indoors)
  await step(3)
  assert.equal($('district').textContent, 'Bishan–Ang Mo Kio Park')
  key('keydown', 'KeyM')
  action('Parks')
  const input = $('atlasSearch')
  input.value = 'Jurong Lake'
  input.oninput()
  assert.equal($('placeMatches').querySelectorAll('button').length, 3)
  input.value = 'East Coast Park'
  input.oninput()
  const result = [...$('placeMatches').querySelectorAll('button')].find((b) =>
    b.textContent.includes('East Coast Park'),
  )
  assert(result)
  result.click()
  $('driveLink').click()
  const link = new URL($('spotLink').value)
  assert.equal(link.searchParams.get('park'), 'East Coast Park')
  assert.equal(link.searchParams.size, 1)
  close()
  key('keyup', 'KeyM')
  key('keydown', 'KeyW')
  await step(50, 40)
  key('keyup', 'KeyW')
  assert(g.count >= 2)
  assert.equal(data.get('sgMarketSave'), existing)
  console.log('Park name, search, shared path, first pickups and save isolation passed')
  process.exit(0)
}
if (mode === 'walks' || mode === 'catWalk' || mode === 'beachWalk') {
  const g = game!,
    w = g.walk!,
    beach = mode === 'beachWalk',
    cats = mode === 'catWalk'
  assert(g.outing && w && !g.countdown && !g.indoors)
  assert.equal(w.name, beach ? 'siloso' : cats ? 'cats' : 'macritchie')
  key('keydown', 'KeyM')
  assert($('menu').open)
  action('Walks')
  assert.equal($('placeMatches').querySelectorAll('button').length, 12)
  const input = $('atlasSearch')
  for (const toy of ['gasing', 'Kuti-kuti', 'kuti kuti', 'zero point rope']) {
    input.value = toy
    input.oninput()
    assert.match($('placeMatches').textContent, /Recess at the dragon/, toy)
  }
  for (const query of ['Boon Tat Street', 'Lau Pa Sat', 'ketupat', 'peanut sauce']) {
    input.value = query
    input.oninput()
    assert.match($('placeMatches').textContent, /Satay Street supper/, query)
  }
  input.value = beach ? 'ghost crab' : cats ? 'singapore special' : 'monkeys'
  input.oninput()
  const result = $('placeMatches').querySelector('button')
  assert(
    result.textContent.includes(beach ? 'Across the lagoon' : cats ? 'Dog run' : 'MacRitchie Nature Trail'),
  )
  result.click()
  assert($('launchWalk'))
  $('driveLink').click()
  const link = new URL($('spotLink').value)
  assert.equal(link.searchParams.get('walk'), beach ? 'siloso' : cats ? 'dogs' : 'macritchie')
  assert.equal(link.searchParams.size, 1)
  close()
  key('keyup', 'KeyM')
  await step(3)
  assert.match($('firstTip').textContent, beach ? /sandcastle/i : cats ? /five cats/i : /three macaques/i)
  assert.match($('target').textContent, beach ? /pail/i : cats ? /cat/i : /fallen fruit/i)
  if (cats || beach) assert.equal($('timer').querySelectorAll('.thumb').length, beach ? 4 : 5)
  $('challenge').click()
  action('Neighbourhood walks')
  assert.equal(document.querySelectorAll('button.walk-row').length, 12)
  assert.match($('menu').textContent, /Book out/)
  assert.match($('menu').textContent, /Recess at the dragon/)
  assert.match($('menu').textContent, /Satay Street supper/)
  action('Back')
  assert.match($('menu').textContent, /Time trials/)
  close()
  key('keydown', 'KeyW')
  for (let i = 0; i < 490 && !w.done; i++) {
    await step(1, 1000 / 20)
    if ((cats || beach) && !w.done && !(i % 5)) {
      await step(2, 1000 / 20)
      if (!w.done) assert.equal($('timer').querySelectorAll('.packed').length, w.count)
    }
  }
  key('keyup', 'KeyW')
  await step(4, 50)
  assert(w.done)
  if (!cats && !beach) checkShell()
  if (beach) assert(g.taken.has('siloso/fort/2'))
  assert.equal(data.get('sgWalk_' + w.name), '1')
  assert.match($('timer').textContent, /\+500/)
  assert.equal(data.get('sgMarketSave'), existing)
  $('pause').click()
  action('Neighbourhood walks')
  assert.equal(document.querySelectorAll('button.walk-row.explored').length, 1)
  action('Back')
  if (cats) {
    action('Back to my roll')
    assert(!changed.includes('walk='))
  } else {
    action('Neighbourhood walks')
    action('Community cats')
    assert(changed.includes('walk=cats') && !changed.includes('macritchie'))
  }
  assert(changed)
  assert.equal(data.get('sgMarketSave'), existing)
  console.log('Walk complete', w.name, w.completed, w.count, 'back, tick, save and navigation OK')
  process.exit(0)
}
if (mode === 'kueh') {
  const g = game!
  const a = g.afterSchool!
  assert(g.outing && a.item && !g.countdown && !g.indoors)
  assert(!g.eligible(a.item))
  assert.equal($('timer').querySelectorAll('i').length, 5)
  assert.match($('target').textContent, /Ang ku kueh/)
  key('keydown', 'KeyW')
  key('keydown', 'ShiftLeft')
  for (let i = 0; i < 160 && !a.ready; i++) await step(1, 1000 / 18)
  key('keyup', 'KeyW')
  await step(3)
  assert(a.ready && !a.done)
  assert(!a.boxed && g.eligible(a.item))
  assert.equal($('timer').querySelectorAll('i.packed').length, 4)
  assert.match($('target').textContent, /turn/i)
  const clock = g.elapsed
  $('pause').click()
  await step(15, 40)
  assert.equal(g.elapsed, clock)
  action('Resume')
  key('keydown', 'KeyT')
  await step(9, 1000 / 30)
  key('keyup', 'KeyT')
  assert.match($('target').textContent, /Kueh box/)
  key('keydown', 'KeyW')
  key('keydown', 'ShiftLeft')
  for (let i = 0; i < 160 && !a.done; i++) await step(1, 1000 / 18)
  key('keyup', 'ShiftLeft')
  key('keyup', 'KeyW')
  await step(3)
  assert(a.done && a.boxed)
  assert(g.taken.has(a.item.id) && g.points >= 750)
  assert.match($('timer').textContent, /Dabao/)
  assert.equal(data.get('sgMarketSave'), existing)
  assert.equal(g.sets.count, 1)
  console.log('Dabao +750, 4 flavours and the box', g.elapsed, g.points, g.d)
  $('pause').click()
  action('Back to my roll')
  assert(changed && !changed.includes('play'))
  process.exit(0)
}
if (afterSchool) {
  const g = game!
  const a = g.afterSchool
  assert(g.outing && a && a.item && !g.indoors && !g.countdown, mode + ' missed fixture')
  assert.equal(g.d, 0.6)
  assert.equal(a.name, mode)
  assert($('timer').textContent.includes(a.site.title))
  assert($('target').textContent.includes(mode === 'slide' ? 'Roll straight up' : 'Roll into the ball'))
  const canvas = $('view')
  const thumb = { pointerType: 'touch', pointerId: 5, clientX: 88, clientY: 633 }
  const steer = (ang: number) => {
    if ($('stick').hidden) canvas.onpointerdown(thumb)
    canvas.onpointermove({ ...thumb, clientX: 88 + 48 * Math.sin(ang), clientY: 633 - 48 * Math.cos(ang) })
  }
  steer(0)
  let held = false
  for (let i = 0; i < 450 && !a.done; i++) {
    if (g.play.last && !held) {
      await step(3)
      assert($('hud').classList.contains('inFlight'))
      $('pause').click()
      const { x, z, lift } = a.item
      await step(18)
      assert.deepEqual({ x, z, lift }, { x: a.item.x, z: a.item.z, lift: a.item.lift })
      action('Resume')
      held = true
    }
    if (a.scored && a.focus) steer(Math.atan2(a.focus.x - g.x, g.z - a.focus.z) - g.yaw)
    else if (!held) steer(0)
    await step(1)
  }
  canvas.onlostpointercapture(thumb)
  await step(7)
  console.log(mode, a.status, g.d, g.points, g.count, g.elapsed)
  assert(a.done && $('timer').textContent.includes('Complete'))
  if (mode === 'slide') assert(g.points >= 250 && a.finish.includes('250'))
  else {
    assert(a.scored && a.ready && g.play.wins.size === 1 && g.points > 1000 && g.taken.has(a.item.id))
    assert($('target').textContent.includes('Got the match ball!'))
  }
  assert.equal(data.get('sgMarketSave'), existing)
  $('pause').click()
  action('Back to my roll')
  assert(changed && !changed.includes('play'))
}
if (mode === 'port') {
  const g = game!
  assert(g.outing && g.portRun && g.port && !g.countdown && !g.indoors)
  assert.equal(g.d, 196)
  assert.equal(g.portRun.focus?.name, 'Fast ferry')
  assert($('target').textContent.includes('Fast ferry'))
  assert($('timer').textContent.includes('Port call'))
  key('keydown', 'KeyW')
  await step(92, 50)
  key('keyup', 'KeyW')
  assert(g.book.has('Fast ferry'), 'can catch the nearest ferry by rolling ahead')
  assert.equal(data.get('sgMarketSave'), existing)
  $('pause').click()
  action('Back to my roll')
  assert(changed && !changed.includes('port'))
}
if (mode === 'airport') {
  const g = game!
  assert(g.spotting && !g.indoors && !g.trial && !g.countdown)
  assert.equal(g.d, 175)
  const arrival = g.yaw
  g.yaw -= 0.81
  $('pause').click()
  assert(!$('menu').textContent.includes('Marina Bay Sands'))
  action('Reset view')
  assert.equal(g.yaw, arrival)
  assert(g.air?.focus?.startsWith('air/stand/'))
  key('keydown', 'KeyW')
  await step(115, 60)
  key('keyup', 'KeyW')
  assert(g.elapsed > 6)
  assert.equal(data.get('sgMarketSave'), existing)
  $('pause').click()
  action('Back to my roll')
  assert(changed && !changed.includes('changi'))
}
if (mode === 'controls') {
  assert.equal($('size').textContent.trim(), '60 cm')
  assert.equal(game!.elapsed, 0)
  const food = radarPickups(game!, 7)
  assert(food.length > 3 && food.every((t) => t.indoor && t.s <= 0.15))
  assert(game!.indoors)
  $('pause').click()
  assert($('menu').open && $('menu').textContent.includes('15 cm'))
  action('Map data & credits')
  assert($('menu').textContent.includes('OpenStreetMap'))
  action('Back')
  action('Resume')
  key('keydown', 'KeyW')
  await step(80)
  key('keyup', 'KeyW')
  checkShell()
  assert(game!.count >= 5)
  key('keydown', 'KeyM')
  assert($('atlas'))
  if (process.argv[3]) {
    mkdirSync(process.argv[3], { recursive: true })
    for (const id of ['atlas', 'mini'])
      writeFileSync(process.argv[3] + '/' + id + '.png', backings.get($(id)).toBuffer('image/png'))
  }
  const atlas = $('atlas')
  atlas.getBoundingClientRect = () => ({ left: 0, top: 0, width: 475, height: 320 })
  const archive = (name: string) => {
    if (process.argv[3])
      writeFileSync(process.argv[3] + '/' + name + '.png', backings.get(atlas).toBuffer('image/png'))
  }
  $('locate').click()
  await step(1)
  archive('near')
  for (const [i, code] of ['Minus', 'Minus', 'Minus', 'Minus', 'Minus'].entries()) {
    atlas.onkeydown({ code, preventDefault() {} })
    await step(1)
    if (i === 1) archive('regional')
  }
  // Changi Airport is a sufficiently distinct landmark at island scale.
  const pointer = { pointerId: 3, clientX: 371.6, clientY: 123.7 }
  atlas.onpointerdown(pointer)
  atlas.onpointerup(pointer)
  await step(1)
  archive('picked')
  assert($('selection').textContent.includes('Jewel Changi Airport'))
  $('track').click()
  await step(3)
  assert(!$('target').hidden && $('target').textContent.includes('Jewel Changi Airport'))
  key('keydown', 'KeyM')
  $('unpin').click()
  assert($('selection').hidden)
  action('Bus stops')
  $('findStop').value = '03509'
  $('findStop').oninput()
  const first = $('stops').querySelector('button')
  assert(first.textContent.includes('106 to SHENTON WAY'))
  const afterRoll = { count: game!.count, d: game!.d, elapsed: game!.elapsed }
  first.click()
  await jump()
  const whenLanded = game!.streetTime
  await step(72)
  assert(!game!.moving)
  assert(game!.streetTime > whenLanded)
  assert.deepEqual({ count: game!.count, d: game!.d, elapsed: game!.elapsed }, afterRoll)
  assert.equal($('district').textContent, 'Bayfront Avenue')
  const dots = radarPickups(game!, 87)
  assert(
    dots.length > 0 &&
      dots.length <= 24 &&
      dots.every((t) => !t.indoor && !game!.taken.has(t.id) && t.s <= game!.d * 0.25 + 1e-7),
  )
  assert($('service').textContent.includes('SHENTON WAY'))
  $('location').click()
  action('Bus stops')
  $('findStop').value = '851 10141'
  $('findStop').oninput()
  const chip = $('stops').querySelector('.lines .current')
  assert.equal(chip.textContent, '851')
  chip.click()
  await jump()
  await step(70)
  assert.equal($('district').textContent, 'Tiong Bahru Road')
  assert($('service').textContent.includes('851') && $('service').textContent.includes('BT MERAH'))
  assert.deepEqual({ count: game!.count, d: game!.d, elapsed: game!.elapsed }, afterRoll)
  $('location').click()
  action('Hawker centres')
  $('findFood').value = 'not a known centre'
  $('findFood').oninput()
  assert(!$('noCentres').hidden)
  $('findFood').value = 'tiong bahru'
  $('findFood').oninput()
  assert($('noCentres').hidden)
  assert.equal(Array.from($('menu').querySelectorAll('button.food')).filter((b: any) => !b.hidden).length, 1)
  action('Tiong Bahru Market')
  await jump()
  assert(game!.indoors)
  const pos = { x: game!.x, z: game!.z },
    count = game!.count
  const touch = { pointerId: 1, pointerType: 'touch', clientX: 80, clientY: 630 }
  const map = $('map'),
    stick = $('stick'),
    view = $('view')
  map.onpointerdown(touch)
  map.onpointermove({ ...touch, clientY: 626 })
  assert(stick.hidden)
  map.onpointermove({ ...touch, clientY: 521 })
  assert(!stick.hidden, 'a minimap drag should steer')
  for (const distance of [109, 110, 111, 110, 111]) {
    view.onpointermove({ ...touch, clientY: touch.clientY - distance })
    assert.equal(stick.classList.contains('boost'), distance === 111)
  }
  const look = { ...touch, pointerId: 2, clientX: innerWidth - 80 }
  const yaw = game!.yaw
  view.onpointerdown(look)
  view.onpointermove({ ...look, clientX: look.clientX - 50 })
  assert(game!.yaw < yaw)
  view.onpointermove(look)
  view.onlostpointercapture(look)
  assert(!stick.hidden && stick.classList.contains('boost'))
  await step(8)
  assert(Math.hypot(pos.x - game!.x, pos.z - game!.z) > 0.1)
  view.onlostpointercapture(touch)
  assert(stick.hidden && !stick.classList.contains('boost'))
  view.onpointerdown(touch)
  assert(!stick.hidden)
  view.onpointermove({ ...touch, clientY: 530 })
  await step(30)
  view.onpointermove({ ...touch, clientY: 500 })
  key('keydown', 'Escape')
  assert(stick.hidden && !stick.classList.contains('boost'))
  action('Resume')
  assert(Math.hypot(pos.x - game!.x, pos.z - game!.z) > 1)
  assert(game!.count >= count)
  $('book').click()
  assert($('menu').textContent.includes('Chope tissue'))
  const preview = $('exhibit').querySelector('canvas')
  assert(preview && preview.getAttribute('tabindex') === '0')
  const before = game!.elapsed
  action('Your durian')
  assert.equal($('displayName').textContent, 'Your durian')
  $('following').click()
  assert.notEqual($('displayName').textContent, 'Your durian')
  $('previous').click()
  assert.equal($('displayName').textContent, 'Your durian')
  await step(2)
  const n = frames
  preview.onkeydown({ code: 'ArrowUp', preventDefault() {} })
  await step(2)
  assert.equal(frames, n + 1)
  preview.onpointerdown(touch)
  preview.onpointermove({ ...touch, clientX: 153 })
  preview.onlostpointercapture()
  await step(2)
  assert.equal(frames, n + 2)
  assert.equal(game!.elapsed, before)
  close()
  assert(!$('exhibit'))
  const g = game!
  const pose = () => [g.x, g.z, g.yaw, g.indoors]
  key('keydown', 'KeyE')
  await step(12)
  key('keyup', 'KeyE')
  const market = pose()
  assert(g.indoors)
  $('map').click()
  action('Merlion')
  await jump()
  assert(!g.indoors)
  assert.notEqual(g.yaw, market[2])
  key('keydown', 'KeyW')
  await step(20)
  key('keyup', 'KeyW')
  $('map').click()
  const pickup = radarPickups(g, 87)[0]
  assert(pickup)
  g.take(pickup)
  assert(g.taken.has(pickup.id))
  const progress = () => [g.elapsed, g.streetTime, g.d, g.count, g.points, ...g.taken]
  const haul = progress()
  action('Return to previous spot')
  await jump()
  assert.deepEqual(pose(), market)
  g.take(pickup)
  assert.deepEqual(progress(), haul)
  $('map').click()
  assert(!$('menu').textContent.includes('Return to previous spot'))
  close()
  $('challenge').click()
  action('Catch the bus')
  assert(changed.includes('trial=1'))
  assert(JSON.parse(data.get('sgMarketSave')!).count === game!.count)
  close()
  const roundTrip = async (away: () => void) => {
    $('map').click()
    action('Merlion')
    await jump()
    assert(!g.indoors && !g.tunnel)
    away()
    $('map').click()
    action('Return to previous spot')
    await jump()
    // A failed trip keeps the spot, so its absence proves this one arrived.
    $('map').click()
    assert(!$('menu').textContent.includes('Return to previous spot'))
    close()
  }
  const near = (x: number, z: number) => {
    const away = Math.hypot(g.x - x, g.z - z)
    assert(away < 30, 'landed ' + away.toFixed(1) + ' m away')
  }
  const street = world(50, -2)
  // The ramp admits a durian below 5 m, past the ordinary arrival limit.
  for (const [left, back, fits] of [
    [4, 4.9, true],
    [4.8, 4.8, true],
    [4.8, 5, false],
    [6, 6, true], // A shared location can start this wide in the hall.
  ] as const) {
    Object.assign(g, aisle(40, 0), { d: left, onDeck: true, yaw: 1 })
    const spot = pose()
    await roundTrip(() => (g.d = back))
    assert.equal(g.indoors, fits, left + ' m returning at ' + back)
    if (fits) assert.deepEqual(pose(), spot)
    else near(street.x, street.z)
  }
  // A 4.8 m durian can roll into a tunnel, though it is too wide to start in one.
  const road = g.express!.roads.find((r) => r.sections.some((s) => s.grade < 0))!
  const section = road.sections.find((s) => s.grade < 0)!
  const at = (section.start + section.end) / 2
  for (const d of [4.8, 5.5]) {
    const p = road.point(at)
    Object.assign(g, { x: p.x, z: p.z, yaw: p.yaw, d: 4.8, onDeck: false, carriage: { road, at, lateral: 0 } })
    assert(g.tunnel)
    const spot = pose()
    await roundTrip(() => (g.d = d))
    assert.equal(g.tunnel, d === 4.8)
    if (d === 4.8) {
      assert.deepEqual(pose(), spot)
      assert.equal(g.carriage!.at, at)
    } else near(p.x, p.z)
  }
  // A boost can reach these 17.85 m roofs at 20 m, though an arrival can't.
  Object.assign(g, { x: -2828, z: 305, yaw: 1, d: 20, roof: 17.85, carriage: undefined })
  const rooftop = pose()
  await roundTrip(() => assert(g.roof < 17))
  assert.deepEqual([...pose(), g.roof], [...rooftop, 17.85])
  Object.assign(g, aisle(40, 0), { d: 2, roof: 0, onDeck: true })
  await roundTrip(() => g.taken.add('market'))
  assert(!g.indoors, 'a collected market returns to the street')
  near(street.x, street.z)
}
if (mode === 'detour') {
  await step(10)
  assert(!$('detour').hidden)
  const name = $('detour').textContent.split(' · ')[0].slice(4)
  $('detour').click()
  await step(5)
  assert($('detour').hidden && $('target').textContent.includes(name))
  $('pause').click()
  action('Hide route hints')
  await step(5)
  assert(!$('target').hidden && $('target').textContent.includes(name))
  $('map').click()
  $('unpin').click()
  close()
  game!.elapsed += 6 // Past the normal five-second idle hint threshold.
  await step(5)
  assert($('detour').hidden)
  $('pause').click()
  action('Show route hints')
  await step(5)
  assert(!$('target').hidden && !$('detour').hidden)
  const pinned = $('detour').textContent.split(' · ')[0].slice(4)
  $('detour').click()
  await step(5)
  $('pause').click()
  action('Hide route hints')
  game!.d = 150
  await step(5)
  assert(!$('target').textContent.includes(pinned), 'street pin must expire when street props disappear')
  // Roll back before the tile behind a pin has downloaded again.
  const { IslandMap } = await import('./src/map')
  const { expired } = await import('./src/directions')
  const update = IslandMap.prototype.update
  let map!: InstanceType<typeof IslandMap>
  IslandMap.prototype.update = function (t) {
    map = this
    update.call(this, t)
  }
  const g = game!
  g.d = 120
  await step(1)
  IslandMap.prototype.update = update
  const relist = async () => {
    map.dirty = true
    await step(1)
  }
  await relist()
  const tree = g.items.find((t) => /^t-?\d/.test(t.id) && Math.hypot(t.x - g.x, t.z - g.z) < 55)!
  const tile = Math.floor(tree.x / 2048) + '_' + Math.floor(tree.z / 2048)
  const chunk = map.chunks.get(tile)!
  const listed = () => g.items.some((t) => t.id === tree.id)
  assert(listed() && !expired(g, tree))
  let arrive!: () => void
  map.chunks.delete(tile)
  map.pending.set(tile, new Promise((r) => (arrive = r)))
  await relist()
  assert(!listed() && !expired(g, tree), 'a pin waits for its tile')
  map.chunks.set(tile, chunk)
  map.pending.delete(tile)
  arrive()
  await relist()
  assert(listed() && !expired(g, tree))
  map.chunks.set(tile, { ...chunk, t: [] })
  await relist()
  assert(!listed() && expired(g, tree), 'a loaded tile proves the tree is gone')
}
if (mode === 'freeRoll' || mode === 'onCourse') {
  const compass = mode === 'onCourse'
  // Normal pointer handlers at a deliberately uneven input cadence.
  // Free Play follows known street corners. Countdown only knows about
  // the rendered compass. Neither test sets position, velocity or size.
  const canvas = $('view')
  const thumb = { pointerType: 'touch', pointerId: 5, clientX: 88, clientY: 633 }
  const look = { pointerType: 'touch', pointerId: 6, clientX: 288, clientY: 377 }
  const down = () => {
    canvas.onpointerdown(thumb)
    canvas.onpointerdown(look)
  }
  const release = () => {
    canvas.onlostpointercapture(thumb)
    canvas.onlostpointercapture(look)
  }
  const g = game!,
    seen = new Set<string>()
  const shots = [
    0, 8, 14, 18, 21, 23, 30, 37, 43, 51, 61, 68, 71, 78, 83, 87, 91, 98, 111, 119, 130, 141, 148, 153, 170,
    183, 199, 213, 229, 239,
  ]
  const outDir = process.argv[3]
  if (outDir) mkdirSync(outDir, { recursive: true })
  const pickup = g.pickup
  g.pickup = (it) => {
    assert(!seen.has(it.id))
    seen.add(it.id)
    pickup(it)
  }
  const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))
  let corner = 0,
    stop = 0,
    prevCount = 0,
    prompt = 0,
    repeat = 0,
    rested = false
  let enteredSea = false,
    hotel = false
  down()
  for (let n = 0; n < 17100 && !g.result; n++) {
    const atSea = g.sea
    assert.equal(g.showcase, 0)
    if (!hotel && g.taken.has('LMarina Bay Sands')) {
      console.log('Touch pickup at MBS', g.elapsed.toFixed(1), g.d.toFixed(2), g.count)
      assert(g.taken.has('LMarina Bay Sands'))
      hotel = true
    }
    if (g.won) {
      release()
      await step(1, 52)
      continue
    }
    if (hotel && !enteredSea) enteredSea = true
    if (g.d > 30 && !rested) {
      release()
      $('pause').click()
      const time = g.elapsed
      await step(9, 60)
      assert.equal(time, g.elapsed)
      action('Resume')
      down()
      rested = true
    }
    const distance = (point: { x: number; z: number }) => Math.hypot(point.x - g.x, point.z - g.z)
    let direction = g.yaw,
      range = 100
    if (compass) {
      // Follow only the arrow and distance exposed in the live HUD. No
      // waypoint coordinates, map routing internals or input driver.
      const target = $('target')
      const meal = $('chope')
      const arrow = meal.querySelector('i')
      if (!meal.hidden && arrow && !arrow.hidden) {
        assert(target.hidden, 'the market must show one bearing')
        const match = arrow.style.transform.match(/rotate\((-?\d+)deg/)
        assert(match)
        direction = Number(match[1]) * Math.PI / 180 + g.yaw
      } else if (!target.hidden) {
        const match = target
          .querySelector('i')
          ?.getAttribute('style')
          ?.match(/rotate\(([^r]+)rad/)
        assert(match)
        direction = Number(match[1]) + g.yaw
        const distanceText = target.textContent.split(' · ').at(-1)
        const distance = distanceText.match(/^(\d+(?:\.\d+)?) (cm|m|km)(?: away)?$/)
        assert(distance, distanceText)
        range = Number(distance[1]) * (distance[2] === 'km' ? 1000 : distance[2] === 'cm' ? 0.01 : 1)
      } else assert(hotel && !g.sea, 'Countdown missed a turn at ' + g.elapsed)
    } else {
      let target = turns[corner]
      if (
        !atSea &&
        !hotel &&
        g.d < 1360 &&
        ((corner === 0 && !g.indoors) || distance(target) < target.gate)
      ) {
        if (++corner >= turns.length) {
          corner = 22
          repeat++
        }
        target = turns[corner]
      }
      const goal = atSea
        ? g.islands.find((a) => !g.taken.has(a.id))!
        : g.d >= 1360
          ? g.special.find((a) => a.id === 'LMarina Bay Sands')!
          : target
      direction = g.indoors ? heading : hotel && !atSea ? g.yaw : Math.atan2(goal.x - g.x, g.z - goal.z)
      range = distance(goal)
    }
    const yaw = wrap(direction - g.yaw)
    const drag = atSea || compass ? 0 : Math.round(Math.min(17, Math.max(-17, yaw * 22)))
    if (look.clientX + drag < 224 || look.clientX + drag > 383) {
      canvas.onlostpointercapture(look)
      look.clientX = 288
      canvas.onpointerdown(look)
    }
    look.clientX += drag
    canvas.onpointermove(look)
    const aim = direction - g.yaw + 0.043 * Math.sin(0.071 * n)
    const power = atSea ? Math.min(68, Math.max(24, range / 37)) : 65
    const x = thumb.clientX + Math.round(power * Math.sin(aim)),
      y = thumb.clientY - Math.round(power * Math.cos(aim))
    canvas.onpointermove({ ...thumb, clientX: x, clientY: y })
    await step(1, [38, 45, 52, 40, 63][n % 5])
    if (outDir && shots.length && g.elapsed >= shots[0]) {
      writeFileSync(
        outDir + '/' + shots.shift()!.toFixed(2) + '.png',
        backings.get($('mini')).toBuffer('image/png'),
      )
    }
    if (g.count !== prevCount) {
      stop = g.elapsed
      prevCount = g.count
    }
    if (g.elapsed - stop > 25 && prompt++ < 3)
      console.log('No new pickups', g.d, corner, g.x, g.z, range, $('target').textContent)
    if (g.elapsed - stop > 42) break
  }
  console.log('Touch finish', corner, repeat, g.d, g.x, g.z, g.count, g.elapsed, g.result)
  assert(rested && hotel && g.won && g.result === 'Win liao lor!')
  if (compass) assert(g.meal.returned, 'Follow the live meal arrow before leaving Tiong Bahru')
  assert.equal(g.count, seen.size)
  assert.equal(g.collectedIslands, 22)
  assert($('menu').open && $('menu').textContent.includes('Win liao lor!'))
  const guide = JSON.parse(data.get('sgGuide')!)
  for (const name of ['Marina Bay Sands', 'Kopi peng', 'Pulau Ubin', 'Singapore']) assert(guide[name], name)
  assert(!data.has('sgMarketSave'), 'winning should close the finished save')
}
if (shortRide) {
  assert(!$('replay').hidden && $('location').hasAttribute('disabled'))
  await step(14)
  const g = game!
  assert(g.outing && !g.countdown && !g.quick)
  const start = [g.streetTime, g.count]
  $('pause').click()
  await step(11)
  assert.deepEqual([g.streetTime, g.count], start)
  // Lunch opts into sound despite a muted save. Rank explicitly re-mutes.
  // The other two rides leave autoplay muted until the player takes over.
  assert.equal($('sound').getAttribute('aria-pressed'), 'false')
  if (mode === 'lunch' || mode === 'rank') $('sound').click()
  if (mode === 'rank') $('sound').click()
  $('speed').click()
  $('pause').click()
  await step(mode === 'lunch' ? 45 : 162)
  if (mode === 'lunch') {
    assert.match($('stamp').textContent, /Tiong Bahru/)
    const thumb = { clientX: 74, clientY: 185, pointerId: 42, pointerType: 'touch' }
    $('view').onpointerdown(thumb)
    $('view').onpointermove({ ...thumb, clientY: 101 })
    assert(!$('stick').hidden)
    await step(14)
    $('view').onlostpointercapture(thumb)
  } else {
    assert.equal($('stamp').textContent, 'Your turn!')
    if (mode === 'train') assert.equal([...g.taken].filter((s) => s.startsWith('mC:EW12:12:')).length, 6)
    if (mode === 'troop') {
      assert(g.taken.has('wild-encounters/windfall'))
      assert([...g.taken].filter((s) => s.startsWith('troop/')).length >= 3)
    }
    assert(!data.has('sgGuide'))
    if (mode === 'rank') key('keydown', 'ArrowUp')
    else if (mode === 'train') {
      gp.buttons[0].pressed = true
      await step(1)
      gp.buttons[0].pressed = false
    } else $('playNow').click()
  }
  assert.equal($('sound').getAttribute('aria-pressed'), String(mode === 'lunch' || mode === 'train'))
  assert.equal(data.get('sgSound'), mode === 'lunch' || mode === 'troop' ? 'off' : undefined)
  assert($('replay').hidden && !$('pace').hidden)
  assert(!location.search.includes('watch') && location.search.includes('at='))
  assert.equal(location.search.includes('save=street'), mode === 'lunch')
  const before = g.elapsed
  key('keydown', 'KeyW')
  await step(22)
  key('keyup', 'KeyW')
  key('keyup', 'ArrowUp')
  assert(g.elapsed > before, 'manual input after ' + mode)
  $('pause').click()
  action('Back to my roll')
  assert(!changed.includes('watch') && !changed.includes('at='))
  assert.equal(changed.includes('save=street'), mode === 'lunch')
  assert.equal(data.get('sgMarketSave'), existing)
  assert.equal(data.get('sgSave'), existing)
  console.log(mode, 'manual takeover and both save slots checked', g.count)
}
if (mode === 'ferry' || mode === 'shenton' || mode === 'deck' || mode === 'bugis') {
  const g = game!
  assert(g.outing && !g.quick && !g.countdown && !g.indoors)
  assert(!$('replay').hidden && $('location').hasAttribute('disabled'))
  assert.equal($('playNow').textContent, 'Take over')
  $('speed').click()
  await step(94)
  $('pause').click()
  assert($('stamp').textContent.includes('Paused'))
  if (mode === 'deck') {
    assert.equal(g.underBlock?.home[3], '521619')
  } else if (mode === 'ferry') {
    const t = g.port!.byId.get('hm27')!
    assert(Math.hypot(g.x - t.x, g.z - t.z) < 60)
    $('pause').click()
    await step(380)
    assert.equal($('stamp').textContent, 'Your turn!')
    assert(g.z > 2800 && Math.hypot(g.x - t.x, g.z - t.z) < 60)
  } else if (mode === 'bugis') {
    assert(g.x > -160 && g.z < -1575, 'under the Bugis link')
    $('pause').click()
    await step(330)
    assert.equal($('stamp').textContent, 'Your turn!')
    assert($('islandRun').hidden)
    assert(g.z < -1595 && g.x > -141, [g.x, g.z].join(' '))
    assert.equal(g.traffic!.nearest(g.x, g.z, 10), 'Victoria Street')
  } else {
    assert(g.count >= 3)
    $('pause').click()
    await step(330)
    assert.equal($('stamp').textContent, 'Your turn!')
    assert($('islandRun').hidden)
    assert(g.z > 762 && g.x < -739, [g.x, g.z].join(' '))
  }
  const { x, z, d, yaw, count } = g
  assert(!data.has('sgGuide'))
  $('playNow').click()
  assert.equal(changed, '')
  assert.deepEqual([g.x, g.z, g.d, g.yaw, g.count], [x, z, d, yaw, count])
  assert($('replay').hidden && !$('pace').hidden && !$('location').hasAttribute('disabled'))
  assert.equal($('pause').getAttribute('aria-label'), 'Pause')
  for (const c of $('findList').children) assert(!c.disabled)
  key('keydown', 'KeyW')
  key('keydown', 'ShiftLeft')
  await step(235)
  assert(Math.hypot(g.x - x, g.z - z) > 7, mode + ' unable to resume')
  if (mode === 'deck') assert(!g.underBlock && g.z > -8490)
  key('keyup', 'KeyW')
  key('keyup', 'ShiftLeft')
  $('pause').click()
  action('Back to my roll')
  assert(!changed.includes('watch') && changed.length > 0)
  assert.equal(data.get('sgMarketSave'), existing)
}
if (mode === 'replay') {
  assert(!$('replay').hidden)
  assert.equal($('sound').getAttribute('aria-pressed'), 'false')
  $('sound').click()
  assert.equal($('sound').getAttribute('aria-pressed'), 'true')
  assert(!data.has('sgSound'))
  gp.buttons[9].pressed = true
  await step(1)
  gp.buttons[9].pressed = false
  assert($('stamp').textContent.includes('Paused'))
  await step(10)
  assert.equal(game!.count, 0)
  $('speed').click()
  assert.equal($('speed').textContent, '2×')
  assert.match($('speed').getAttribute('aria-label'), /2×/)
  $('pause').click()
  await step(80, 72)
  checkShell()
  // Slow draw calls must not slow down the driver. Keep camera/quality
  // measurements on the display clock, and keep input on the 60 Hz clock.
  for (const pace of [2, 0.5, 1]) {
    const before = game!.streetTime
    for (const ms of [220, 450, 650, 180]) await step(1, ms)
    assert(Math.abs(game!.streetTime - before - 1.5 * pace) < 0.018, 'drift at ' + pace + '×')
    $('speed').click()
  }
  const beforePause = game!.streetTime
  $('pause').click()
  await step(1, 60000)
  assert.equal(game!.streetTime, beforePause)
  $('pause').click()
  await step(1, 60000)
  assert(game!.streetTime - beforePause < 0.075, 'caught up time from a suspended tab')
  const beforeGap = game!.streetTime
  await step(1, 3000)
  assert(game!.streetTime - beforeGap <= 1.501, 'ran too many catch-up ticks in one frame')
  await step(144, 450)
  assert(game!.taken.has('LMarina Bay Sands'))
  assert.equal($('stamp').textContent, 'Got MBS!')
  assert(!$('islandRun').hidden)
  $('islandRun').click()
  await step(149, 450)
  assert.equal($('stamp').textContent, 'Win liao lor!')
  assert.equal(game!.collectedIslands, 22)
  gp.buttons[1].pressed = true
  await step(1)
  gp.buttons[1].pressed = false
  assert(changed && !changed.includes('watch'))
  assert.equal(data.get('sgMarketSave'), existing)
  assert(!data.has('sgGuide'))
}
if (mode === 'trial') {
  $('map').click()
  assert($('menu').textContent.includes('Fast travel is off'))
  assert(!$('menu').textContent.includes('Return to previous spot'))
  close()
  key('keydown', 'ArrowUp')
  await step(350, 60)
  assert.equal(game!.result, 'Steady lah!')
  assert($('menu').open)
  assert(data.has('ghost1/0') && data.has('best0'))
  action('Back to free roll')
  assert(changed && !changed.includes('trial'))
  assert.equal(data.get('sgMarketSave'), existing)
}
if (mode === 'rallyStart' || mode === 'rallyRestart') {
  const elapsed = game!.elapsed
  if (mode === 'rallyRestart') {
    assert.equal(game!.rallyClock?.left, 0.25)
    $('pause').click()
    action('End size rally')
  }
  $('pause').click()
  action('Start size rally')
  $('pause').click()
  action('Watch & play')
  action('Watch the MBS run')
  assert(changed.includes('watch=mbs'))
  assert(data.has('sgMarketSave'))
  const saved = JSON.parse(data.get('sgMarketSave')!)
  assert.equal(saved.elapsed, elapsed)
  assert.equal(saved.rallyClock.left, 1)
}
if (mode === 'paceLaunch') {
  assert.equal(game!.countdown, true)
  assert(!game!.elapsed && !data.has('sgMarketSave'))
  $('pause').click()
  action('Watch & play')
  action('Watch the MBS run')
  const start = JSON.parse(data.get('sgMarketSave')!)
  assert.equal(start.elapsed, 0)
  assert(start.countdown && start.quick && start.onDeck && start.d === 0.6)
  assert.equal(data.get('sgPace'), 'free')
  assert(changed.includes('watch=mbs') && !changed.includes('pace='))
}
if (mode === 'restore') {
  assert.equal(game!.d, 1.24)
  assert.equal(game!.count, 15)
  assert(game!.taken.has('h1'))
  await step(120)
  assert.equal(game!.elapsed, 3)
  assert.equal(game!.count, 15)
  key('keydown', 'KeyW')
  await step(16)
  key('keyup', 'KeyW')
  assert(game!.elapsed > 3 && game!.count > 15)
  $('pause').click()
  action('Watch & play')
  assert.equal($('menu').querySelectorAll('.ride-card').length, 8)
  const images = Array.from($('menu').querySelectorAll('.ride-card img')) as HTMLImageElement[]
  assert.equal(images.length, 8)
  for (const img of images) {
    const path = img.getAttribute('src')!
    assert.match(path, /^\/rides\/[a-z]+\.webp$/)
    assert(readFileSync('public' + path).length > 512)
  }
  action('Back')
  assert.match($('menu').textContent, /Take five/)
  action('Watch & play')
  action('Watch the MBS run')
  assert(changed.includes('watch=mbs'))
}
if (mode === 'interrupted') {
  key('keydown', 'ArrowUp')
  await step(45)
  const current = game!.elapsed,
    position = game!.x
  assert(current > 1 && game!.moving)
  const canvas = $('view')
  canvas.dispatchEvent(new window.Event('webglcontextlost', { cancelable: true }))
  assert($('recover').open && $('menu').open)
  assert.equal(JSON.parse(data.get('sgMarketSave')!).elapsed, current)
  const paused = frames
  await step(24)
  assert.equal(game!.elapsed, current)
  assert.equal(frames, paused)
  canvas.dispatchEvent(new window.Event('webglcontextrestored'))
  assert($('menu').open && !$('recover').open)
  assert.equal(frames, paused + 1)
  window.dispatchEvent(new window.Event('resize'))
  assert.equal(frames, paused + 2)
  assert.equal(game!.x, position)
  action('Resume')
  await step(25)
  assert(game!.elapsed > current && Math.hypot(game!.vx, game!.vz) < 0.02, 'old input still held')
}
if (mode === 'reset') {
  key('keydown', 'KeyW')
  await step(41)
  key('keyup', 'KeyW')
  assert(game!.count > 1 && game!.elapsed < 6)
  $('pause').click()
  action('Start over')
  action('Restart roll')
  window.dispatchEvent(new window.Event('pagehide'))
  assert(JSON.parse(data.get('sgGuide')!)['Chope tissue'])
  assert(!data.has('sgMarketSave'))
}
if (mode === 'offshore') {
  await finishTiles()
  await step(9)
  assert(game!.sea && game!.collectedIslands === 1 && game!.d === 3500 && game!.taken.has('i40'))
  assert(!game!.moving && !game!.won)
  assert.deepEqual(tiles, ['island'])
  key('keydown', 'KeyM')
  const remaining = Array.from(document.querySelectorAll('button[data-island]')) as HTMLButtonElement[]
  assert.equal(remaining.length, 21)
  assert(remaining.find((it) => it.dataset.island === 'i2')!.textContent!.includes('Needs 38.56 km'))
  assert(remaining.find((it) => it.dataset.island === 'i1')!.textContent!.includes('Needs 51.176 km'))
  assert(remaining[0].textContent!.includes('Ready'))
  const large = remaining.at(-1)!
  assert(large.textContent!.includes('Singapore'))
  large.click()
  await step(1)
  assert($('selection').textContent.includes('Collect at') && !$('track'))
  remaining[0].click()
  await step(1)
  assert($('selection').textContent.includes('Ready to collect'))
  if (process.argv[3])
    writeFileSync(process.argv[3] + '/isle.png', backings.get($('atlas')).toBuffer('image/png'))
  $('track').click()
  await step(3)
  assert(!$('target').hidden && !$('menu').open)
  // An idle tab leaves the slot as stored. Another tab may be rolling it.
  const untouched = data.get('sgMarketSave')
  window.dispatchEvent(new window.Event('pagehide'))
  assert.equal(data.get('sgMarketSave'), untouched)
  const g = game!
  const goal = g.focusIsland
  const chart = $('scaleChart')
  assert($('count').textContent.includes('Durian scaled down'))
  for (const [id, need] of [['i2', '38.56 km'], ['i1', '51.176 km']]) {
    const island = g.islands.find((i) => i.id === id)!
    // Approaching a blocked island should explain the miss, without
    // changing the selected course or granting a pickup.
    Object.assign(g, { x: island.x, z: island.z })
    await step(4)
    assert(chart.getAttribute('aria-label').includes(island.name))
    assert(chart.getAttribute('aria-label').includes('Needs ' + need))
    assert.equal(g.focusIsland, goal)
    assert(!g.taken.has(id))
    g.d = island.s * 4
    await step(4)
    assert(chart.getAttribute('aria-label').includes('Ready to collect at ' + need))
    assert.equal(g.focusIsland, goal)
    g.d = 3500
  }
  // A pace change is the player's own. That save drops the invalid stickers.
  $('pace').click()
  window.dispatchEvent(new window.Event('pagehide'))
  assert.equal(JSON.parse(data.get('sgMarketSave')!).sticky.length, 1)
}
if (mode === 'invalid') {
  assert.equal(game!.d, 0.6)
  assert(game!.indoors && !game!.elapsed && !game!.taken.size)
  window.dispatchEvent(new window.Event('pagehide'))
  assert.deepEqual(JSON.parse(data.get('sgGuide')!), {})
}
console.log(mode, 'passed', frames, 'frame updates')
