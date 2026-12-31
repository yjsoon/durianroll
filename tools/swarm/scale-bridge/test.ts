// node --import tsx tools/swarm/scale-bridge/test.ts [out] [--quick]
//
// Apply integrate.patch first. Rolls the ordinary winning route with the
// bridges on and with ScaleBridge.enabled = false, which restores the
// original hard switches, and compares what each one drew frame by frame.
import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { mkdirSync, readFileSync, writeFileSync, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { gunzipSync } from 'node:zlib'
import { createCanvas, loadImage } from '@napi-rs/canvas'
import type { Game } from '../../../src/game'
import {
  ScaleBridge,
  canopyBand,
  hills,
  landfall,
  poolSize,
  settleBand,
  share,
  veil,
  veilBand,
} from '../../../src/swarm/scale-bridge'

const args = process.argv.slice(2)
const quick = args.includes('--quick')
const out = args.find((a) => !a.startsWith('--')) ?? mkdtempSync(join(tmpdir(), 'durian-scale-'))
const here = 'tools/swarm/scale-bridge/'
mkdirSync(out, { recursive: true })

// 1. The three curves. Each matches the original at both ends of its band
// and never moves far for a small change of diameter.
{
  for (let d = 0.6; d <= 1150; d *= 1.003)
    assert.equal(
      hills(d),
      Math.max(0.00001, Math.min(1, Math.max(0, (d - 150) / 125))),
      'original relief ramp',
    )
  assert.equal(hills(1600), 0.00001)
  assert.equal(hills(settleBand[1]), 0.00001)
  assert.equal(veil(veilBand[0]), 0)
  assert.equal(veil(veilBand[1]), 1)
  assert.equal(share(false, canopyBand[0]), 1)
  assert.equal(share(true, canopyBand[0]), 0)
  assert.equal(share(false, canopyBand[1]), 0)
  assert.equal(share(true, canopyBand[1]), 1)
  let step = 0
  for (let d = 30; d < 1700; d *= 1.003) {
    const e = d * 1.003
    step = Math.max(step, Math.abs(hills(e) - hills(d)), Math.abs(veil(e) - veil(d)))
    // Combined crown area of both sets stays level through the handover.
    assert(Math.abs(share(true, d) ** 2 + share(false, d) ** 2 - 1) < 1e-12)
    assert(hills(d) > 0 && hills(d) <= 1)
  }
  assert(step < 0.02, 'a 0.3% change of diameter moves a curve by ' + step)
}

// 2. The landfall clock, on its own.
{
  type Tide = Pick<Game, 'sea' | 'won' | 'streetTime' | 'collectedIslands' | 'visual'>
  const at = (g: Partial<Tide>) =>
    ({ sea: false, won: false, streetTime: 0, collectedIslands: 0, visual: 1599, ...g }) as Game
  const b = new ScaleBridge()
  b.tick(at({ streetTime: 10 }))
  assert.equal(b.shore, 0)
  b.tick(at({ sea: true, streetTime: 10.05, visual: 1600 }))
  assert.equal(b.shore, 0, 'the first frame offshore still shows the land view')
  assert(!b.offshore(at({ sea: true })))
  b.tick(at({ sea: true, streetTime: 10.05 + landfall / 2, visual: 1600 }))
  assert(Math.abs(b.shore - 0.5) < 1e-9)
  const paused = b.shore
  for (let i = 0; i < 50; i++) b.tick(at({ sea: true, streetTime: 10.05 + landfall / 2, visual: 1600 }))
  assert.equal(b.shore, paused, 'a paused street clock holds the handover')
  assert.equal(b.mist(100, 300), 200)
  b.tick(at({ sea: true, streetTime: 10.05 + landfall, visual: 1600 }))
  assert.equal(b.shore, 1)
  assert(b.offshore(at({ sea: true })))
  // Collecting an island during the handover completes it.
  const c = new ScaleBridge()
  c.tick(at({ streetTime: 4 }))
  c.tick(at({ sea: true, streetTime: 4.05 }))
  c.tick(at({ sea: true, streetTime: 4.3, collectedIslands: 1 }))
  assert.equal(c.shore, 1)
  // A reload that starts offshore, a jump in size and a stale land frame
  // all begin in the settled chart.
  const r = new ScaleBridge()
  r.tick(at({ sea: true, streetTime: 99, visual: 2400 }))
  assert.equal(r.shore, 1)
  const j = new ScaleBridge()
  j.tick(at({ visual: 1500, streetTime: 1 }))
  j.tick(at({ sea: true, visual: 2000, streetTime: 1.01 }))
  assert.equal(j.shore, 1)
  const s = new ScaleBridge()
  s.tick(at({ streetTime: 1 }))
  s.tick(at({ sea: true, streetTime: 30 }))
  assert.equal(s.shore, 1)
  // Switched off, every hook answers as the original code did.
  ScaleBridge.enabled = false
  const o = new ScaleBridge()
  o.tick(at({ streetTime: 10 }))
  o.tick(at({ sea: true, streetTime: 10.05 }))
  assert.equal(o.shore, 1)
  assert.equal(o.mist(100, 300), 300)
  assert.equal(o.sunk(undefined, 200), false)
  ScaleBridge.enabled = true
}
console.log('curves and landfall clock: ok')

// 2b. The handover pool holds every coarse clump the indexed batch could
// draw at the top of the band, wherever the durian is. Counted on a 64 m
// grid with whole cells, so the real windows are no fuller than this.
{
  const { canopy } = JSON.parse(gunzipSync(readFileSync('public/map/canopy.bin')).toString()) as {
    canopy: number[][]
  }
  const reach = Math.max(1010, canopyBand[1] * 10.5),
    cell = 64,
    ox = -29000,
    oz = -22000,
    w = Math.ceil(59000 / cell),
    h = Math.ceil(40000 / cell)
  const sum = new Int32Array((w + 1) * (h + 1))
  for (const [x, z] of canopy) {
    const i = Math.floor((x - ox) / cell),
      j = Math.floor((z - oz) / cell)
    assert(i >= 0 && j >= 0 && i < w && j < h, 'clump outside the survey rectangle')
    sum[(j + 1) * (w + 1) + i + 1]++
  }
  for (let j = 1; j <= h; j++)
    for (let i = 1; i <= w; i++)
      sum[j * (w + 1) + i] +=
        sum[(j - 1) * (w + 1) + i] + sum[j * (w + 1) + i - 1] - sum[(j - 1) * (w + 1) + i - 1]
  const r = Math.ceil(reach / cell)
  let fullest = 0
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const a = Math.max(0, i - r),
        b = Math.min(w, i + r + 1),
        p = Math.max(0, j - r),
        q = Math.min(h, j + r + 1)
      fullest = Math.max(
        fullest,
        sum[q * (w + 1) + b] - sum[p * (w + 1) + b] - sum[q * (w + 1) + a] + sum[p * (w + 1) + a],
      )
    }
  assert(fullest <= poolSize, `a window can hold ${fullest} coarse clumps`)
  console.log(`handover pool: fullest window on the island holds ${fullest} of ${poolSize} clumps`)
}

