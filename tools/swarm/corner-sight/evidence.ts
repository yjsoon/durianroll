// Roll every corner in both directions on this checkout and write what the
// lens saw. Run once on the base and once with the patch applied:
//   node --import tsx tools/swarm/corner-sight/evidence.ts out/before
//   node --import tsx tools/swarm/corner-sight/evidence.ts out/after [name ...]
// A name limits the run and also saves a frame every fifth of a second.
import { mkdirSync, writeFileSync } from 'node:fs'
import { place } from '../../../src/guide'
import { corners, variants } from './corners'
import { drive, spread, summary } from './drive'

const out = process.argv[2] || '/tmp/corner-sight'
const only = process.argv.slice(3)
mkdirSync(out, { recursive: true })
const results: Record<string, unknown>[] = []
const arms: number[] = []
for (const corner of [...corners, ...variants]) {
  if (only.length && !only.includes(corner.name)) continue
  for (const reverse of [false, true]) {
    const name = corner.name + (reverse ? '-back' : '')
    let where = ''
    const { rows, run, width, arm } = await drive(corner, {
      reverse,
      frames: only.length ? out + '/' + name : undefined,
      size: only.length ? [640, 360] : undefined,
      prepare: ({ game }) => (where = place(game)),
    })
    const s = summary(rows)
    arms.push(...arm)
    results.push({
      name,
      where,
      width: +width.toFixed(2),
      d: corner.d,
      drag: !!corner.flick,
      stalls: run.stalls.length,
      ...s,
      armMs: spread(arm),
      viewMs: run.viewMs,
      updateMs: run.updateMs,
    })
    console.log(
      name.padEnd(26),
      (s.unoccluded * 100).toFixed(1).padStart(5) + ' % clear',
      String(s.longestHiddenSeconds).padStart(5) + ' s hidden',
      'zoom ' + s.peakZoomRate.toFixed(2).padStart(5) + ' /s',
      'tilt ' + s.peakTiltRate.toFixed(2).padStart(5) + ' rad/s',
      'ahead ' + s.ahead.toFixed(2),
      where,
    )
    if (only.length) writeFileSync(out + '/' + name + '.rows.json', JSON.stringify(rows))
  }
}
const total = results.reduce((n, r) => n + (r.seconds as number), 0)
const mean = (key: string) => +(results.reduce((n, r) => n + (r[key] as number) * (r.seconds as number), 0) / total).toFixed(4)
const all = {
  runs: results.length,
  seconds: +total.toFixed(1),
  unoccluded: mean('unoccluded'),
  ahead: mean('ahead'),
  buried: mean('buried'),
  hiddenSeconds: +(total * (1 - mean('unoccluded'))).toFixed(2),
  longestHiddenSeconds: Math.max(...results.map((r) => r.longestHiddenSeconds as number)),
  peakZoomRate: Math.max(...results.map((r) => r.peakZoomRate as number)),
  peakTiltRate: Math.max(...results.map((r) => r.peakTiltRate as number)),
  armMs: spread(arms),
}
console.log(all)
writeFileSync(out + '/' + (only.length ? 'selected' : 'summary') + '.json', JSON.stringify({ all, results }, null, 1))
process.exit(0)
