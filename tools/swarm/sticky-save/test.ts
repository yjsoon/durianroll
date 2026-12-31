/** node --import tsx tools/swarm/sticky-save/test.ts
 * A reloaded roll must keep the stools the live roll would have kept.
 * Every tab below is its own process running src/main.ts (see session.ts).
 * The saving tab writes through the pagehide handler, and the next tab
 * starts from that storage alone. */
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { maxCargo } from '../../../src/cargo'
import type { Piece, Result, Step } from './session'

const session = fileURLToPath(new URL('./session.ts', import.meta.url))
const scratch = mkdtempSync(join(tmpdir(), 'sticky-save-'))
function tab(name: string, storage: Record<string, string>, steps: Step[]) {
  const input = join(scratch, name + '.in.json'),
    output = join(scratch, name + '.out.json')
  writeFileSync(input, JSON.stringify({ storage, steps }))
  return new Promise<Result>((resolve, reject) => {
    let log = ''
    const child = spawn(process.execPath, [...process.execArgv, session, input, output])
    child.stdout.on('data', (s) => (log += s))
    child.stderr.on('data', (s) => (log += s))
    child.on('error', reject)
    child.on('close', (code) => {
      if (code) reject(new Error(name + ' tab failed\n' + log))
      else resolve(JSON.parse(readFileSync(output, 'utf8')))
    })
  })
}
type Sticker = { item: { id: string; k: number }; at?: unknown; reclaimed?: unknown; p: number[]; q: number[] }
const slot = 'sgMarketSave'
const stickers = (storage: Record<string, string>) => JSON.parse(storage[slot]).sticky as Sticker[]
// Rewrite the saved cargo the way an older or damaged save would hold it.
function edited(storage: Record<string, string>, change: (o: Sticker, i: number) => void) {
  const roll = JSON.parse(storage[slot])
  roll.sticky.forEach(change)
  return { ...storage, [slot]: JSON.stringify(roll) }
}
const flags = (cargo: Piece[]) => cargo.filter((p) => p.k === 8).map((p) => p.reclaimed)

// Stool 0 is the nearest, so second-helping can keep it as a target. Bump
// it while small, grow, then collect stool 1, stool 0 (the rematch) and
// stool 2. Stools share one roll-clock stamp, so the 4 s family cooldown
// runs from there.
const three: Step[] = [['meet', 0], ['wait', 0.4], ['grow', 2], ['take', 1], ['take', 0], ['take', 2]]
const fourth: Step[] = [['take', 3], ['see', 'four']]
const [live, full] = await Promise.all([
  tab('live', {}, [...three, ['see', 'three'], ['wait', 4.2], ['save'], ['see', 'saved'], ...fourth]),
  // Fill all 86 seats so the island-wide cap, not the family cap, decides.
  tab('full', {}, [...three, ['fill'], ['grow', 5], ['fill'], ['grow', 2.2], ['save'], ['see', 'saved']]),
])
const [rematch, opener, third, last, spare] = live.stools
assert.deepEqual(live.seen.three.stools, [opener, rematch, third])
assert.deepEqual(flags(live.seen.three.cargo), [false, true, false])
// The fourth stool takes the seat of the first one the player never won back.
const survivors = [rematch, third, last]
assert.deepEqual(live.seen.four.stools, survivors)
assert.deepEqual(flags(live.seen.four.cargo), [true, false, false])
assert(live.saved && full.saved)

// The writer's record of the three stools. `reclaimed` is present only
// on the rematch, and every piece has its arrival time.
const written = stickers(live.saved).filter((o) => o.item.k === 8)
assert.deepEqual(written.map((o) => o.item.id), [opener, rematch, third])
assert.deepEqual(written.map((o) => o.reclaimed), [undefined, true, undefined])
for (const o of stickers(live.saved)) assert(typeof o.at === 'number' && o.at <= live.seen.saved.elapsed)

const old = edited(live.saved, (o) => {
  delete o.at
  delete o.reclaimed
})
const odd = [
  { reclaimed: 'true', at: -3 },
  { reclaimed: 1, at: 1e9 },
  { reclaimed: null, at: '2' },
]
const damaged = edited(live.saved, (o, i) => Object.assign(o, odd[i % 3]))
const early: Step[] = [['see', 'loaded'], ['take', 3], ['see', 'early']]
const [back, legacy, strange, refilled] = await Promise.all([
  // No wait: the cooldown ran out before the save, in roll time.
  tab('reload', live.saved, [['see', 'loaded'], ...fourth, ['save']]),
  // A roll saved before pieces carried `at` or `reclaimed`.
  tab('legacy', old, [...early, ['wait', 4.2], ['take', 4], ['see', 'late'], ['save']]),
  tab('damaged', damaged, early),
  tab('refill', full.saved, [['see', 'loaded']]),
])

// The reported case: the same survivor IDs with and without a reload.
assert.match(back.seen.loaded.notice, /Welcome back/)
assert.equal(back.seen.loaded.elapsed, live.seen.saved.elapsed)
assert.deepEqual(back.seen.four.stools, survivors)
// Same pieces, same order, same flags and ages as the tab that saved,
// and the same answer for the next arrival of every kind of market item.
assert.deepEqual(back.seen.loaded.cargo, live.seen.saved.cargo)
assert.deepEqual(back.seen.loaded.evict, live.seen.saved.evict)
assert.deepEqual(back.seen.four.cargo, live.seen.four.cargo)
// A second save keeps the flag for the reload after this one.
const again = stickers(back.saved!).filter((o) => o.item.k === 8)
assert.deepEqual(again.map((o) => o.item.id), survivors)
assert.deepEqual(again.map((o) => o.reclaimed), [true, undefined, undefined])
assert.equal(again[0].at, written[1].at)

// An existing save loads every piece in place. It never recorded which
// stool was a rematch or when each landed, so it keeps the rule it was
// saved under: the cooldown starts at the reload and the first stool stays.
const same = (a: Piece[], b: Piece[]) =>
  assert.deepEqual(a.map(({ id, d, s }) => [id, d, s]), b.map(({ id, d, s }) => [id, d, s]))
for (const tab of [legacy, strange]) {
  const { loaded, early } = tab.seen
  assert.match(loaded.notice, /Welcome back/)
  same(loaded.cargo, live.seen.saved.cargo)
  assert(loaded.cargo.every((p) => !p.reclaimed && p.at === loaded.elapsed))
  assert.deepEqual(early.stools, [opener, rematch, third])
}
assert.deepEqual(legacy.seen.late.stools, [opener, third, spare])
for (const o of stickers(legacy.saved!)) {
  assert(typeof o.at === 'number')
  assert.equal(o.reclaimed, undefined)
}

// With every seat taken the rematch stool outlives both live ones, and the
// reloaded pile gives up the same piece as the live pile in every probe.
const packed = full.seen.saved
assert.equal(packed.cargo.length, maxCargo)
assert.deepEqual(packed.stools, [rematch])
assert(new Set(packed.evict).size > 12 && !packed.evict.includes('room'))
assert.equal(stickers(full.saved).length, maxCargo)
assert.deepEqual(refilled.seen.loaded.cargo, packed.cargo)
assert.deepEqual(refilled.seen.loaded.evict, packed.evict)

rmSync(scratch, { recursive: true })
console.log(
  'Stools',
  survivors.join(', '),
  'survive live and reloaded;',
  packed.evict.length,
  'eviction probes agree on a full pile of',
  maxCargo,
)
