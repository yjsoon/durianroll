// Headless street laps on the shipping Game and the stock replay Driver.
// The meters only observe: they read the bank on either side of a pickup
// and every pace the roll is given. Nothing here writes position, size,
// bank, speed or inventory.
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { Game, marketSites, ring, growth, trials, type Chunk, type Item } from '../../../src/game'
import { Driver } from '../../../src/drive'
import { Traffic, type Network } from '../../../src/traffic'
import { Corners } from '../../../src/corners'
import { landmarks } from '../../../src/landmarks'
import { fillFraction } from '../../../src/estate'
import { mulberry, clamp } from '../../../src/geo'
import { Traction } from '../../../src/traction'
import type { Fresh } from '../../../src/swarm/fresh-momentum/surge'

const read = (key: string) => JSON.parse(gunzipSync(readFileSync('public/map/' + key + '.bin')).toString())
const overview = read('overview'),
  sky = read('sky').sky,
  network: Network = read('life'),
  junctions = read('junctions'),
  passages = read('passages'),
  corners = read('corners')
const routeKeys = ['-2_0', '-2_-1', '-1_0', '-1_-1', '0_0', '0_-1']
const survey = routeKeys.map((s) => read('streets/' + s))
const chunks: Chunk[] = routeKeys.map(read)

/** The same world the root regression test builds for its road replays. */
export function setup() {
  const g = new Game()
  const specials = landmarks.map((l) => ({
    k: -2, id: 'L' + l.name, x: l.x, z: l.z, yaw: 0, r: l.radius, s: l.size, name: l.name,
  }))
  g.configure(overview, sky, [...marketSites(), ...specials])
  g.pavements.loadHeads(junctions.poles)
  g.loadOpenings(passages)
  for (const c of chunks.slice(0, 2)) {
    g.passages.add(c.r)
    for (const [, , , r, i] of c.b) g.footprints.set(i, ring(r))
  }
  routeKeys.forEach((name, i) => g.pavements.add(name, survey[i]))
  g.corners = new Corners(corners, junctions.corners)
  g.traffic = new Traffic(network)
  g.refresh(chunks.slice(0, 2))
  return g
}

type Hooked = Game & { fresh?: Fresh }
/** True once integrate.patch is applied: Game asks an attached surge for its pace. */
export const patched = (() => {
  const g = new Game() as Hooked
  let asked = false
  g.fresh = { pace: () => ((asked = true), 1), spill() {}, impact() {} } as unknown as Fresh
  g.step(1 / 60, 0, 1)
  return asked
})()

export type Pace = {
  top: number // fastest street pace handed out
  kick: number // largest pace gain over stock at one step
  extra: number // street seconds of pace added
  base: number // street seconds of stock pace
  inside: number // seconds any pace differed in the market: must be 0
}
/** Record every pace the roll is given, beside the stock pace at the real meter. */
export function gauge(g: Hooked, fresh: Fresh | undefined, emulate: boolean) {
  const load = g.traction
  const stock = load.pace.bind(load)
  const seen: Pace = { top: 0, kick: 0, extra: 0, base: 0, inside: 0 }
  let dt = 0,
    busy = false
  const note = (pace: number, plain: number) => {
    if (g.sea) return
    if (g.indoors || g.d < 1.65) {
      if (pace !== plain) seen.inside += dt
      return
    }
    seen.top = Math.max(seen.top, pace)
    seen.kick = Math.max(seen.kick, pace / plain - 1)
    seen.base += plain * dt
    seen.extra += (pace - plain) * dt
  }
  const step = g.step
  g.step = function (t, side, forward, boost) {
    dt = t
    return step.call(this, t, side, forward, boost)
  }
  if (fresh && !emulate) {
    g.fresh = fresh
    const lent = fresh.pace.bind(fresh)
    fresh.pace = (game, t, boost, force) => {
      const plain = stock(game.indoors, game.sea, boost, force)
      const pace = lent(game, t, boost, force)
      note(pace, plain)
      return pace
    }
    return seen
  }
  // Without the patch, or to cross-check it, reach the same three places
  // from outside: the pace read, a solid impact and the bank cap in `take`.
  load.pace = (inside, sea, boost, force) => {
    const plain = stock(inside, sea, boost, force)
    if (busy) return plain
    busy = true
    const pace = fresh ? fresh.pace(g, dt, boost, force) : plain
    busy = false
    note(pace, plain)
    return pace
  }
  if (fresh) {
    const impact = load.impact.bind(load)
    load.impact = (power) => {
      impact(power)
      fresh.impact(power)
    }
  }
  return seen
}

export type Pick = {
  t: number // elapsed seconds
  d: number // diameter when taken
  s: number // span of the item
  add: number // growth the pickup offered, metres
  lost: number // metres the bank cap threw away
}
export type Options = {
  quick?: boolean // Countdown/Quick rates (the default fresh URL) or Relaxed
  hz?: number // simulation rate
  seed?: number // 0 = stock driver; otherwise add thumb wobble and lift-offs
  boost?: boolean // hold Shift on the street
  full?: boolean // push the stick all the way, as a keyboard does
  trial?: number // run a time trial instead
  fresh?: Fresh // the surge under test
  emulate?: boolean // attach it from outside even when the patch is applied
  limit?: number // seconds of driver time
}
export type Lap = ReturnType<typeof lap>

