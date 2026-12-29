import sites from './arrivals.json'
import { makeProp, type Item } from './items'
import { patrol } from './motion'

// A takeaway or picnic near each destination. The start position, the food,
// the walkway and the camera approach share a pre-tested strip of dry land.
// These are permanent collectibles with stable IDs, even after a round trip.
export function arrival(x: number, z: number) {
  const row = sites.find(([u, v]) => u === x && v === z)
  return row ? { x: row[2], z: row[3], yaw: row[4] } : undefined
}
export function outings() {
  return sites.map(([, , x, z, yaw, kind, foot], i) => {
    const items: Item[] = [],
      id = 'visit' + i + '/'
    const c = Math.cos(yaw),
      s = Math.sin(yaw)
    const pt = (u: number, v: number) => ({ x: x + s * u + c * v, z: z - c * u + s * v })
    const put = (k: number, u: number, v: number, a: number) => {
      const q = pt(u, v)
      items.push(makeProp(id + items.length, k, q.x, q.z, yaw + a))
    }
    const hawker = kind === 2
    const treat = [24, 27, 2, 4][i % 4]
    put(treat, 1.42, 0.16, -0.5)
    put(1, 1.88, -0.06, 0.22)
    put(3, 2.28, -0.13, 0.35)
    put(hawker || i % 2 === 0 ? 2 : 27, 3.91, 0.19, 0.2)
    put([26, 5, 4, 24][i % 4], 4.24, 0.04, 0.18)
    put(37, 4.51, -0.13, -0.39)
    if (hawker) {
      put(29, 4.83, 0.32, -0.37)
      put(11, 6.14, 0.15, -0.71)
    } else if (foot) put(13, 6.86, 0.38, 1.65)
    if (foot || hawker)
      items.push(
        patrol(id + 'customer', pt(-1, -0.56), pt(7.3, -0.48), [0, 3, 4, 5][i % 4], 0.92, 6.6, false),
      )
    const clear = (it: Item) => {
      if (it.motion || Math.abs(it.x - x) > 11 || Math.abs(it.z - z) > 11) return true
      const u = s * (it.x - x) - c * (it.z - z),
        v = c * (it.x - x) + s * (it.z - z)
      return u < -1.8 - it.r || u > 7.5 + it.r || Math.abs(v) > 1.1 + it.r
    }
    return { x, z, items, clear }
  })
}
