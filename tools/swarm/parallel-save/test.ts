// Two tabs, one roll. Every scenario runs twice over one shared store: with
// the base commit's save logic, where it must reproduce the overwrite, and
// with the guard, where it must not. The last part repeats the three reviewed
// cases in separate processes that run the real entry point (see tabs.ts).
import assert from 'node:assert/strict'
import { fork, type ChildProcess } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { RollGuard, type Shelf } from '../../../src/swarm/parallel-save/guard'
import { Store, Tab, type Roll } from './model'

const street = JSON.stringify({ x: 12, z: 3, d: 2, count: 7, elapsed: 55, yaw: 0, taken: ['h0'] })
const at40: Roll = { version: 4, elapsed: 40, count: 15, countdown: false, quick: false, ticks: ['seed'] }
/** Both tabs restore the 40 s roll. Tab A then rolls on to 90 s and finds a durian. */
function pair(legacy: boolean) {
  const store = new Store()
  store.data.set('sgMarketSave', JSON.stringify(at40))
  store.data.set('sgSave', street)
  store.data.set('sgGuide', JSON.stringify({ 'Chope tissue': true }))
  const a = new Tab(store, 'sgMarketSave', legacy)
  const b = new Tab(store, 'sgMarketSave', legacy)
  a.attend()
  for (let t = 0; t < 10; t++) a.play(5, 'a' + t, t === 3 ? 'Mao Shan Wang' : undefined)
  assert.equal(a.roll.elapsed, 90)
  assert.equal(b.roll.elapsed, 40)
  return { store, a, b }
}
const both = (name: string, run: (legacy: boolean) => void) => {
  run(true)
  run(false)
  console.log('ok', name)
}

both('stale hide', (legacy) => {
  const { store, a, b } = pair(legacy)
  a.hide()
  const saved = store.data.get('sgMarketSave')
  // Tab B was in another window all along. It found something in its own
  // collection view, then the window is minimised.
  b.guide['Kopi cup'] = true
  b.hide()
  if (legacy) {
    assert.equal(store.roll()!.elapsed, 40, 'the base commit should write 40 s back')
    assert.deepEqual(store.guide(), ['Chope tissue', 'Kopi cup'], 'and drop the other tab’s find')
    return
  }
  assert.equal(store.data.get('sgMarketSave'), saved, 'an idle tab leaves the roll byte for byte')
  assert.deepEqual(store.guide(), ['Chope tissue', 'Kopi cup', 'Mao Shan Wang'])
  // The player returns to B: it picks up 90 s and both finds, then plays on.
  b.attend()
  assert.equal(b.roll.elapsed, 90)
  assert.deepEqual(Object.keys(b.guide).sort(), store.guide())
  b.play(7, 'b0')
  assert.equal(store.roll()!.elapsed, 97)
  assert.deepEqual(store.roll()!.ticks.slice(-2), ['a9', 'b0'])
  assert.equal(store.data.get('sgSave'), street, 'the street slot is untouched')
})

both('stale departure', (legacy) => {
  const { store, a, b } = pair(legacy)
  a.hide()
  // The focus event never reached B, so it is still showing 40 s.
  b.focused = true
  b.depart()
  assert.equal(store.roll()!.elapsed, legacy ? 40 : 90)
  if (legacy) return
  assert.equal(store.data.get('sgSave'), street)
  // Even with a setting changed on the stale roll, a tab the player is not
  // on must give way.
  const c = new Tab(store)
  a.attend()
  a.play(8, 'a10')
  c.togglePace()
  c.depart()
  assert.equal(store.roll()!.elapsed, 98)
  assert.equal(store.roll()!.quick, false)
})

both('stale reset', (legacy) => {
  const { store, a, b } = pair(legacy)
  a.hide()
  b.focused = true
  b.reset()
  if (legacy) {
    assert.equal(store.roll(), null, 'the base commit should delete the 90 s roll unseen')
    return
  }
  assert.equal(store.roll()!.elapsed, 90, 'a reset never removes a roll the tab has not shown')
  assert.equal(b.roll.elapsed, 90, 'the reload shows it')
  b.reset()
  assert.equal(store.roll(), null, 'a second, informed reset goes through')
  assert.equal(store.data.get('sgSave'), street)
  assert.deepEqual(store.guide(), ['Chope tissue', 'Mao Shan Wang'])
})

