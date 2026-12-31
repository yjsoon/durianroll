// Which walls does a wade pass in ordinary play? Pin the durian at Kim Tian,
// then hold one heading for 20 s. One JSON line per heading.
//
//   node --import tsx tools/swarm/coat-check/headings.ts [headings=16]
import type { Game } from '../../../src/game'
import type { Contact } from '../../../src/contact'
import type { Item } from '../../../src/items'
import { hz, kimTian, sky } from './world'

type Inside = { stamp: number; count: number; surrounded(): boolean }
const n = +(process.argv[2] ?? 16)
for (let i = 0; i < n; i++) {
  const world = await kimTian()
  const { game } = world
  const squeeze = game.squeeze as unknown as Inside
  // The solid pushes of the step in hand, by building.
  let pushed = new Map<string, number>()
  const live = game as unknown as { resolve(t: Item, hit: Contact, pier?: boolean): void }
  const resolve = live.resolve
  live.resolve = function (this: Game, t, hit, pier) {
    const { stamp, count } = squeeze
    resolve.call(this, t, hit, pier)
    if (squeeze.stamp !== stamp || squeeze.count !== count) pushed.set(t.id, hit.distance)
  }
  // The walls that pushed while the durian was held, before the first wade.
  const pin = new Set<string>()
  while (!game.squeeze.wading) {
    pushed = new Map()
    await world.forward()
    if (squeeze.count > 2 && squeeze.surrounded()) for (const id of pushed.keys()) pin.add(id)
  }
  const from = { x: game.x, z: game.z, waded: game.squeeze.waded }
  game.yaw = (i * 2 * Math.PI) / n
  // Seconds wading with no wall of the pin pushing, and of those, seconds
  // not surrounded: one or two other walls against the stick.
  let others = 0,
    loose = 0,
    last = 0
  const passed = new Map<string, number>()
  for (let step = 1; step <= hz * 20; step++) {
    pushed = new Map()
    const wading = game.squeeze.wading
    await world.forward()
    if (!wading) continue
    last = step / hz
    const foreign = [...pushed].filter(([id]) => !pin.has(id))
    for (const [id, distance] of foreign) passed.set(id, Math.min(passed.get(id) ?? 0, distance))
    if (!foreign.length || foreign.length < pushed.size) continue
    others += 1 / hz
    if (!(squeeze.count > 2 && squeeze.surrounded())) loose += 1 / hz
  }
  console.log(
    JSON.stringify({
      heading: Math.round((i * 360) / n),
      waded: +(game.squeeze.waded - from.waded).toFixed(2),
      lastWade: +last.toFixed(2),
      wading: game.squeeze.wading,
      moved: +Math.hypot(game.x - from.x, game.z - from.z).toFixed(1),
      d: +game.d.toFixed(1),
      pin: [...pin],
      othersOnly: +others.toFixed(2),
      othersLoose: +loose.toFixed(2),
      // Other walls pushed while wading: height, and how far inside the
      // contact shape the centre went (negative is inside).
      passed: [...passed].map(([id, depth]) => id + ' ' + sky[+id.slice(1)]?.[4] + ' m ' + depth.toFixed(1)),
    }),
  )
}
process.exit(0)
