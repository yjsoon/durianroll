// Keep only the silhouettes visible around the three void decks. No network.
import { readFileSync, writeFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import assert from 'node:assert/strict'

const { sky } = JSON.parse(gunzipSync(readFileSync('public/map/sky.bin')))
const towers = [43244, 43241, 44813].map(i => sky[i].slice(0, 5))
const [cx, cz] = towers[1]
assert.deepEqual([cx, cz], [-5132, -1195])
const angle = Math.atan2(towers[2][1] - towers[0][1], towers[2][0] - towers[0][0])
const blocks = []
for (const [x, z, w, d, h] of sky) {
  const distance = Math.hypot(x - cx, z - cz)
  if (distance < 82 || distance > 540 || h < (z < cz ? 4 : 18) || w > 130 || d > 130) continue
  const u = (x - cx) * Math.cos(angle) + (z - cz) * Math.sin(angle)
  const v = (z - cz) * Math.cos(angle) - (x - cx) * Math.sin(angle)
  blocks.push([Math.round(u), Math.round(v), w, d, h])
}
writeFileSync('public/swarm/skyville/dawson.json', JSON.stringify({ towers, blocks }) + '\n')