both('reset elsewhere, then a stale hide', (legacy) => {
  const { store, a, b } = pair(legacy)
  // B has played and saved before, so the adapter holds a private copy.
  a.hide()
  b.attend()
  b.play(7, 'b0')
  b.hide()
  a.attend()
  assert.equal(a.roll.elapsed, legacy ? 90 : 97)
  a.reset()
  assert.equal(store.roll(), null)
  // B's window is still open with a running clock.
  b.hidden = false
  b.play(7)
  b.hide()
  if (legacy) {
    assert.equal(store.roll()!.elapsed, 54, 'the base commit should bring the reset roll back')
    return
  }
  assert.equal(store.roll(), null, 'a reset stays reset')
  b.attend()
  assert.equal(b.roll.elapsed, 0)
})

both('an unattended clock cannot lock out the tab in use', (legacy) => {
  const { store, a, b } = pair(legacy)
  // Two windows side by side. A keeps rolling and autosaving without input.
  a.blur()
  b.attend()
  if (!legacy) assert.equal(b.roll.elapsed, 90)
  for (let turn = 0; turn < 6; turn++) {
    a.play(7)
    b.play(7, 'b' + turn)
    if (!legacy) assert.equal(store.roll()!.ticks.at(-1), 'b' + turn, 'the attended save lands')
  }
  if (legacy) {
    assert(!store.roll()!.ticks.includes('a9'), 'the base commit should lose the first tab’s play')
    return
  }
  assert.deepEqual(store.roll()!.ticks.slice(-7), ['a9', 'b0', 'b1', 'b2', 'b3', 'b4', 'b5'])
  const before = store.data.get('sgMarketSave')
  a.play(7)
  a.hide()
  assert.equal(store.data.get('sgMarketSave'), before, 'the unattended tab gives way')
  a.attend()
  assert.deepEqual(a.roll.ticks, store.roll()!.ticks)
})

{
  // Each slot is guarded on its own, and neither tab touches the other's.
  const store = new Store()
  store.data.set('sgSave', street)
  store.data.set('sgMarketSave', JSON.stringify(at40))
  const market = new Tab(store, 'sgMarketSave')
  const old = new Tab(store, 'sgSave')
  assert.equal(old.roll.elapsed, 55)
  market.attend()
  market.play(7, 'm')
  market.blur()
  old.attend()
  assert.equal(old.reloads, 1, 'a change in the other slot is no reason to reload')
  assert.equal(store.data.get('sgSave'), street)
  old.play(7, 's')
  old.hide()
  market.attend()
  assert.equal(market.reloads, 1)
  assert.equal(store.roll('sgSave')!.elapsed, 62)
  assert.equal((store.roll('sgSave') as any).x, 12, 'fields from an old save survive the read')
  assert.equal(store.roll()!.elapsed, 47)
  console.log('ok both slots')
}

{
  // Saves from before the guard carry no marker. An idle tab leaves them
  // exactly as they are, whatever version wrote them.
  for (const text of [street, '{"version":2,"elapsed":9,"count":2,"sea":true}', 'not json', '']) {
    const store = new Store()
    store.data.set('sgMarketSave', text)
    const tab = new Tab(store)
    tab.attend()
    tab.hide()
    tab.depart()
    assert.equal(store.data.get('sgMarketSave'), text)
    assert(!store.writes.includes('sgMarketSave'))
    tab.attend()
    assert.equal(tab.reloads, 1)
    tab.play(7, 'first')
    assert.equal(store.roll()!.version, 4)
  }
  // A fresh game writes nothing until the first step, except to keep a
  // one-off pace when it leaves, as before.
  const store = new Store()
  const tab = new Tab(store)
  tab.hide()
  tab.depart()
  assert.equal(store.data.has('sgMarketSave'), false)
  const paced = new Tab(store, 'sgMarketSave', false, 'free')
  paced.hide()
  assert.equal(store.data.has('sgMarketSave'), false)
  paced.depart()
  assert.equal(store.roll()!.countdown, false)
  // A finished roll clears its slot, but not a new roll begun elsewhere.
  const winner = new Tab(store)
  winner.attend()
  winner.play(7, 'w')
  winner.won = true
  winner.save()
  assert.equal(store.roll(), null)
  const next = new Tab(store)
  next.attend()
  next.play(7, 'n')
  winner.save()
  assert.deepEqual(store.roll()!.ticks, ['n'])
  console.log('ok existing saves, fresh games and wins')
}

