// Real-play path survey. A seeded walker follows the mapped streets and
// footpaths with the stick, the way a player keeps to a lane. Where held
// input stops making headway it tries a sidestep past the obstruction, then
// the escape inputs from survey.ts. A stall that no input leaves is a lock.
//
//   node --import tsx tools/swarm/street-stalls/follow.ts <out.json> [key=value ...]
//     at=x,z       centre in game metres (default Seng Poh Road)
//     spread=350   stay on paths within this distance
//     width=4.5    prefer paths at most this wide
//     d=0.6 seed=1 seconds=120 hz=30
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { gunzipSync } from 'node:zlib'
import { play, type Controls, type Frame } from '../../play-route/route'
import type { Chunk } from '../../../src/game'
import { start } from '../../../src/market'
import { escapes, escapeSeconds, freed, mulberry, touches, wading, type Stall } from './survey'

type Edge = { id: string; name: string; width: number; line: number[]; a: string; b: string; length: number }
export type PathStall = Stall & {
  edge: string
  name: string
  width: number
  // Distance of the durian's centre from the path's centreline.
  offset: number
  // A second attempt with a sidestep got past the same spot.
  passed?: boolean
}

const read = (key: string) => JSON.parse(gunzipSync(readFileSync('public/map/' + key + '.bin')).toString())
const node = (x: number, z: number) => Math.round(x * 2) + ',' + Math.round(z * 2)

export function graph(x: number, z: number, spread: number) {
  const edges: Edge[] = [],
    at = new Map<string, Edge[]>()
  const overview = read('overview')
  const keys = new Set<string>()
  for (const dx of [-spread, 0, spread])
    for (const dz of [-spread, 0, spread])
      keys.add(Math.floor((x + dx) / 2048) + '_' + Math.floor((z + dz) / 2048))
  for (const key of keys) {
    if (!overview.chunks.includes(key)) continue
    const chunk: Chunk = read(key)
    chunk.r.forEach(([width, name, line], i) => {
      let length = 0,
        inside = true
      for (let j = 0; j < line.length; j += 2) {
        if (j) length += Math.hypot(line[j] - line[j - 2], line[j + 1] - line[j - 1])
        if (Math.hypot(line[j] - x, line[j + 1] - z) > spread) inside = false
      }
      if (!inside || length < 1) return
      const edge = {
        id: key + '/' + i,
        name,
        width,
        line,
        length,
        a: node(line[0], line[1]),
        b: node(line.at(-2)!, line.at(-1)!),
      }
      edges.push(edge)
      for (const n of [edge.a, edge.b]) at.set(n, [...(at.get(n) ?? []), edge])
    })
  }
  return { edges, at }
}

// Closest point on a polyline, as metres along it, and the point a given
// distance further on.
function project(line: number[], x: number, z: number) {
  let best = Infinity,
    along = 0,
    run = 0
  for (let i = 2; i < line.length; i += 2) {
    const ax = line[i] - line[i - 2],
      az = line[i + 1] - line[i - 1]
    const len = Math.hypot(ax, az) || 1e-9
    const t = Math.min(1, Math.max(0, ((x - line[i - 2]) * ax + (z - line[i - 1]) * az) / (len * len)))
    const d = Math.hypot(x - line[i - 2] - ax * t, z - line[i - 1] - az * t)
    if (d < best) {
      best = d
      along = run + t * len
    }
    run += len
  }
  return { along, offset: best }
}
function point(line: number[], along: number) {
  for (let i = 2; i < line.length; i += 2) {
    const ax = line[i] - line[i - 2],
      az = line[i + 1] - line[i - 1]
    const len = Math.hypot(ax, az)
    if (along <= len || i === line.length - 2) {
      const t = len ? Math.min(1, along / len) : 0
      return { x: line[i - 2] + ax * t, z: line[i - 1] + az * t, ux: ax / (len || 1), uz: az / (len || 1) }
    }
    along -= len
  }
  throw new Error('Empty path')
}
const reversed = (line: number[]) => {
  const out: number[] = []
  for (let i = line.length - 2; i >= 0; i -= 2) out.push(line[i], line[i + 1])
  return out
}

