// Stands a durian of each size at twelve town and shop streets and reads
// the pickup lists the real game builds there, with the linkway roofs off
// and on. A fixture: it places the durian, then only reads.
//
//   node --import tsx tools/swarm/city-gaps/survey.ts [out.json]
import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { CityGaps } from '../../../src/swarm/city-gaps'
import { boot, offer } from './world'

const east = 111291.6,
  north = 110574.6
// Latitude and longitude of a pavement by the named centre.
export const sites: [string, number, number][] = [
  ['Tiong Bahru', 1.2862, 103.8272],
  ['Toa Payoh Central', 1.3326, 103.8478],
  ['Ang Mo Kio Central', 1.3691, 103.8484],
  ['Bishan', 1.3508, 103.8485],
  ['Bedok Central', 1.3247, 103.9301],
  ['Tampines Central', 1.3536, 103.9447],
  ['Hougang Central', 1.3712, 103.8926],
  ['Punggol', 1.4043, 103.9023],
  ['Yishun Central', 1.4294, 103.8354],
  ['Woodlands Central', 1.4369, 103.7865],
  ['Jurong East', 1.3331, 103.7422],
  ['Clementi', 1.3151, 103.7652],
]
export const sizes = [5, 10, 20, 40, 62, 64, 100, 149, 151, 200, 239, 241]

export type Reading = { site: string; d: number; before: ReturnType<typeof offer>; after: ReturnType<typeof offer> }
export async function measure() {
  const { game, view, map, finishTiles } = await boot()
  game.outing = true
  game.onDeck = false
  const readings: Reading[] = []
  for (const [site, lat, lon] of sites) {
    for (const d of sizes) {
      game.d = view.d = d
      await map.jump((lon - 103.856) * east, (1.285 - lat) * north, true)
      const read = async (on: boolean) => {
        CityGaps.enabled = on
        for (let i = 0; i < 3; i++) {
          map.dirty = true
          view.draw(0, 0)
          await finishTiles()
        }
        return offer(game)
      }
      // Let late map layers arrive, then read off, on and off again.
      await read(false)
      const before = await read(false),
        after = await read(true)
      assert.deepEqual(await read(false), before, `${site} at ${d} m did not settle`)
      assert.equal(after.list - after.bays, before.list, `${site} at ${d} m: other pickups changed`)
      readings.push({ site, d, before, after })
    }
  }
  CityGaps.enabled = true
  return readings
}

if (process.argv[1]?.endsWith('survey.ts')) {
  const readings = await measure()
  console.log('size m | loose pickups within 150 m, before → after (linkway bays) | sites with none, before → after')
  for (const d of sizes) {
    const rows = readings.filter((r) => r.d === d)
    const sum = (f: (r: Reading) => number) => rows.reduce((n, r) => n + f(r), 0)
    console.log(
      String(d).padStart(4),
      '|',
      sum((r) => r.before.loose),
      '→',
      sum((r) => r.after.loose),
      `(${sum((r) => r.after.bays)})`,
      '|',
      rows.filter((r) => !r.before.loose).length,
      '→',
      rows.filter((r) => !r.after.loose).length,
      '| blocks',
      sum((r) => r.after.blocks),
    )
  }
  if (process.argv[2]) writeFileSync(process.argv[2], JSON.stringify(readings, null, 1) + '\n')
  for (const [site] of sites)
    console.log(site.padEnd(20), readings.filter((r) => r.site === site).map((r) => `${r.before.loose}→${r.after.loose}`).join(' '))
}
