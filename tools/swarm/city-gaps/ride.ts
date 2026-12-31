// One ordinary roll with the 60 Hz controls of /?watch=full, in a fresh
// Node process. It reads the pickup list around the durian twice a second
// and never moves the player or edits the inventory.
//
//   node --import tsx tools/swarm/city-gaps/ride.ts <out.json> [quick|relaxed] [--off]
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { Driver } from '../../../src/drive'
import { CityGaps } from '../../../src/swarm/city-gaps'
import { boot, offer } from './world'

const [out = '.amp/in/orb-backup/city-gaps/ride.json', pace = 'quick', flag] = process.argv.slice(2)
CityGaps.enabled = flag !== '--off'
const { game, view, finishTiles } = await boot()
const driver = new Driver(game, false, pace !== 'relaxed')

const picks: { t: number; d: number; id: string; k: number; s: number; x: number; z: number }[] = []
let time = 0
game.pickup = (item) => {
  picks.push({ t: +time.toFixed(3), d: +game.d.toFixed(3), id: item.id, k: item.k, s: item.s, x: item.x, z: item.z })
  view.attach(item)
}
const rows: Record<string, number>[] = []
const update: number[] = []
let frame = 0
while (!driver.done && frame < 60 * 240 && !game.taken.has('LMarina Bay Sands')) {
  frame++
  const start = performance.now()
  const { x, z } = game
  driver.tick(1 / 60)
  view.roll(game.x - x, game.z - z)
  view.draw(1 / 60, frame / 60)
  update.push(performance.now() - start)
  await finishTiles()
  time = frame / 60
  if (frame % 30) continue
  rows.push({ t: time, d: +game.d.toFixed(3), x: +game.x.toFixed(1), z: +game.z.toFixed(1), ...offer(game) })
}
update.sort((a, b) => a - b)
const result = {
  pace,
  enabled: CityGaps.enabled,
  seconds: time,
  d: game.d,
  count: game.count,
  points: game.points,
  updateMs: { n: update.length, p50: update[update.length >> 1], p95: update[Math.floor(update.length * 0.95)] },
  rows,
  picks,
}
mkdirSync(dirname(out), { recursive: true })
writeFileSync(out, JSON.stringify(result))
console.log(pace, time.toFixed(2), 's', game.d.toFixed(1), 'm', game.count, 'pickups')
