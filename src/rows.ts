import { finish } from './row-palette'
import { area, type Pt } from './geo'
import { makeProp, type Item } from './items'
import type { Game } from './game'
import type { PassageRow } from './passages'
import { firstKueh, pastries, dabao } from './kueh'

// Building ID, district, street, flags (overlap / trading area),
// front roof depth in decimetres, exposed walls, lower floor contours.
type RowData = [number, number, number, number, number, Elevation[], number[][]?]
type Elevation = [number, number, number] // edge, bays, named storefront
export type Streetscape = [string[], RowData[], [number, number][]]
export type RowHouse = {
  id: number
  street: string
  district: string
  trading: boolean
  match: boolean
  roof: number
  elevations: Elevation[]
  arcade: boolean
  order?: number
}
export const walkingLimit = 1.6
export const tileLevel = 0.066
export const lintel = 3.38

export function streetWall(points: Pt[], k: number, face = area(points) < 0 ? 1 : -1) {
  const a = points[k],
    b = points[(k + 1) % points.length]
  const x = (b[0] + a[0]) / 2,
    z = (b[1] + a[1]) / 2
  const w = Math.hypot(a[0] - b[0], a[1] - b[1])
  const c = (face * (b[0] - a[0])) / w,
    s = (face * (a[1] - b[1])) / w
  return { x, z, w, c, s, yaw: Math.atan2(s, c) }
}
export class RowHouses {
  readonly tint: Uint8Array
  readonly byIndex = new Map<number, RowHouse>()
  readonly lower: PassageRow[] = []
  constructor([names, rows, heights]: Streetscape, g: Game) {
    this.tint = new Uint8Array(g.sky.length)
    for (const [i, dm] of heights) if (g.sky[i] && !g.omitted.has(i)) g.sky[i][4] = dm / 10
    for (const [id, district, street, flags, roof, elevations, floor] of rows) {
      if (g.omitted.has(id) || !g.sky[id]) continue
      const entry: RowHouse = {
        id,
        district: names[district],
        street: names[street],
        trading: !!(flags & 2),
        match: !!(flags & 1),
        roof: roof / 10,
        elevations,
        arcade: !!floor,
      }
      this.byIndex.set(id, entry)
      if (floor) this.lower.push([id, Math.round(lintel * 100), 'arcade', 'five/' + id, floor])
    }
    const terraces = [...this.byIndex.values()].filter((r) => r.street === 'Koon Seng Road' && r.match)
    terraces.sort((a, b) => g.sky[a.id][0] - g.sky[b.id][0])
    const index = [0, 0]
    for (const r of terraces) r.order = index[+(g.sky[r.id][1] < -2790)]++
    // One byte per building keeps map lookups off the skyline hot path.
    for (const r of this.byIndex.values()) this.tint[r.id] = finish(r).scheme + 1
  }

  // A tiny trail on the shaded pavement. The centre of this corridor
  // stays clear when adjacent units have slightly different bearings.
  goods(g: Game) {
    const out: Item[] = []
    if (g.d > 3 || g.indoors || g.sea) return out
    g.nearby(g.x, g.z, 83, (i) => {
      const home = this.byIndex.get(i)
      if (!home?.arcade || g.taken.buildings[i]) return
      const shape = g.footprints.get(i)
      if (!shape) return
      const [k, bays] = home.elevations[0]
      const { x, z, w, yaw, c, s } = streetWall(shape, k)
      if (Math.hypot(g.x - x, g.z - z) > 39 + w / 2) return
      for (let j = 0; j < bays; j++) {
        const seed = i * 7 + j * 17
        const u = ((j + 0.5) / bays - 0.5) * w
        const add = (slot: number, offset: number, depth: number, type: number) => {
          const t = makeProp(
            'kueh/' + i + '/' + j + '/' + slot,
            type,
            x + c * offset - s * depth,
            z - s * offset - c * depth,
            yaw + (seed % 13) * 0.31,
          )
          t.table = 'b' + i
          out.push(t)
        }
        // One small parcel at the shop entrance. Roll over it at the
        // start, turn back at 72 cm. It is there in ordinary rolls too.
        if (i === 108523 && !j) add(2, u - 1.066, 1.354, dabao)
        add(0, u, 1.34, firstKueh + (seed % pastries.length))
        if (seed % 4 === 1) add(1, u - 0.91, 1.61, [2, 24, 27][seed % 3])
      }
    })
    return out
  }
}
