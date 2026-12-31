// Before/after street laps for the README. About four minutes:
//   node --import tsx tools/swarm/fresh-momentum/measure.ts [out.json] [--over]
// `--over` also prices a surge allowed past a full meter. It is not shipped.
// `--read` prints the README tables from a saved file without rolling again.
import { readFileSync, writeFileSync } from 'node:fs'
import { Fresh } from '../../../src/swarm/fresh-momentum/surge'
import { lap, ledger, patched, type Lap, type Options } from './street'

const args = process.argv.slice(2)
const over = args.includes('--over')
const out = args.find((a) => !a.startsWith('--')) ?? 'tools/swarm/fresh-momentum/evidence/laps.json'
const styles: [string, Options][] = [
  ['replay', {}],
  ['replay 30 Hz', { hz: 30 }],
  ['wobble 1', { seed: 1 }],
  ['wobble 2', { seed: 2 }],
  ['wobble 3', { seed: 3 }],
  ['wobble 4', { seed: 4 }],
  ['full stick', { full: true }],
  ['full stick wobble 5', { full: true, seed: 5 }],
  ['full stick wobble 6', { full: true, seed: 6 }],
  ['boost', { boost: true }],
  ['boost wobble 7', { boost: true, seed: 7 }],
]
const facts = (a: Lap) => {
  const all = ledger(a.picks, 22, 1360)
  return {
    at22: a.at22,
    at1360: a.at1360,
    sands: a.sands,
    dry: +a.dry.toFixed(3),
    count: a.count,
    points: a.points,
    distance: Math.round(a.distance),
    low: +a.low.toFixed(1),
    lost: +all.share.toFixed(4),
    stuck: a.stuck,
    surges: a.surges,
    top: +a.pace.top.toFixed(4),
    extra: +(a.pace.extra / a.pace.base).toFixed(5),
    kick: +a.pace.kick.toFixed(4),
    early: a.early,
    digest: a.digest,
  }
}
type Facts = ReturnType<typeof facts>
type Row = { pace: string; style: string; before: Facts; after: Facts; past?: Facts }
const rows: Row[] = args.includes('--read') ? JSON.parse(readFileSync(out, 'utf8')).rows : []
if (!rows.length)
 for (const quick of [true, false])
  for (const [style, o] of styles) {
    const before = facts(lap({ ...o, quick }))
    const after = facts(lap({ ...o, quick, fresh: new Fresh() }))
    let past
    if (over) {
      const fresh = new Fresh()
      fresh.ceiling = 1.5
      past = facts(lap({ ...o, quick, fresh }))
    }
    rows.push({ pace: quick ? 'Quick' : 'Relaxed', style, before, after, past })
    const pct = (a: number, b: number) => ((b / a - 1) * 100).toFixed(1).padStart(5) + '%'
    for (const [name, r] of [['after', after], ['past', past]] as const)
      if (r)
        console.log(
          (quick ? 'Quick ' : 'Relaxed ') + style.padEnd(20) + name.padEnd(6),
          'lost', (before.lost * 100).toFixed(1) + '%',
          '1360 m', before.at1360.toFixed(2), (r.at1360 - before.at1360).toFixed(2).padStart(6),
          'Sands', before.sands.toFixed(1), (r.sands - before.sands).toFixed(2).padStart(6),
          'dist', pct(before.distance, r.distance),
          'items', pct(before.count, r.count),
          'points', pct(before.points, r.points),
          'surges', r.surges,
          'extra', (r.extra * 100).toFixed(2) + '%',
          'kick', (r.kick * 100).toFixed(1) + '%',
          'top', r.top,
          'jams', before.stuck, r.stuck,
          'same to 22 m', before.early === r.early,
        )
  }
if (!args.includes('--read'))
  writeFileSync(out, JSON.stringify({ node: process.version, patched, rows }, null, 1) + '\n')

// One line per play style: the mean over its laps, with the range in brackets.
const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length
const span = (v: number[], digits: number, unit: string) => {
  const sign = (n: number) => (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(n).toFixed(digits)
  return `${sign(mean(v))}${unit} (${sign(Math.min(...v))} to ${sign(Math.max(...v))})`
}
const groups: [string, (r: Row) => boolean][] = [
  ['Stock replay, part stick', (r) => r.style.startsWith('replay')],
  ['Wobbly thumbs, part stick', (r) => r.style.startsWith('wobble')],
  ['Full stick', (r) => r.style.startsWith('full')],
  ['Boost held', (r) => r.style.startsWith('boost')],
  ['All laps', () => true],
]
for (const key of ['after', 'past'] as const) {
  if (!rows[0][key]) continue
  console.log(`\n${key === 'after' ? 'Capped at a full meter (shipped)' : 'Allowed to 1.5 meters (not shipped)'}`)
  console.log('| Play style | Laps | Mean pace | 1,360 m gate | Sands pickup | Distance | Pickups | Points | Top pace | Jams |')
  console.log('|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|')
  for (const [name, pick] of groups) {
    const set = rows.filter(pick)
    const of = (f: (b: Facts, a: Facts) => number) => set.map((r) => f(r.before, r[key]!))
    console.log(
      `| ${name} | ${set.length} | ${span(of((_, a) => a.extra * 100), 1, '%')} | ` +
        `${span(of((b, a) => a.at1360 - b.at1360), 2, ' s')} | ${span(of((b, a) => a.sands - b.sands), 1, ' s')} | ` +
        `${span(of((b, a) => (a.distance / b.distance - 1) * 100), 1, '%')} | ` +
        `${span(of((b, a) => (a.count / b.count - 1) * 100), 1, '%')} | ` +
        `${span(of((b, a) => (a.points / b.points - 1) * 100), 1, '%')} | ` +
        `${Math.max(...of((_, a) => a.top)).toFixed(3)} | ${set.reduce((n, r) => n + r[key]!.stuck, 0)} |`,
    )
  }
}
const all = rows.map((r) => r.before)
console.log(
  `\nBefore: discarded ${(Math.min(...all.map((b) => b.lost)) * 100).toFixed(1)}–${(Math.max(...all.map((b) => b.lost)) * 100).toFixed(1)}% of growth offered from 22 m to 1,360 m;`,
  `dry bank from 22 m in ${all.filter((b) => b.dry > 0).length} of ${all.length} laps;`,
  `same to 22 m in ${rows.filter((r) => r.before.early === r.after.early).length} of ${rows.length};`,
  `gate on the same frame in ${rows.filter((r) => r.before.at1360 === r.after.at1360).length} of ${rows.length};`,
  `surges per lap ${Math.min(...rows.map((r) => r.after.surges))}–${Math.max(...rows.map((r) => r.after.surges))};`,
  `largest single gain ${(Math.max(...rows.map((r) => r.after.kick)) * 100).toFixed(1)}%`,
)
