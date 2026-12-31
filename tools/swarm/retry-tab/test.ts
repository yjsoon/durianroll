// A refused save retried over another tab's later save.
//
//   node --import tsx tools/swarm/retry-tab/test.ts
//
// Every tab here is its own copy of the real src/saves.ts, quota-rescue and
// parallel-save modules, all over one storage object that enforces a size
// limit and can be switched off, the way one browser profile serves several
// tabs. Each scenario runs twice: on the code as it is at the base commit,
// where it must show the fault, and with integrate.patch, where it must not.
// The patch is applied or undone in memory, so the result does not depend on
// whether the working tree has it applied.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { registerHooks } from 'node:module'
import ts from 'typescript'
import { Backlog, joinGuide } from '../../../src/swarm/retry-tab'

type Mode = 'before' | 'after'
const root = new URL('../../../', import.meta.url)
const perTab = ['src/saves.ts', 'src/swarm/quota-rescue/index.ts', 'src/swarm/parallel-save/index.ts']
const hrefs = perTab.map((file) => new URL(file, root).href)
const patch = readFileSync(new URL('integrate.patch', import.meta.url), 'utf8')
const applied = readFileSync(new URL(perTab[0], root), 'utf8').includes('newest(')

function withPatch(file: string, text: string, undo: boolean) {
  const part = patch.split(/^diff --git /m).find((p) => p.startsWith(`a/${file} `))
  if (!part) return text
  for (const hunk of part.split(/^@@.*\n/m).slice(1)) {
    const lines = hunk.replace(/\n$/, '').split('\n')
    const side = (drop: string) =>
      lines
        .filter((line) => line[0] !== drop)
        .map((line) => line.slice(1))
        .join('\n')
    const [from, to] = undo ? [side('-'), side('+')] : [side('+'), side('-')]
    assert.equal(text.split(from).length, 2, `${file}: each hunk matches once`)
    text = text.replace(from, () => to)
  }
  return text
}
const compiled = new Map<string, string>()
function source(href: string, mode: Mode) {
  const id = mode + href
  if (!compiled.has(id)) {
    const file = perTab[hrefs.indexOf(href)]
    let text = readFileSync(new URL(href), 'utf8')
    if ((mode === 'after') !== applied) text = withPatch(file, text, applied)
    const options = { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 }
    compiled.set(id, ts.transpileModule(text, { compilerOptions: options }).outputText)
  }
  return compiled.get(id)!
}
// `?before-3` on an import gives tab 3 its own module state, in that mode.
registerHooks({
  resolve(spec, context, next) {
    const [bare, own] = spec.split('?')
    const [parent, inherited] = (context.parentURL ?? '').split('?')
    const tab = own ?? inherited
    const found = next(bare, parent ? { ...context, parentURL: parent } : context)
    return tab && hrefs.includes(found.url) ? { ...found, url: found.url + '?' + tab } : found
  },
  load(url, context, next) {
    const [href, tab] = url.split('?')
    if (!tab || !hrefs.includes(href)) return next(url, context)
    return { format: 'module', shortCircuit: true, source: source(href, tab.split('-')[0] as Mode) }
  },
})

// One browser profile. `limit` counts characters, as browsers do. `denied`
// is a browser with storage switched off: every access throws.
const store = {
  data: new Map<string, string>(),
  limit: Infinity,
  denied: false,
  writes: 0,
  check() {
    if (this.denied) throw new DOMException('Denied', 'SecurityError')
  },
  used() {
    return [...this.data].reduce((n, [k, v]) => n + k.length + v.length, 0)
  },
  get length() {
    this.check()
    return this.data.size
  },
  getItem(k: string) {
    this.check()
    return this.data.get(k) ?? null
  },
  setItem(k: string, v: string) {
    this.check()
    const old = this.data.get(k)
    if (this.used() - (old === undefined ? 0 : k.length + old.length) + k.length + v.length > this.limit)
      throw new DOMException('The quota has been exceeded.', 'QuotaExceededError')
    this.data.set(k, v)
    this.writes++
  },
  removeItem(k: string) {
    this.check()
    this.data.delete(k)
  },
  reset(seed: Record<string, string> = {}) {
    Object.assign(this, { limit: Infinity, denied: false, writes: 0 })
    this.data = new Map(Object.entries(seed))
  },
  /** No room for anything larger than what is stored now. */
  fill(spare = 0) {
    this.limit = this.used() + spare
  },
  guide() {
    return Object.keys(JSON.parse(this.data.get('sgGuide') ?? '{}')).sort()
  },
}
const session = { getItem: () => null, setItem() {}, removeItem() {} }
Object.assign(globalThis, {
  window: { localStorage: store, sessionStorage: session },
  document: { hasFocus: () => true },
})
const menu = {
  open: true,
  innerHTML: '',
  classList: { remove() {} },
  querySelector: () => ({ focus() {} }),
} as unknown as HTMLDialogElement

