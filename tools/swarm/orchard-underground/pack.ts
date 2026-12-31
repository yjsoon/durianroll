// node --import tsx tools/swarm/orchard-underground/pack.ts network.json > src/swarm/orchard-underground/rail.ts
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const bytes = readFileSync(process.argv[2])
assert.equal(
  createHash('sha256').update(bytes).digest('hex'),
  '73d675362f9ac7e68246076c1cb604bf2ae10f0ba3889b72689792f40e6798ef',
)
const { stations, lines } = JSON.parse(bytes.toString())
const round = (n: number) => Math.round(n * 100) / 100
const project = ({ x, z }: { x: number; z: number }) => [
  round((x / 111288.5 - 0.0362) * 111291.6),
  round((z / 110575.5 - 0.0671) * 110574.6),
]
console.log('// ODbL 1.0 · Singapore’s MRT in 3D, 2026-12-26. See /swarm/orchard-underground/credits.txt')
console.log(
  'export const exit7 =',
  JSON.stringify(project(stations.orchard.exits.find((x: any) => x.code === '7'))),
)
console.log('export const rail = [')
for (const p of stations.orchard.platforms) {
  const path = lines[p.line].paths[0],
    i = path.stations.indexOf('orchard')
  assert.equal(p.layout, 'island')
  const services = [-1, 1].map((side) => {
    const track = side === 1 ? 0 : 1,
      at = path.stops[track]
    // Verify which side of the island the outbound track runs on, in the source's east/south plane.
    const points: number[][] = path.tracks[track]
    const near = points.reduce((a, b) =>
      Math.hypot(a[0] - p.x, a[1] - p.z) < Math.hypot(b[0] - p.x, b[1] - p.z) ? a : b,
    )
    assert.ok(side * ((near[0] - p.x) * Math.sin(p.yaw) - (near[1] - p.z) * Math.cos(p.yaw)) > p.width / 2)
    return {
      side,
      next: stations[path.stations[i + side]].name,
      code: path.codes[i + side],
      terminus: stations[path.stations.at(side === 1 ? -1 : 0)].name,
      metres: round(Math.abs(at[i + side] - at[i])),
    }
  })
  console.log(
    JSON.stringify({ line: p.line, code: path.codes[i], centre: project(p), width: p.width, services }) + ',',
  )
}
console.log('] as const')
