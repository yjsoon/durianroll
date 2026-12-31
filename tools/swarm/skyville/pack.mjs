// Rebuild the small public outing survey entirely from the local island pack.
import { readFileSync, writeFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import assert from 'node:assert/strict'

const read = (key) => JSON.parse(gunzipSync(readFileSync('public/map/' + key + '.bin')))
const { sky } = read('sky')
const { r, b, t } = read('-3_-1')
const towers = [43244, 43241, 44813].map((i, j) => {
  assert.equal(b.find((p) => p[4] === i)[2], 'Blk ' + (88 - j))
  return sky[i].slice(0, 5)
})
const [cx, cz] = towers[1]
assert.deepEqual([cx, cz], [-5132, -1195])
const angle = Math.atan2(towers[2][1] - towers[0][1], towers[2][0] - towers[0][0])
const local = (x, z) => [
  Math.round((x - cx) * Math.cos(angle) + (z - cz) * Math.sin(angle)),
  Math.round((z - cz) * Math.cos(angle) - (x - cx) * Math.sin(angle)),
]
const blocks = []
for (const [x, z, w, d, h, , , , style] of sky) {
  const distance = Math.hypot(x - cx, z - cz)
  if (distance < 82 || distance > 540 || h < (z < cz ? 4 : 18) || w > 130 || d > 130) continue
  blocks.push([...local(x, z), w, d, h, style ?? 0])
}
// Keep named local road centrelines, including Dawson Road and Margaret Drive.
const roads = []
for (const [width, name, points] of r) {
  if (!name || width < 4) continue
  for (let i = 2; i < points.length; i += 2) {
    const a = local(points[i - 2], points[i - 1]),
      c = local(points[i], points[i + 1])
    if (Math.hypot(...a) > 450 || Math.hypot(...c) > 450 || (a[0] === c[0] && a[1] === c[1])) continue
    roads.push([...a, ...c, width])
  }
}
const trees = []
for (const [x, z, h] of t) {
  const [u, v] = local(x, z)
  const d = Math.hypot(u, v)
  if (d >= 45 && d < 225 && h >= 6 && (Math.abs(u) > 28 || Math.abs(v) > 36)) trees.push([u, v, h])
}
writeFileSync('public/swarm/skyville/dawson.json', JSON.stringify({ towers, blocks, roads, trees }) + '\n')
