// A browser profile with one shared local store and any number of tabs. Each
// tab has the game's own storage adapter (shared store first, private memory
// behind it) and a port of the save, reset and departure branches in
// src/main.ts. `legacy` keeps the code as it was at the base commit, so every
// scenario can first show the overwrite it is meant to stop.
import { RollGuard, guideKeeper, progress, type Shelf } from '../../../src/swarm/parallel-save/guard'

export class Store {
  data = new Map<string, string>()
  /** Every write throws, as in a full origin. Reads and removals still work. */
  full = false
  /** Every access throws, as with storage blocked by the browser. */
  blocked = false
  writes: string[] = []
  getItem(key: string) {
    if (this.blocked) throw Error('SecurityError')
    return this.data.get(key) ?? null
  }
  setItem(key: string, text: string) {
    if (this.blocked) throw Error('SecurityError')
    if (this.full) throw Error('QuotaExceededError')
    this.writes.push(key)
    this.data.set(key, text)
  }
  removeItem(key: string) {
    if (this.blocked) throw Error('SecurityError')
    this.data.delete(key)
  }
  roll(slot = 'sgMarketSave') {
    return JSON.parse(this.data.get(slot) ?? 'null') as Roll | null
  }
  guide() {
    return Object.keys(JSON.parse(this.data.get('sgGuide') ?? '{}')).sort()
  }
}

export type Roll = {
  version: number
  elapsed: number
  count: number
  countdown: boolean
  quick: boolean
  /** One entry per stretch of play with the player present, never removed. */
  ticks: string[]
}
const fresh = (): Roll => ({ version: 4, elapsed: 0, count: 0, countdown: true, quick: true, ticks: [] })

export class Tab {
  private memory = new Map<string, string>()
  // src/saves.ts storage(): a locked-down browser still plays from memory.
  private saves = {
    getItem: (k: string) => {
      try {
        return this.store.getItem(k) ?? this.memory.get(k) ?? null
      } catch {
        return this.memory.get(k) ?? null
      }
    },
    setItem: (k: string, v: string) => {
      this.memory.set(k, v)
      try {
        this.store.setItem(k, v)
      } catch {}
    },
    removeItem: (k: string) => {
      this.memory.delete(k)
      try {
        this.store.removeItem(k)
      } catch {}
    },
  }
  // src/swarm/parallel-save/index.ts
  private shelf: Shelf = {
    read: (key) => {
      try {
        return this.store.getItem(key)
      } catch {
        return this.saves.getItem(key)
      }
    },
    write: (key, text) => this.saves.setItem(key, text),
    remove: (key) => this.saves.removeItem(key),
    attended: () => this.focused,
  }
  private guard!: RollGuard
  private keepGuide = guideKeeper(this.shelf)
  guide: Record<string, boolean> = {}
  roll = fresh()
  moving = false
  won = false
  focused = false
  hidden = false
  reloads = 0
  private lastSave = 0
  constructor(
    private store: Store,
    public slot = 'sgMarketSave',
    private legacy = false,
    /** A one-off `?pace=` in the launch address. */
    private pace?: 'free',
  ) {
    this.load()
  }
  load() {
    this.reloads++
    this.memory.clear()
    this.moving = this.won = false
    this.guard = new RollGuard(this.slot, this.shelf)
    this.keepGuide = guideKeeper(this.shelf)
    try {
      const data = JSON.parse(this.saves.getItem('sgGuide') || 'null')
      this.guide =
        data && typeof data === 'object' && !Array.isArray(data)
          ? Object.fromEntries(Object.entries(data).filter(([, v]) => v === true) as [string, true][])
          : {}
    } catch {
      this.guide = {}
    }
    let saved: Roll | null = null
    try {
      saved = JSON.parse(this.saves.getItem(this.slot) || 'null')
    } catch {}
    const valid = !!saved && Number.isFinite(saved.elapsed) && Number.isFinite(saved.count)
    this.roll = valid ? { ...fresh(), ...saved!, ticks: [...(saved!.ticks ?? [])], version: 4 } : fresh()
    this.guard.loaded(valid ? progress(this.roll) : undefined)
    if (this.pace) this.roll.countdown = this.roll.quick = false
    this.lastSave = this.roll.elapsed
  }
  /** The durian rolls for `seconds`. `tick` names play with the player present. */
  play(seconds: number, tick?: string, find?: string) {
    this.moving = true
    this.roll.elapsed += seconds
    if (tick) {
      this.roll.count++
      this.roll.ticks.push(tick)
    }
    if (find) this.guide[find] = true
    if (this.roll.elapsed - this.lastSave > 6) {
      this.save()
      this.lastSave = this.roll.elapsed
    }
  }
  save(leaving = false) {
    if (this.legacy) this.saves.setItem('sgGuide', JSON.stringify(this.guide))
    else this.keepGuide(this.guide)
    if (this.won) {
      if (this.legacy) this.saves.removeItem(this.slot)
      else this.guard.clear()
      return
    }
    if (!this.moving && this.roll.elapsed === 0 && !(leaving && this.pace)) return
    if (this.legacy) this.saves.setItem(this.slot, JSON.stringify(this.roll))
    else this.guard.save(progress(this.roll), () => JSON.stringify(this.roll))
  }
  /** The player comes back to this tab. */
  attend() {
    this.hidden = false
    this.focused = true
    if (!this.legacy && this.guard.superseded) this.load()
  }
  blur() {
    this.focused = false
  }
  hide() {
    this.focused = false
    this.hidden = true
    this.save()
  }
  /** Enter a day trip, a replay or the other slot. The page then navigates. */
  depart() {
    this.save(true)
  }
  /** Start over from the pause menu. The page then reloads. */
  reset() {
    if (this.legacy) {
      this.saves.setItem('sgGuide', JSON.stringify(this.guide))
      this.saves.removeItem(this.slot)
    } else {
      this.keepGuide(this.guide)
      this.guard.clear()
    }
    this.load()
  }
  togglePace() {
    this.roll.quick = !this.roll.quick
    this.roll.countdown = this.roll.quick
  }
}
