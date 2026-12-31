// Chooses which surveyed linkway bays the game raises, from the map files
// already in the repository, and packs them as straight runs.
// Deterministic: same files in, same bytes out.
//
//   node --import tsx tools/swarm/city-gaps/build.ts            write bays.json and report
//   node --import tsx tools/swarm/city-gaps/build.ts --check    compare with the committed file
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import type { Chunk, Overview } from '../../../src/game'
import { PolyIndex, segDist, type Pt } from '../../../src/geo'
import { bays, pitch, type Bay } from './derive'
import type { SurveyData } from '../../../src/survey'

export const file = 'src/swarm/city-gaps/bays.json'
// A bay is left out where `sparse` or more lamps, trees, signs and bus
// stops already stand within `reach` metres: the best-furnished seventh.
export const reach = 45
export const sparse = 16

const read = <T>(name: string): T | undefined =>
  existsSync(`public/map/${name}.bin`)
    ? JSON.parse(gunzipSync(readFileSync(`public/map/${name}.bin`)).toString())
    : undefined
const pairs = (line: number[]): Pt[] => Array.from({ length: line.length >> 1 }, (_, i) => [line[2 * i], line[2 * i + 1]])
const index = JSON.parse(readFileSync('public/map/streets/index.json', 'utf8')) as string[] | { chunks: string[] }
export const keys = (Array.isArray(index) ? index : index.chunks).slice().sort()

type Line = { a: Pt; b: Pt; r: number }
class Lines {
  private cells = new Map<number, Line[]>()
  add(line: number[], r: number) {
    const p = pairs(line)
    for (let i = 1; i < p.length || (i === 1 && p.length === 1); i++) {
      const a = p[i - 1],
        b = p[Math.min(i, p.length - 1)]
      const pad = r + 2
      for (let u = Math.floor((Math.min(a[0], b[0]) - pad) / 32); u <= Math.floor((Math.max(a[0], b[0]) + pad) / 32); u++)
        for (let v = Math.floor((Math.min(a[1], b[1]) - pad) / 32); v <= Math.floor((Math.max(a[1], b[1]) + pad) / 32); v++) {
          const k = u * 100003 + v
          if (!this.cells.has(k)) this.cells.set(k, [])
          this.cells.get(k)!.push({ a, b, r })
        }
    }
  }
  hit(x: number, z: number, margin = 0) {
    for (const { a, b, r } of this.cells.get(Math.floor(x / 32) * 100003 + Math.floor(z / 32)) ?? [])
      if (segDist(x, z, a, b) < r + margin) return true
    return false
  }
}
class Points {
  private cells = new Map<number, number[]>()
  add(x: number, z: number) {
    const k = Math.floor(x / 64) * 100003 + Math.floor(z / 64)
    if (!this.cells.has(k)) this.cells.set(k, [])
    this.cells.get(k)!.push(x, z)
  }
  count(x: number, z: number, r: number) {
    let n = 0
    for (let u = Math.floor((x - r) / 64); u <= Math.floor((x + r) / 64); u++)
      for (let v = Math.floor((z - r) / 64); v <= Math.floor((z + r) / 64); v++) {
        const p = this.cells.get(u * 100003 + v)
        if (p) for (let i = 0; i < p.length; i += 2) if (Math.hypot(p[i] - x, p[i + 1] - z) <= r) n++
      }
    return n
  }
}
type Land = { solid: PolyIndex<{ poly: Pt[]; holes?: Pt[][] }>; lines: Lines; posts: Points; supply: Points; link: number[][] }
const lands = new Map<string, Land | null>()
const overview = read<Overview>('overview')!
const sea = new PolyIndex(overview.water.map((p) => ({ poly: pairs(p) })), 256)
function land(key: string) {
  if (lands.has(key)) return lands.get(key)!
  const street = read<SurveyData>(`streets/${key}`),
    tile = read<Chunk>(key)
  let made: Land | null = null
  if (street || tile) {
    const polygons: { poly: Pt[]; holes?: Pt[][] }[] = []
    const lines = new Lines(),
      posts = new Points(),
      supply = new Points()
    for (const [p, ...holes] of street?.rd ?? []) polygons.push({ poly: pairs(p), holes: holes.map(pairs) })
    for (const p of street?.shelter ?? []) if (p.length >= 6) polygons.push({ poly: pairs(p) })
    for (const [, , , p] of tile?.b ?? []) polygons.push({ poly: pairs(p) })
    for (const [width, , p] of tile?.r ?? []) lines.add(p, width / 2 + 0.11)
    for (const p of street?.cross ?? []) lines.add(p, 1.7)
    for (const p of street?.kerb ?? []) lines.add(p, 0.15)
    for (const p of street?.rail ?? []) lines.add(p, 0.3)
    for (const [x, z] of street?.bollard ?? []) posts.add(x, z)
    for (const rows of [tile?.l ?? [], tile?.t ?? [], tile?.sign ?? []])
      for (const [x, z] of rows) {
        posts.add(x, z)
        supply.add(x, z)
      }
    for (const [x, z] of street?.bus ?? []) supply.add(x, z)
    made = { solid: new PolyIndex(polygons), lines, posts, supply, link: street?.link ?? [] }
  }
  lands.set(key, made)
  // Keep a few tiles around a row of work, not the island.
  if (lands.size > 24) lands.delete(lands.keys().next().value!)
  return made
}
export const links = (key: string) => land(key)?.link ?? []
const around = (x: number, z: number, pad: number) => {
  const found = new Set<string>()
  for (const dx of [-pad, pad]) for (const dz of [-pad, pad]) found.add(Math.floor((x + dx) / 2048) + '_' + Math.floor((z + dz) / 2048))
  return [...found].map(land).filter((l): l is Land => !!l)
}

