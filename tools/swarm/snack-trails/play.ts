import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { play } from '../../play-route/route'
import { targetGaps } from './survey'

const [phase, output, repeats = '1'] = process.argv.slice(2)
assert(phase === 'before' || phase === 'after', 'Pass before or after, then optional output directory and repeat count')
if (output) mkdirSync(output, { recursive: true })
const routes = targetGaps()
const results = []
for (let round = 0; round < Number(repeats); round++) {
  for (const route of routes) {
    const { key, index, samples, metres } = route
    const start = samples[0], end = samples.at(-1)!
    const label = `${key}-${index}-${start.d}`
    let at = 1, distance = 0, tookPhoto = false
    const result = await play({
      start: { ...start, yaw: start.h, d: 0.6, pitch: 0.29 },
      hz: 30,
      seconds: 2 * metres + 10,
      controls: ({ game: g }) => {
        const near = (p: typeof start) => Math.hypot(p.x - g.x, p.z - g.z)
        while (at < samples.length - 1 && near(samples[at]) < 0.55) at++
        const p = samples[at]
        const dx = p.x - g.x, dz = p.z - g.z
        const h = Math.atan2(dx, -dz)
        // Aim with the normal move axes while the camera turns towards the path.
        const relative = h - g.yaw
        const turn = Math.atan2(Math.sin(relative), Math.cos(relative))
        return { side: Math.sin(relative), forward: Math.cos(relative), turn: Math.max(-1, Math.min(turn * 2, 1)) }
      },
      done: ({ game }) => {
        distance = Math.hypot(end.x - game.x, end.z - game.z)
        return at === samples.length - 1 && distance < 0.55
      },
      capture: ({ frame, game }) => {
        if (!output || round || route !== routes[0]) return false
        if (frame === 1) return true
        if (tookPhoto || ![...game.taken].some((id) => id.startsWith('snack-trails/'))) return false
        tookPhoto = true
        return true
      },
      png: ({ frame }, image) => writeFileSync(`${output}/${phase}-${frame === 1 ? 'entry' : 'pickup'}.png`, image),
    })
    const added = result.pickups.filter(({ id }) => id.startsWith('snack-trails/'))
    const counts = { total: result.pickups.length, added: added.length, stalls: result.stalls.length }
    console.log(phase, label, metres, result.seconds, counts, 'end distance', distance.toFixed(2), result.updateMs.p95, result.viewMs.p95)
    results.push({ label, metres, seconds: result.seconds, ...counts, distance, pickups: result.pickups, updateMs: result.updateMs, viewMs: result.viewMs, mapBytes: result.mapBytes, captures: result.captures, stallsDetail: result.stalls })
  }
}
if (output) writeFileSync(`${output}/${phase}.json`, JSON.stringify(results, null, 2) + '\n')
for (const result of results) {
  assert(result.distance < 0.55 && result.stalls === 0, `${result.label}: did not finish the path without a stall`)
  if (phase === 'after') assert(result.added > 0, `${result.label}: no snack-trails pickups`)
  else assert.equal(result.added, 0)
}