let opened = 0
async function open(mode: Mode) {
  const id = `?${mode}-${++opened}`
  const { saves, readCollection } = await import('../../../src/saves' + id)
  const quota = await import('../../../src/swarm/quota-rescue/index' + id)
  const parallel = await import('../../../src/swarm/parallel-save/index' + id)
  const said: string[] = []
  quota.announce((text: string) => said.push(text))
  const guide: Record<string, boolean> = readCollection()
  return {
    saves: saves as Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>,
    guide,
    said,
    unsaved: quota.unsaved as () => string[],
    /** A discovery, then the save that follows it. */
    find(...names: string[]) {
      for (const name of names) guide[name] = true
      parallel.keepGuide(guide)
    },
    /** Any small write of another key, such as the sound toggle. */
    sound(on = false) {
      saves.setItem('sgSound', on ? 'on' : 'off')
    },
    /** The check before a page change. True when the player is asked. */
    asks: () => quota.hold(menu, () => {}, () => {}) as boolean,
    roll: parallel.guardRoll as (slot: string) => {
      loaded(mark?: string): void
      save(mark: string, text: () => string): boolean
      clear(): boolean
      superseded: boolean
    },
  }
}
const names = (text: string | null) => Object.keys(JSON.parse(text ?? '{}')).sort()
const seed = { sgGuide: '{"Seed":true}', junk: 'x'.repeat(400) }
const best = 'sgRidge-faber'

// ---------------------------------------------------------------------
// The merge and the backlog on their own.
{
  assert.equal(joinGuide('{"A":true,"B":true}', '{"B":true,"A":true}'), null, 'same finds, other order')
  assert.equal(joinGuide('{"A":true,"B":true}', '{"A":true}'), null, 'the store knows more')
  assert.equal(joinGuide('{"B":true}', '{"A":true,"B":true}'), '{"B":true,"A":true}', 'stored finds first')
  assert.equal(joinGuide(null, '{"A":true}'), '{"A":true}', 'a guide removed elsewhere starts again')
  assert.equal(joinGuide('["one"]', '{"A":true}'), '{"A":true}', 'damaged text holds no finds')
  assert.equal(joinGuide('{"A":true,"Bad":1}', '{"C":true}'), '{"A":true,"C":true}', 'only true counts')
  assert.equal(joinGuide('{"A":true}', 'not json'), null, 'nothing to add')
  assert.equal(joinGuide('{"__proto__":true}', '{"constructor":true}'), '{"__proto__":true,"constructor":true}')

  const local = new Map<string, string>([['best0', '15.0']])
  let room = false
  let readable = true
  const backlog = new Backlog(() => ({
    getItem(k) {
      if (!readable) throw new DOMException('Denied', 'SecurityError')
      return local.get(k) ?? null
    },
    setItem(k, v) {
      if (!room) throw new DOMException('Full', 'QuotaExceededError')
      local.set(k, v)
    },
  }))
  backlog.set('best0', '12.3')
  backlog.set('sgGuide', '{"Kopi":true}')
  backlog.set('walkA', '1')
  backlog.set('best0', '12.1')
  assert.deepEqual([backlog.size, [...backlog.keys()]], [3, ['best0', 'sgGuide', 'walkA']], 'first refused, first out')
  assert.equal(backlog.newest('best0', '15.0'), '12.1', 'unchanged store: this tab is newest')
  assert.equal(backlog.newest('toString', null), undefined, 'nothing waits under an inherited name')
  backlog.retry()
  assert.equal(backlog.size, 3, 'still full')
  local.set('best0', '11.0') // another tab
  local.set('sgGuide', '{"Teh":true}') // another tab
  backlog.retry()
  assert.deepEqual([...backlog.keys()], ['sgGuide', 'walkA'], 'the later record stands even while the store is full')
  room = true
  backlog.retry()
  assert.deepEqual(Object.fromEntries(local), { best0: '11.0', sgGuide: '{"Teh":true,"Kopi":true}', walkA: '1' })
  assert.equal(backlog.size, 0)

  // The store refuses the write and then can't be read back either. What
  // can't be compared is never written over; the guide still joins.
  room = readable = false
  backlog.set('best0', '9.0')
  backlog.set('sgGuide', '{"Milo":true}')
  backlog.retry()
  assert.equal(backlog.size, 2, 'an unreadable store keeps everything waiting')
  room = readable = true
  backlog.retry()
  assert.deepEqual(Object.fromEntries(local), {
    best0: '11.0',
    sgGuide: '{"Teh":true,"Kopi":true,"Milo":true}',
    walkA: '1',
  })
}

