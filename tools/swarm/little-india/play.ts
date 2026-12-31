import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { play } from '../../play-route/route'
import { Market, mount, start } from '../../../src/swarm/little-india'
import { bell, distance, limit, position, yaw } from '../../../src/swarm/little-india/market'

const folder = process.argv[2]
if (folder) mkdirSync(folder, { recursive: true })
const modes = ['clean', 'alternate', 'miss', 'large', 'straight', 'baseline']
for (const mode of modes) {
  if (process.argv[3] && mode !== process.argv[3]) continue
  for (const hz of (mode === 'clean' ? [30, 20, 60] : [30]) as (30 | 20 | 60)[]) {
    let stamps = 0
    const trip = new Market(() => stamps++)
    const [a, b, c] = trip.orders
    const big = mode === 'large',
      miss = mode === 'miss',
      alt = mode === 'alternate'
    const straight = mode === 'straight' || mode === 'baseline'
    const path = big
      ? [position(10, -9), position(52, -9)]
      : [
          a.food,
          b.food,
          c.food,
          ...(alt
            ? [position(32, -12.5), b.drop, c.drop, b.drop, a.drop, position(44, -11)]
            : [a.drop, b.drop, c.drop]),
          bell,
          ...(miss ? [position(51, -10), bell] : []),
          position(44, -11.7),
          c.food,
          b.food,
          a.food,
        ]
    let i = 0,
      wait = 0,
      returning = false,
      frame = () => {}
    const events: string[] = []
    const snaps = new Set([1, ...Array.from({ length: 12 }, (_, i) => 2 * (i + 1) * hz)])
    let last = ''
    const run = await play({
      hz,
      start: big ? { ...position(53, -9), d: 20, yaw: yaw + Math.PI, pitch: -0.1 } : start,
      seconds: straight ? 10 : big ? 10 : alt || miss ? 60 : 36,
      enter({ game, view, map }) {
        if (mode === 'baseline') return
        game.tekka = trip
        map.dirty = true
        frame = mount(view, trip)
        frame()
      },
      controls({ game: g, time, dt }) {
        if (straight) return { forward: 1 }
        if (time < wait) return {}
        const goal = path[i]
        if (!goal) return {}
        if (distance(g, goal) < (big ? 4 : 0.47)) {
          i++
          if (goal === bell) {
            if (miss && !wait) wait = time + limit + 1
            else returning = true
          }
          return {}
        }
        const rotation = (returning ? yaw + Math.PI : yaw) - g.yaw
        const turn = big ? 0 : Math.min(1, Math.max(-1, rotation / (2 * dt)))
        const direction = Math.atan2(goal.x - g.x, g.z - goal.z) - g.yaw - turn * 2 * dt
        return { forward: Math.cos(direction), side: Math.sin(direction), boost: true, turn }
      },
      capture(ctx) {
        frame()
        const state = mode === 'baseline' ? '' : trip.guide(ctx.game).text
        if (state !== last) {
          events.push(`${ctx.time.toFixed(2)} ${state}`)
          last = state
          snaps.add(ctx.frame)
        }
        return !!folder && hz === 30 && snaps.has(ctx.frame)
      },
      png: ({ frame }, image) => writeFileSync(`${folder}/${mode}-${frame}.png`, image),
      done: () => !straight && (big ? i === path.length : !!trip.finish),
    })
    if (folder) writeFileSync(`${folder}/${mode}-${hz}.json`, JSON.stringify(run))
    const end = run.trace.at(-1)!
    console.log({
      mode,
      hz,
      events,
      finish: trip.finish,
      i,
      seconds: run.seconds,
      d: end.d,
      count: end.count,
      load: run.loadMs,
      bytes: run.mapBytes,
      update: run.updateMs,
      view: run.viewMs,
      raster: run.rasterMs,
      scene: run.trace[0].scene,
      stalls: run.stalls.slice(0, 2),
    })
    assert.equal(new Set(run.pickups.map((p) => p.id)).size, run.pickups.length)
    for (const p of run.pickups) assert(p.d >= p.span * 4)
    if (straight) continue
    if (big) {
      assert.equal(i, path.length)
      assert.equal(
        run.pickups.filter((p) => p.id.endsWith('/stall') && p.id.startsWith('little-india/')).length,
        3,
      )
      continue
    }
    assert.equal(run.stalls.length, 0)
    assert.equal(trip.served, 3)
    assert.deepEqual(
      trip.orders
        .slice()
        .sort((x, y) => x.servedAt - y.servedAt)
        .map((o) => o.name),
      alt ? ['Bandung', 'Sugarcane', 'Curry puff'] : ['Curry puff', 'Bandung', 'Sugarcane'],
    )
    assert.equal(stamps, 1)
    assert.equal(trip.closed, 3)
    assert(trip.finish > 0 && trip.finish <= limit)
    assert.equal(
      events.some((e) => e.includes('Time’s up')),
      miss,
    )
  }
}
