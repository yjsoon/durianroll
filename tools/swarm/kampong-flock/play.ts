import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import * as T from 'three'
import { play } from '../../play-route/route'
import type { KampongFlock } from '../../../src/swarm/kampong-flock/flock'

// The same normal-roll inputs and screenshots run on either side of the patch.
const output = process.argv[2]
const motion = output && process.argv.includes('--motion') ? join(output, 'motion') : undefined
if (output) mkdirSync(output, { recursive: true })
if (motion) mkdirSync(motion, { recursive: true })
const snapshots = [4, 25, 115, 325]
let flock: KampongFlock | undefined, batches = 0, triangles = 0
let peck = 0, advance = 0, henPace = 0, closest = Infinity, finish = Infinity
const result = await play({
  start: { x: 2533, z: -10884.5, yaw: 0.025, d: 0.6, pitch: 0.12 },
  size: [960, 540], hz: 30, seconds: 11,
  enter: ({ game }) => { flock = (game as typeof game & { kampong?: KampongFlock }).kampong },
  controls: ({ time }) => time >= 0.85 && time < 4 ? { forward: 0.55 }
    : time >= 4.35 && time < 8.45 ? { forward: -0.55 } : {},
  capture: ({ frame }) => snapshots.includes(frame) || (!!motion && frame % 2 === 0),
  png: ({ frame }, png) => {
    if (output && snapshots.includes(frame)) writeFileSync(join(output, `${frame}.png`), png)
    if (motion && frame % 2 === 0) writeFileSync(join(motion, `${frame / 2}.png`), png)
  },
  done: ({ game, view }) => {
    const brood = flock?.active[0]
    if (!brood) return false
    const hen = brood.birds[0]
    peck = Math.max(peck, hen.peck)
    henPace = Math.max(henPace, Math.hypot(hen.vx, hen.vz))
    advance = Math.max(advance, brood.site.z + 0.55 - hen.z)
    finish = Math.hypot(hen.x - game.x, hen.z - game.z)
    closest = Math.min(closest, finish)
    let n = 0, faces = 0
    for (const mesh of view.scene.children) {
      if (mesh.name !== 'Kampong flock' || !(mesh instanceof T.InstancedMesh) || !mesh.visible) continue
      n++
      faces += mesh.count * (mesh.geometry.index?.count ?? 0) / 3
    }
    batches = Math.max(batches, n)
    triangles = Math.max(triangles, faces)
    return false
  },
})
const report = { integrated: !!flock, batches, triangles, peck, advance, henPace, closest, finish, ...result }
if (output) writeFileSync(join(output, 'route.json'), JSON.stringify(report, null, 2) + '\n')
console.log(JSON.stringify({ integrated: !!flock, batches, triangles, peck, advance, henPace, closest, finish,
  updateMs: result.updateMs, viewMs: result.viewMs, rasterMs: result.rasterMs, mapBytes: result.mapBytes }))
assert.deepEqual(result.stalls, [])
assert.deepEqual(result.pickups, [])
if (flock) {
  assert.ok(peck > 0.95 && advance > 1.4 && henPace > 1.2 && finish > closest + 1, 'Roll should flush the foraging hen and back away')
  assert.ok(batches > 0 && batches <= 6 && triangles > 0 && triangles <= 8000, 'Flock should fit the draw budget')
}