// ---------------------------------------------------------------------
// Two tabs, the real modules, both versions.
async function play(mode: Mode) {
  const seen: Record<string, unknown> = {}

  // 1. The reviewed fault. A's guide save is refused. B saves a larger
  // guide once there is room. A then saves an unrelated setting.
  store.reset(seed)
  let a = await open(mode)
  let b = await open(mode)
  store.fill()
  a.find('Kopi')
  assert.deepEqual([a.unsaved(), store.guide()], [['sgGuide'], ['Seed']], 'refused and waiting')
  store.data.delete('junk')
  b.find('Teh', 'Durian')
  a.sound()
  seen.guide = store.guide()
  seen.pending = a.unsaved()
  seen.said = a.said.at(-1)
  seen.nextTab = Object.keys((await open(mode)).guide).sort()

  // 2. B already found everything A was waiting to save.
  store.reset(seed)
  a = await open(mode)
  b = await open(mode)
  store.fill()
  a.find('Kopi')
  store.data.delete('junk')
  b.find('Kopi', 'Teh')
  const covered = store.data.get('sgGuide')
  store.writes = 0
  a.sound()
  seen.covered = [store.data.get('sgGuide') === covered, store.writes, a.unsaved()]

  // 3. A stale delete. A's roll is refused. B, the tab in use, resets the
  // roll and the store gets room. A's next unrelated save follows.
  store.reset({ ...seed, sgMarketSave: 'the roll at 40 s' })
  a = await open(mode)
  b = await open(mode)
  const rollA = a.roll('sgMarketSave')
  const rollB = b.roll('sgMarketSave')
  rollA.loaded('40')
  rollB.loaded('40')
  store.fill()
  assert.equal(rollA.save('90', () => 'the roll at 90 s, which is longer'), false)
  assert.deepEqual(a.unsaved(), ['sgMarketSave'])
  assert(rollB.clear(), 'the reset goes through')
  store.limit = Infinity
  a.sound()
  seen.reset = [store.data.get('sgMarketSave') ?? null, a.unsaved(), rollA.superseded]

  // 4. A stale record. The cable-ride best is a ring count, higher is
  // better. A's 10 is refused, then B stores 12.
  store.reset({ ...seed, [best]: '9' })
  a = await open(mode)
  b = await open(mode)
  store.fill()
  a.saves.setItem(best, '10')
  seen.readBack = a.saves.getItem(best)
  store.limit = Infinity
  b.saves.setItem(best, '12')
  seen.readLater = a.saves.getItem(best)
  a.sound()
  seen.record = [store.data.get(best), a.saves.getItem(best), a.unsaved()]

  // 5. Nothing else wrote: the one-off record and the guide both recover.
  store.reset({ ...seed, [best]: '9' })
  a = await open(mode)
  store.fill()
  a.saves.setItem(best, '10')
  a.find('Kopi')
  assert(a.asks(), 'still full, so leaving asks')
  store.data.delete('junk')
  a.sound()
  assert.deepEqual(
    [store.data.get(best), store.guide(), a.unsaved(), a.said.at(-1), a.asks()],
    ['10', ['Kopi', 'Seed'], [], 'Storage has room again. Progress saved.', false],
    mode + ': recovery without another tab is unchanged',
  )

  // 6. Room for the setting but not for the joined guide: nothing is
  // dropped, the wait goes on, and leaving still asks.
  store.reset(seed)
  a = await open(mode)
  b = await open(mode)
  store.fill()
  a.find('Kopi')
  store.data.delete('junk')
  b.find('Teh', 'Durian')
  store.fill('sgSound'.length + 3)
  a.sound()
  seen.tight = [store.guide(), a.unsaved(), a.asks()]
  store.limit = Infinity
  b.find('Milo')
  seen.tightAfter = [a.asks(), store.guide(), a.unsaved()]

  // 7. Storage switched off after a refusal, with another tab writing in
  // between. Nothing throws, nothing is replayed, and the wait survives.
  store.reset(seed)
  a = await open(mode)
  b = await open(mode)
  store.fill()
  a.find('Kopi')
  store.data.delete('junk')
  b.find('Teh')
  store.denied = true
  a.sound()
  a.find('Satay')
  assert.equal(a.saves.getItem('sgSound'), 'off', mode + ': a denied store answers from memory')
  assert.deepEqual([a.unsaved(), a.asks()], [['sgGuide'], true], mode + ': denial keeps the wait')
  store.denied = false
  assert.deepEqual(store.guide(), ['Seed', 'Teh'], mode + ': nothing reached a denied store')
  a.sound(true)
  seen.afterDenial = [store.guide(), a.unsaved()]
  // Satay was found while storage was off, so only A's next autosave has it.
  a.find()
  seen.afterAutosave = store.guide()

  // 8. Storage off from the start, and a private window with no quota. Both
  // play from memory, never wait, never ask, and write nothing later.
  for (const kind of ['denied', 'no quota'] as const) {
    store.reset()
    if (kind === 'denied') store.denied = true
    else store.limit = 0
    a = await open(mode)
    b = await open(mode)
    a.find('Kopi')
    a.saves.setItem('best0', '12.3')
    b.find('Teh')
    assert.deepEqual(
      [a.saves.getItem('best0'), names(a.saves.getItem('sgGuide')), names(b.saves.getItem('sgGuide'))],
      ['12.3', ['Kopi'], ['Teh']],
      `${mode}, ${kind}: each tab plays from its own memory`,
    )
    assert.deepEqual([a.unsaved(), a.said, a.asks(), b.unsaved(), b.asks()], [[], [], false, [], false])
    assert.equal(store.data.size, 0, `${mode}, ${kind}: nothing stored`)
    // The browser starts storing. Each tab's next save adds its own finds.
    store.denied = false
    store.limit = Infinity
    b.find('Durian')
    a.find('Laksa')
    assert.deepEqual(store.guide(), ['Durian', 'Kopi', 'Laksa', 'Teh'], `${mode}, ${kind}: both tabs kept`)
  }
  return seen
}