export function follower(
  seed: number,
  net: ReturnType<typeof graph>,
  first: Edge,
  width: number,
  stalls: PathStall[],
  log?: { edges: number; metres: number },
) {
  const random = mulberry(seed)
  const seen = new Set<string>(),
    blocked = new Set<string>()
  let edge = first,
    line = first.line,
    goal = first.b,
    anchor = { x: NaN, z: NaN, t: 0 },
    current: PathStall | undefined,
    phase = -1,
    phaseEnd = 0,
    // After a stall, retry the same spot once, offset to one side.
    retry: { stall: PathStall; side: number; until: number } | undefined,
    rest = 0
  function next(from: string) {
    seen.add(edge.id)
    if (log) {
      log.edges++
      log.metres += edge.length
    }
    const options = (net.at.get(from) ?? []).filter((e) => e !== edge && !blocked.has(e.id))
    const fresh = options.filter((e) => !seen.has(e.id) && e.width <= width)
    const pool = fresh.length ? fresh : options.length ? options : [edge]
    const pick = pool[Math.floor(random() * pool.length)]
    line = pick.a === from ? pick.line : reversed(pick.line)
    goal = pick.a === from ? pick.b : pick.a
    edge = pick
  }
  function turnBack() {
    blocked.add(edge.id)
    line = reversed(line)
    goal = goal === edge.a ? edge.b : edge.a
  }
  return ({ game, time }: Frame): Controls => {
    const frameTouches = touches()
    if (Number.isNaN(anchor.x)) anchor = { x: game.x, z: game.z, t: time }
    const c = Math.cos(game.yaw),
      s = Math.sin(game.yaw)
    // World direction to stick axes, the inverse of the mapping in Game.step.
    const stick = (ax: number, az: number, extra: Controls = {}): Controls => {
      const len = (Math.hypot(ax, az) || 1) * 1.000001
      return { side: (ax * c + az * s) / len, forward: (ax * s - az * c) / len, ...extra }
    }
    if (current) {
      if (time >= phaseEnd) {
        const moved = Math.hypot(game.x - current.x, game.z - current.z)
        if (phase >= 0) current.escape[escapes[phase][0]] = +moved.toFixed(3)
        if (moved >= freed || ++phase === escapes.length) {
          if (moved >= freed) current.freedBy = escapes[phase][0]
          else current.lock = true
          const stall = current
          current = undefined
          anchor = { x: game.x, z: game.z, t: time + 0.3 }
          rest = time + 0.3
          if (retry && Math.hypot(stall.x - retry.stall.x, stall.z - retry.stall.z) < 3) {
            // Stopped twice at one spot: treat the path as shut and leave it.
            retry.stall.passed = false
            stalls.splice(stalls.indexOf(stall), 1)
            retry = undefined
            turnBack()
          } else {
            const hit = stall.touches[0]
            const p = point(line, project(line, stall.x, stall.z).along)
            const lateral = hit ? hit.nx * -p.uz + hit.nz * p.ux : random() - 0.5
            retry = { stall, side: lateral >= 0 ? 1 : -1, until: time + 12 }
          }
          return {}
        }
        phaseEnd = time + escapeSeconds
      }
      return escapes[phase][1]
    }
    if (time < rest) return {}
    const here = project(line, game.x, game.z)
    const total = project(line, line.at(-2)!, line.at(-1)!).along
    if (retry && (time > retry.until || here.along > project(line, retry.stall.x, retry.stall.z).along + 3)) {
      if (time <= retry.until) retry.stall.passed = true
      retry = undefined
    }
    if (total - here.along < 1 + game.d * 0.5) {
      next(goal)
      anchor = { x: game.x, z: game.z, t: time }
    }
    const look = Math.max(1.5, game.d * 1.5)
    const p = point(line, Math.min(total, project(line, game.x, game.z).along + look))
    const shift = retry ? retry.side * Math.min(edge.width * 0.5 - game.d * 0.25, game.d * 0.6 + 0.3) : 0
    const ax = p.x - p.uz * shift - game.x,
      az = p.z + p.ux * shift - game.z
    if (Math.hypot(game.x - anchor.x, game.z - anchor.z) >= 0.2) anchor = { x: game.x, z: game.z, t: time }
    else if (time - anchor.t >= 1) {
      current = {
        time,
        x: game.x,
        z: game.z,
        d: game.d,
        yaw: game.yaw,
        roof: game.roof,
        aim: [ax / (Math.hypot(ax, az) || 1), az / (Math.hypot(ax, az) || 1)],
        touches: frameTouches,
        escape: {},
        lock: false,
        edge: edge.id,
        name: edge.name,
        width: edge.width,
        offset: +here.offset.toFixed(2),
      }
      stalls.push(current)
      phase = 0
      phaseEnd = time + escapeSeconds
      return escapes[0][1]
    }
    // Bring the camera round to the direction of travel, as a drag would.
    let swing = Math.atan2(ax, -az) - game.yaw
    swing -= Math.round(swing / (2 * Math.PI)) * 2 * Math.PI
    return stick(ax, az, { turn: Math.max(-1, Math.min(1, swing * 1.2)) })
  }
}

if (process.argv[1]?.endsWith('follow.ts')) {
  const [out, ...rest] = process.argv.slice(2)
  const arg = Object.fromEntries(rest.map((a) => a.split('=') as [string, string]))
  const [cx, cz] = (arg.at ?? start.x + ',' + start.z).split(',').map(Number)
  const spread = +(arg.spread ?? 350),
    width = +(arg.width ?? 4.5),
    d = +(arg.d ?? 0.6),
    seed = +(arg.seed ?? 1),
    seconds = +(arg.seconds ?? 120),
    hz = +(arg.hz ?? 30) as 20 | 30 | 60
  const net = graph(cx, cz, spread)
  const narrow = net.edges.filter((e) => e.width <= width)
  const first = narrow[Math.floor(mulberry(seed * 7919 + 13)() * narrow.length)]
  const stalls: PathStall[] = []
  const log = { edges: 0, metres: 0 }
  const drive = follower(seed, net, first, width, stalls, log)
  let waded = 0
  const run = await play({
    start: {
      x: first.line[0],
      z: first.line[1],
      yaw: Math.atan2(first.line[2] - first.line[0], -(first.line[3] - first.line[1])),
      d,
    },
    hz,
    seconds,
    controls: (frame) => {
      waded = wading(frame.game)
      return drive(frame)
    },
  })
  const end = run.trace.at(-1)!
  const record = {
    seed,
    d,
    hz,
    seconds: run.seconds,
    start: { x: first.line[0], z: first.line[1], name: first.name, edge: first.id },
    end: { x: end.x, z: end.z, d: end.d },
    path: +log.metres.toFixed(1),
    edges: log.edges,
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
      road: first.name,
      path: record.path,
      edges: log.edges,
      endD: +end.d.toFixed(2),
      stalls: stalls.length,
      shut: stalls.filter((s) => s.passed === false).length,
      locks: stalls.filter((s) => s.lock).length,
      waded: +waded.toFixed(2),
    }),
  )
}
