/** Check every generated stationary verge pickup against nearby directed
 * traffic corridors, including roads other than the one that placed it. */
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { Traffic, type Network } from './src/traffic'
import { specs } from './src/props'
import { clamp } from './src/geo'
import assert from 'node:assert/strict'
const network: Network = JSON.parse(gunzipSync(readFileSync('public/map/life.bin')).toString())
const traffic = new Traffic(network)
type Part = [number, number, number, number, number, number]
const index = new Map<number, Part[]>()
const key = (i: number, j: number) => i * 1e5 + j
const interval = 16
network.roads.forEach(([name, w, one, d], id) => {
  const clear = w * 0.5 - 0.32
  for (let i = 2; i < d.length; i += 2) {
    const x = d[i - 2],
      z = d[i - 1],
      dx = d[i] - x,
      dz = d[i + 1] - z
    const part: Part = [x, z, dx, dz, clear, id]
    for (
      let a = Math.floor((Math.min(x, x + dx) - clear) / interval);
      a <= Math.floor((Math.max(x, x + dx) + clear) / interval);
      a++
    )
      for (
        let b = Math.floor((Math.min(z, z + dz) - clear) / interval);
        b <= Math.floor((Math.max(z, z + dz) + clear) / interval);
        b++
      ) {
        const k = key(a, b)
        if (!index.has(k)) index.set(k, [])
        index.get(k)!.push(part)
      }
  }
})
let total = 0,
  blocked = 0,
  tiny = 0,
  small = 0
const kinds = new Map<string, number>()
let shown = 0
for (let i = 0; i < network.roads.length; i++) {
  const { objects } = traffic.street(i)
  for (const item of objects) {
    if (item.motion) continue
    total++
    if (item.s < 0.4) tiny++
    const { x: u, z: v } = item
    for (const [x, z, dx, dz, w, id] of index.get(
      key(Math.floor(u / interval), Math.floor(v / interval)),
    ) || []) {
      const t = clamp(((u - x) * dx + (v - z) * dz) / (dx * dx + dz * dz || 1), 0, 1)
      const clearance = Math.hypot(x + t * dx - u, z + t * dz - v) - w
      if (clearance >= 0) continue
      blocked++
      if (item.s < 0.4) small++
      const k = specs[item.k][0]
      kinds.set(k, (kinds.get(k) || 0) + 1)
      if (shown < 6) {
        console.log(
          'on pavement boundary',
          k,
          u.toFixed(1),
          v.toFixed(1),
          network.roads[i][0],
          network.roads[id][0],
          clearance.toFixed(2),
        )
        shown++
      }
      break
    }
  }
  traffic.cached.delete(i)
}
console.log(
  'All stationary placements',
  total,
  'of which small',
  tiny,
  'in traffic',
  blocked,
  'of which small',
  small,
  'grouped',
  Object.fromEntries(kinds),
)
assert(total > 10000)
assert.equal(blocked, 0, 'Stationary pickup on a directed traffic path')
