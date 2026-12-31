import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { play } from '../../play-route/route'
import { aisle, heading, hallLocal } from '../../../src/market'

const dir = process.argv[2]
if (dir) mkdirSync(dir, { recursive: true })
for (const name of process.argv.length > 3 ? process.argv.slice(3) : ['roll', 'rush', 'free', 'cook', 'tea']) {
  const boost = name === 'rush', close = name === 'cook' || name === 'tea'
  const frames = [1, 5, 12, 17, 23, 28, 35, 42, 48, 54, 60, 65, 70, 74, 78, 81, 86, 91, 97, 104, 111, 125, 150, 180]
  let leg = 0
  const run = await play({
    start: { ...aisle(close ? name === 'tea' ? 8.22 : 4.05 : 0, close ? -1.84 : 0),
      yaw: heading - (close ? Math.PI / 2 : 0), d: 0.6, hall: true },
    hz: 30, seconds: close ? 2 : 20,
    size: name === 'free' ? [390, 844] : [960, 540],
    enter({ game }) { game.outing = false; game.quick = game.countdown = name !== 'free' },
    controls({ game, frame }) {
      if (close) return frame < 10 ? { forward: 0.24, zoom: -1 } : {}
      const { u } = hallLocal(game.x, game.z)
      if (leg === 0 && u >= 16) leg++
      if (leg === 2 && u <= 3) leg++
      if (leg === 1 || leg === 3) {
        const delta = heading + (leg === 1 ? Math.PI : 0) - game.yaw
        if (Math.abs(delta) > 1e-6) return { turn: Math.max(-1, Math.min(1, delta * 15)) }
        leg++
      }
      return { forward: 1, boost }
    },
    capture: ({ frame }) => !!dir && (process.env.FILM ? frame % 3 === 0 : frames.includes(frame) || frame % 30 === 0),
    png: ({ frame }, image) => writeFileSync(`${dir}/${name}-${String(frame).padStart(3, '0')}.png`, image),
  })
  if (dir) writeFileSync(`${dir}/${name}.json`, JSON.stringify(run, null, 2))
  const hits = run.pickups.filter(t => t.id === 'h6' || t.id === 'wok-hei/lime')
  console.log(name, hits.map(t => [t.name, t.elapsed]), run.stalls, run.trace.at(-1))
  if (!close) {
    assert.equal(leg, 4)
    assert.equal(hits.filter(t => t.id === 'h6').length, 1)
    assert.equal(hits.filter(t => t.id === 'wok-hei/lime').length, 1)
    assert.equal(run.stalls.length, 0)
  }
}
