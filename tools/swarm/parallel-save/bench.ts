// What the guard adds to one save, beside the base commit's two writes.
// Node: node --import tsx tools/swarm/parallel-save/bench.ts (a Map stands in
// for the store, so this isolates the guard's own work).
// Browser: bundle this file and open it from any http origin, see README.
import { RollGuard, guideKeeper, type Shelf } from '../../../src/swarm/parallel-save/guard'

const real = typeof document === 'undefined' ? undefined : localStorage
const map = new Map<string, string>()
const store = real ?? {
  getItem: (k: string) => map.get(k) ?? null,
  setItem: (k: string, v: string) => void map.set(k, v),
  removeItem: (k: string) => void map.delete(k),
}
const shelf: Shelf = {
  read: (k) => store.getItem(k),
  write: (k, v) => store.setItem(k, v),
  remove: (k) => store.removeItem(k),
  attended: () => true,
}
const slot = 'benchSave'
const guideKey = 'benchGuide'
const guide: Record<string, boolean> = {}
for (let i = 0; i < 400; i++) guide['Find number ' + i] = true
const median = (times: number[]) => times.sort((a, b) => a - b)[times.length >> 1]
const lines = ['save chars | base write | guarded write | guarded idle tab (ms, median of 200)']
for (const size of [20_000, 200_000, 1_000_000]) {
  // Saves are mostly digits, brackets and commas. Two texts alternate so
  // every write really changes the slot.
  const body = '[-2637.25,104.5,1.24],'.repeat(Math.ceil(size / 22)).slice(0, size - 2)
  const texts = [body + '"a', body + '"b']
  const run = (save: (i: number) => void) => {
    const times: number[] = []
    for (let i = 0; i < 200; i++) {
      const start = performance.now()
      save(i)
      times.push(performance.now() - start)
    }
    return median(times).toFixed(3)
  }
  const base = run((i) => {
    store.setItem(guideKey, JSON.stringify(guide))
    store.setItem(slot, texts[i & 1])
  })
  const guard = new RollGuard(slot, shelf)
  const keep = guideKeeper(shelf, guideKey)
  guard.loaded()
  const guarded = run((i) => {
    keep(guide)
    guard.save(String(i), () => texts[i & 1])
  })
  const idle = run(() => {
    keep(guide)
    guard.save('199', () => texts[0])
  })
  lines.push([size, base, guarded, idle].join(' | '))
}
store.removeItem(slot)
store.removeItem(guideKey)
const out = lines.join('\n')
console.log(out)
if (real) document.body.innerHTML = '<pre id="bench">' + out + '</pre>'
