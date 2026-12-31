// Before and after, over the whole sample. Takes about a quarter of an hour
// on four cores; each play runs in its own process.
//   node --import tsx tools/swarm/close-focus/report.ts [--out dir] [--jobs 4] [--quick] [--reuse]
// Writes <dir>/measurements.json and prints the tables in the README.
// --reuse prints the tables again from the per-play files already in <dir>.
import { spawn } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { plays } from './stage'
import type { Summary } from './measure'

const option = (flag: string, def: string) =>
  process.argv.includes(flag) ? process.argv[process.argv.indexOf(flag) + 1] : def
const out = option('--out', '/tmp/close-focus')
const jobs = Number(option('--jobs', '4'))
const quick = process.argv.includes('--quick')
mkdirSync(out, { recursive: true })
const tool = fileURLToPath(new URL('./measure.ts', import.meta.url))
const fixed = plays.map((p) => p.name)
const wander = Array.from({ length: quick ? 8 : 40 }, (_, i) => 'wander' + (101 + i))
type Job = { set: string; plays: string[]; size: string; lite: boolean; fix: boolean }
const sets: Omit<Job, 'fix'>[] = [
  { set: 'scripted, landscape, WebGL rules', plays: fixed, size: '320x180', lite: false },
  { set: 'scripted, portrait, WebGL rules', plays: fixed, size: '180x390', lite: false },
  { set: 'scripted, landscape, Lite rules', plays: fixed, size: '320x180', lite: true },
  { set: 'random sticks, landscape, WebGL rules', plays: wander, size: '160x90', lite: false },
]
const queue: (Job & { play: string; file: string })[] = []
for (const [i, s] of sets.entries())
  for (const fix of [false, true])
    for (const play of s.plays)
      queue.push({ ...s, fix, play, file: `${out}/${i}-${fix ? 'fix' : 'base'}-${play}.json` })
const todo = queue.slice()
async function worker() {
  for (let job = todo.shift(); job; job = todo.shift()) {
    const args = ['--import', 'tsx', tool, '--plays', job.play, '--size', job.size, '--out', job.file]
    if (job.fix) args.push('--fix')
    if (job.lite) args.push('--lite')
    const code = await new Promise<number | null>((done) =>
      spawn(process.execPath, args, { stdio: ['ignore', 'ignore', 'inherit'] }).on('exit', done),
    )
    if (code !== 0) throw new Error('measure failed for ' + job.play)
    process.stderr.write('.')
  }
}
if (!process.argv.includes('--reuse')) {
  await Promise.all(Array.from({ length: jobs }, worker))
  process.stderr.write('\n')
}

const rows = queue.map((job) => ({
  set: job.set,
  fix: job.fix,
  ...(JSON.parse(readFileSync(job.file, 'utf8'))[0] as Summary),
}))
writeFileSync(out + '/measurements.json', '[\n' + rows.map((r) => JSON.stringify(r)).join(',\n') + '\n]\n')
const pct = (n: number, places = 1) => (n * 100).toFixed(places) + '%'
console.log('| Sample | Build | Frames | Mean hidden | Worst frame | Frames ≥ 10% | ≥ 25% | ≥ 50% | Plays with a ≥ 25% frame | Longest ≥ 25% spell |')
console.log('| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |')
for (const s of sets)
  for (const fix of [false, true]) {
    const r = rows.filter((x) => x.set === s.set && x.fix === fix)
    const frames = r.reduce((n, x) => n + x.frames, 0)
    const sum = (f: (x: (typeof r)[number]) => number) => r.reduce((n, x) => n + f(x), 0)
    console.log(
      `| ${s.set} | ${fix ? 'fix' : 'base'} | ${frames} | ${pct(sum((x) => x.hiddenMean * x.frames) / frames, 2)} | ${pct(
        Math.max(...r.map((x) => x.hiddenMax)),
      )} | ${sum((x) => x.hidden10)} | ${sum((x) => x.hidden25)} | ${sum((x) => x.hidden50)} | ${
        r.filter((x) => x.hidden25).length
      } of ${r.length} | ${Math.max(...r.map((x) => x.spell25)).toFixed(2)} s |`,
    )
  }
console.log('\n| Kind | Build | Mean share of fruit hidden | Worst frame | Frames where one fills ≥ 15% of the view |')
console.log('| --- | --- | ---: | ---: | ---: |')
const kinds = new Set<string>()
for (const r of rows) for (const k in r.worst) kinds.add(k)
for (const k in rows[0].crowdedBy) kinds.add(k)
const all = (fix: boolean) => rows.filter((x) => x.fix === fix)
const table = [...kinds]
  .map((kind) => ({ kind, peak: Math.max(...all(false).map((x) => x.worst[kind] ?? 0)) }))
  .sort((a, b) => b.peak - a.peak)
for (const { kind } of table)
  for (const fix of [false, true]) {
    const r = all(fix)
    const frames = r.reduce((n, x) => n + x.frames, 0)
    console.log(
      `| ${kind} | ${fix ? 'fix' : 'base'} | ${pct(r.reduce((n, x) => n + (x.by[kind] ?? 0) * x.frames, 0) / frames, 2)} | ${pct(
        Math.max(...r.map((x) => x.worst[kind] ?? 0)),
      )} | ${r.reduce((n, x) => n + (x.crowdedBy[kind] ?? 0), 0)} |`,
    )
  }
