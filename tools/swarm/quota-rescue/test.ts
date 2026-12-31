// Regression test for rolls lost to a full browser store.
//
//   node --import tsx tools/swarm/quota-rescue/test.ts              all checks
//   node --import tsx tools/swarm/quota-rescue/test.ts street old   one replay
//
// The replays run the real entry point, HUD and menus under the DOM harness
// in ui-test.ts, with a localStorage that enforces a size limit the way a
// browser does: an oversized write throws and the older value stays put.
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const slots = { market: 'sgMarketSave', street: 'sgSave' } as const
type Slot = keyof typeof slots
const quotaError = () => new DOMException('The quota has been exceeded.', 'QuotaExceededError')

/** A Storage with a character budget. `limit` can change while it is in use. */
function store(limit = Infinity) {
  const data = new Map<string, string>()
  const used = () => [...data].reduce((n, [k, v]) => n + k.length + v.length, 0)
  return {
    data,
    used,
    limit,
    get length() {
      return data.size
    },
    getItem: (k: string) => data.get(k) ?? null,
    setItem(k: string, v: string) {
      const old = data.get(k)
      if (used() - (old === undefined ? 0 : k.length + old.length) + k.length + v.length > this.limit)
        throw quotaError()
      data.set(k, v)
    },
    removeItem: (k: string) => void data.delete(k),
  }
}

async function units() {
  const local = store(),
    tab = store()
  Object.assign(globalThis, { window: { localStorage: local, sessionStorage: tab } })
  const { saves, session } = await import('../../../src/saves')
  const { announce, hold, overQuota, unsaved } = await import('../../../src/swarm/quota-rescue')
  assert(overQuota(quotaError()))
  assert(overQuota({ name: 'NS_ERROR_DOM_QUOTA_REACHED', code: 1014 }), 'Firefox')
  assert(overQuota({ name: 'QuotaExceededError' }), 'a named error without the legacy code')
  for (const other of [new DOMException('Denied', 'SecurityError'), new ReferenceError('window'), null, 22])
    assert(!overQuota(other), String(other))

  const said: string[] = []
  announce((text) => said.push(text))
  const menu = {
    open: true,
    innerHTML: '',
    classList: { remove() {} },
    querySelector: () => ({ focus() {} }),
  } as unknown as HTMLDialogElement
  const never = () => assert.fail('nothing was asked')
  saves.setItem('sgMarketSave', 'first')
  assert.deepEqual([unsaved(), said, hold(menu, never, never)], [[], [], false], 'a roomy store never asks')

  // A record and a roll that no longer fit. The warning changes when the
  // roll joins in, and later refusals stay quiet.
  local.limit = local.used() + 4
  saves.setItem('best0', '12.3')
  saves.setItem('sgMarketSave', 'second, and larger')
  saves.setItem('sgMarketSave', 'third, and larger still')
  saves.setItem('sgGuide', '{"Kopi":true}')
  assert.deepEqual(said, [
    'Storage is full. Some progress isn’t being saved.',
    'Storage is full. This roll isn’t being saved.',
  ])
  assert.deepEqual(unsaved(), ['best0', 'sgMarketSave', 'sgGuide'])
  assert.equal(local.getItem('sgMarketSave'), 'first', 'the browser still holds the older roll')
  assert(hold(menu, never, never))
  assert.match(menu.innerHTML, /older save of this roll/)

  // A full session store must not ask: it holds no progress.
  tab.limit = 0
  session.setItem('sgTrial', '1')
  assert.equal(unsaved().length, 3)

  // Room opens for the small record only. The next successful write of any
  // key takes the record with it; the roll goes on waiting.
  local.limit = local.used() + 22
  saves.setItem('sgSound', 'off')
  assert.equal(local.getItem('best0'), '12.3')
  assert.deepEqual(unsaved(), ['sgMarketSave', 'sgGuide'])
  assert.equal(said.length, 2)

  // Erasing the roll frees its space. Everything else then gets through and
  // a reset has nothing left to ask about.
  saves.removeItem('sgMarketSave')
  assert.equal(local.getItem('sgGuide'), '{"Kopi":true}')
  assert.deepEqual(said.splice(2), ['Storage has room again. Progress saved.'])
  assert.equal(hold(menu, never, never), false)

  // Without a stored copy the prompt says the roll would be gone, and a
  // collection alone gets its own wording.
  local.limit = local.used()
  saves.setItem('sgSave', 'a street roll')
  assert(hold(menu, never, never))
  assert.match(menu.innerHTML, /this roll will be gone/)
  saves.removeItem('sgSave')
  saves.setItem('sgGuide', '{"Kopi":true,"Teh":true}')
  assert(hold(menu, never, never))
  assert.match(menu.innerHTML, /finds, records or settings may be missing/)
  local.limit = Infinity
  assert.equal(hold(menu, never, never), false, 'asking retries first')
  assert.equal(local.getItem('sgGuide'), '{"Kopi":true,"Teh":true}')

  // A browser that never stores anything keeps playing from memory, as
  // before, and is never asked. A private window may report that as a quota
  // error on an empty store; a blocked store raises SecurityError.
  said.length = 0
  local.data.clear()
  local.limit = 0
  saves.setItem('sgMarketSave', 'in memory')
  assert.deepEqual([unsaved(), said], [[], []], 'an empty store with no quota is not a full one')
  local.limit = Infinity
  local.setItem = () => {
    throw new DOMException('Denied', 'SecurityError')
  }
  saves.setItem('sgMarketSave', 'still in memory')
  assert.deepEqual([unsaved(), said], [[], []])
  assert.equal(hold(menu, never, never), false)
  assert.equal(saves.getItem('sgMarketSave'), 'still in memory')
  console.log('Adapter: quota detection, single warnings, retries, reset, wording, storage switched off')
}

