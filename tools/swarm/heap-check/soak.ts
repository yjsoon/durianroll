/** One long run per process, so caches and RSS start cold.
 *   node --import tsx tools/swarm/heap-check/soak.ts <out.json> travel [laps] [stops] [frames]
 *   node --import tsx tools/swarm/heap-check/soak.ts <out.json> roll [seconds] [orbit|win]
 *   node --import tsx tools/swarm/heap-check/soak.ts <out.json> menus [visits]
 *   node --import tsx tools/swarm/heap-check/soak.ts <out.json> trip <id> [seconds]
 * The real entry point, HUD travel, autosave and storage run under LinkeDOM.
 * Rendering is counted, not rasterised. See README.md for what that covers. */
import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import * as T from 'three'
import { boot } from './rig'
import { collect, Containers, instances as count, Ledger, traceOrigins } from './census'
import { spots } from '../../../src/game'
import { Driver } from '../../../src/drive'

const [out, scenario = 'travel', a = '', b = '', c = ''] = process.argv.slice(2)
assert(out, 'usage: node --import tsx soak.ts <out.json> <scenario>')
const origin = traceOrigins()
const rig = await boot(scenario === 'trip' ? '?trip=' + a : '?pace=free')
const { game, map, view, hud, step, key, store, data, document } = rig
const ledger = new Ledger()
ledger.origin = origin
rig.live.drawn = ledger.draw
const census = new Containers()
const rows: Record<string, unknown>[] = []
async function sample(extra: Record<string, unknown>, containers = true) {
  await collect()
  const m = process.memoryUsage()
  if (containers && !rig.standalone) census.sample({ hud, view, map, game })
  const save = data.get('sgMarketSave')
  const parts: Record<string, number> = {}
  if (save) for (const [k, v] of Object.entries(JSON.parse(save))) parts[k] = JSON.stringify(v).length
  const row = {
    ...extra,
    heap: m.heapUsed,
    arrayBuffers: m.arrayBuffers,
    rss: m.rss,
    geometries: count(T.BufferGeometry),
    materials: count(T.Material),
    textures: count(T.Texture),
    objects: count(T.Object3D),
    ...(rig.standalone
      ? {}
      : {
          chunks: map.chunks.size,
          surveys: map.survey.loaded.size,
          names: game.names.size,
          poses: map.actors.groups.size,
          strokes: game.trail.strokes.length,
          picked: game.count,
          d: +game.d.toFixed(2),
        }),
    save: save?.length ?? 0,
    saveParts: parts,
    stored: store.used(),
    written: store.written,
    writes: store.writes,
    nodes: document.querySelectorAll('*').length,
    // Attached or not. A detached card that something still references shows here.
    elements: count(rig.window.HTMLElement),
    held: ledger.held(),
    lost: ledger.totals(),
  }
  rows.push(row)
  const { saveParts, held, lost, ...brief } = row
  console.log(JSON.stringify({ ...brief, held: held.geometry, lost: lost.geometry + lost.material + lost.texture }))
}

if (scenario === 'travel') {
  const laps = +(a || 8),
    stops = +(b || 8),
    frames = +(c || 60)
  // Spread over the island so every hop evicts and reloads street tiles.
  const order = [1, 9, 6, 13, 7, 3, 19, 11, 16, 22, 2, 14, 8, 20, 5, 12, 17, 23, 10, 21, 4, 15, 18, 24, 25, 0]
  const circuit = order.slice(0, stops).map((i) => spots[i])
  for (let lap = 0; lap <= laps; lap++) {
    for (const [, x, z] of circuit) {
      await hud.jump(x, z)
      key('keydown', 'KeyW')
      await step(frames)
      key('keyup', 'KeyW')
    }
    await sample({ lap, jumps: (lap + 1) * circuit.length })
  }
} else if (scenario === 'roll') {
  const seconds = +(a || 400),
    win = b === 'win'
  const driver = new Driver(game, true, false)
  // Offshore, circle instead of winning: the same Free Play stays alive.
  rig.live.pilot = (g, dt) => {
    if (g.sea && !win) {
      g.yaw += 0.9 * dt
      g.step(dt, 0, Math.floor(g.elapsed / 30) % 2 ? -0.5 : 0.5)
    } else driver.tick(dt)
  }
  let peak = 0
  for (let t = 20; t <= seconds && !game.result; t += 20) {
    for (let i = 0; i < 20 && !game.result; i++) {
      await step(30)
      peak = Math.max(peak, data.get('sgMarketSave')?.length ?? 0)
    }
    await sample({ t, sea: game.sea, peakSave: peak, result: game.result || undefined }, t % 100 === 0)
  }
} else if (scenario === 'menus') {
  const visits = +(a || 30)
  key('keydown', 'KeyW')
  await step(90)
  key('keyup', 'KeyW')
  for (let n = 0; n <= visits; n++) {
    for (const panel of ['pause', 'map', 'book', 'food', 'transit', 'rail', 'towers', 'challenge']) {
      hud.show(panel)
      await step(3)
      hud.close()
      await step(2)
    }
    if (n % 5 === 0) await sample({ visit: n })
  }
} else if (scenario === 'trip') {
  // Roll forward and turn for the whole stay. Reaching the goal is not the
  // point: the scene, its actors and its effects run for a long time.
  const seconds = +(b || 240)
  for (let t = 20; t <= seconds; t += 20) {
    for (let i = 0; i < 20; i++) {
      const turn = i % 5 === 4 ? (Math.floor(t / 20) % 2 ? 'KeyA' : 'KeyD') : 'KeyW'
      key('keydown', turn)
      if (i % 2) key('keydown', 'ShiftLeft')
      await step(30)
      key('keyup', turn)
      key('keyup', 'ShiftLeft')
    }
    await sample({ t }, false)
  }
} else assert.fail('unknown scenario ' + scenario)

const growing = census.growing().slice(0, 40)
const leaks = ledger.leaks().slice(0, 40)
console.log('--- containers still growing in the second half')
for (const g of growing) console.log(g.path, g.sizes.join(' '))
console.log('--- drawn, then collected without dispose')
for (const l of leaks) console.log(l.kind, l.n, l.bytes, l.label)
const keys = Object.fromEntries([...data].map(([k, v]) => [k, v.length]))
writeFileSync(out, JSON.stringify({ scenario, args: [a, b, c], node: process.version, rows, growing, leaks, keys }, null, 1))
process.exit(0)