{
  // A full store refuses the write. The tab stays unsaved but is not stale:
  // it neither reloads over its own progress nor stops trying.
  const store = new Store()
  store.data.set('sgMarketSave', JSON.stringify(at40))
  const tab = new Tab(store)
  tab.attend()
  store.full = true
  tab.play(7, 'q0', 'Kaya toast')
  tab.blur()
  tab.attend()
  assert.equal(tab.reloads, 1)
  assert.equal(store.roll()!.elapsed, 40)
  store.full = false
  tab.hide()
  assert.equal(store.roll()!.elapsed, 47)
  assert.deepEqual(store.guide(), ['Kaya toast'])
  // With storage blocked the game plays from memory, as it did.
  const none = new Store()
  none.blocked = true
  const alone = new Tab(none)
  alone.attend()
  alone.play(7, 'x')
  alone.hide()
  alone.attend()
  assert.equal(alone.reloads, 1)
  alone.play(7, 'y')
  assert.deepEqual(alone.roll.ticks, ['x', 'y'])
  alone.reset()
  assert.equal(alone.roll.elapsed, 0)
  console.log('ok full and blocked storage')
}

{
  // The guide is a union. An unchanged guide costs one read and no write.
  const store = new Store()
  store.data.set('sgGuide', '["one", "two"]')
  const a = new Tab(store)
  const b = new Tab(store)
  a.hide()
  assert.equal(store.data.get('sgGuide'), '{}', 'a damaged guide is replaced, as before')
  a.guide['Kopi cup'] = true
  b.guide['Teh tarik'] = true
  a.hide()
  b.hide()
  a.hide()
  assert.deepEqual(store.guide(), ['Kopi cup', 'Teh tarik'])
  assert.deepEqual(Object.keys(a.guide).sort(), ['Kopi cup', 'Teh tarik'])
  const writes = store.writes.length
  for (let i = 0; i < 50; i++) (i % 2 ? a : b).hide()
  assert.equal(store.writes.length, writes)
  // A tab still on the previous code replaces the guide outright. The next
  // guarded save puts this tab's finds back.
  store.data.set('sgGuide', JSON.stringify({ Durian: true, Broken: 1 }))
  a.hide()
  assert.deepEqual(store.guide(), ['Durian', 'Kopi cup', 'Teh tarik'])
  console.log('ok guide union')
}