async function replay(slot: Slot, seeded: boolean) {
  const key = slots[slot],
    other = slots[slot === 'market' ? 'street' : 'market']
  const label = slot + (seeded ? ' slot with an existing roll' : ' slot without a roll')
  const earlier = JSON.stringify({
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
  const local = store(),
    tab = store()
  // The harness publishes its fake location just before the game starts.
  // Use that moment to pick the slot and swap in stores with a size limit,
  // one for the site and a separate one for the tab.
  let place: any
  Object.defineProperty(globalThis, 'location', {
    configurable: true,
    get: () => place,
    set(value) {
      place = value
      if (slot === 'street') {
        place.search = '?save=street'
        place.href += place.search
      }
      // LinkeDOM's window is a view of the Node globals.
      Object.assign(globalThis, { localStorage: local, sessionStorage: tab })
      if (seeded) local.setItem(key, earlier)
    },
  })
  // Keep the frame loop so this test can advance the clock itself.
  let loop: ((t: number) => void) | undefined,
    forward: ((fn: (t: number) => void) => void) | undefined
  Object.defineProperty(globalThis, 'requestAnimationFrame', {
    configurable: true,
    get: () => (fn: (t: number) => void) => {
      loop = fn
      forward?.(fn)
    },
    set(fn) {
      forward = fn
    },
  })
  const { Game, trials } = await import('../../../src/game')
  let game!: InstanceType<typeof Game>
  const tick = Game.prototype.step
  Game.prototype.step = function (...args) {
    game = this
    tick.apply(this, args)
  }
  process.argv.splice(2, Infinity, 'quota')
  await import('../../../ui-test')
  forward = undefined
  assert(loop && game, 'the game did not start')

  const $ = (id: string) => document.getElementById(id) as any
  const menu = $('menu')
  let went = ''
  place.replace = (url: string) => (went = url)
  const said: string[] = []
  const toasts = $('toasts')
  let proto = Object.getPrototypeOf(toasts)
  while (!Object.getOwnPropertyDescriptor(proto, 'textContent')) proto = Object.getPrototypeOf(proto)
  const text = Object.getOwnPropertyDescriptor(proto, 'textContent')!
  Object.defineProperty(toasts, 'textContent', {
    get: () => text.get!.call(toasts),
    set(value: string) {
      said.push(value)
      text.set!.call(toasts, value)
    },
  })
  let now = performance.now() + 1000
  const frames = async (n: number) => {
    for (let i = 0; i < n; i++) {
      now += 1000 / 30
      loop!(now)
      if (i % 15 === 0) await new Promise<void>((r) => setImmediate(r))
    }
  }
  const press = (type: string) =>
    window.dispatchEvent(Object.assign(new window.Event(type), { code: 'KeyW', repeat: false }))
  // Hold forward until the six-second autosave has come round again.
  const roll = async () => {
    const until = game.elapsed + 6.5
    press('keydown')
    for (let i = 0; i < 40 && game.elapsed < until; i++) await frames(15)
    press('keyup')
    assert(game.elapsed >= until, 'the roll stalled at ' + game.elapsed)
  }
  const choose = (name: string) => {
    const button = Array.from(menu.querySelectorAll('button')).find((b: any) => b.textContent.includes(name))
    assert(button, name + ' is not in the menu: ' + menu.textContent)
    ;(button as any).click()
  }
  const pose = () => [game.x, game.z, game.d, game.count, game.elapsed, game.taken.size]
  const stored = () => local.getItem(key)
  const departures: [string, () => void, RegExp][] = [
    [
      'trial',
      () => {
        $('challenge').click()
        choose(trials[0].title)
      },
      /[?&]trial=0/,
    ],
    [
      'day trip',
      () => {
        $('pause').click()
        choose('Day trips')
        choose('Jewel after landing')
      },
      /[?&]trip=jewel-interior/,
    ],
  ]

  if (seeded) assert.deepEqual([game.count, game.d, game.elapsed], [15, 1.24, 3], 'restored the seeded roll')
  else assert.deepEqual([game.count, game.elapsed, stored()], [0, 0, null])
  const before = stored()
  assert.equal(local.getItem(other), null)

  // Something else on the site has used up the store.
  const fill = () => {
    local.limit = Infinity
    local.setItem('otherGame', 'x'.repeat(4096))
    local.limit = local.used() + 8
  }
  fill()
  await roll()
  assert(game.count > (seeded ? 15 : 0))
  assert.equal(stored(), before, 'the browser refused the newer roll')
  const warned = 'Storage is full. This roll isn’t being saved.'
  const heard = () => said.filter((s) => s.startsWith('Storage'))
  assert.equal(heard().at(-1), warned, 'the player is told that saving stopped. Heard: ' + JSON.stringify(said))
  assert.equal(heard().filter((s) => s === warned).length, 1, 'and told once, not on every autosave')
  assert.equal(toasts.textContent, warned)

  // Restart and WebGL recovery used to bypass the departure guard. In both
  // cases Stay must preserve the last good save as well as the live roll.
  const snapshot = pose()
  $('pause').click()
  choose('Start over')
  choose('Restart roll')
  assert($('quotaStay') && stored() === before)
  choose('Stay')
  assert.equal(stored(), before)
  choose('Resume')
  let reloads = 0
  place.reload = () => reloads++
  const gpu = (lost: boolean) =>
    $('view').dispatchEvent(new window.Event('webglcontext' + (lost ? 'lost' : 'restored'), { cancelable: true }))
  gpu(true)
  assert($('recover').open)
  $('reopen').click()
  assert.equal(reloads, 0)
  assert($('quotaStay'))
  choose('Stay')
  assert($('recover').open, 'graphics are still unavailable')
  $('reopen').click()
  gpu(false)
  assert($('quotaStay') && !$('recover').open, 'restoration must keep the question open')
  choose('Stay')
  assert.equal(reloads, 0)
  assert.equal(stored(), before)
  assert.deepEqual(pose(), snapshot)
  choose('Resume')

  // Entering a trial or a trip asks first. Staying keeps the live roll.
  for (const [name, leave] of departures) {
    const live = pose()
    leave()
    assert.equal(went, '', name + ' left without asking')
    assert.equal(menu.querySelector('h1').textContent, 'Storage is full')
    assert.match(menu.textContent, seeded ? /older save of this roll/ : /this roll will be gone/)
    assert.equal(tab.getItem('sgTrial'), null, 'a later reload would open the trial')
    assert.equal(stored(), before)
    if (name === 'trial') {
      choose('Stay')
      assert.match(menu.textContent, /Resume/)
      choose('Resume')
    } else {
      menu.dispatchEvent(new window.Event('cancel', { cancelable: true }))
      if (menu.open) choose('Resume')
    }
    assert(!menu.open && !menu.childElementCount, 'staying returns to the roll')
    assert.deepEqual(pose(), live)
    press('keydown')
    await frames(20)
    press('keyup')
    assert(game.elapsed > live[4], 'the roll continues after staying')
    assert.equal(went, '')
  }

  // Room returns. The next autosave stores the roll and says so.
  local.removeItem('otherGame')
  local.limit = Infinity
  await roll()
  const recovered = JSON.parse(stored()!)
  assert(recovered.count > (seeded ? 15 : 0) && recovered.elapsed > 6)
  assert.equal(heard().at(-1), 'Storage has room again. Progress saved.')

  // Full again. The player now chooses to leave: the trial opens and the
  // browser keeps the last roll it accepted, as the prompt said it would.
  fill()
  await roll()
  const kept = stored()
  assert.equal(JSON.parse(kept!).elapsed, recovered.elapsed)
  assert(game.elapsed > recovered.elapsed + 6)
  assert.equal(heard().filter((s) => s === warned).length, 2)
  departures[0][1]()
  assert.equal(went, '')
  assert.match(menu.textContent, /older save of this roll/)
  choose('Leave anyway')
  assert.match(went, departures[0][2])
  assert.equal(tab.getItem('sgTrial'), '0')
  assert.equal(stored(), kept)
  assert.equal(local.getItem(other), null, 'the other slot is never touched')
  console.log(label + ': warned, asked before trial and trip, stayed, recovered, left by choice')
  process.exit(0)
}

const [slot, seed] = process.argv.slice(2)
if (slot) {
  assert(slot in slots && (seed === 'old' || seed === 'new'), 'usage: test.ts [market|street old|new]')
  await replay(slot as Slot, seed === 'old')
} else {
  await units()
  const file = fileURLToPath(import.meta.url)
  const runs = (['market', 'street'] as const).flatMap((s) => ['old', 'new'].map((seed) => [s, seed]))
  const results = await Promise.all(
    runs.map(
      (args) =>
        new Promise<{ args: string[]; code: number | null; output: string }>((resolve) => {
          const child = spawn(process.execPath, ['--import', 'tsx', file, ...args])
          let output = ''
          child.stdout.on('data', (d) => (output += d))
          child.stderr.on('data', (d) => (output += d))
          child.on('close', (code) => resolve({ args, code, output }))
        }),
    ),
  )
  for (const { args, code, output } of results) {
    const lines = output.split('\n').filter((l) => l && !/DeprecationWarning|trace-deprecation|^quota passed/.test(l))
    console.log(code ? args.join(' ') + ' FAILED\n' + lines.join('\n') : lines.join('\n'))
  }
  assert(results.every((r) => r.code === 0), 'a replay failed')
  console.log('quota-rescue passed')
}
