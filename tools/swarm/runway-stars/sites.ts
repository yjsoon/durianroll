/** Rebuild holds.json from an Overpass response. See README for the query.
 * node --import tsx tools/swarm/runway-stars/sites.ts osm.json */
import { readFileSync, writeFileSync } from 'node:fs'
import { changi, onApron } from '../../../src/changi'
import airport from '../../../src/changi.json'
import type { Hold } from '../../../src/swarm/runway-stars'

type Way = { type: string; id: number; nodes: number[]; tags?: Record<string, string>; lat: number; lon: number }
const raw = JSON.parse(readFileSync(process.argv[2], 'utf8'))
const nodes: Way[] = raw.elements
// Same transform as project() in public/map/build_changi.py.
const c = Math.cos((23 * Math.PI) / 180),
  s = Math.sin((23 * Math.PI) / 180)
const project = (lon: number, lat: number) => {
  const x = (lon - 103.856) * 111291.6 - 14893,
    z = (1.285 - lat) * 110574.6 + 8314
  return [x * c + z * s, z * c - x * s]
}
// Nearest packaged taxiway segment: distance, foot and direction.
function nearest(u: number, v: number, except?: number[][]) {
  let best = { d: Infinity, u, v, a: 0, line: [] as number[][] }
  for (const line of airport.taxi) {
    if (line === except) continue
    for (let i = 1; i < line.length; i++) {
      const [x, y] = line[i - 1],
        [p, q] = line[i]
      const l2 = (p - x) ** 2 + (q - y) ** 2
      if (!l2) continue
      const t = Math.max(0, Math.min(1, ((u - x) * (p - x) + (v - y) * (q - y)) / l2))
      const fu = x + t * (p - x),
        fv = y + t * (q - y),
        d = Math.hypot(u - fu, v - fv)
      if (d < best.d) best = { d, u: fu, v: fv, a: Math.atan2(q - y, p - x), line }
    }
  }
  return best
}
const found: Hold[] = []
for (const n of nodes) {
  if (n.tags?.aeroway !== 'holding_position') continue
  const [u, v] = project(n.lon, n.lat)
  const strip = airport.strips.findIndex((r) => Math.abs(u - r.u) < 170 && v > r.v0 - 200 && v < r.v1 + 200)
  if (strip < 0) continue
  // relief.ts levels only the airfield. A12 lies past it, under a rise that
  // already buries the taxiway, so lights there would poke out of a slope.
  const [x, z] = changi(u, v)
  const cell = (n: number, from: number) => [0, 120].map((c) => Math.floor((n - from) / 120) * 120 + from + c)
  const spread = [-48, 48]
  const columns = spread.flatMap((a) => cell(x + a, -28170)),
    rows = spread.flatMap((a) => cell(z + a, -20940))
  if (!columns.every((a) => rows.every((b) => onApron(a, b)))) {
    console.log('Off the level airfield:', n.id, u.toFixed(0), v.toFixed(0))
    continue
  }
  const foot = nearest(u, v)
  if (foot.d > 2.5) throw new Error('No packaged taxiway at node ' + n.id)
  const refs = nodes
    .filter((w) => w.tags?.aeroway === 'taxiway' && w.nodes?.includes(n.id))
    .flatMap((w) => w.tags!.ref ?? [])
  let yaw = foot.a
  if (Math.cos(yaw) * (airport.strips[strip].u - u) < 0) yaw += Math.PI
  yaw = Math.atan2(Math.sin(yaw), Math.cos(yaw))
  // Stand the sign on whichever verge misses every taxiway. Left first.
  const clear = (side: number) => {
    for (let r = 17; r <= 46; r += 2) {
      const a = foot.u - Math.sin(yaw) * r * side,
        b = foot.v + Math.cos(yaw) * r * side
      if (nearest(a, b).d < 15) return false
    }
    return true
  }
  found.push([strip, +foot.u.toFixed(1), +foot.v.toFixed(1), +yaw.toFixed(4), clear(-1) ? -1 : clear(1) ? 1 : 0, refs.find((r) => /\d/.test(r)) ?? ''])
}
// Several mapped lines can guard one exit. Keep its named position closest to
// the runway, so the plates never overlap. Unnamed neighbours need only room.
const reach = (h: Hold) => Math.abs(h[1] - airport.strips[h[0]].u)
found.sort((a, b) => +!a[5] - +!b[5] || reach(a) - reach(b))
const holds: Hold[] = []
for (const h of found) {
  const taken = holds.some((k) => {
    const gap = Math.hypot(k[1] - h[1], k[2] - h[2])
    return gap < 40 || (gap < 60 && k[5] && (!h[5] || h[5] === k[5]))
  })
  if (!taken) holds.push(h)
}
holds.sort((a, b) => a[0] - b[0] || a[2] - b[2])
const out = 'src/swarm/runway-stars/holds.json'
writeFileSync(out, '[\n' + holds.map((h) => '  ' + JSON.stringify(h)).join(',\n') + '\n]\n')
console.log(raw.osm3s.timestamp_osm_base, found.length, 'mapped,', holds.length, 'kept')
