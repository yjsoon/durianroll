// node --import tsx tools/swarm/corner-sight/compare.ts out/before out/after
// Prints the before and after table from two evidence runs as Markdown.
import { readFileSync } from 'node:fs'

type Run = {
  name: string
  where: string
  width: number
  d: number
  drag: boolean
  seconds: number
  unoccluded: number
  longestHiddenSeconds: number
  buried: number
  ahead: number
  peakZoomRate: number
  peakTiltRate: number
  minBoom: number
}
type Summary = { all: Record<string, unknown>; results: Run[] }
const [before, after] = process.argv.slice(2, 4).map((dir) => JSON.parse(readFileSync(dir + '/summary.json', 'utf8')) as Summary)
const pct = (v: number) => (v * 100).toFixed(1)
console.log('| Lane · direction | Place | Width m | Clear view % | Longest hidden s | Peak zoom /s | Peak tilt rad/s | Shortest boom m |')
console.log('| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |')
for (const a of after.results) {
  const b = before.results.find((r) => r.name === a.name)
  if (!b) continue
  const pair = (f: (r: Run) => string | number) => f(b) + ' → ' + f(a)
  console.log(
    `| ${a.name} | ${a.where} | ${a.width} | ${pair((r) => pct(r.unoccluded))} | ${pair((r) => r.longestHiddenSeconds)} | ${pair((r) => r.peakZoomRate.toFixed(2))} | ${pair((r) => r.peakTiltRate.toFixed(2))} | ${pair((r) => r.minBoom.toFixed(2))} |`,
  )
}
console.log()
console.log('before', JSON.stringify(before.all))
console.log('after ', JSON.stringify(after.all))