/** One input-only lap from the market spawn to the Marina Bay Sands pickup. */
export function lap(o: Options = {}) {
  const { quick = true, hz = 60, seed = 0, boost = false, limit = 400, fresh } = o
  const g = setup() as Hooked
  if (o.trial !== undefined) g.trial = trials[o.trial]
  const driver = new Driver(g, false, quick)
  const pace = gauge(g, fresh, o.emulate ?? !patched)
  const outside = fresh && g.fresh !== fresh
  const picks: Pick[] = [],
    sizes: number[] = [],
    clocks: number[] = []
  // Observe each pickup. `take` leaves d unchanged above 1.65 m, so the
  // offer can be recomputed with the same arithmetic it uses.
  const take = g.take
  let before = 0
  g.take = function (t: Item) {
    before = this.bank
    take.call(this, t)
  }
  let sands = 0
  g.pickup = (t) => {
    if (t.id === 'LMarina Bay Sands') sands = g.elapsed
    if (g.sea || t.k === -3 || g.d < 1.65) return
    const add = growth(g.d, t.s) * fillFraction(t.k) * (g.fast ? 1 : 0.815)
    const cap = g.d * (g.d < 22 ? 0.63 : 0.26)
    const lost = before + add - cap
    if (outside) fresh.spill(g, t, add, lost)
    picks.push({ t: g.elapsed, d: g.d, s: t.s, add, lost: Math.max(0, lost) })
  }
  // A seeded player never edits state. It shifts the stock driver's inputs:
  // thumbs wobble and the stick is released for a moment now and then.
  const random = mulberry(seed || 1)
  const phase = random() * 7,
    sway = seed ? 0.1 + 0.25 * random() : 0,
    lift = seed ? 4 + 5 * random() : Infinity
  if (seed || boost || o.full) {
    const step = g.step
    g.step = function (dt, side, forward, held) {
      if (this.indoors || this.sea || this.showcase > 0 || !this.moving)
        return step.call(this, dt, side, forward, held)
      const t = this.streetTime
      const off = seed && t % lift < 0.45 ? 0 : 1
      side = clamp(side + sway * Math.sin(phase + t * 1.9), -1, 1)
      const reach = o.full ? Math.hypot(side, forward) || 1 : 1
      return step.call(this, dt, (side * off) / reach, (forward * off) / reach, held || boost)
    }
  }
  // Every frame of pose, size, bank, clocks and score goes into a digest.
  // `early` closes when the durian first measures 22 m.
  const all = createHash('sha256'),
    early = createHash('sha256')
  const frame = new Float64Array(9)
  let nextX = Infinity,
    nextZ = Infinity,
    lastD = 0,
    indoor = true,
    exit = 0,
    distance = 0,
    street = 0,
    low = 0,
    empty = 0,
    dry = 0,
    at22 = 0,
    at1360 = 0,
    surged = 0
  const dt = 1 / hz
  for (let n = 0; n < hz * limit && !driver.done && !g.result; n++) {
    if (
      Math.hypot(g.x - nextX, g.z - nextZ) >= Math.max(5, g.d * 0.61) ||
      Math.abs(g.d - lastD) > g.d * 0.14 ||
      indoor !== g.indoors
    ) {
      nextX = g.x
      nextZ = g.z
      lastD = g.d
      indoor = g.indoors
      g.refresh(chunks)
    }
    const { x, z } = g
    driver.tick(dt)
    frame.set([g.x, g.z, g.yaw, g.d, g.bank, g.elapsed, g.streetTime, g.points, g.count])
    all.update(frame)
    if (!at22) early.update(frame)
    if (!g.indoors && !exit) exit = g.elapsed
    if (g.d >= 22 && !at22) at22 = g.elapsed
    if (g.d >= 1360 && !at1360) at1360 = g.elapsed
    if (fresh?.surge && (g.indoors || g.d < 22 || g.trial)) surged++
    if (!g.indoors && g.showcase <= 0 && g.d >= 1.65 && g.moving && !g.taken.has('LMarina Bay Sands')) {
      street += dt
      distance += Math.hypot(g.x - x, g.z - z)
      if (g.traction.momentum < 0.999) low += dt
      if (g.bank <= 0) g.d < 22 ? (empty += dt) : (dry += dt)
    }
    if (n % hz === 0) {
      sizes.push(g.d)
      clocks.push(g.elapsed, g.streetTime)
    }
  }
  return {
    game: g,
    picks,
    sizes,
    clocks,
    pace,
    digest: all.digest('hex'),
    early: early.digest('hex'),
    exit,
    sands,
    result: g.result,
    d: g.d,
    count: g.count,
    points: g.points,
    elapsed: g.elapsed,
    distance,
    street,
    low, // seconds on the street below a full momentum meter
    empty, // seconds with an empty bank below 22 m
    dry, // seconds with an empty bank from 22 m
    at22,
    at1360,
    surged, // frames holding a surge where none may exist
    stuck: driver.stuck,
    surges: fresh?.count ?? 0,
  }
}

/** The fastest pace the stock game can hand out on the street. */
export const envelope = (boost: boolean) => {
  const full = new Traction()
  full.momentum = 1
  return full.pace(false, false, boost, 1)
}

/** Offered and discarded growth, in metres, for pickups in a size band. */
export function ledger(picks: Pick[], from = 1.65, to = Infinity) {
  let offered = 0,
    lost = 0,
    n = 0,
    capped = 0
  for (const p of picks) {
    if (p.d < from || p.d >= to) continue
    n++
    offered += p.add
    lost += p.lost
    if (p.lost > 0) capped++
  }
  return { n, offered, lost, share: offered ? lost / offered : 0, capped }
}
