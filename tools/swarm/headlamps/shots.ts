import type { World } from './stage'

export type Shot = { name: string; at: [x: number, z: number, yaw: number, d: number, tilt: number]; seconds: number }
export const shots: Shot[] = [
  { name: 'oncoming', at: [-697.64, 715.46, -0.42, 1.3, 0.12], seconds: 18 },
  { name: 'bus', at: [-1798.75, -1775.9, -1.06, 1.3, 0.06], seconds: 18 },
  { name: 'departing', at: [-695.6, 717.7, 3.9, 0.8, 0.12], seconds: 12 },
]

// Day, night with the lamps held off, then the same instant with them on.
export async function take(world: World, shot: Shot, keep: (night: boolean) => void, present?: (on: boolean) => void) {
  const { game, map } = world
  present?.(false)
  game.streetTime = world.time = 0
  game.night = false
  await world.go(...shot.at)
  for (let i = 0; i < 6; i++) {
    world.run(shot.seconds / 6)
    world.draw()
    await new Promise((done) => setTimeout(done, 250))
  }
  present?.(true)
  world.draw()
  keep(false)
  game.night = true
  world.draw()
  const lamps = map.actors.headlamps!
  const parent = lamps.root.parent!
  lamps.root.removeFromParent()
  world.draw()
  keep(true)
  parent.add(lamps.root)
  world.draw()
  keep(true)
}
