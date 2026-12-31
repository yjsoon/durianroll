// Real-play stall survey. A seeded wanderer holds the stick like a player,
// and every stall is followed by the escape inputs a player would try.
// A stall the eight escape directions cannot leave is a movement lock.
//
//   node --import tsx tools/swarm/street-stalls/survey.ts <out.json> [key=value ...]
//     at=x,z      centre of the starts in game metres (default Seng Poh Road)
//     spread=350  starts are road midpoints within this distance of the centre
//     d=0.6       starting diameter in metres
//     seed=1      wander seed and start choice
//     seconds=90  simulated play per run
//     hz=30
//     hall=1      start upstairs in Tiong Bahru Market
//     windfall=0  bank this fraction of the diameter at each cornered stall
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { gunzipSync } from 'node:zlib'
import { play, type Controls, type Frame } from '../../play-route/route'
import { Game, type Chunk, type Item } from '../../../src/game'
import type { Contact } from '../../../src/contact'
import { heading, start } from '../../../src/market'

export type Touch = {
  id: string
  k: number
  s: number
  distance: number
  nx: number
  nz: number
  top: number
}
export type Stall = {
  time: number
  x: number
  z: number
  d: number
  yaw: number
  roof: number
  // Unit direction of the held input in world axes.
  aim: [number, number]
  touches: Touch[]
  // Net displacement from the stall point after each escape input.
  escape: Record<string, number>
  freedBy?: string
  lock: boolean
  // Metres of windfall growth taken on at this spot before the escapes.
  swollen?: number
}

