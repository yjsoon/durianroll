// ODbL 1.0, © OpenStreetMap contributors. See public/swarm/southern-ferry/SOURCES.txt.
import { readFileSync, writeFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'

const data = JSON.parse(gunzipSync(readFileSync('public/map/overview.bin')))
const rings = ['St John’s Island', 'Lazarus Island', 'Kusu Island', 'Pulau Tekukor'].map((name) => {
  const flat = data.land[data.islands.indexOf(name)]
  return Array.from({ length: flat.length / 2 }, (_, i) => [
    (flat[i * 2] + 852) / 10,
    (flat[i * 2 + 1] - 6810) / 10,
  ])
})
writeFileSync('public/swarm/southern-ferry/shore.json', JSON.stringify(rings) + '\n')
