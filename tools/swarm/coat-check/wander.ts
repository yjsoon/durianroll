// Does the ticket ever lapse in play that goes nowhere but along the street?
// Seeded wandering from both tower pockets and five districts at three sizes.
// Needs integrate.patch. One JSON line per run.
//
//   node --import tsx tools/swarm/coat-check/wander.ts
import { spots, type Game } from '../../../src/game'
import { Ticket } from '../../../src/swarm/coat-check'
import { enter, hz } from './world'

// Lapses, and the furthest a step began from where the last one settled.
let lapses = 0,
  gap = 0
const lapsed = Ticket.prototype.lapsed
Ticket.prototype.lapsed = function (game: Game, oldX: number, oldZ: number, dt: number) {
  const last = this as unknown as { time: number; x: number; z: number }
  if (Math.abs(game.elapsed - dt - last.time) <= 1e-6)
    gap = Math.max(gap, Math.hypot(oldX - last.x, oldZ - last.z) / game.visual)
  const out = lapsed.call(this, game, oldX, oldZ, dt)
  if (out) lapses++
  return out
}
async function wander(name: string, x: number, z: number, d: number, seconds: number, seed: number) {
  const { game, step } = await enter(x, z, 0, d)
  lapses = gap = 0
  const random = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32
  let side = 0,
    forward = 1,
    boost = false
  for (let i = 0; i < hz * seconds; i++) {
    if (i % 45 === 0) {
      game.yaw += random() * 2 - 1
      side = Math.round(random() * 2 - 1)
      forward = random() < 0.85 ? 1 : -1
      boost = random() < 0.3
    }
    await step(side, forward, boost)
  }
  console.log(
    JSON.stringify({
      name,
      from: d,
      to: +game.d.toFixed(2),
      steps: hz * seconds,
      // The first step of a run always lapses: nothing has settled before it.
      lapses,
      gapDiameters: gap,
      waded: +game.squeeze.waded.toFixed(2),
    }),
  )
}
await wander('Kim Tian', -2908, 272.81, 53.99, 60, 1)
await wander('Lower Delta', -3304.51, -19.26, 38.6, 60, 2)
for (const [i, [name, x, z]] of spots.slice(1, 6).entries())
  for (const d of [0.6, 3, 12]) await wander(name, x, z, d, 40, i * 7 + d)
process.exit(0)
