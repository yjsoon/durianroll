// Drive towards two surveyed buildings, slide along them, then roll away.
// Reuse play() for real steering, streamed facades and moving pedestrians.
// The extra stool and kopi are loose props in the approach lane. They have
// to reach their normal seats through actual pickups.
import assert from 'node:assert/strict'
import * as T from 'three'
import { play } from '../../play-route/route'
import { polygon } from '../../../src/contact'
import { makeProp } from '../../../src/items'

for (const [id, x, z, yaw, d] of [
  [118780, 9228, -8520.3, -Math.PI, 3.3], // Tampines Block 619A
  [74492, -182, 496, -Math.PI + 0.344, 7.4], // Marina Bay Financial Centre Tower 1
]) {
  let samples = 0, wall = 0, deepest = 0, released = false
  const vertex = new T.Vector3()
  const route = (enabled: boolean) => play({
    start: { x, z, yaw, d }, hz: 30, seconds: 4.6,
    enter({ game }) {
      if (!enabled) game.cargoWalls = undefined
      game.stock.push(makeProp('test/stool', 8, x, z + 1), makeProp('test/kopi', 2, x + 0.56, z + 1))
    },
    controls({ time }) {
      if (time < 1.8) return { forward: 1 }
      if (time < 2.9) return { side: 1, forward: 0.4 }
      return { forward: -1, boost: true }
    },
    done({ game: g, view: v }) {
      if (!enabled) return false
      const t = g.building(id)
      const gap = polygon(g.x, g.z, t.points!, t.height!).distance
      if (gap < g.d * 0.5) wall++
      if (gap > g.d * 1.25) {
        released = wall > 0
        return false
      }
      // Test the current painted meshes, independent of the solver's
      // projection, box rejection and world-space plane caches.
      for (const o of v.stickers) o.traverseVisible(mesh => {
        if (!(mesh instanceof T.Mesh)) return
        const a = mesh.geometry.attributes.position
        for (let i = 0; i < a.count; i++) {
          vertex.fromBufferAttribute(a, i).applyMatrix4(mesh.matrixWorld)
          const gap = polygon(vertex.x, vertex.z, t.points!, t.height!).distance
          deepest = Math.max(deepest, -gap)
          samples++
        }
      })
      return false
    },
  })
  const player = await route(false), fitted = await route(true)
  assert.deepEqual(player.pickups, fitted.pickups)
  const motion = (r: typeof fitted) => r.trace.map(({ x, z, elapsed, d, yaw, count }) => ({ x, z, elapsed, d, yaw, count }))
  assert.deepEqual(motion(player), motion(fitted))
  assert(fitted.pickups.some(t => t.id === 'test/kopi') && fitted.pickups.some(t => t.id === 'test/stool'))
  assert(samples > 10000 && wall > 10 && released)
  console.log({ id, samples, wall, deepest, released })
  assert(deepest <= 1e-5)
}
