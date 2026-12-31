import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { FootpathFinds, type Crumbs } from '../../../src/crumbs'
import { turns } from '../../../src/drive'
import { canTake, type Chunk, type Overview } from '../../../src/game'
import { along, box, lineLength, PolyIndex, segDist, type Pt } from '../../../src/geo'
import { addFixtures, type Grounds } from '../../../src/grounds'
import groundsKeys from '../../../src/grounds.json'
import type { Item } from '../../../src/items'
import { region } from '../../../src/regions'
import { opening } from '../../../src/stock'
import type { SurveyData } from '../../../src/survey'
import { Traffic, type Network } from '../../../src/traffic'

// The market-to-Outram strip; no candidate is inferred from a road shoulder.
const inside = (x: number, z: number) => x >= -2700 && x <= -1730 && z >= -120 && z <= 530
const intersects = (p: Pt[], pad = 0) => {
  const { x0, z0, x1, z1 } = box(p)
  return x1 + pad >= -2700 && x0 - pad <= -1730 && z1 + pad >= -120 && z0 - pad <= 530
}
const keys = ['-2_-1', '-2_0', '-1_-1', '-1_0']
const read = <T>(name: string): T => JSON.parse(gunzipSync(readFileSync(`public/map/${name}.bin`)).toString())
const pairs = (line: number[]): Pt[] => Array.from({ length: line.length / 2 }, (_, i) => [line[2 * i], line[2 * i + 1]])
const route: Pt[] = turns.map(({ x, z }) => [x, z])
const localItem = (it: Item) => !it.indoor && !it.motion && intersects([[it.x, it.z]], 20)
const stock = opening().filter(localItem)
const roads: { a: Pt; b: Pt; r: number }[] = []
const polygons: { poly: Pt[]; holes?: Pt[][] }[] = []
const foot: { key: string; index: number; line: Pt[] }[] = []
const crumbs = new FootpathFinds()

function segments(line: number[], r: number) {
  const p = pairs(line)
  for (let i = 1; i < p.length; i++) roads.push({ a: p[i - 1], b: p[i], r })
}

for (const key of keys) {
  const street = read<SurveyData>(`streets/${key}`)
  const tile = read<Chunk>(key)
  const pack = read<Record<string, Crumbs>>(`crumbs/${region(key)}`)[key]
  if (pack) crumbs.add(key, pack)
  for (const [index, p] of street.foot.entries()) {
    const line = pairs(p)
    if (intersects(line)) foot.push({ key, index, line })
  }
  for (const [p, ...holes] of street.rd) polygons.push({ poly: pairs(p), holes: holes.map(pairs) })
  for (const p of street.shelter) polygons.push({ poly: pairs(p) })
  for (const [, , , p] of tile.b) polygons.push({ poly: pairs(p) })
  for (const [width, , p] of tile.r) segments(p, width / 2 + 0.11)
  for (const p of street.rail) segments(p, 0.3)
  for (const p of street.kerb) segments(p, 0.15)
  // Keep both the crossings and scripted driving corridor free.
  for (const p of street.cross) segments(p, 1.7)
  for (const [x, z] of street.bollard) roads.push({ a: [x, z], b: [x, z], r: 0.3 })
  for (const rows of [tile.l, tile.sign ?? [], tile.t]) {
    for (const [x, z] of rows) roads.push({ a: [x, z], b: [x, z], r: 0.5 })
  }
  if (groundsKeys.includes(key))
    addFixtures(key, read<Grounds>(`grounds/${key}`), (x, z, make) => {
      if (intersects([[x, z]], 20)) stock.push(...make().filter(localItem))
    })
}
const traffic = new Traffic(read<Network>('life'))
// Traffic's scheduling width describes a corridor, not painted asphalt.
// Use it to find roadside furniture, not to erase surveyed pavements.
for (const [i, [, , , line]] of traffic.data.roads.entries()) {
  if (!intersects(pairs(line), 20)) continue
  stock.push(...traffic.street(i).objects.filter(localItem))
}
const visits = traffic.visits.filter(({ x, z }) => intersects([[x, z]], 20))
for (const { items } of visits) stock.push(...items.filter(localItem))
const overview = read<Overview>('overview')
for (const p of overview.water) polygons.push({ poly: pairs(p) })
for (let i = 1; i < route.length; i++) roads.push({ a: route[i - 1], b: route[i], r: 10 })
const solid = new PolyIndex(polygons)
const lanes = new Map<string, typeof roads>()
for (const road of roads) {
  const { a, b, r } = road
  for (let x = Math.floor((Math.min(a[0], b[0]) - r - 1) / 16); x <= Math.floor((Math.max(a[0], b[0]) + r + 1) / 16); x++) {
    for (let z = Math.floor((Math.min(a[1], b[1]) - r - 1) / 16); z <= Math.floor((Math.max(a[1], b[1]) + r + 1) / 16); z++) {
      const key = `${x}_${z}`
      if (!lanes.has(key)) lanes.set(key, [])
      lanes.get(key)!.push(road)
    }
  }
}

export function clear(x: number, z: number) {
  const margin = 0.5
  if (!inside(x, z) || solid.has(x, z)) return false
  const nearby = new Set([[-1, -1], [-1, 1], [1, -1], [1, 1]].flatMap(([dx, dz]) => solid.near(x + dx * margin, z + dz * margin)))
  for (const { poly, holes = [] } of nearby) {
    for (const ring of [poly, ...holes])
      if (ring.some((a, i) => segDist(x, z, a, ring[(i + 1) % ring.length]) < margin)) return false
  }
  if (lanes.get(`${Math.floor(x / 16)}_${Math.floor(z / 16)}`)?.some(({ a, b, r }) => segDist(x, z, a, b) < r + margin))
    return false
  return !stock.some((it) => Math.hypot(x - it.x, z - it.z) < Math.max(it.r, 0.7) + margin)
}

type Sample = ReturnType<typeof along>[number]
export type Gap = { key: string; index: number; samples: Sample[]; metres: number }

// A desert is a continuous stretch of eligible footway with no starter-size
// pickup within two metres. Mask unsafe stretches rather than bridging them.
export function gaps(extra: readonly Item[] = []) {
  const runs: Gap[] = []
  for (const { key, index, line } of foot) {
    if (lineLength(line) < 6) continue
    let run: Sample[] = []
    const finish = () => {
      if (run.length) runs.push({ key, index, samples: run, metres: run.length - 1 })
      run = []
    }
    for (const p of along(line, 1)) {
      if (!inside(p.x, p.z)) { finish(); continue }
      const nearby = [...stock, ...crumbs.around(p.x, p.z, 0.6), ...extra]
      if (!clear(p.x, p.z) || nearby.some((it) => canTake(0.6, it.s) && Math.hypot(p.x - it.x, p.z - it.z) <= 2)) finish()
      else run.push(p)
    }
    finish()
  }
  return runs.sort((a, b) => b.metres - a.metres)
}

// Fill all seven gaps of at least six metres, leaving shorter ordinary gaps alone.
export const targetGaps = () => gaps().filter((gap) => gap.metres >= 6)
