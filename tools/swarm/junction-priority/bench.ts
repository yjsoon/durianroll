// Cost of one street step where bus courses cross. Run it before and
// after `git apply tools/swarm/junction-priority/integrate.patch`.
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { Game } from '../../../src/game'
import { Traffic } from '../../../src/traffic'
import { directory } from '../../../src/bus-stops'

const read = (name: string) => JSON.parse(gunzipSync(readFileSync(`public/map/${name}.bin`)).toString())
const life = read('life'),
  turns = read('turns')
const sites: [string, number, number, string, number][] = [
  ['Delta junction', -3430, -145, '123', 1.15],
  ['Delta junction', -3430, -145, '123', 30],
  ['Park Street', -710, 730, '', 1.15],
  ['Park Street', -710, 730, '', 30],
]
for (const [name, x, z, route, d] of sites) {
  const samples: number[] = []
  let buses = 0
  for (let round = 0; round < 3; round++) {
    const traffic = new Traffic(life, turns)
    const game = new Game()
    if (route) traffic.select(directory(traffic, game).find((s) => s.code === '10141')!.service.id, '10141', route)
    Object.assign(game, { x, z, d, onDeck: false, streetTime: 0, traffic })
    game.items = traffic.around(x, z, d, 0, game.taken)
    for (let i = 0; i < 30 * 240; i++) {
      game.streetTime += 1 / 30
      const from = performance.now()
      game.moveActors(1 / 30)
      // The first round warms the JIT and the street cache.
      if (round) samples.push(performance.now() - from)
    }
    buses = game.actors.filter((it) => it.k === 19 && it.motion?.course).length
  }
  samples.sort((a, b) => a - b)
  const at = (q: number) => (samples[Math.floor(samples.length * q)] * 1000).toFixed(1)
  const mean = (samples.reduce((a, b) => a + b, 0) / samples.length) * 1000
  console.log(
    `${name} d ${d}: ${samples.length} steps, ${buses} buses;`,
    `µs mean ${mean.toFixed(1)}, p50 ${at(0.5)}, p95 ${at(0.95)}, p99 ${at(0.99)}, max ${at(0.9999)}`,
  )
}