// The roof and both posts, sampled over the footprint the game collides with.
export function clear(b: { x: number; z: number; yaw: number }) {
  const c = Math.cos(b.yaw),
    s = Math.sin(b.yaw)
  const near = around(b.x, b.z, 6)
  for (const f of [-2.3, -1.15, 0, 1.15, 2.3])
    for (const side of [-1, 0, 1]) {
      const x = b.x + c * f + s * side,
        z = b.z - s * f + c * side
      if (sea.has(x, z)) return false
      for (const l of near) if (l.solid.has(x, z) || l.lines.hit(x, z, 0.35) || l.posts.count(x, z, 1.3)) return false
    }
  return true
}
export const supplyAt = (b: { x: number; z: number }) => around(b.x, b.z, reach).reduce((n, l) => n + l.supply.count(b.x, b.z, reach), 0)

export function choose() {
  const packs: Record<string, string> = {}
  const tally = { tiles: 0, rings: 0, metres: 0, bays: 0, blocked: 0, supplied: 0, lone: 0, chosen: 0, runs: 0, bytes: 0 }
  const byTile: Record<string, number> = {}
  for (const key of keys) {
    const link = land(key)?.link
    if (!link?.length) continue
    const [i, j] = key.split('_').map(Number)
    const bytes: number[] = []
    let run: Bay[] = [],
      n = 0
    // A lone bay is a stub, not a walkway: keep rows of two or more. The
    // pack rounds the start and bearing, so test the bays the game will
    // actually stand, and break the row at any that no longer fits.
    const close = () => {
      while (run.length >= 2) {
        const [b] = run
        const x = Math.round((b.x - i * 2048) * 10),
          z = Math.round((b.z - j * 2048) * 10)
        const turn = Math.round((((b.yaw + 2 * Math.PI) % (2 * Math.PI)) / (2 * Math.PI)) * 2048) % 2048
        const yaw = (turn / 2048) * 2 * Math.PI
        let fit = 0
        while (
          fit < Math.min(run.length, 33) &&
          clear({ x: i * 2048 + x / 10 + Math.cos(yaw) * pitch * fit, z: j * 2048 + z / 10 - Math.sin(yaw) * pitch * fit, yaw })
        )
          fit++
        if (fit >= 2) {
          const last = turn | ((fit - 2) << 11)
          bytes.push(x & 255, x >> 8, z & 255, z >> 8, last & 255, last >> 8)
          tally.runs++
          n += fit
        } else tally.lone += Math.max(1, fit)
        run = run.slice(Math.max(1, fit))
      }
      tally.lone += run.length
      run = []
    }
    for (const b of bays(link)) {
      if (Math.floor(b.x / 2048) !== i || Math.floor(b.z / 2048) !== j || !clear(b)) tally.blocked++
      else if (supplyAt(b) >= sparse) tally.supplied++
      else {
        const last = run.at(-1)
        if (last && (last.ring !== b.ring || last.edge !== b.edge || last.n + 1 !== b.n)) close()
        run.push(b)
      }
    }
    close()
    tally.tiles++
    tally.rings += link.length
    tally.bays += bays(link).length
    tally.chosen += n
    tally.bytes += bytes.length
    if (n) {
      packs[key] = Buffer.from(bytes).toString('base64')
      byTile[key] = n
    }
  }
  tally.metres = Math.round(tally.chosen * pitch)
  return { packs, tally, byTile }
}

if (process.argv[1]?.endsWith('build.ts')) {
  const { packs, tally, byTile } = choose()
  const text = JSON.stringify(packs, null, 0).replace(/","/g, '",\n"') + '\n'
  if (process.argv.includes('--check')) {
    if (readFileSync(file, 'utf8') !== text) throw new Error(file + ' is stale; rerun build.ts')
  } else writeFileSync(file, text)
  console.log(JSON.stringify(tally))
  console.log(Object.entries(byTile).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, n]) => k + ':' + n).join(' '))
}
