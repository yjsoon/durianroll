/** Dense trees by major roads. Coordinates are integer metres in 256 m
 * cells. Decode only the neighbourhood in view and reuse the same objects
 * for obstacle response, collection, bending, and display. */
import { makeProp, type Item } from './items'
import { clamp } from './geo'

export type Greenery = Record<string, number[]>
const cell = 256
export class Groves {
  private ready = new Map<string, Item[]>()
  constructor(private raw: Greenery) {}
  private unpack(i: number, j: number, key: string) {
    const cached = this.ready.get(key)
    if (cached) return cached
    const data = this.raw[key]
    if (!data) return
    const items: Item[] = []
    for (let k = 0; k < data.length; k += 5) {
      const x = i * cell + data[k],
        z = j * cell + data[k + 1]
      const h = data[k + 2],
        kind = data[k + 4]
      const t = makeProp(
        'grove/' + x + '/' + z,
        kind === 6 ? 17 : 18,
        x,
        z,
        ((x * 17 + z * 7) % 131) * 0.154,
        h,
      )
      t.crown = [clamp(data[k + 3] * 0.1, 1.2, Math.min(7.4, h * 0.61)), kind]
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