const exec = promisify(execFile)
async function run(script: string, ...rest: string[]) {
  await exec(process.execPath, ['--import', 'tsx', here + script, ...rest], {
    encoding: 'utf8',
    maxBuffer: 1 << 26,
  })
  // Children write structured reports to disk so a closed stdout pipe
  // cannot mask a successful render.
}

// 3. Twenty trips through each band: one batch at a time, buffers released.
const fixture = join(out, 'fixture.json')
await run('fixture.ts', fixture)
console.log('lifetime fixture:', JSON.parse(readFileSync(fixture, 'utf8')))

// 4. Real play. Frame numbers are 20 Hz frames of the winning route.
const frames = {
  atlas: [1058, 1059, 1120, 1180],
  canopy: [1861, 1862, 1890, 1924],
  strait: [2457, 2458, 2470, 2488],
}
type Row = Record<string, number>
type Run = {
  frames: number
  won: boolean
  islands: number
  pickups: number
  physics: Record<string, string>
  updateMs: number[]
  bridgeMs: number[]
  peakBytes: number
  bareSeen: number
  evidence: number
  handover: Record<string, number>
  errors: string[]
  errorCount: number
  rows: Row[]
}
async function roll(hz: number, on: boolean) {
  const dir = `${out}/${on ? 'on' : 'off'}-${hz}`
  const shots = hz === 20 ? ['--shots=' + Object.values(frames).flat().join(',')] : []
  await run('play.ts', dir, String(hz), ...(on ? [] : ['--off']), ...shots)
  return JSON.parse(readFileSync(dir + '/run.json', 'utf8')) as Run
}
const peak = (rows: Row[], pick: (now: Row, before: Row) => number, lo = 0, hi = Infinity) => {
  let best = { value: 0, frame: 0, d: 0 }
  for (let i = 1; i < rows.length; i++) {
    if (rows[i].d < lo || rows[i].d > hi) continue
    const value = pick(rows[i], rows[i - 1])
    if (value > best.value) best = { value: +value.toFixed(4), frame: rows[i].f, d: rows[i].d }
  }
  return best
}
function measure(r: Run, hz: number) {
  const sea = r.rows.findIndex((row) => row.sea)
  const landing = r.rows.slice(sea - 1, sea + 3 * hz)
  return {
    // Atlas opacity gained in one frame.
    atlas: peak(r.rows, (a, b) => Math.abs(a.atlas - b.atlas), 50, 90),
    // Share of the crown volume within six diameters replaced in one frame.
    canopy: peak(r.rows, (a) => a.crowns, 250, 600),
    // Share of the roof height within six diameters replaced in one frame.
    roofs: peak(landing, (a) => a.roofs),
    fog: peak(landing, (a, b) => Math.abs(a.fogNear - b.fogNear) / b.fogNear),
    // Ground under the durian as a share of its diameter.
    hill: peak(landing, (a, b) => Math.abs(a.hill - b.hill) / a.d),
    relief: peak(landing, (a, b) => Math.abs(a.scale - b.scale)),
    // Relief scale the building batch is behind by while the hills rise.
    lag: peak(r.rows, (a) => a.lag, 140, 300),
    rebuilds: r.rows
      .filter((row) => row.d >= 300 && row.d < 1600)
      .reduce((most, row) => Math.max(most, row.roofs), 0),
    // Later in the strait, until the chart reaches its full scale.
    chart: peak(
      r.rows.slice(sea + 3 * hz).filter((row) => row.d < 5500),
      (a) => a.roofs,
    ),
  }
}
const table: Record<string, unknown>[] = []
const report: Record<string, unknown> = {}
for (const hz of quick ? [20] : [20, 30, 60]) {
  const off = await roll(hz, false),
    on = await roll(hz, true)
  assert(
    on.rows.some((row) => row.hooks > 0),
    'integrate.patch is not applied: no bridge hook ran',
  )
  for (const r of [off, on]) assert(r.won && r.islands === 22, 'the route wins with all 22 islands')
  // The same roll, to the pickup: order, bumps and one-second checkpoints.
  assert.deepEqual(on.physics, off.physics, `physics differs at ${hz} Hz`)
  assert.equal(on.pickups, off.pickups)
  assert.equal(on.frames, off.frames)
  const before = measure(off, hz),
    after = measure(on, hz)
  // The original switches, reproduced by the comparison flag.
  assert(before.atlas.value > 0.99 && before.canopy.value > 1.5 && before.roofs.value > 0.9)
  assert(before.fog.value > 1 && before.relief.value > 0.99 && before.lag.value > 0.2)
  // The bridges. Limits are for 20 Hz, the coarsest rate.
  assert(after.atlas.value <= 0.08, 'atlas ' + JSON.stringify(after.atlas))
  assert(after.canopy.value <= 0.2, 'canopy ' + JSON.stringify(after.canopy))
  assert(after.roofs.value <= 0.2, 'roofs ' + JSON.stringify(after.roofs))
  assert(after.fog.value <= 0.12, 'fog ' + JSON.stringify(after.fog))
  assert(after.relief.value <= 0.001 && after.hill.value <= 0.001, 'hills are level before the strait')
  assert(after.lag.value <= 0.11, 'buildings follow the rising hills ' + JSON.stringify(after.lag))
  assert(after.rebuilds <= before.rebuilds + 0.01, 'no larger roof change between the bands than before')
  assert(after.chart.value < before.chart.value, 'chart roofs stretch between their rebuilds')
  // The coarse set takes over the clumps the handover batch already drew.
  const h = on.handover
  assert(h.same > 500 && !h.moved && !h.missing && !h.extra, 'handover ' + JSON.stringify(h))
  assert(h.d > canopyBand[1] && h.d < canopyBand[1] * 1.02)
  // Land already rolled: thousands of cleared clumps, and no crown or roof
  // drawn on any of it at any audited frame, in either batch.
  assert.equal(on.errorCount, 0, on.errors.join('\n'))
  assert.equal(off.errorCount, 0, off.errors.join('\n'))
  assert(on.bareSeen > 10000 && on.evidence > 100 && on.bareSeen === off.bareSeen)
  // Memory and time.
  assert.equal(off.peakBytes, 0)
  assert.equal(on.peakBytes, poolSize * 76)
  assert(on.bridgeMs[1] <= 0.25 && on.bridgeMs[2] <= 1.5 && on.bridgeMs[3] <= 40, 'bridge ms ' + on.bridgeMs)
  for (const [name, m, r] of [
    ['before', before, off],
    ['after', after, on],
  ] as const)
    table.push({
      hz,
      run: name,
      atlas: m.atlas.value,
      canopy: m.canopy.value,
      roofs: m.roofs.value,
      fog: m.fog.value,
      relief: m.relief.value,
      lag: m.lag.value,
      'update p50/p95/p99': r.updateMs.join('/'),
      'bridge p50/p95/p99/max': r.bridgeMs.join('/'),
      bytes: r.peakBytes,
    })
  report[hz] = { physics: on.physics, pickups: on.pickups, frames: on.frames, before, after, handover: h }
}
console.table(table)

// 5. Before and after at the same frames of the same roll.
{
  const w = 256,
    h = 144,
    gap = 4,
    label = 18
  const sets = Object.entries(frames)
  const canvas = createCanvas(4 * (w + gap) + gap, sets.length * 2 * (h + gap) + sets.length * label + gap)
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#f1ecdd'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  let y = 0
  for (const [, list] of sets) {
    y += label
    for (const side of ['off', 'on']) {
      for (let i = 0; i < 4; i++) {
        const image = await loadImage(`${out}/${side}-20/${list[i]}.png`)
        ctx.drawImage(image, gap + i * (w + gap), y, w, h)
      }
      // Original on top with a dark bar, bridged below with a green bar.
      ctx.fillStyle = side === 'off' ? '#3b3f4c' : '#2f9e62'
      ctx.fillRect(0, y, gap - 1, h)
      y += h + gap
    }
  }
  writeFileSync(`${out}/proof.webp`, canvas.toBuffer('image/webp', 62))
}
writeFileSync(`${out}/report.json`, JSON.stringify(report, null, 1))
console.log('scale-bridge: all checks passed. Evidence in', out)