// Seeded so a rerun plays the same inputs.
export function mulberry(seed: number) {
  return () => {
    let t = (seed += 0x6d2b79f5)
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// Log the solid contacts of the latest frame without touching the game:
// the resolver is the single place every wall and prop passes through.
const live: Touch[] = []
type Resolver = (this: Game, t: Item, hit: Contact, pier?: boolean) => void
const proto = Game.prototype as unknown as { resolve: Resolver }
const resolve = proto.resolve
proto.resolve = function (t, hit, pier) {
  if (hit.distance < this.visual * 0.49 * 1.02 && this.baseHeight + this.visual > (hit.bottom || 0))
    live.push({ id: t.id, k: t.k, s: t.s, distance: hit.distance, nx: hit.nx, nz: hit.nz, top: hit.top })
  return resolve.call(this, t, hit, pier)
}
// The contacts since the last call, one per surface.
export function touches() {
  const seen = new Map<string, Touch>()
  for (const t of live.splice(0)) seen.set(t.id + '/' + t.nx.toFixed(1) + '/' + t.nz.toFixed(1), t)
  return [...seen.values()]
}

// Seconds spent wading, once integrate.patch is applied. Zero on the base.
export const wading = (game: Game) => (game as unknown as { squeeze?: { waded: number } }).squeeze?.waded ?? 0

export const escapes: [string, Controls][] = [
  ['back', { forward: -1 }],
  ['left', { side: -1 }],
  ['right', { side: 1 }],
  ['back-left', { forward: -1, side: -1 }],
  ['back-right', { forward: -1, side: 1 }],
  ['forward-left', { forward: 1, side: -1 }],
  ['forward-right', { forward: 1, side: 1 }],
  ['boost-back', { forward: -1, boost: true }],
]
export const escapeSeconds = 1.2
export const freed = 0.6

// The driver. Wander until held input makes no headway for a second, then
// work through the escapes from wherever the last one left the durian.
// With `windfall`, a stall against two or more surfaces banks that fraction
// of the diameter as growth, as a burst of pickups would, and the durian
// swells there for `swellSeconds` before the escapes. This is how the
// pockets lock, so it shows quickly whether a tight spot can hold on.
export const swellSeconds = 4
export function wanderer(seed: number, stalls: Stall[], windfall = 0) {
  const random = mulberry(seed)
  let turn = 0,
    until = 0,
    anchor = { x: NaN, z: NaN, t: 0 },
    current: Stall | undefined,
    phase = 0,
    phaseEnd = 0,
    spin = 0
  return ({ game, time }: Frame): Controls => {
    const frameTouches = touches()
    if (Number.isNaN(anchor.x)) anchor = { x: game.x, z: game.z, t: time }
    if (current) {
      if (phase < 0) {
        if (time < phaseEnd) return { forward: 1 }
        current.swollen = +(game.d - current.d).toFixed(3)
        Object.assign(current, { x: game.x, z: game.z, d: game.d, roof: game.roof, touches: frameTouches })
        phase = 0
        phaseEnd = time + escapeSeconds
        return escapes[0][1]
      }
      if (time >= phaseEnd) {
        const moved = Math.hypot(game.x - current.x, game.z - current.z)
        current.escape[escapes[phase][0]] = +moved.toFixed(3)
        if (moved >= freed || ++phase === escapes.length) {
          if (moved >= freed) current.freedBy = escapes[phase][0]
          else current.lock = true
          current = undefined
          // Turn away before the next leg, as a player would.
          spin = time + 0.35 + random() * 0.7
          turn = random() < 0.5 ? -1 : 1
          until = spin + 2 + random() * 4
          anchor = { x: game.x, z: game.z, t: spin }
          return { turn }
        }
        phaseEnd = time + escapeSeconds
      }
      return escapes[phase][1]
    }
    if (time < spin) return { turn }
    if (time >= until) {
      turn = random() < 0.45 ? 0 : (random() - 0.5) * 0.5
      until = time + 1.5 + random() * 4
    }
    if (Math.hypot(game.x - anchor.x, game.z - anchor.z) >= 0.2) anchor = { x: game.x, z: game.z, t: time }
    else if (time - anchor.t >= 1) {
      current = {
        time,
        x: game.x,
        z: game.z,
        d: game.d,
        yaw: game.yaw,
        roof: game.roof,
        aim: [Math.sin(game.yaw), -Math.cos(game.yaw)],
        touches: frameTouches,
        escape: {},
        lock: false,
      }
      stalls.push(current)
      const swell = windfall > 0 && frameTouches.length > 1
      if (swell) game.bank += windfall * game.d
      phase = swell ? -1 : 0
      phaseEnd = time + (swell ? swellSeconds : escapeSeconds)
      return swell ? { forward: 1 } : escapes[0][1]
    }
    return { forward: 1, turn }
  }
}

const read = (key: string) => JSON.parse(gunzipSync(readFileSync('public/map/' + key + '.bin')).toString())
// Road midpoints near a centre, facing along the road.
export function roadStarts(x: number, z: number, spread: number) {
  const out: { x: number; z: number; yaw: number; name: string }[] = []
  const keys = new Set<string>()
  for (const dx of [-spread, 0, spread])
    for (const dz of [-spread, 0, spread])
      keys.add(Math.floor((x + dx) / 2048) + '_' + Math.floor((z + dz) / 2048))
  const overview = read('overview')
  for (const key of keys) {
    if (!overview.chunks.includes(key)) continue
    const chunk: Chunk = read(key)
    for (const [, name, p] of chunk.r)
      for (let i = 2; i < p.length; i += 2) {
        const u = (p[i - 2] + p[i]) / 2,
          v = (p[i - 1] + p[i + 1]) / 2
        if (Math.hypot(u - x, v - z) > spread) continue
        // Yaw is clockwise from north, and north is negative z.
        out.push({ x: u, z: v, yaw: Math.atan2(p[i] - p[i - 2], -(p[i + 1] - p[i - 1])), name })
      }
  }
  return out
}

if (process.argv[1]?.endsWith('survey.ts')) {
  const [out, ...rest] = process.argv.slice(2)
  const arg = Object.fromEntries(rest.map((a) => a.split('=') as [string, string]))
  const [cx, cz] = (arg.at ?? start.x + ',' + start.z).split(',').map(Number)
  const spread = +(arg.spread ?? 350),
    d = +(arg.d ?? 0.6),
    seed = +(arg.seed ?? 1),
    seconds = +(arg.seconds ?? 90),
    hz = +(arg.hz ?? 30) as 20 | 30 | 60
  const starts = roadStarts(cx, cz, spread)
  // hall=1 starts between the tables upstairs in the market instead.
  const pick = arg.hall
    ? { x: start.x, z: start.z, yaw: heading + seed, name: 'Tiong Bahru Market', hall: true }
    : starts[Math.floor(mulberry(seed * 7919 + 13)() * starts.length)]
  const stalls: Stall[] = []
  const drive = wanderer(seed, stalls, +(arg.windfall ?? 0))
  let waded = 0
  const run = await play({
    start: { ...pick, d },
    hz,
    seconds,
    controls: (frame) => {
      waded = wading(frame.game)
      return drive(frame)
    },
  })
  const end = run.trace.at(-1)!
  const path = run.trace.reduce(
    (sum, p, i, a) => sum + (i ? Math.hypot(p.x - a[i - 1].x, p.z - a[i - 1].z) : 0),
    0,
  )
  const record = {
    seed,
    d,
    hz,
    seconds: run.seconds,
    start: pick,
    end: { x: end.x, z: end.z, d: end.d },
    path: +path.toFixed(1),
    pickups: run.pickups.length,
    waded: +waded.toFixed(2),
    updateMs: run.updateMs,
    stalls,
  }
  if (out) {
    mkdirSync(dirname(out), { recursive: true })
    writeFileSync(out, JSON.stringify(record))
  }
  console.log(
    JSON.stringify({
      seed,
      d,
      road: pick.name,
      path: record.path,
      endD: +end.d.toFixed(2),
      stalls: stalls.length,
      locks: stalls.filter((s) => s.lock).length,
      waded: +waded.toFixed(2),
      updateMs: run.updateMs,
    }),
  )
}
