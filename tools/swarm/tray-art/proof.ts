// Real-input captures in the full scene.
// node --import tsx tools/swarm/tray-art/proof.ts <folder> [scene ...]
import { mkdirSync, writeFileSync } from 'node:fs'
import * as T from 'three'
import { aisle, heading, world } from '../../../src/market'
import type { View } from '../../../src/view'
import { signTurn } from '../../../src/swarm/tray-art/trolley'
import { play, type Route } from '../../play-route/route'

const dir = process.argv[2]
if (!dir) throw new Error('Choose an output folder')
mkdirSync(dir, { recursive: true })
type Scene = Pick<Route, 'start' | 'seconds' | 'controls'> & { shots: number[]; size?: [number, number] }
const from = (u: number, v: number, turn: number, d = 0.6) => ({
  ...aisle(u, v),
  yaw: heading + turn,
  d,
  hall: true,
})
function facing(view: View) {
  const cart = view.stickers.find((o) => o.userData.item.k === 31 && !o.userData.flying)
  if (!cart) return -1
  const at = cart.getWorldPosition(new T.Vector3())
  const eye = view.camera.position.clone().sub(at).normalize()
  const sign = new T.Vector3(Math.sin(signTurn), 0, Math.cos(signTurn))
  const outward = at.sub(view.shell.position).normalize()
  const side = Math.abs(sign.transformDirection(cart.matrixWorld).dot(eye))
  return outward.dot(eye) > -0.1 ? side : -1
}
const forward = () => ({ forward: 1 })
const scenes: Record<string, Scene> = {
  // Rolling down the aisle on the stall side, towards cart h193.
  aisle: { start: from(5.6, -1.1, -0.35), seconds: 1.5, controls: forward, shots: [2, 18, 32] },
  phone: { start: from(5.6, -1.1, -0.35), seconds: 1, controls: forward, shots: [2, 18], size: [390, 844] },
  // Turn back at the start for the fixed counter.
  counter: { start: from(-1.6, 0.4, Math.PI), seconds: 1.5, controls: forward, shots: [2, 40] },
  // A cart needs a 5.92 m fruit, so take the one parked by the exit ramp.
  // Then roll along Seng Poh Road with it on the husk.
  cargo: {
    start: { ...world(53.73, 3.4), yaw: heading + Math.PI, d: 6.2 },
    seconds: 9,
    // Swing round to look along the road, zoomed in, and keep rolling.
    controls: ({ time }) =>
      time < 1.3
        ? { forward: 1, zoom: -1 }
        : time < 2.1
          ? { turn: -1, zoom: -1 }
          : { forward: 0.35, zoom: -1 },
    shots: [],
  },
}
for (const name of process.argv.length > 3 ? process.argv.slice(3) : Object.keys(scenes)) {
  const { shots, size = [960, 540], ...route } = scenes[name]
  const run = await play({
    ...route,
    size,
    hz: 30,
    enter({ game }) {
      game.outing = false
    },
    // Once the cart is aboard, keep the frames where its sign faces us.
    capture: ({ frame, view }) => shots.includes(frame) || (name === 'cargo' && facing(view) > 0.5),
    png: ({ frame }, image) => writeFileSync(`${dir}/${name}-${String(frame).padStart(3, '0')}.png`, image),
  })
  const carts = run.pickups.filter((t) => t.kind === 31).map((t) => [t.id, +t.elapsed.toFixed(2)])
  const [first] = run.captures
  console.log(
    name,
    'calls',
    first.calls,
    'triangles',
    first.triangles,
    'carts',
    JSON.stringify(carts),
    'stalls',
    run.stalls.length,
  )
}
