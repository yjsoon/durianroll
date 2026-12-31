// © OpenStreetMap contributors, ODbL 1.0. See public/swarm/supertrees/SOURCES.txt.
import { readFileSync, writeFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import assert from 'node:assert/strict'

const tile = JSON.parse(gunzipSync(readFileSync(process.argv[2])))
assert(tile.i === 1 && tile.j === 0 && tile.v === 1)
const way = (id) => {
  const { p } = tile.r.find((w) => w.id === 'w' + id)
  return Array.from({ length: p.length / 2 }, (_, i) => [(5120 + p[i * 2]) / 10, p[i * 2 + 1] / 10])
}
// The full OSM way includes both circular observation decks. Trim to
// the public crossing between the two tower aprons, south to north.
const deck = way(687915906).slice(17, 50)
assert.deepEqual(deck[0], [854.2, 374.5])
const paths = [
  319, 173, 192, 234, 258, 255, 260, 275, 199, 357, 189, 349, 175, 188, 182, 170, 168, 165, 221, 228, 235,
  239, 249, 250, 261, 274,
].map((n) => way(172297000 + n))
writeFileSync('public/swarm/supertrees/paths.json', JSON.stringify({ deck, paths }) + '\n')
