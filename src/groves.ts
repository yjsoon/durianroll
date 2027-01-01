/** Roadside and urban park trees use integer metres in 256 m cells.
 * Decode only the neighbourhood in view and reuse the same objects
 * for obstacle response, collection, bending, and display. */
import { makeProp, type Item } from './items'
import { clamp } from './geo'

export type Greenery = Record<string, number[]>
const cell = 256
export const parkSpecies = [
  'Rain tree',
  'Yellow flame',
  'Pink trumpet tree',
  'Coconut palm',
  'Casuarina',
] as const

// Validate older saves as well as the current map. Some k17/18 trees use
// a different crown or carry only the species' default geometry.
export function parkKind(t: Item): number | undefined {
  if ((t.k !== 17 && t.k !== 18) || !Array.isArray(t.crown)) return
  const [radius, kind] = t.crown
  if (
    Number.isFinite(radius) &&
    radius > 0 &&
    radius <= 7.4 &&
    Number.isInteger(kind) &&
    kind >= 10 &&
    kind <= 14
  )
    return kind
}

export class Groves {
  private ready = new Map<string, Item[]>()
  private raw: Greenery
  private infill: Greenery = {}
  constructor(data: Greenery = {}) {
    this.raw = { ...data }
  }
  // Layers arrive independently. Keep decoded cells outside their overlap
  // and preserve roadside, park, then infill pickup order in a shared cell.
  add(layer: Greenery, infill = false) {
    for (const [key, list] of Object.entries(layer)) {
      const prev = this.raw[key]
      if (infill) this.infill[key] = list
      else if (!prev) this.raw[key] = list
      else this.raw[key] = list[4] >= 10 ? prev.concat(list) : list.concat(prev)
      this.ready.delete(key)
    }
  }
  private unpack(i: number, j: number, key: string) {
    const cached = this.ready.get(key)
    if (cached) return cached
    const original = this.raw[key], extra = this.infill[key]
    const data = original && extra ? original.concat(extra) : original ?? extra
    if (!data) return
    const items: Item[] = []
    for (let k = 0; k < data.length; k += 5) {
      const x = i * cell + data[k],
        z = j * cell + data[k + 1]
      const h = data[k + 2],
        kind = data[k + 4]
      const t = makeProp(
        (kind >= 10 ? 'park/' : 'grove/') + x + '/' + z,
        kind === 6 || kind === 13 ? 17 : 18,
        x,
        z,
        ((x * 17 + z * 7) % 131) * 0.154,
        h,
      )
      t.crown = [clamp(data[k + 3] * 0.1, 1.2, Math.min(7.4, h * 0.61)), kind]
      if (kind >= 10 && kind <= 14) t.name = parkSpecies[kind - 10]
      items.push(t)
    }
    if (this.ready.size >= 48) this.ready.delete(this.ready.keys().next().value!)
    this.ready.set(key, items)
    return items
  }
  around(x: number, z: number, d: number) {
    const result: Item[] = []
    if (d >= 150) return result
    const reach = 274 + Math.min(106, d * 1.89)
    for (let i = Math.floor((x - reach) / cell); i <= Math.floor((x + reach) / cell); i++) {
      for (let j = Math.floor((z - reach) / cell); j <= Math.floor((z + reach) / cell); j++) {
        const trees = this.unpack(i, j, i + '_' + j)
        if (!trees) continue
        for (const t of trees) {
          if ((t.x - x) ** 2 + (t.z - z) ** 2 < reach * reach) result.push(t)
        }
      }
    }
    return result
  }
}
