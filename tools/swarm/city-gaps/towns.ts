// Rolls a 120 m durian around each surveyed town centre for 30 seconds with
// ordinary controls: hold forward in a wide right-hand circle that stays in
// the estate, and turn harder while a wall holds it back.
// Each centre is rolled with the linkway roofs off, then on.
//
//   node --import tsx tools/swarm/city-gaps/towns.ts [out.json]
import { writeFileSync } from 'node:fs'
import { CityGaps } from '../../../src/swarm/city-gaps'
import { play } from '../../play-route/route'
import { sites } from './survey'

const east = 111291.6,
  north = 110574.6
export type Roll = {
  site: string
  on: boolean
  end: number
  picks: number
  bays: number
  band: { seconds: number; picks: number; bays: number; wait: number }
  stalls: number
  updateP95: number | null
}
export async function roll(site: string, lat: number, lon: number, on: boolean): Promise<Roll> {
  CityGaps.enabled = on
  let held = 0,
    mark = { x: 0, z: 0, t: 0 }
  const size: [number, number][] = [[0, 120]]
  const run = await play({
    start: { x: (lon - 103.856) * east, z: (1.285 - lat) * north, yaw: 0, d: 120 },
    hz: 30,
    seconds: 30,
    controls: ({ game, time }) => {
      size.push([time, game.d])
      if (time - mark.t >= 0.5) {
        held = Math.hypot(game.x - mark.x, game.z - mark.z) < 0.15 * game.d ? held + 1 : 0
        mark = { x: game.x, z: game.z, t: time }
      }
      return { forward: 1, turn: held ? 1 : 0.12 }
    },
  })
  CityGaps.enabled = true
  // Time in the band the street list used to leave empty, and the longest wait inside it.
  const inside = size.filter(([, d]) => d >= 150 && d < 240)
  const from = inside[0]?.[0] ?? 0,
    to = inside.at(-1)?.[0] ?? 0
  const picks = run.pickups.filter((p) => p.d >= 150 && p.d < 240)
  let wait = 0,
    last = from
  for (const t of [...picks.map((p) => p.elapsed), to]) {
    wait = Math.max(wait, t - last)
    last = t
  }
  return {
    site,
    on,
    end: +run.trace.at(-1)!.d.toFixed(1),
    picks: run.pickups.length,
    bays: run.pickups.filter((p) => p.id.startsWith('city-gaps/')).length,
    band: {
      seconds: +(to - from).toFixed(2),
      picks: picks.length,
      bays: picks.filter((p) => p.id.startsWith('city-gaps/')).length,
      wait: +wait.toFixed(2),
    },
    stalls: run.stalls.length,
    updateP95: run.updateMs.p95,
  }
}

if (process.argv[1]?.endsWith('towns.ts')) {
  const rolls: Roll[] = []
  for (const [site, lat, lon] of sites)
    for (const on of [false, true]) {
      const r = await roll(site, lat, lon, on)
      rolls.push(r)
      console.log(JSON.stringify(r))
    }
  if (process.argv[2]) writeFileSync(process.argv[2], JSON.stringify(rolls, null, 1) + '\n')
}
