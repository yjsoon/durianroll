// Two tabs can hold the same roll. Local storage has no lock, no compare and
// swap and no history, so each tab must decide from what it can read now.
//
// The text in a slot is its own revision: a tab remembers the exact text it
// last read or wrote and compares before it writes or deletes. That adds no
// key and no field, so save version 4, both slots, old saves and tabs that
// still run the previous code are all covered.

/** `read` returns what every tab sees now, never this tab's private copy. */
export type Shelf = {
  read(key: string): string | null
  write(key: string, text: string): void
  remove(key: string): void
  /** The player is on this tab. Only that tab can receive input. */
  attended(): boolean
}

type Progress = {
  elapsed: number
  count: number
  countdown: boolean
  quick: boolean
  rallyClock?: { left: number; hits: number; attempts: number }
  /** Map jumps this page made. A jump moves the roll without running its clock. */
  hops?: number
}
/** The roll clock stops while a restored roll waits for the first input.
 * The street clock, bobbing water and ambient actors never count. */
export const progress = (s: Progress) => {
  const r = s.rallyClock
  return [s.elapsed, s.count, s.countdown, s.quick, r?.left, r?.hits, r?.attempts, s.hops || ''].join()
}

export class RollGuard {
  private seen: string | null
  private mark?: string
  private own = false
  constructor(
    private slot: string,
    private shelf: Shelf,
  ) {
    this.seen = shelf.read(slot)
  }
  /** Call in the same task that reads the slot. Pass the restored roll's
   * mark, or nothing when the slot held no playable roll. */
  loaded(mark?: string) {
    this.seen = this.shelf.read(this.slot)
    this.mark = mark
    this.own = true
  }
  private get moved() {
    return this.shelf.read(this.slot) !== this.seen
  }
  get hasProgress() {
    return this.mark !== undefined
  }
  /** Another tab continued, replaced or reset the roll this tab is showing.
   * The caller reloads on its return to pick that roll up. */
  get superseded() {
    return this.own && this.moved
  }
  /** Returns whether the slot now holds `text()`. */
  save(mark: string, text: () => string) {
    // Nothing the player did here is missing from the slot.
    if (mark === this.mark) return false
    // The slot moved on. Input reaches one tab at a time, so behind an
    // attended tab only an unattended clock can have written.
    if (this.moved && !this.shelf.attended()) return false
    const next = text()
    this.shelf.write(this.slot, next)
    // A full or blocked store keeps its old text. Stay unsaved, not stale.
    this.seen = this.shelf.read(this.slot)
    if (this.seen !== next) return false
    this.mark = mark
    return true
  }
  /** A reset or a finished roll. Never removes a roll this tab has not shown. */
  clear() {
    if (this.moved) return false
    this.shelf.remove(this.slot)
    this.seen = this.shelf.read(this.slot)
    this.mark = undefined
    return true
  }
}

/** The field guide only grows, so the union of two tabs is always right. */
export function guideKeeper(shelf: Shelf, key = 'sgGuide') {
  let synced: string | null | undefined
  let size = -1
  return (guide: Record<string, boolean>) => {
    const stored = shelf.read(key)
    if (stored === synced && Object.keys(guide).length === size) return false
    let theirs = 0
    let tidy = false
    try {
      const data = JSON.parse(stored || 'null')
      if (data && typeof data === 'object' && !Array.isArray(data)) {
        tidy = true
        for (const [name, found] of Object.entries(data)) {
          if (found !== true) tidy = false
          else {
            theirs++
            guide[name] = true
          }
        }
      }
    } catch {}
    size = Object.keys(guide).length
    synced = stored
    if (tidy && size === theirs) return false
    const next = JSON.stringify(guide)
    shelf.write(key, next)
    synced = shelf.read(key)
    if (synced !== next) size = -1
    return true
  }
}