// Random sessions under the browser's own rules: input reaches one tab, a
// hidden tab is frozen, a visible one keeps its clock, and a tab checks the
// slot when the player returns. Whatever was stored when the player arrived
// at a tab must still be in the slot until they reset a roll they could see.
function session(seed: number, legacy: boolean) {
  let s = seed >>> 0
  const random = () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  const pick = (n: number) => Math.floor(random() * n)
  const store = new Store()
  const tabs = [new Tab(store, 'sgMarketSave', legacy), new Tab(store, 'sgMarketSave', legacy)]
  let attended: Tab | undefined
  let floor = new Set<string>()
  let finds = new Set<string>()
  let tick = 0
  const check = (what: string) => {
    const kept = new Set(store.roll()?.ticks)
    for (const id of floor) if (!kept.has(id)) return seed + ' lost ' + id + ' after ' + what
    const guide = new Set(store.guide())
    for (const name of finds) if (!guide.has(name)) return seed + ' forgot ' + name + ' after ' + what
    for (const name of guide) finds.add(name)
  }
  for (let step = 0; step < 400; step++) {
    const op = pick(14)
    let what = 'op ' + op
    if (op < 3) {
      // The player moves to another tab. The old one is hidden or only
      // loses focus, and the two events may arrive in either order.
      const next = tabs[pick(tabs.length)]
      if (next === attended) continue
      const old = attended
      const late = random() < 0.3
      const leave = () => (old && random() < 0.6 ? old.hide() : old?.blur())
      if (!late) leave()
      next.attend()
      for (const id of store.roll()?.ticks ?? []) floor.add(id)
      if (late) leave()
      attended = next
      what = 'switch'
    } else if (op < 8) {
      if (!attended) continue
      attended.play(1 + pick(6), 't' + tick++, random() < 0.2 ? 'find' + pick(40) : undefined)
      what = 'play'
    } else if (op < 11) {
      // A visible tab without the player keeps rolling.
      const idle = tabs.filter((t) => t !== attended && !t.hidden && t.moving)
      if (idle.length) idle[pick(idle.length)].play(1 + pick(6))
      what = 'drift'
    } else if (op === 11) {
      if (!attended || random() < 0.7) continue
      const shown = new Set(attended.roll.ticks)
      const seen = (store.roll()?.ticks ?? []).every((id) => shown.has(id))
      const before = store.data.get('sgMarketSave')
      attended.reset()
      if (store.data.get('sgMarketSave') !== before) {
        if (!legacy) assert(seen || !before, seed + ' reset a roll the tab had not shown')
        floor = new Set(store.roll()?.ticks)
      }
      what = 'reset'
    } else if (op === 12) {
      // Close a background tab and open a new one.
      const i = pick(tabs.length)
      if (tabs[i] === attended || tabs.length > 3) continue
      tabs[i].save()
      tabs[i] = new Tab(store, 'sgMarketSave', legacy)
      if (random() < 0.5) tabs.push(new Tab(store, 'sgMarketSave', legacy))
      what = 'close'
    } else {
      const visible = tabs.filter((t) => t !== attended && !t.hidden)
      if (visible.length) visible[pick(visible.length)].hide()
      what = 'minimise'
    }
    const failure = check(what)
    if (failure) return failure
  }
}
{
  let reproduced = 0
  for (let seed = 1; seed <= 400; seed++) {
    assert.equal(session(seed, false), undefined)
    if (session(seed, true)) reproduced++
  }
  assert(reproduced > 300, 'the base logic should lose stored play in most sessions, got ' + reproduced)
  console.log('ok 400 random sessions of 400 steps; base logic lost stored play or finds in', reproduced)
}

{
  // A day trip, a replay or a time trial shares the page but not the roll.
  // It must never reload because the roll moved on in another tab.
  const store = new Store()
  const shelf: Shelf = {
    read: (key) => store.getItem(key),
    write: (key, text) => store.setItem(key, text),
    remove: (key) => store.removeItem(key),
    attended: () => true,
  }
  const outing = new RollGuard('sgMarketSave', shelf)
  const rolling = new RollGuard('sgMarketSave', shelf)
  rolling.loaded()
  store.setItem('sgMarketSave', JSON.stringify(at40))
  assert.equal(outing.superseded, false)
  assert.equal(rolling.superseded, true)
  console.log('ok trips and trials never reload')
}

{
  // The game's own adapter and the browser glue. The adapter answers a
  // missing key from its private memory, which would hide a reset made in
  // another tab. The guard must see the shared store instead.
  const store = new Store()
  let focus = false
  Object.assign(globalThis, { window: { localStorage: store }, document: { hasFocus: () => focus } })
  const { saves } = await import('../../../src/saves')
  const { guardRoll, keepGuide } = await import('../../../src/swarm/parallel-save')
  const roll = guardRoll('sgSave')
  roll.loaded()
  assert.equal(roll.save('1', () => 'mine'), true)
  store.removeItem('sgSave')
  assert.equal(saves.getItem('sgSave'), 'mine')
  assert.equal(roll.superseded, true)
  assert.equal(roll.save('2', () => 'again'), false, 'without the player, a reset elsewhere stands')
  assert.equal(roll.clear(), false)
  focus = true
  assert.equal(roll.save('2', () => 'again'), true)
  assert.equal(store.getItem('sgSave'), 'again')
  const guide: Record<string, boolean> = { Durian: true }
  store.setItem('sgGuide', '{"Kopi cup":true}')
  keepGuide(guide)
  assert.deepEqual(store.guide(), ['Durian', 'Kopi cup'])
  store.blocked = true
  assert.equal(roll.save('3', () => 'memory'), true)
  assert.equal(roll.superseded, false)
  assert.equal(roll.clear(), true)
  assert.equal(saves.getItem('sgSave'), null)
  console.log('ok browser glue over src/saves.ts')
}
if (process.argv.includes('--model')) process.exit(0)

