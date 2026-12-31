// Also runs on the original checkout. No feature imports, no camera or pose edits.
import { mkdirSync, writeFileSync } from 'node:fs'
import { play } from '../../play-route/route'
import { start, heading } from '../../../src/market'
import type { Mesh } from 'three'

const dir = process.argv[2]
if (dir) mkdirSync(dir, { recursive: true })
for (const pass of ['cold', 'warm']) {
  const run = await play({
    start: { ...start, yaw: heading, d: 0.6, hall: true },
    enter: ({ game }) => { game.outing = false; game.quick = game.countdown = true },
    hz: 30, seconds: 6,
    controls: ({ frame }) => frame < 12 ? { turn: -1 } : {},
    capture: ({ frame }) => frame === 1 || frame % 10 === 0,
    png: ({ frame }, image) => {
      if (dir && pass === 'warm') writeFileSync(`${dir}/bench-${frame}.png`, image)
    },
  })
  const { loadMs, mapBytes, updateMs, viewMs, rasterMs, captures, trace } = run
  console.log(JSON.stringify({ pass, loadMs, mapBytes, updateMs, viewMs, rasterMs,
    opening: captures[0], turned: captures.at(-1), scene: trace.at(-1)!.scene }))
}

// Count all references under the hall, including hidden meshes, separately
// from the changing set of visible objects in the rest of the world.
await play({
  start: { ...start, yaw: heading, d: 0.6, hall: true },
  enter: ({ game }) => { game.outing = false; game.quick = game.countdown = true },
  hz: 30, seconds: 20,
  controls: () => ({ forward: 1, boost: true }),
  done({ game, map, frame }) {
    if (frame > 1 && game.indoors) return false
    const geometries = new Set(), materials = new Set(), textures = new Set()
    let nodes = 0, visible = 0
    map.hall.root.traverse(obj => {
      nodes++
      const mesh = obj as Mesh
      if (!mesh.isMesh) return
      geometries.add(mesh.geometry)
      for (const m of [mesh.material].flat()) {
        materials.add(m)
        if ('map' in m && m.map) textures.add(m.map)
      }
    })
    map.hall.root.traverseVisible(() => visible++)
    console.log({ frame, nodes, visible, geometries: geometries.size, materials: materials.size, textures: textures.size })
    return !game.indoors
  },
})
