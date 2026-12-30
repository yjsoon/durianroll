/** Mapped street names and amenities. Read the optional corner layer
 * independently of the kerbs. Late arrivals never replace loaded paths. */
import { blade } from './street-name'
import type { Item } from './items'
import { makeProp } from './items'
export type Corner = [number, number, number, number, number, string?, number?, number?, number?]
export type CornerLayer = Record<string, Corner[]>

export const cornerId = (k: number, x: number, z: number) => 'corner/' + k + '/' + x + '/' + z
export function streetItem([k, x, z, h, size, word, style]: Corner) {
  const item = makeProp(cornerId(k, x, z), k, x, z, h, size)
  if (word) {
    item.stop = word
    item.idx = style
    item.r = 0.18
  }
  return item
}

const id = (i: number, j: number) => i * 1000 + j
const bin = (v: number) => Math.floor(v / 64)
export class Corners {
  signs: Corner[] = []
  readonly supplemental = new Set<Corner>()
  private cells = new Map<number, Corner[]>()
  private built = new Map<number, Item[]>()
  constructor(data: CornerLayer, extra?: CornerLayer) {
    for (const collection of extra ? [data, extra] : [data])
      for (const row of Object.values(collection))
        for (const t of row) {
          if (t[7] !== undefined) {
            this.signs.push(t)
            if (collection === extra) this.supplemental.add(t)
          }
          const key = id(bin(t[1]), bin(t[2]))
          if (!this.cells.has(key)) this.cells.set(key, [])
          this.cells.get(key)!.push(t)
        }
  }
  find(query: string) {
    const name = query.toLowerCase().trim().replace(/\s+/g, ' ')
    if (!name) return
    let best = Infinity
    let found
    for (const t of this.signs) {
      const [kind, x, z, h, , text, style, bx, bz] = t
      if (kind !== 63 || !text || bx === undefined || bz === undefined) continue
      const b = blade(text, style)
      if (text.toLowerCase() !== name && b.name.toLowerCase() !== name) continue
      const yaw = Math.atan2(x - bx, bz - z)
      const cost =
        Math.abs(Math.hypot(x - bx, z - bz) - 4.7) +
        2 * (1 - Math.abs(Math.cos(h + yaw))) +
        (b.arrow ? 10 : 0)
      if (cost < best) {
        best = cost
        found = { x: bx, z: bz, yaw, d: 0.81, hall: false, sign: streetItem(t) }
      }
    }
    return found
  }
  around(x: number, z: number, d: number) {
    const items: Item[] = []
    if (d >= 82) return items
    const r = Math.max(125, d * 4)
    for (let i = bin(x - r); i <= bin(x + r); i++)
      for (let j = bin(z - r); j <= bin(z + r); j++) {
        const key = id(i, j)
        const rows = this.cells.get(key)
        if (!rows) continue
        let batch = this.built.get(key)
        if (!batch) {
          if (this.built.size >= 256) this.built.delete(this.built.keys().next().value!)
          batch = rows.map(streetItem)
          this.built.set(key, batch)
        }
        for (const t of batch) {
          const reach = t.s < 0.4 ? 22 : t.s < 2 ? 70 : t.s < 4 ? 112 : r
          if (t.s >= d * 0.02 && Math.abs(t.x - x) < reach && Math.abs(t.z - z) < reach) items.push(t)
        }
      }
    return items
  }
}