// ---------------------------------------------------------------------
// Random sessions: three tabs, a store that fills, empties and switches off,
// tabs that close and reopen. A find the store has held must stay stored.
async function sessions(mode: Mode, count: number) {
  let state = 83
  const random = (n: number) => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return Math.floor((state / 2 ** 32) * n)
  }
  let lossy = 0
  let lost = 0
  let steps = 0
  for (let s = 0; s < count; s++) {
    store.reset(seed)
    const tabs = [await open(mode), await open(mode), await open(mode)]
    let dropped = 0
    for (let step = 0; step < 60; step++, steps++) {
      const held = store.guide()
      const i = random(3)
      const tab = tabs[i]
      const move = random(20)
      if (move < 9) tab.find('find ' + random(60))
      else if (move < 13) tab.sound(!!random(2))
      else if (move < 15) store.fill(random(2) * 12)
      else if (move < 17) store.limit = Infinity
      else if (move < 18) store.denied = !store.denied
      else if (move < 19) tabs[i] = await open(mode)
      else tab.asks()
      const now = new Set(store.guide())
      dropped += held.filter((name) => !now.has(name)).length
    }
    // Room returns. Every open tab saves once more, as its autosave would.
    store.denied = false
    store.limit = Infinity
    for (const tab of tabs) tab.sound()
    for (const tab of tabs) tab.find()
    const final = new Set(store.guide())
    for (const tab of tabs) {
      const missing = Object.keys(tab.guide).filter((name) => !final.has(name))
      assert.deepEqual(missing, [], `${mode}: session ${s} ends with every open tab's finds stored`)
      assert.deepEqual(tab.unsaved(), [], `${mode}: session ${s} ends with nothing waiting`)
    }
    lost += dropped
    if (dropped) lossy++
  }
  return { lossy, lost, steps }
}

const started = performance.now()
const before = await play('before')
const after = await play('after')

assert.deepEqual(before.guide, ['Kopi', 'Seed'], 'base: the retry replaces the other tab’s guide')
assert.deepEqual(before.nextTab, ['Kopi', 'Seed'], 'base: a new tab no longer has the other tab’s finds')
assert.deepEqual(after.guide, ['Durian', 'Kopi', 'Seed', 'Teh'], 'the retry joins the stored guide')
assert.deepEqual(after.nextTab, ['Durian', 'Kopi', 'Seed', 'Teh'])
assert.deepEqual([after.pending, after.said], [[], 'Storage has room again. Progress saved.'])

assert.deepEqual(before.covered, [false, 2, []], 'base: the store’s larger guide is rewritten')
assert.deepEqual(after.covered, [true, 1, []], 'only the setting is written; the guide is left byte for byte')

