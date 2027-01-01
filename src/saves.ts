import { keepsake } from './districts'
import { SizeRally } from './size-rally'
import { Meal } from './swarm/chope-chain/order'
import { erp } from './erp'
import { overhead, overpasses } from './wayfinding'
import type { Game, Item } from './game'
import { specs } from './props'
import { maxCargo } from './cargo'
import { finalSize, islandGain } from './islands'
import { isPort } from './harbour'
import { isAir } from './aviation'
import { isMrt } from './mrt-data'
import type { Stroke } from './trail'
import { signCount } from './signs'
import { kept, newest, refused } from './swarm/quota-rescue'
import { readOrder } from './order-slip'

// A locked-down browser can still play in memory. A normal tab retains its
// free roll across reloads and keeps the trial separate from the free save.
function storage(key: 'localStorage' | 'sessionStorage') {
  const memory = new Map<string, string>()
  return {
    getItem(k: string) {
      try {
        const stored = window[key].getItem(k)
        return newest(key, k, stored) ?? stored ?? memory.get(k) ?? null
      } catch {
        return memory.get(k) ?? null
      }
    },
    setItem(k: string, v: string) {
      memory.set(k, v)
      try {
        window[key].setItem(k, v)
        kept(key, k)
      } catch (error) {
        refused(key, k, v, error)
      }
    },
    removeItem(k: string) {
      memory.delete(k)
      try {
        window[key].removeItem(k)
        kept(key, k)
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

type Sticker = {
  p: number[]
  q: number[]
  s: number
  d: number
  item: Item
  at?: number
  reclaimed?: boolean
}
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
  if (it.k === erp) return g.gantries[it.idx!]?.id === it.id
  if (it.k === overhead) return overpasses[it.idx!]?.id === it.id
  if (it.k === -16) return g.cables?.byId.get(it.id)?.idx === it.idx && !!g.cables?.byId.has(it.id)
  if (isPort(it)) return g.port?.byId.get(it.id)?.idx === it.idx && g.port?.byId.get(it.id)?.k === it.k
  if (isAir(it)) return g.air?.byId.get(it.id)?.idx === it.idx && g.air?.byId.get(it.id)?.k === it.k
  if (isMrt(it)) return g.mrt?.byId.get(it.id)?.k === it.k
  if (it.k === -1) return Number.isInteger(it.idx) && !!g.sky[it.idx!]
  if (it.k === -2) return g.special.some((i) => i.id === it.id)
  if (it.k === -3) return g.islands.some((i) => i.id === it.id && i.idx === it.idx)
  if (it.sign !== undefined && (it.sign < 0 || it.sign >= signCount || !Number.isInteger(it.sign)))
    return false
  if (it.route && (typeof it.route !== 'string' || typeof it.dest !== 'string')) return false
  return it.k >= 0 && it.k < specs.length
}
// Offshore rolls can sweep away over 100,000 buildings. Store the static
// building IDs as a packed bit set. The remaining IDs are kept verbatim,
// including transit tickets, moving actors and individual street furniture.
export function inventory(g: Game) {
  const taken: string[] = []
  let bits = ''
  if (g.taken.size >= 128) {
    const packed: number[] = []
    const src = g.taken.buildings
    for (let i = 0; i < src.length; i += 8) {
      let b = 0
      for (let bit = 0; bit < 8; bit++) b |= (src[i + bit] || 0) << bit
      packed.push(b)
    }
    // Index zero is the low bit. Trailing zero bytes carry no information.
    while (packed.length && packed.at(-1) === 0) packed.pop()
    if (packed.length) bits = btoa(String.fromCharCode(...packed))
  }
  for (const id of g.taken)
    if (!bits || id[0] !== 'b' || !/^b(0|[1-9]\d*)$/.test(id) || !g.taken.buildings[Number(id.slice(1))])
      taken.push(id)
  return g.play.wins.size ? { taken, bits, matchWins: Array.from(g.play.wins) } : { taken, bits }
}
// Two path records from older maps represented one planted bridge.
// An old collection must never silently unlock the new Mandai model.
const gravel = ['overpass/w481532589', 'overpass/w481532592']
const planted = 'overpass/w502258427'
function restoreBke<T>(
  records: T[],
  pick: (rec: T) => Item | undefined,
  replace: (rec: T, item: Item) => T,
): T[] {
  let seen = false
  return records.flatMap((rec) => {
    const item = pick(rec)
    if (!item || item.k !== overhead || (!gravel.includes(item.id) && item.id !== planted)) return [rec]
    if (seen) return []
    if (item.id === planted) {
      seen = true
      return [rec]
    }
    if (item.idx !== 421 + gravel.indexOf(item.id)) return []
    const deck = overpasses.find((o) => o.id === planted)
    if (!deck) return []
    seen = true
    return [replace(rec, keepsake(deck))]
  })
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
    s.d > finalSize ||
    s.count < 0 ||
    s.elapsed < 0
  )
    return
  let taken = s.taken.filter((id: unknown) => typeof id === 'string') as string[]
  if (taken.some((id) => gravel.includes(id))) {
    taken = taken.filter((id) => !gravel.includes(id))
    if (!taken.includes(planted)) taken.push(planted)
    if (Array.isArray(s.finds))
      s.finds = restoreBke<Item>(
        s.finds.slice(0, 2500),
        (it) => it,
        (_, it) => it,
      )
    if (Array.isArray(s.sticky))
      s.sticky = restoreBke<Sticker>(
        s.sticky.slice(-maxCargo),
        (obj) => obj?.item,
        (obj, item) => ({ ...obj, item }),
      )
  }
  if (typeof s.bits === 'string' && s.bits.length && s.bits.length <= Math.ceil(g.sky.length / 24) * 4) {
    try {
      const bits = atob(s.bits)
      for (let i = 0; i < bits.length; i++) {
        const byte = bits.charCodeAt(i)
        if (!byte) continue
        for (let k = 0; k < 8; k++)
          if (byte & (1 << k) && i * 8 + k < g.sky.length) taken.push('b' + (i * 8 + k))
      }
    } catch {
      /* Invalid compressed data doesn't affect the other IDs. */
    }
  }
  const islands = g.islands.filter((i) => taken.includes(i.id))
  const migration = s.sea === true && s.version !== 4 && taken.includes('LMarina Bay Sands')
  const diameter = migration
    ? Math.max(s.d, 1600 + islands.reduce((sum, t) => sum + (t.idx ? islandGain(t.area) : 0), 0))
    : (s.d as number)
  const trail: Stroke[] = Array.isArray(s.trail)
    ? s.trail
        .slice(-24000)
        .filter(
          (p: unknown) =>
            vector(p, 3) && Math.abs(p[0]) < 35000 && Math.abs(p[1]) < 30000 && p[2] > 0 && p[2] <= 6100,
        )
    : []
  const finds: Item[] = Array.isArray(s.finds)
    ? s.finds
        .slice(0, 2500)
        .filter(
          (item: Item) =>
            typeof item?.name === 'string' &&
            item.name.length < 160 &&
            validSticker(g, { item, p: [0, 0, 0], q: [0, 0, 0, 1], s: 1, d: 1 }),
        )
    : []
  if (!finds.length)
    for (const item of [...g.special, ...islands]) if (taken.includes(item.id)) finds.unshift(item)
  // Only the persisted fields can replace gameplay state. Never restore
  // transient flags, the simulation clock's running state or live objects.
  return {
    drinks: Array.isArray(s.drinks) ? s.drinks.slice(0, 24) : [],
    shifted: Array.isArray(s.shifted) ? s.shifted.slice(0, 128) : [],
    deliveries: Array.isArray(s.deliveries) ? s.deliveries.slice(0, 64) : [],
    resume: s.resume as unknown,
    x: s.x as number,
    z: s.z as number,
    d: diameter,
    countdown: s.countdown === true,
    rallyClock: s.countdown === true ? undefined : SizeRally.restore(diameter, s.rallyClock),
    quick:
      s.countdown === true ||
      s.quick === true ||
      (s.quick === undefined && saves.getItem('sgPace') === 'quick'),
    trail,
    finds,
    order: readOrder(s.order),
    meal: new Meal(s.trayReturned === true),
    points: Number.isSafeInteger(s.points) ? Math.max(0, s.points) : 0,
    kopiEnd:
      s.onDeck === true && Number.isFinite(s.kopiLeft) ? s.elapsed + Math.max(0, Math.min(6, s.kopiLeft)) : 0,
    bestChain: Number.isInteger(s.bestChain) ? Math.max(0, s.bestChain) : 0,
    roof: Number.isFinite(s.roof) ? Math.max(0, Math.min(350, s.roof)) : 0,
    elapsed: s.elapsed as number,
    count: Math.floor(s.count),
    yaw: s.yaw as number,
    bank: Number.isFinite(s.bank) ? Math.max(0, s.bank) : 0,
    streetTime: Number.isFinite(s.streetTime) ? s.streetTime : s.elapsed,
    landmarks: Number.isInteger(s.landmarks) ? s.landmarks : 0,
    sea: s.sea === true,
    onDeck: s.onDeck === true,
    carriage:
      Number.isInteger(s.carriage) && s.carriage >= 0 && s.carriage < (g.express?.all.length ?? 20)
        ? (s.carriage as number)
        : undefined,
    collectedIslands: islands.length,
    matchWins: Array.isArray(s.matchWins)
      ? (s.matchWins.slice(0, 4096) as unknown[]).filter(
          (v): v is string => typeof v === 'string' && /^yard\/(78|82)\/-?\d{1,7}\/-?\d{1,7}$/.test(v),
        )
      : [],
    taken,
    rotation: vector(s.rotation, 4) ? s.rotation : undefined,
    water: vector(s.water, 6) ? s.water : undefined,
    sticky: Array.isArray(s.sticky)
      ? (s.sticky.slice(-maxCargo) as Sticker[]).filter((o) => validSticker(g, o))
      : undefined,
  }
}
export function readCollection() {
  const data = savedObject('sgGuide')
  if (!data || typeof data !== 'object' || Array.isArray(data)) return {}
  return Object.fromEntries(Object.entries(data).filter(([, v]) => v === true)) as Record<string, boolean>
}
