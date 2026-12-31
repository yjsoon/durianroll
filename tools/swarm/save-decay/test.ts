/** A Countdown that ran out must still be over after a reload, in both save
 * slots, also under a ?pace=countdown launch link.
 * node --import tsx tools/swarm/save-decay/test.ts [--baseline]
 * Every tab is its own process on the real src/main.ts (session.ts), so a
 * reload starts from storage alone. --baseline simulates the old loss of
 * the Countdown flag and must fail on the first expired roll. */
import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { availableParallelism, tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { rollLimit } from '../../../src/game'
import type { Result, Seen, Step, Tab } from './session'

const baseline = process.argv.includes('--baseline')
const root = fileURLToPath(new URL('../../../', import.meta.url))
const scratch = mkdtempSync(join(tmpdir(), 'save-decay-'))
process.on('exit', () => rmSync(scratch, { recursive: true, force: true }))
let tabs = 0,
  running = 0
const waiting: (() => void)[] = []
const seats = Math.max(1, Math.min(4, availableParallelism()))
async function open(
  name: string,
  url: string,
  local: Record<string, string>,
  steps: Step[],
) {
  if (running >= seats) await new Promise<void>((go) => waiting.push(go))
  else running++
  try {
    const file = join(scratch, name)
    writeFileSync(file + '.in.json', JSON.stringify({ url, local, steps } satisfies Tab))
    await new Promise<void>((done, fail) =>
      execFile(
        process.execPath,
        [
          '--no-deprecation',
          '--import',
          'tsx',
          'tools/swarm/save-decay/session.ts',
          file + '.in.json',
          file + '.out.json',
        ],
        { cwd: root, timeout: 180000 },
        (error, stdout, stderr) =>
          error ? fail(new Error(name + ' tab failed\n' + stdout + stderr)) : done(),
      ),
    )
    tabs++
    return JSON.parse(readFileSync(file + '.out.json', 'utf8')) as Result
  } finally {
    const next = waiting.shift()
    if (next) next()
    else running--
  }
}
function expect(name: string, seen: Seen, wanted: Partial<Seen>) {
  assert(seen, name + ' was never recorded')
  for (const [k, v] of Object.entries(wanted)) {
    // A roll with pickups adds its haul below the choices that matter here.
    const got = k === 'actions' ? seen.actions.slice(0, wanted.actions!.length) : seen[k as keyof Seen]
    assert.deepEqual(got, v, name + ' · ' + k)
  }
}

const over = 'Time’s up!'
// What a player sees on a Countdown that ran out, live or reloaded.
const ended: Partial<Seen> = {
  countdown: true,
  quick: true,
  elapsed: rollLimit,
  remaining: 0,
  result: over,
  timedOut: true,
  panel: 'result',
  title: over,
  actions: ['Continue in Free Play', 'Try another 4 minutes'],
  primary: 'Continue in Free Play',
  pace: 'Countdown',
  pressed: 'true',
}
// The live HUD stops its clock a frame early, at 0:01 behind the result.
const reloaded: Partial<Seen> = { ...ended, clock: '0:00' }
const rolling: Partial<Seen> = { result: '', timedOut: false, panel: '', title: '', primary: '' }
const free: Partial<Seen> = {
  ...rolling,
  countdown: false,
  quick: false,
  pace: 'Free Play',
  pressed: 'false',
}
const slots = [
  { name: 'market', key: 'sgMarketSave', other: 'sgSave', home: 'https://game.invalid/' },
  { name: 'street', key: 'sgSave', other: 'sgMarketSave', home: 'https://game.invalid/?save=street' },
] as const
type Place = (typeof slots)[number]
const launch = (s: Place) => {
  const url = new URL(s.home)
  url.searchParams.set('pace', 'countdown')
  return url.href
}

// Each slot starts a Countdown from its launch link and leaves 10 ms before
// the limit. The other slot's roll then sits beside every later tab.
const near = rollLimit - 0.01
const live = await Promise.all(
  slots.map(async (s) => {
    const tab = await open(s.name + '-live', launch(s), {}, [
      ['see', 'start'],
      ['roll', 1.5],
      ['clock', near],
      ['leave'],
      ['see', 'left'],
    ])
    expect(s.name + ' new roll', tab.seen.start, { ...rolling, countdown: true, elapsed: 0, clock: '4:00' })
    expect(s.name + ' at 239.99 s', tab.seen.left, { ...rolling, countdown: true, elapsed: near })
    assert.deepEqual(tab.seen.left[s.name], { countdown: true, quick: true, elapsed: near, version: 4 })
    assert.equal(
      tab.seen.left[s.name === 'market' ? 'street' : 'market'],
      null,
      'a new roll wrote the other slot',
    )
    return tab.local[s.key]
  }),
)

async function slot(s: Place) {
  const mine = s.name,
    theirs = mine === 'market' ? 'street' : 'market'
  const url = launch(s)
  const beside = live[slots.indexOf(s) ^ 1]
  const start = { [s.key]: live[slots.indexOf(s)], [s.other]: beside }
  // The other slot must come through every tab byte for byte.
  const kept = (name: string, tab: Result) =>
    assert.equal(tab.local[s.other], beside, mine + ' ' + name + ' changed the ' + theirs + ' slot')

  // 239.99 s: the reload still counts down, and the first input ends it.
  const last = await open(mine + '-near', url, start, [
    ['see', 'loaded'],
    ['roll', 1],
    ['see', 'ended'],
    ['leave'],
    ['see', 'left'],
  ])
  expect(mine + ' reloaded at 239.99 s', last.seen.loaded, {
    ...rolling,
    countdown: true,
    elapsed: near,
    clock: '0:01',
  })
  assert(last.seen.loaded.remaining > 0 && last.seen.loaded.remaining < 0.011)
  expect(mine + ' ran out', last.seen.ended, ended)
  assert.deepEqual(last.seen.left[mine], { countdown: true, quick: true, elapsed: rollLimit, version: 4 })
  kept('expiry', last)
  // A negative control loses only the expired Countdown flag. Feed a copy
  // into the same unmodified entry point, leaving the real expiry intact.
  const expired = last.local
  const lost = {
    ...expired,
    [s.key]: JSON.stringify({ ...JSON.parse(expired[s.key]), countdown: false }),
  }

  // An older client's roll has no pace of its own: it was never a Countdown.
  const { x, z, d, yaw, count, taken } = JSON.parse(expired[s.key])
  const old = (elapsed: number) => ({
    ...expired,
    sgPace: 'countdown',
    [s.key]: JSON.stringify({ x, z, d, yaw, count, taken, elapsed }),
  })

  const reloads = [
    // 240 s, reload: still over. Then back out of a new countdown twice.
    open(mine + '-expired', url, baseline ? lost : expired, [
      ['see', 'loaded'],
      ['click', 'Try another 4 minutes'],
      ['see', 'asked'],
      ['click', 'Back to results'],
      ['see', 'back'],
      ['click', 'Try another 4 minutes'],
      ['escape'],
      ['see', 'escaped'],
      ['leave'],
      ['see', 'left'],
    ]).then(async (tab) => {
      for (const at of ['loaded', 'back', 'escaped', 'left'])
        expect(mine + ' expired, ' + at, tab.seen[at], reloaded)
      expect(mine + ' retry prompt', tab.seen.asked, {
        ...reloaded,
        panel: 'retry',
        title: 'Start a new countdown?',
        actions: ['Back to results', 'Start new countdown'],
        primary: 'Back to results',
      })
      assert.deepEqual(tab.replaced, [], mine + ' cancel left the page')
      // Leaving rewrites this slot from the restored roll. Its pace must hold.
      expect(mine + ' cancelled', tab.seen.left, {
        [mine]: { countdown: true, quick: true, elapsed: rollLimit, version: 4 },
        preference: null,
      })
      kept('cancel', tab)

      // Reload after cancelling, then confirm: only this slot is cleared.
      const again = await open(mine + '-confirm', url, tab.local, [
        ['see', 'loaded'],
        ['click', 'Try another 4 minutes'],
        ['click', 'Start new countdown'],
        ['leave'],
        ['see', 'left'],
      ])
      expect(mine + ' expired after cancel', again.seen.loaded, reloaded)
      assert.deepEqual(again.replaced, [s.home], mine + ' confirm should reload without the launch pace')
      expect(mine + ' confirmed', again.seen.left, { [mine]: null, preference: 'countdown' })
      kept('confirm', again)
      const fresh = await open(mine + '-fresh', again.replaced[0], again.local, [
        ['see', 'loaded'],
        ['roll', 1],
        ['leave'],
        ['see', 'left'],
      ])
      expect(mine + ' new countdown', fresh.seen.loaded, {
        ...rolling,
        countdown: true,
        elapsed: 0,
        clock: '4:00',
      })
      assert.equal(fresh.seen.left[mine]?.countdown, true)
      assert(fresh.seen.left.elapsed >= 1 && fresh.seen.left.elapsed < 2)
      kept('new countdown', fresh)
      return tab.seen.loaded
    }),

    // The same reload without the launch pace always showed the result.
    open(mine + '-plain', s.home, expired, [['see', 'loaded']]).then((tab) => {
      expect(mine + ' expired, no launch pace', tab.seen.loaded, reloaded)
      return tab.seen.loaded
    }),

    // Free Play chosen on the result screen stays Free Play at exactly 240 s.
    open(mine + '-choose', url, expired, [
      ['click', 'Continue in Free Play'],
      ['see', 'chosen'],
      ['leave'],
      ['see', 'left'],
    ]).then(async (tab) => {
      expect(mine + ' Free Play chosen', tab.seen.chosen, { ...free, elapsed: rollLimit, clock: '4:00' })
      assert.deepEqual(tab.seen.left[mine], {
        countdown: false,
        quick: false,
        elapsed: rollLimit,
        version: 4,
      })
      kept('Free Play', tab)
      const back = await open(mine + '-free', url, tab.local, [
        ['see', 'loaded'],
        ['roll', 1],
        ['see', 'rolled'],
        ['leave'],
        ['see', 'left'],
      ])
      expect(mine + ' Free Play reloaded at 240 s', back.seen.loaded, {
        ...free,
        elapsed: rollLimit,
        clock: '4:00',
      })
      expect(mine + ' Free Play past 240 s', back.seen.rolled, free)
      assert(back.seen.rolled.elapsed >= rollLimit + 1)
      assert.equal(back.seen.left[mine]?.countdown, false)
      kept('Free Play reload', back)
    }),

    // An older client's roll at the limit is Free Play, whatever the link says.
    open(mine + '-old', url, old(rollLimit), [
      ['see', 'loaded'],
      ['roll', 1],
      ['see', 'rolled'],
      ['leave'],
      ['see', 'left'],
    ]).then((tab) => {
      expect(mine + ' older roll at 240 s', tab.seen.loaded, { ...free, elapsed: rollLimit, clock: '4:00' })
      expect(mine + ' older roll past 240 s', tab.seen.rolled, free)
      assert(tab.seen.rolled.elapsed >= rollLimit + 1)
      assert.deepEqual(tab.seen.left[mine], {
        countdown: false,
        quick: false,
        elapsed: tab.seen.rolled.elapsed,
        version: 4,
      })
      kept('older roll', tab)
    }),
    // Below the limit the link may still start its countdown, as before.
    open(mine + '-old-near', url, old(near), [
      ['see', 'loaded'],
      ['roll', 1],
      ['see', 'ended'],
    ]).then((tab) => {
      expect(mine + ' older roll at 239.99 s', tab.seen.loaded, {
        ...rolling,
        countdown: true,
        elapsed: near,
        clock: '0:01',
      })
      expect(mine + ' older roll ran out', tab.seen.ended, ended)
    }),

    // Control: the same expired save, missing its Countdown flag, resumes
    // as Free Play. No result is available when the player leaves.
    open(mine + '-lost', url, lost, [['see', 'loaded'], ['leave'], ['see', 'left']]).then(
      (tab) => {
        expect(mine + ' lost flag reload', tab.seen.loaded, { ...free, elapsed: rollLimit })
        assert.deepEqual(tab.seen.left[mine], {
          countdown: false,
          quick: false,
          elapsed: rollLimit,
          version: 4,
        })
      },
    ),
  ] as const
  const [withPace, without] = await Promise.all(reloads)
  assert.deepEqual(withPace, without, mine + ' reload differs with and without the launch pace')
}
await Promise.all(slots.map(slot))
console.log(
  'Save decay: ' +
    tabs +
    ' tabs on the integrated entry point · market and street slots end at 240 s, reload as ended, cancel twice, confirm, ' +
    'keep chosen Free Play and older rolls · lost flag control decays to Free Play',
)
