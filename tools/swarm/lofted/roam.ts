// node --import tsx tools/swarm/lofted/roam.ts [seeds=2] [seconds=90] [bare]
// Needs integrate.patch applied. Unlike play.ts this places the durian: it
// starts at a given size in ten districts and wanders on a seeded stick that
// backs off when it makes no headway, until it reaches 150 m. Countdown rates.
// `bare` adds a column for the skirt without the pinned relief.
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { gunzipSync } from 'node:zlib'
import { ring, type Chunk } from '../../../src/game'
import { clamp, mulberry } from '../../../src/geo'
import { world } from './play'

const w = await world(resolve('src'))
const cache = new Map<string, Chunk | undefined>()
const read = (key: string) => {
  const file = 'public/map/' + key + '.bin'
  if (!cache.has(key)) cache.set(key, existsSync(file) ? JSON.parse(gunzipSync(readFileSync(file)).toString()) : undefined)
  return cache.get(key)
}
function roam(x: number, z: number, d: number, seed: number, seconds: number, rule: boolean, relief: boolean) {
  w.Lofted.enabled = rule
  w.Lofted.relief = relief
  const g = w.setup()
  Object.assign(g, { onDeck: false, quick: true, x, z, d })
  const random = mulberry(seed),
    loaded = new Set<string>()
  let chunks: Chunk[] = []
  const stream = () => {
    chunks = []
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++) {
        const key = Math.floor(g.x / 2048) + i + '_' + (Math.floor(g.z / 2048) + j),
          c = read(key)
        if (!c) continue
        chunks.push(c)
        if (loaded.has(key)) continue
        loaded.add(key)
        g.passages.add(c.r, key)
        for (const [, , , r, i] of c.b) g.footprints.set(i, ring(r))
      }
    g.refresh(chunks)
  }
  let deep = 0,
    relieved = 0,
    drought = 0,
    last = 0
  g.pickup = (t) => {
    drought = Math.max(drought, g.elapsed - last)
    last = g.elapsed
    if ((t.k !== -1 && t.k < 0) || g.d >= w.Lofted.skyline || w.base(g) - w.crown(g, t) <= g.d * w.Lofted.skirt) return
    if (rule && relief && w.pinned(g)) relieved++
    else deep++
  }
  let target = random() * Math.PI * 2,
    until = 0,
    back = 0,
    since = 0,
    t = 0
  let px = Infinity,
    pz = Infinity,
    pd = 0,
    ox = x,
    oz = z
  const dt = 1 / 60
  for (; t < seconds && g.d < 150; t += dt) {
    if (Math.hypot(g.x - px, g.z - pz) >= Math.max(5, g.d * 0.61) || Math.abs(g.d - pd) > g.d * 0.14) {
      px = g.x
      pz = g.z
      pd = g.d
      stream()
    }
    if (t >= until) {
      target += (random() - 0.5) * 2.4
      until = t + 2 + random() * 4
    }
    if ((since += dt) >= 1.5) {
      if (Math.hypot(g.x - ox, g.z - oz) < g.d * 0.1) {
        back = 0.9
        target += Math.PI * (0.5 + random())
      }
      ox = g.x
      oz = g.z
      since = 0
    }
    const diff = Math.atan2(Math.sin(target - g.yaw), Math.cos(target - g.yaw))
    g.yaw += clamp(diff * 3.2, -1.2, 1.2) * dt
    back -= dt
    g.step(dt, back > 0 ? 0 : Math.sin(diff), back > 0 ? -1 : Math.cos(diff))
  }
  w.Lofted.enabled = w.Lofted.relief = true
  return { t, reached: g.d >= 150, deep, relieved, drought: Math.max(drought, g.elapsed - last) }
}
const places: [string, number, number][] = [
  ['Raffles Place', -560, 330], ['Shenton Way', -710, 770], ['Tiong Bahru', -2600, -60], ['Chinatown', -1370, 228],
  ['Toa Payoh', -963, -5306], ['Queenstown', -8984, -1102], ['Bedok', 8192, -4392], ['Tampines', 9872, -7664],
  ['Orchard', -2710, -2157], ['Ang Mo Kio', -593, -9476],
]
const seeds = Number(process.argv[2] ?? 2),
  seconds = Number(process.argv[3] ?? 90)
const modes: [string, boolean, boolean][] = [['old', false, true], ['new', true, true]]
if (process.argv[4] === 'bare') modes.push(['bare', true, false])
for (const [name, x, z] of places) {
  const runs = modes.map(([, rule, relief]) => {
    const all = [30, 60, 100].flatMap((d) =>
      Array.from({ length: seeds }, (_, i) => roam(x, z, d, (i + 1) * 977 + d, seconds, rule, relief)),
    )
    return {
      total: all.reduce((n, r) => n + r.t, 0),
      slow: all.filter((r) => !r.reached).length,
      deep: all.reduce((n, r) => n + r.deep, 0),
      relieved: all.reduce((n, r) => n + r.relieved, 0),
      drought: Math.max(...all.map((r) => r.drought)),
    }
  })
  console.log(
    name.padEnd(14),
    runs
      .map((r, i) => `${modes[i][0]}: ${r.total.toFixed(0)} s to 150 m over ${3 * seeds} starts, ${r.slow} short, ${r.deep} from the air${i === 1 ? ` and ${r.relieved} while pinned` : ''}, longest wait ${r.drought.toFixed(0)} s`)
      .join(' | '),
  )
}
