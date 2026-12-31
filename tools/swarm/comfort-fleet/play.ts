// Paired evidence and timings from ordinary play. Real controls, the usual
// camera, no placed cars and no forced pickups. Copy to the starting commit
// to repeat the "before" half.
import { mkdirSync, writeFileSync } from 'node:fs'
import { play, type Route } from '../../play-route/route'

const [out, only] = process.argv.slice(2)
if (!out) throw new Error('Pass an output directory')
mkdirSync(out, { recursive: true })
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))

// Steer for the nearest ordinary blue cab, as a player would.
const chase: Route['controls'] = ({ game }) => {
  let best = Infinity,
    turn = 0
  for (const car of game.actors) {
    if (car.k !== 15 || car.cabTrim || game.taken.has(car.id) || car.motion!.fade < 0.9) continue
    const dx = car.x - game.x,
      dz = car.z - game.z,
      away = Math.hypot(dx, dz)
    if (away >= best) continue
    best = away
    turn = wrap(Math.atan2(dx, -dz) - game.yaw)
  }
  return { forward: 1, turn: Math.max(-1, Math.min(1, turn * 2)) }
}
const routes: Record<string, Omit<Route, 'png'>> = {
  // The café kerb on Shenton Way, then a roll past the waiting cabs.
  kerb: {
    start: { x: -703.2, z: 718.4, yaw: -0.94, d: 1.3, pitch: -0.1 },
    hz: 30,
    seconds: 16,
    size: [960, 540],
    controls: ({ time }) => ({ forward: time > 9 ? 0.6 : 0, turn: time > 9 && time < 10 ? 0.5 : 0 }),
    capture: ({ frame }) => frame % 30 === 0,
  },
  phone: {
    start: { x: -697.64, z: 715.46, yaw: -0.42, d: 1.3, pitch: 0.05 },
    hz: 30,
    seconds: 10,
    size: [390, 844],
    controls: ({ time }) => ({ forward: time > 6 ? 0.5 : 0 }),
    capture: ({ frame }) => frame % 60 === 0,
  },
  // Big enough at 18 m. Hunt a passing cab in ordinary traffic.
  chase: {
    start: { x: -730, z: 660, yaw: -0.55, d: 19, pitch: 0.1 },
    hz: 30,
    seconds: 14,
    size: [960, 540],
    controls: chase,
    capture: ({ frame }) => frame % 15 === 0,
  },
}
for (const [name, route] of Object.entries(routes)) {
  if (only && !only.split(',').includes(name)) continue
  mkdirSync(`${out}/${name}`, { recursive: true })
  const r = await play({
    ...route,
    png: ({ frame }, image) => writeFileSync(`${out}/${name}/${String(frame).padStart(3, '0')}.png`, image),
  })
  const { loadMs, updateMs, viewMs, rasterMs, stalls } = r
  console.log(name, JSON.stringify({ loadMs, updateMs, viewMs, rasterMs, last: r.captures.at(-1), scene: r.trace.at(-1)!.scene, stalls }))
  console.log(' cabs', r.pickups.filter((p) => p.kind === 15).map((p) => `${p.id} ${p.elapsed.toFixed(2)} s at ${p.d.toFixed(1)} m`))
}
