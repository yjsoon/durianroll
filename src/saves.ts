import type { Game, Item } from './game'
import { specs } from './props'
import { signCount } from './signs'

// A locked-down browser can still play in memory. A normal tab retains its
// free roll across reloads and keeps the trial separate from the free save.
function storage(key: 'localStorage' | 'sessionStorage') {
  const memory = new Map<string, string>()
  return {
    getItem(k: string) {
      try {
        return window[key].getItem(k) ?? memory.get(k) ?? null
      } catch {
        return memory.get(k) ?? null
      }
    },
    setItem(k: string, v: string) {
      memory.set(k, v)
      try {
        window[key].setItem(k, v)
      } catch {}
    },
    removeItem(k: string) {
      memory.delete(k)
      try {
        window[key].removeItem(k)
      } catch {}
    },
  }
}
export const saves = storage('localStorage'),
  session = storage('sessionStorage')
export function savedObject(key: string) {
  try {
    return JSON.parse(saves.getItem(key) || 'null')
  } catch {
    return null
  }
}

type Sticker = { p: number[]; q: number[]; s: number; d: number; item: Item }
const vector = (a: unknown, n: number): a is number[] =>
  Array.isArray(a) && a.length === n && a.every(Number.isFinite)
// Old saves may refer to an obsolete model. Skip that sticker without
// losing the player's location or any of the actual collection records.
function validSticker(g: Game, value: Sticker) {
  const it = value?.item
  if (
    !it ||
    typeof it.id !== 'string' ||
    !Number.isInteger(it.k) ||
    !Number.isFinite(it.yaw) ||
    !Number.isFinite(it.s) ||
    it.s <= 0 ||
    !(Number.isFinite(value.s) && value.s > 0) ||
    !(Number.isFinite(value.d) && value.d > 0) ||
    !vector(value.p, 3) ||
    !vector(value.q, 4)
  )
    return false
  if (it.k === -1) return Number.isInteger(it.idx) && !!g.sky[it.idx!]
  if (it.k === -2) return g.special.some((i) => i.id === it.id)
  if (it.k === -3) return g.islands.some((i) => i.id === it.id && i.idx === it.idx)
  if (it.sign !== undefined && (it.sign < 0 || it.sign >= signCount || !Number.isInteger(it.sign)))
    return false
  if (it.route && (typeof it.route !== 'string' || typeof it.dest !== 'string')) return false
  return it.k >= 0 && it.k < specs.length
}
export function readRoll(slot: string, g: Game) {
  const s = savedObject(slot)
  if (
    !s ||
    !Array.isArray(s.taken) ||
    ![s.x, s.z, s.d, s.count, s.elapsed, s.yaw].every(Number.isFinite) ||
    Math.abs(s.x) > 30000 ||
    Math.abs(s.z) > 22000 ||
    s.d < 0.6 ||
    s.d > 200000 ||
    s.count < 0 ||
    s.elapsed < 0
  )
    return
  // Only the persisted fields can replace gameplay state. Never restore
  // transient flags, the simulation clock's running state or live objects.
  return {
    x: s.x as number,
    z: s.z as number,
    d: s.d as number,
    elapsed: s.elapsed as number,
    count: Math.floor(s.count),
    yaw: s.yaw as number,
    bank: Number.isFinite(s.bank) ? Math.max(0, s.bank) : 0,
    streetTime: Number.isFinite(s.streetTime) ? s.streetTime : s.elapsed,
    landmarks: Number.isInteger(s.landmarks) ? s.landmarks : 0,
    sea: s.sea === true,
    onDeck: s.onDeck === true,
    collectedIslands: Number.isInteger(s.collectedIslands) ? s.collectedIslands : 0,
    taken: s.taken.filter((id: unknown) => typeof id === 'string') as string[],
    rotation: vector(s.rotation, 4) ? s.rotation : undefined,
    sticky: Array.isArray(s.sticky)
      ? (s.sticky.slice(-50) as Sticker[]).filter((o) => validSticker(g, o))
      : undefined,
  }
}
export function readCollection() {
  const data = savedObject('sgGuide')
  if (!data || typeof data !== 'object' || Array.isArray(data)) return {}
  return Object.fromEntries(Object.entries(data).filter(([, v]) => v === true)) as Record<string, boolean>
}
