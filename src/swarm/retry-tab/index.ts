// A write the browser refused is offered again once the store has room. By
// then another tab may have written or removed the same key, and replaying
// the old text would put this tab's earlier value on top of a later one.
//
// So each refused write remembers what the store held when it was refused.
// A retry or a read that finds anything else knows another tab came later.
// Guide entries are only ever added, so a late guide joins what is stored.
// Every other key keeps the later writer's value or removal, which is what
// it would hold had the first write gone through on time.
type Store = Pick<Storage, 'getItem' | 'setItem'>

function finds(text: string | null) {
  try {
    const data = JSON.parse(text || 'null')
    if (data && typeof data === 'object' && !Array.isArray(data))
      return Object.keys(data).filter((name) => data[name] === true)
  } catch {}
  return []
}

/** The stored guide plus this tab's finds. Null when it already lists them all. */
export function joinGuide(stored: string | null, mine: string) {
  const all = new Set(finds(stored))
  const theirs = all.size
  for (const name of finds(mine)) all.add(name)
  return all.size === theirs ? null : JSON.stringify(Object.fromEntries([...all].map((name) => [name, true])))
}

/** Refused writes, newest per key, in the order they were first refused. */
export class Backlog {
  private late = new Map<string, { value: string; base?: string | null }>()
  constructor(
    private store: () => Store,
    private guide = 'sgGuide',
  ) {}
  get size() {
    return this.late.size
  }
  has(key: string) {
    return this.late.has(key)
  }
  keys() {
    return this.late.keys()
  }
  delete(key: string) {
    return this.late.delete(key)
  }
  /** Call when the store has just refused `value`. */
  set(key: string, value: string) {
    let base: string | null | undefined
    try {
      base = this.store().getItem(key)
    } catch {
      /* Unknown counts as changed: never write over what can't be compared. */
    }
    this.late.set(key, { value, base })
  }
  /**
   * What this tab still has to store under `key`, given what is stored now.
   * Undefined when nothing waits or another tab's later value stands.
   */
  newest(key: string, stored: string | null) {
    const late = this.late.get(key)
    if (!late) return
    if (stored === late.base) return late.value
    return (key === this.guide && joinGuide(stored, late.value)) || undefined
  }
  retry() {
    for (const key of [...this.late.keys()]) {
      try {
        const store = this.store()
        const value = this.newest(key, store.getItem(key))
        if (value !== undefined) store.setItem(key, value)
        this.late.delete(key)
      } catch {
        /* Unreadable or still full. The value stays pending. */
      }
    }
  }
}
