// Summarise a directory of survey.ts or follow.ts records.
//
//   node --import tsx tools/swarm/street-stalls/report.ts <dir>
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { PathStall } from './follow'
import type { Stall } from './survey'

type Run = {
  seed: number
  d: number
  seconds: number
  path: number
  waded?: number
  stalls: (Stall & Partial<PathStall>)[]
}
const dir = process.argv[2]
// Cars, taxis, vans and buses from src/fleet.ts. Traffic, not scenery.
const vehicle = (k: number) => k === 15 || k === 16 || k === 19 || k === 21 || (k >= 54 && k <= 57)
const runs: Run[] = readdirSync(dir)
  .filter((f) => f.endsWith('.json'))
  .map((f) => JSON.parse(readFileSync(join(dir, f), 'utf8')))
const sizes = new Map<
  number,
  { runs: number; km: number; stalls: number; reversed: number; locked: number; waded: number }
>()
const shapes = { 'head-on': 0, corner: 0, glancing: 0 }
const shut = new Map<string, number>()
const locks: string[] = []
for (const run of runs) {
  const row = sizes.get(run.d) ?? { runs: 0, km: 0, stalls: 0, reversed: 0, locked: 0, waded: 0 }
  sizes.set(run.d, row)
  row.runs++
  row.km += run.path / 1000
  row.waded += run.waded ?? 0
  let locked = false
  for (const s of run.stalls) {
    row.stalls++
    if (s.freedBy === 'back') row.reversed++
    if (s.lock) {
      if (!locked)
        locks.push(
          `seed ${run.seed} from ${run.d} m: pinned at ${s.x.toFixed(1)}, ${s.z.toFixed(1)} at ${s.d.toFixed(2)} m after ${s.time.toFixed(1)} s by ` +
            [...new Set(s.touches.filter((t) => t.top > s.d * 0.81).map((t) => t.id))].join(' '),
        )
      locked = true
    }
    // Walls in the way of the stick, by how they face it and each other.
    const solid = s.touches.filter((t) => t.distance < s.d * 0.49 + 0.002)
    const aim = s.aim ?? [Math.sin(s.yaw), -Math.cos(s.yaw)]
    let spread = 1,
      facing = 1
    for (const a of solid) {
      facing = Math.min(facing, a.nx * aim[0] + a.nz * aim[1])
      for (const b of solid) spread = Math.min(spread, a.nx * b.nx + a.nz * b.nz)
    }
    if (solid.length) shapes[spread < 0.5 ? 'corner' : facing > -0.9 ? 'glancing' : 'head-on']++
    if (s.passed === false) {
      const what = [
        ...new Set(
          s.touches.map((t) =>
            vehicle(t.k) ? 'vehicle' : t.k >= 0 ? 'kind ' + t.k : t.k === -1 ? 'building' : t.id,
          ),
        ),
      ]
        .sort()
        .join(' + ')
      shut.set(what, (shut.get(what) ?? 0) + 1)
    }
  }
  if (locked) row.locked++
}
const minutes = runs.reduce((sum, r) => sum + r.seconds, 0) / 60
console.log(`${runs.length} runs, ${minutes.toFixed(0)} minutes of play`)
console.log('start m | runs | km | stalls | left by reversing | runs locked for good | seconds wading')
for (const [d, r] of [...sizes].sort((a, b) => a[0] - b[0]))
  console.log(
    `${d} | ${r.runs} | ${r.km.toFixed(1)} | ${r.stalls} | ${r.reversed} | ${r.locked} | ${r.waded.toFixed(1)}`,
  )
console.log('Stalls by shape:', JSON.stringify(shapes))
if (shut.size)
  console.log('Paths shut at the first try and the sidestep:', JSON.stringify(Object.fromEntries(shut)))
for (const line of locks) console.log(line)
