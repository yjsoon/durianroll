// First frame from a parked 60 cm durian facing the golden kopi in the aisle.
// node --import tsx tools/swarm/kaya-set/still.ts out.png
import { writeFileSync } from 'node:fs'
import { aisle, heading } from '../../../src/market'
import { play } from '../../play-route/route'
import { route } from './play'

await play({
  ...route([844, 390]),
  start: { ...aisle(5.75, 0.25), d: 0.6, hall: true, yaw: heading },
  seconds: 0.2,
  controls: () => ({}),
  enter({ game, view }) {
    game.outing = false
    const lite = view.renderer as unknown as import('../../../src/lite').LiteRenderer
    lite.ratio = 1
    lite.setSize(1688, 780)
  },
  capture: ({ frame }) => frame === 1,
  png: (_, image) => writeFileSync(process.argv[2], image),
})
