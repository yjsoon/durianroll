// Cost of one street step with both Beach Stn buses in the stream.
// Run before and after `git apply tools/swarm/double-bus/integrate.patch`.
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { Game } from '../../../src/game'
import { Traffic } from '../../../src/traffic'
import { directory } from '../../../src/bus-stops'

const read = (name: string) => JSON.parse(gunzipSync(readFileSync(`public/map/${name}.bin`)).toString())
const life = read('life'),
  turns = read('turns')
for (const d of [1.15, 30]) {
  const samples: number[] = []
  let actors = 0,
    buses = 0
  for (let round = 0; round < 3; round++) {
    const traffic = new Traffic(life, turns)
    const game = new Game()
    const stop = directory(traffic, game).find((s) => s.code === '10141')!
    traffic.select(stop.service.id, '10141', '123')
    Object.assign(game, { x: -3455, z: 140, d, onDeck: false, streetTime: 300, traffic })
    game.items = traffic.around(game.x, game.z, d, game.streetTime, game.taken)
    for (let i = 0; i < 30 * 120; i++) {
      game.streetTime += 1 / 30
      const from = performance.now()
      game.moveActors(1 / 30)
      // The first round warms the JIT and the street cache.
      if (round) samples.push(performance.now() - from)
    }
    actors = game.actors.length
    buses = game.actors.filter((it) => it.k === 19 && it.motion?.course).length
  }
  samples.sort((a, b) => a - b)
  const at = (q: number) => (samples[Math.floor(samples.length * q)] * 1000).toFixed(1)
  const mean = (samples.reduce((a, b) => a + b, 0) / samples.length) * 1000
  console.log(
    `d ${d}: ${samples.length} steps, ${actors} actors, ${buses} buses;`,
    `µs mean ${mean.toFixed(1)}, p50 ${at(0.5)}, p95 ${at(0.95)}, p99 ${at(0.99)}`,
  )
}
