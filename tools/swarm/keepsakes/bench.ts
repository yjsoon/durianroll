import { play } from '../../play-route/route'
import { isSite } from '../../../src/districts'
import { ticket } from '../../../src/collection'

// Run the same fixed inputs with and without the new pickup observer.
const History = process.argv.includes('--base')
  ? undefined
  : (await import('../../../src/swarm/keepsakes/history')).Keepsakes
for (const pass of ['cold', 'warm']) {
  const run = await play({
    start: 'cats',
    hz: 30,
    seconds: 8,
    controls: () => ({ forward: 1 }),
    capture: ({ frame }) => frame % 60 === 0,
    enter({ game }) {
      const attach = game.pickup
      const guide: Record<string, boolean> = {}
      const shelf = History && new History(guide)
      game.pickup = (t) => {
        attach(t)
        if (t.k === -1 && !isSite(t)) return
        const bus = ticket(t)
        guide[t.name] = true
        if (bus) guide[bus] = true
        shelf?.record(game, t, bus)
      }
    },
  })
  const { loadMs, updateMs, viewMs, captures, mapBytes } = run
  console.log({ pass, loadMs, updateMs, viewMs, captures, mapBytes, scene: run.trace.at(-1)?.scene })
}
