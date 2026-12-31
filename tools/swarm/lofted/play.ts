// Headless rolls on the shipping Game and the stock replay Driver. The
// meters only read. Nothing here writes position, size, bank or inventory.
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import type { Chunk, Game as Roll } from '../../../src/game'
import type { Item } from '../../../src/items'

const read = (key: string) => JSON.parse(gunzipSync(readFileSync('public/map/' + key + '.bin')).toString())
const keys = ['-2_0', '-2_-1', '-1_0', '-1_-1', '0_0', '0_-1']

export type Options = {
  quick?: boolean // Countdown rates and route (the default) or Relaxed
  hz?: number // simulation rate
  boost?: boolean // hold Shift on the street
  rule?: boolean // false rolls the original pickup rule
  relief?: boolean // false rolls the skirt without the pinned relief
  skyline?: number // Infinity applies the skirt at every size
  skirt?: number // another depth, in diameters
  limit?: number // seconds of driver time
}

/** Load the game from `src`: the checkout, or a copy with integrate.patch applied. */
export async function world(src: string) {
  const { Game, marketSites, ring } = (await import(src + '/game.ts')) as typeof import('../../../src/game')
  const { Driver } = (await import(src + '/drive.ts')) as typeof import('../../../src/drive')
  const { Traffic } = (await import(src + '/traffic.ts')) as typeof import('../../../src/traffic')
  const { Corners } = (await import(src + '/corners.ts')) as typeof import('../../../src/corners')
  const { landmarks } = (await import(src + '/landmarks.ts')) as typeof import('../../../src/landmarks')
  const { surfaces } = (await import(src + '/contact.ts')) as typeof import('../../../src/contact')
  const rule = (await import(src + '/swarm/lofted/index.ts')) as typeof import('../../../src/swarm/lofted')
  const { Lofted, pinned } = rule
  const overview = read('overview'),
    sky = read('sky').sky,
    network = read('life'),
    junctions = read('junctions'),
    passages = read('passages'),
    corners = read('corners')
  const survey = keys.map((k) => read('streets/' + k))
  const chunks: Chunk[] = keys.map(read)
  const specials = landmarks.map((l) => ({
    k: -2, id: 'L' + l.name, x: l.x, z: l.z, yaw: 0, r: l.radius, s: l.size, name: l.name,
  }))
  /** The same world the root regression test builds for its road replays. */
  function setup() {
    const g = new Game()
    g.configure(overview, sky, [...marketSites(), ...specials])
    g.pavements.loadHeads(junctions.poles)
    g.loadOpenings(passages)
    for (const c of chunks.slice(0, 2)) {
      g.passages.add(c.r)
      for (const [, , , r, i] of c.b) g.footprints.set(i, ring(r))
    }
    keys.forEach((name, i) => g.pavements.add(name, survey[i]))
    g.corners = new Corners(corners, junctions.corners)
    g.traffic = new Traffic(network)
    g.refresh(chunks.slice(0, 2))
    return g
  }
  const base = (g: Roll) => (g as unknown as { baseHeight: number }).baseHeight
  /** Top of the modelled body: the roof of a block, the tallest part of anything else. */
  const crown = (g: Roll, t: Item) =>
    t.k === -1 && t.idx !== undefined
      ? g.sky[t.idx][4]
      : (t.lift ?? 0) + Math.max(0, ...surfaces(t, g.x, g.z, Infinity).map((h) => h.top))
  // Blocks, landmarks, loose props and the people on them. Trains, planes,
  // cabins, tossed drinks and islands keep their own height tests.
  const ordinary = (t: Item) =>
    (t.k === -1 || t.k === -2 || t.k >= 0) && !t.toss && t.motion?.flight === undefined

  /** Roll the stock winning route to the last island. */
  function roll({ quick = true, hz = 60, boost = false, rule = true, relief = true, skyline, skirt, limit = 600 }: Options = {}) {
    const stock = { ...Lofted }
    Lofted.enabled = rule
    Lofted.relief = relief
    if (skyline !== undefined) Lofted.skyline = skyline
    if (skirt !== undefined) Lofted.skirt = skirt
    const g = setup()
    const driver = new Driver(g, true, quick)
    const marks = [22, 150, 500, 1600],
      at: number[] = []
    // deep: ordinary pickups below the skyline taken from further under the
    // rind than the skirt. relieved: those taken while pinned. city: the same
    // depth at skyline scale, which this work leaves alone.
    const seen = { picks: 0, street: 0, deep: 0, firstDeep: Infinity, relieved: 0, city: 0, worst: 0, what: '', drought: 0, droughtAt: 0, aloft: 0, sands: 0 }
    const order: string[] = []
    let last = 0
    g.pickup = (t) => {
      seen.picks++
      order.push(t.id)
      if (!g.sea) {
        if (g.elapsed - last > seen.drought) {
          seen.drought = g.elapsed - last
          seen.droughtAt = g.d
        }
        last = g.elapsed
      }
      if (!ordinary(t) || g.sea) return
      const gap = base(g) - crown(g, t)
      if (g.d >= stock.skyline) {
        if (gap > g.d * stock.skirt) seen.city++
        return
      }
      seen.street++
      if (gap <= g.d * stock.skirt) return
      seen.deep++
      seen.firstDeep = Math.min(seen.firstDeep, seen.picks - 1)
      if (rule && relief && pinned(g)) return void seen.relieved++
      if (gap / g.d > seen.worst) {
        seen.worst = gap / g.d
        seen.what = `${t.name}, ${t.s.toFixed(1)} m, top ${gap.toFixed(1)} m under a ${g.d.toFixed(1)} m durian`
      }
    }
    let x = Infinity,
      z = Infinity,
      d = 0,
      indoor = true,
      n = 0
    const dt = 1 / hz
    const step = g.step
    if (boost) g.step = (t, side, forward) => step.call(g, t, side, forward, !g.indoors)
    while (!driver.done && driver.duration < limit) {
      // The root test's schedule for streaming street items.
      if (
        n++ % 2 === 0 &&
        (Math.hypot(g.x - x, g.z - z) >= Math.max(5, g.d * 0.61) || Math.abs(g.d - d) > g.d * 0.14 || indoor !== g.indoors)
      ) {
        x = g.x
        z = g.z
        d = g.d
        indoor = g.indoors
        g.refresh(chunks)
      }
      driver.tick(dt)
      if (!g.sea && g.d < stock.skyline && g.roof > g.d * stock.skirt) seen.aloft += dt
      while (g.d >= marks[at.length]) at.push(driver.duration)
      if (!seen.sands && g.taken.has('LMarina Bay Sands')) seen.sands = driver.duration
    }
    Object.assign(Lofted, stock)
    return { ...seen, won: g.won, islands: g.collectedIslands, time: driver.duration, at, jams: driver.stuck, order }
  }
  return { setup, roll, base, crown, chunks, Game, ...rule }
}
