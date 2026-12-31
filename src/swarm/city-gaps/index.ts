import { makeProp, type Item } from '../../items'
import runs from './bays.json'

// LTA's surveyed covered linkways are painted on the pavement but had no
// roof. bays.json lists straight rows of 4.8 m bays on those outlines. Each
// bay is the game's existing covered walkway at its usual size, offered
// from 63 m, where the pavement's own furniture ends, to 240 m. A durian
// that size always takes a bay: it is never a wall on a footpath.
const kind = 38
export const pitch = 4.8
export const from = 63
const cell = 128
const tile = 2048
const packed: Record<string, string> = runs

export type Bay = { id: string; x: number; z: number; yaw: number }
/**
 * Six bytes a run: x and z of the first bay in decimetres from the tile
 * corner, then a word holding the bearing in 2,048ths of a turn and the bay
 * count less two. The stored integers name each bay, so every browser
 * agrees on the IDs.
 */
export function unpack(key: string): Bay[] {
  const code = packed[key]
  if (!code) return []
  const [i, j] = key.split('_').map(Number)
  const bytes = atob(code)
  const word = (at: number) => bytes.charCodeAt(at) | (bytes.charCodeAt(at + 1) << 8)
  const out: Bay[] = []
  for (let at = 0; at + 6 <= bytes.length; at += 6) {
    const u = word(at),
      v = word(at + 2),
      last = word(at + 4)
    const yaw = ((last & 2047) / 2048) * 2 * Math.PI
    for (let n = 0; n < (last >> 11) + 2; n++)
      out.push({
        id: `city-gaps/${key}/${u}.${v}/${n}`,
        x: i * tile + u / 10 + Math.cos(yaw) * pitch * n,
        z: j * tile + v / 10 - Math.sin(yaw) * pitch * n,
        yaw,
      })
  }
  return out
}
export const tiles = () => Object.keys(packed)
export const linkBay = (t: Item) => t.k === kind && t.id.startsWith('city-gaps/')

// Tiles decode when the durian's reach first touches them and are dropped
// once it is more than two tiles away.
export class CityGaps {
  /** Tests switch this off to measure the unpatched lists. Nothing in the game does. */
  static enabled = true
  private open = new Map<string, Map<number, Item[]>>()
  get size() {
    let n = 0
    for (const cells of this.open.values()) for (const items of cells.values()) n += items.length
    return n
  }
  private cells(key: string) {
    let cells = this.open.get(key)
    if (cells) return cells
    this.open.set(key, (cells = new Map()))
    for (const b of unpack(key)) {
      const id = Math.floor(b.x / cell) * 65536 + Math.floor(b.z / cell)
      let items = cells.get(id)
      if (!items) cells.set(id, (items = []))
      items.push(makeProp(b.id, kind, b.x, b.z, b.yaw))
    }
    return cells
  }
  // A bay under 2% of the diameter is no longer drawn or offered.
  around(x: number, z: number, d: number, into: Item[] = []) {
    if (!CityGaps.enabled || d < from || pitch < 0.02 * d) {
      this.open.clear()
      return into
    }
    const r = Math.min(d * 5 + 40, 420)
    const u = Math.floor(x / tile),
      v = Math.floor(z / tile)
    for (const key of this.open.keys()) {
      const [i, j] = key.split('_').map(Number)
      if (Math.abs(i - u) > 2 || Math.abs(j - v) > 2) this.open.delete(key)
    }
    for (let ti = Math.floor((x - r) / tile); ti <= Math.floor((x + r) / tile); ti++)
      for (let tj = Math.floor((z - r) / tile); tj <= Math.floor((z + r) / tile); tj++) {
        const key = ti + '_' + tj
        if (!packed[key]) continue
        const cells = this.cells(key)
        for (let i = Math.floor((x - r) / cell); i <= Math.floor((x + r) / cell); i++)
          for (let j = Math.floor((z - r) / cell); j <= Math.floor((z + r) / cell); j++)
            for (const it of cells.get(i * 65536 + j) ?? [])
              if (Math.abs(it.x - x) < r && Math.abs(it.z - z) < r) into.push(it)
      }
    return into
  }
}
