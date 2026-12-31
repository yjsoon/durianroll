// Wait at a real stop, roll along the kerb with ordinary controls and save the
// frames. Copy this file to the base commit for the matching "before" run.
import { mkdirSync, writeFileSync } from 'node:fs'
import { play } from '../../play-route/route'
import { directory, stopView } from '../../../src/bus-stops'
import { clamp } from '../../../src/geo'

const [route = '123', out, shape = 'wide'] = process.argv.slice(2)
if (out) mkdirSync(out, { recursive: true })
const times = [3, 3.5, 4, 5, 6, 7, 8, 9, 10, 12]
// "door" starts on the pavement by the entrance instead of up the road.
const door = shape === 'door'
const ride = await play({
  start: door ? { x: -2635.4, z: -92.4, yaw: 0.45, d: 1.15 } : { x: -2641.94, z: -92.5, yaw: 1.30191, d: 1.15 },
  hz: 30,
  seconds: 14,
  size: shape === 'phone' ? [390, 844] : [960, 540],
  enter({ game, map }) {
    const city = game.traffic!
    const stop = directory(city, game).find((s) => s.code === '10141')!
    game.streetTime += stopView(city, game, stop, route).wait
    map.dirty = true
  },
  controls({ time, game, dt }) {
    const bus = game.actors.find((t) => t.id === 'car5862/0')
    if (!bus || time < 2) return {}
    // Step up to the open door, then roll back past the windows.
    if (door) return time < 2.6 ? { forward: 0.5 } : time < 4 ? {} : { turn: time < 4.7 ? 0.6 : 0, forward: 0.35 }
    // Face the bus, roll up to the kerb, then watch it leave.
    const diff = Math.atan2(bus.x - game.x, game.z - bus.z) - game.yaw
    const turn = clamp(Math.atan2(Math.sin(diff), Math.cos(diff)) / (2 * dt), -1, 1)
    const range = Math.hypot(bus.x - game.x, bus.z - game.z)
    return { turn, forward: range > 4.6 && time < 6 ? 0.7 : 0, pitch: time < 3 ? -0.3 : 0 }
  },
  capture: ({ time }) => times.includes(time),
  png({ time }, image) {
    if (out) writeFileSync(`${out}/${route}-${time}.png`, image)
  },
})
const { loadMs, updateMs, viewMs, rasterMs, captures, stalls, trace } = ride
const { x, z, d, yaw } = trace.at(-1)!
console.log(JSON.stringify({ route, shape, loadMs, updateMs, viewMs, rasterMs, captures, stalls, end: { x, z, d, yaw } }))
