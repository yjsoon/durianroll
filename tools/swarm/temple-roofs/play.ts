// Real rolls past the temple. Runs unchanged before and after integrate.patch,
// so the same controls give matching frames for both.
//   node --import tsx tools/swarm/temple-roofs/play.ts <folder for PNGs>
import { mkdirSync, writeFileSync } from 'node:fs'
import * as T from 'three'
import { play, type Entry, type Frame } from '../../play-route/route'

export const id = 'LBuddha Tooth Relic Temple'
export const name = 'Buddha Tooth Relic Temple'

type Trip = {
  start: Entry
  seconds: number
  shots: number[]
  size?: [number, number]
  controls: (f: Frame) => { forward?: number; side?: number; turn?: number; pitch?: number; boost?: boolean }
}
// Metres and radians. Entries are on South Bridge Road and in the bay.
export const trips: Record<string, Trip> = {
  // Boost across the forecourt until the wall stops the roll, then back off.
  gate: {
    start: { x: -1247, z: 421, yaw: -1.073, d: 3, pitch: 0.1 },
    seconds: 7,
    shots: [0.5, 2, 6.5],
    controls: ({ time }) => ({ forward: time < 4 ? 1 : -1, boost: true }),
  },
  // The same forecourt on an upright phone, looking up at the eaves.
  phone: {
    start: { x: -1254, z: 417, yaw: -1.073, d: 1.5, pitch: 0.35 },
    seconds: 3,
    shots: [0.5, 2.5],
    size: [360, 640],
    controls: ({ time }) => ({ forward: time < 1.5 ? 1 : 0 }),
  },
  // A block-sized durian passes the roofs at eye level.
  block: {
    start: { x: -1180, z: 470, yaw: -1.12, d: 40, pitch: 0 },
    seconds: 5,
    shots: [0.5, 2, 4],
    controls: ({ time }) => ({ forward: time < 3 ? 1 : 0, side: time < 3 ? 0 : 0.6 }),
  },
  // Crosses the 620 m line where the distant model hands over to the street one.
  approach: {
    start: { x: -640, z: 577, yaw: -1.294, d: 90, pitch: 0 },
    seconds: 6,
    shots: [0.5, 1, 1.5, 2, 3, 4],
    controls: ({ time }) => ({ forward: time < 5 ? 1 : 0, boost: true }),
  },
  // Big enough to take the temple (4 × 68 m). It rides away on the husk.
  giant: {
    start: { x: -1290, z: 740, yaw: -0.054, d: 276, pitch: 0 },
    seconds: 5,
    shots: [0.5, 1, 1.2, 1.5, 2, 2.5, 3, 4],
    controls: ({ time }) => ({ forward: time < 3 ? 1 : 0, boost: true }),
  },
}

// Triangles in the temple meshes the player can currently see.
export function drawn(scene: T.Scene) {
  let n = 0
  scene.traverseVisible((o) => {
    if (o instanceof T.Mesh && (o.name === name || o.parent?.name === name) && !attached(o))
      n += (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3
  })
  return n
}
const attached = (o: T.Object3D | null): boolean => !!o && (!!o.userData.item || attached(o.parent))

export async function drive(key: string, hz: 20 | 30 | 60 = 30, out?: string) {
  const { start, seconds, shots, size, controls } = trips[key]
  const seen: number[] = []
  let sticker = 0
  let nearest = Infinity
  const result = await play({
    start,
    hz,
    seconds,
    size,
    controls,
    capture: ({ time, game, view }) => {
      nearest = Math.min(nearest, Math.hypot(game.x + 1309, game.z - 387) - game.visual / 2)
      seen.push(drawn(view.scene))
      const copy = view.stickers.find((o) => o.userData.item.id === id)
      sticker = 0
      copy?.traverse((o) => {
        if (o instanceof T.Mesh) sticker += o.geometry.attributes.position.count / 3
      })
      return !!out && shots.some((t) => Math.abs(time - t) < 0.5 / hz)
    },
    png: ({ time }, image) => writeFileSync(`${out}/${key}-${time.toFixed(1)}.png`, image),
  })
  return { ...result, nearest, seen, sticker }
}

if (process.argv[1]?.endsWith('temple-roofs/play.ts')) {
  const out = process.argv[2]
  if (out) mkdirSync(out, { recursive: true })
  for (const key of Object.keys(trips)) {
    const r = await drive(key, 30, out)
    console.log(
      JSON.stringify({
        key,
        load: r.loadMs,
        update: r.updateMs,
        view: r.viewMs,
        raster: r.captures.map((c) => [+(c.frame / r.hz).toFixed(1), +c.rasterMs.toFixed(1), c.calls, c.triangles]),
        temple: [Math.min(...r.seen), Math.max(...r.seen)],
        gap: +r.nearest.toFixed(2),
        end: r.trace.at(-1),
        took: r.pickups.some((p) => p.id === id),
        stalls: r.stalls.length,
      }),
    )
  }
}