assert.deepEqual(before.reset, ['the roll at 90 s, which is longer', [], true], 'base: a reset roll comes back')
assert.deepEqual(after.reset, [null, [], true], 'a roll reset elsewhere stays reset, and this tab reloads on return')

assert.deepEqual([before.readBack, before.readLater], ['9', '12'], 'base: reads skip the waiting value')
assert.deepEqual([after.readBack, after.readLater], ['10', '12'], 'reads prefer it until another tab writes')
assert.deepEqual(before.record, ['10', '10', []], 'base: the lower count replaces the higher one')
assert.deepEqual(after.record, ['12', '12', []])

assert.deepEqual(after.tight, [['Durian', 'Seed', 'Teh'], ['sgGuide'], true], 'a join that doesn’t fit waits')
assert.deepEqual(after.tightAfter, [false, ['Durian', 'Kopi', 'Milo', 'Seed', 'Teh'], []])
assert.deepEqual(before.tight, [['Kopi', 'Seed'], [], false], 'base: the shorter stale guide fits and wins')

assert.deepEqual(before.afterDenial, [['Kopi', 'Seed'], []], 'base: the retry after denial drops Teh')
assert.deepEqual(before.afterAutosave, ['Kopi', 'Satay', 'Seed'], 'base: and the autosave can’t bring it back')
assert.deepEqual(after.afterDenial, [['Kopi', 'Seed', 'Teh'], []])
assert.deepEqual(after.afterAutosave, ['Kopi', 'Satay', 'Seed', 'Teh'])

const count = 150
const loose = await sessions('before', count)
const tight = await sessions('after', count)
assert(loose.lossy > 0 && loose.lost > 0, 'base: stored finds vanish')
assert.deepEqual([tight.lossy, tight.lost], [0, 0], 'no stored find is ever dropped')

// ---------------------------------------------------------------------
// Cost of one retry, measured on an in-memory store (no browser).
function median(run: () => void, rounds = 300) {
  const times: number[] = []
  for (let i = 0; i < rounds; i++) {
    const t = performance.now()
    run()
    times.push(performance.now() - t)
  }
  return times.sort((x, y) => x - y)[rounds >> 1] * 1000
}
function retryCost(entries: number, conflict: boolean) {
  const text = (from: number, to: number) =>
    JSON.stringify(
      Object.fromEntries(Array.from({ length: to - from }, (_, i) => [`Find number ${from + i} of the guide`, true])),
    )
  const mine = text(0, entries)
  const other = text(entries >> 1, entries + (entries >> 1))
  const local = new Map<string, string>()
  let room = false
  const backlog = new Backlog(() => ({
    getItem: (k) => local.get(k) ?? null,
    setItem(k, v) {
      if (!room) throw new Error('full')
      local.set(k, v)
    },
  }))
  const plain = median(() => {
    local.set('sgGuide', mine)
  })
  const guarded = median(() => {
    room = false
    local.set('sgGuide', mine)
    backlog.set('sgGuide', mine)
    if (conflict) local.set('sgGuide', other)
    room = true
    backlog.retry()
  })
  assert.equal(backlog.size, 0)
  return { entries, chars: mine.length, plain, guarded }
}
const costs = [retryCost(400, false), retryCost(400, true), retryCost(2000, true)]
assert(costs[2].guarded < 20_000, 'a 2,000-find join stays under 20 ms')

console.log(`tree: integrate.patch ${applied ? 'applied' : 'not applied'}; both versions run in memory`)
console.table({
  'guide after A’s retry': { before: String(before.guide), after: String(after.guide) },
  'reset roll after A’s retry': { before: String((before.reset as unknown[])[0]), after: 'still reset' },
  'record after A’s retry (B stored 12)': { before: (before.record as string[])[0], after: (after.record as string[])[0] },
  'A’s read of its waiting 10 (stored 9)': { before: before.readBack, after: after.readBack },
  [`sessions that lost stored finds, of ${count}`]: { before: loose.lossy, after: tight.lossy },
  [`stored finds lost over ${loose.steps} steps`]: { before: loose.lost, after: tight.lost },
})
console.table(
  costs.map((c, i) => ({
    retry: `${c.entries} finds, ${c.chars} chars, ${i ? 'other tab wrote' : 'store unchanged'}`,
    'plain write µs': c.plain.toFixed(1),
    'refuse + retry µs': c.guarded.toFixed(1),
  })),
)
console.log(`retry-tab: all checks passed, ${opened} tabs, ${((performance.now() - started) / 1000).toFixed(1)} s`)