// The reviewed cases again, with the real entry point in one process per tab.
// The model above covers unguarded writes. The integrated game must always
// protect a more recent roll, even if someone removes the import altogether.
const dir = mkdtempSync(tmpdir() + '/parallel-save-')
const file = (key: string) => dir + '/' + encodeURIComponent(key)
const stored = (key: string) => {
  try {
    return readFileSync(file(key), 'utf8')
  } catch {
    return null
  }
}
// A save from before version 4, as the entry-point test restores it.
const legacy = {
  x: -2637,
  z: 0,
  d: 1.24,
  bank: 0,
  count: 15,
  elapsed: 40,
  taken: ['h0', 'h1'],
  onDeck: true,
  yaw: 2.479,
}
const earlier = JSON.stringify({ ...legacy, elapsed: 55, count: 21 })
writeFileSync(file('sgMarketSave'), JSON.stringify(legacy))
writeFileSync(file('sgSave'), earlier)
writeFileSync(file('sgGuide'), JSON.stringify({ 'Seeded find': true }))
type Report = { elapsed: number; count: number; x: number; z: number; navigated: string }
const tabs: ChildProcess[] = []
function open(query = '') {
  const tab = fork('tools/swarm/parallel-save/tab.ts', [dir, query], {
    execArgv: ['--no-deprecation', '--import', 'tsx'],
  })
  tabs.push(tab)
  let fail = (_: Error) => {}
  tab.once('exit', (code) => fail(Error('tab exited ' + code)))
  const reply = () =>
    new Promise<Report>((resolve, reject) => {
      fail = reject
      tab.once('message', (m) => resolve(m as Report))
    })
  const ready = reply()
  return {
    ready,
    async tell(move: string, seconds = 0) {
      await ready
      const answer = reply()
      tab.send([move, seconds])
      return answer
    },
  }
}
try {
  const a = open()
  const hider = open()
  const tripper = open()
  const resetter = open()
  const old = open('?save=street')
  const outing = open('?at=1.27850,103.84966&heading=30&d=2')
  for (const tab of [a, hider, tripper, resetter]) {
    const start = await tab.ready
    assert.equal(start.elapsed, 40)
    assert.equal(start.count, 15)
  }
  assert.equal((await old.ready).elapsed, 55)
  assert.equal((await outing.ready).elapsed, 0)
  await a.tell('arrive')
  const rolled = await a.tell('roll', 52)
  assert(rolled.elapsed > 90 && rolled.count > 15, 'tab A should roll past 90 s')
  await a.tell('leave')
  const ninety = stored('sgMarketSave')!
  assert.equal(JSON.parse(ninety).elapsed, rolled.elapsed)
  assert.equal(JSON.parse(ninety).version, 4)
  const finds = Object.keys(JSON.parse(stored('sgGuide')!))
  assert(finds.length > 1 && finds.includes('Seeded find'), 'tab A should add to the guide')
  const assertCurrent = (when: string) => {
    // Keep failures legible even if the stored game is tens of kilobytes.
    assert(stored('sgMarketSave') === ninety, when + ' changed the newer market roll')
    assert.deepEqual(Object.keys(JSON.parse(stored('sgGuide')!)).sort(), [...finds].sort(), when + ' changed the guide')
    assert.equal(stored('sgSave'), earlier, when + ' changed the earlier street roll')
  }

  // A shared location is an outing with its own clock. The roll moving on
  // is no reason to reload it, and it never writes the roll.
  assert.equal((await outing.tell('arrive')).navigated, '')
  await outing.tell('roll', 2)
  await outing.tell('leave')
  assertCurrent('Leaving the shared location')

  await hider.tell('leave')
  assertCurrent('Hiding an idle tab')
  // No focus event reaches this tab before the day trip.
  assert.match((await tripper.tell('trip')).navigated, /trip=jewel-interior/)
  assertCurrent('Starting a day trip from an idle tab')
  assert((await resetter.tell('reset')).navigated)
  assertCurrent('Resetting an idle tab')
  console.log(
    'ok real entry point: stale hide, departure and reset preserve the',
    rolled.elapsed.toFixed(1) + ' s roll (' + ninety.length + ' chars) and ' + finds.length + ' finds',
  )

  // The player returns to the idle tab: it reloads to pick the roll up.
  const back = await hider.tell('arrive')
  assert.equal(back.navigated, 'reload')
  await hider.tell('close')
  assert.equal(stored('sgMarketSave'), ninety)
  // The street tab is on another slot. It stays, and saves its own roll.
  assert.equal((await old.tell('arrive')).navigated, '')
  const street = await old.tell('roll', 7)
  await old.tell('leave')
  assert.equal(JSON.parse(stored('sgSave')!).elapsed, street.elapsed)
  assert.equal(stored('sgMarketSave'), ninety)
  // Tab A still owns its roll: no reload, and its next save lands.
  assert.equal((await a.tell('arrive')).navigated, '')
  const more = await a.tell('roll', 7)
  assert(more.elapsed > rolled.elapsed + 6)
  await a.tell('leave')
  assert.equal(JSON.parse(stored('sgMarketSave')!).elapsed, more.elapsed)
  // Two visible windows: a second tab takes the roll over, and the first
  // tab's unattended clock can't take it back.
  await a.tell('arrive')
  await a.tell('roll', 2)
  const b = open()
  const { elapsed } = await b.ready
  // The second tab can open before the first tab's hide save lands.
  assert.equal((await b.tell('arrive')).navigated, '')
  await a.tell('leave')
  const tail = JSON.parse(stored('sgMarketSave')!).elapsed
  assert(tail > elapsed)
  assert.equal((await b.tell('notice')).navigated, 'reload', 'the second tab must pick up a late hide save')
  await b.tell('close')
  const c = open()
  assert.equal((await c.ready).elapsed, tail)
  await a.tell('arrive')
  await a.tell('blur')
  await c.tell('arrive')
  const parked = await a.tell('drift', 12)
  const unattended = stored('sgMarketSave')!
  assert(
    JSON.parse(unattended).elapsed > tail + 6,
    'nothing has replaced the first tab’s roll yet, so its clock still saves',
  )
  const used = await c.tell('roll', 7)
  assert(used.elapsed < parked.elapsed - 4)
  const taken = stored('sgMarketSave')!
  assert(JSON.parse(taken).elapsed <= used.elapsed, 'the tab in use is not locked out')
  const drifted = await a.tell('drift', 14)
  assert(drifted.elapsed > parked.elapsed + 13)
  assert.equal(stored('sgMarketSave'), taken, 'the unattended tab gives way')
  await a.tell('close')
  assert.equal(stored('sgMarketSave'), taken)
  console.log('ok real entry point: return reloads, the street slot is separate, the tab in use saves')

  // Jumping to Changi moves the roll but leaves its clock at rest. A day trip
  // right away must still bring the durian back to Changi, for a roll with
  // progress and for a brand-new one. Each tab holds the whole map in memory.
  for (const tab of tabs.splice(0)) tab.kill()
  for (const fresh of [false, true]) {
    for (const key of ['sgMarketSave', 'sgSave']) rmSync(file(key), { force: true })
    if (!fresh) writeFileSync(file('sgMarketSave'), JSON.stringify(legacy))
    const before = await open().ready
    tabs.pop()!.kill()
    const jumper = open()
    await jumper.tell('arrive')
    const there = await jumper.tell('changi')
    assert(Math.hypot(there.x - before.x, there.z - before.z) > 10000, 'the jump should reach Changi')
    assert.equal(there.elapsed, before.elapsed, 'a jump leaves the roll clock alone')
    assert.match((await jumper.tell('trip')).navigated, /trip=jewel-interior/)
    tabs.pop()!.kill()
    const back = await open().ready
    tabs.pop()!.kill()
    const label = fresh ? 'a new roll' : 'a saved roll'
    assert.deepEqual([back.x, back.z], [there.x, there.z], `returning from the trip lost ${label}'s jump`)
    assert.equal(back.elapsed, before.elapsed)
    assert.equal(back.count, before.count)
  }
  console.log('ok real entry point: a day trip straight after a map jump returns to the jump')
} finally {
  for (const tab of tabs) tab.kill()
  rmSync(dir, { recursive: true, force: true })
}
