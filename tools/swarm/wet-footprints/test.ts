import assert from 'node:assert/strict'
import type { Mesh } from 'three'
import { play } from '../../play-route/route'
import { makeProp } from '../../../src/items'

for (const hz of [30, 20, 60] as const) {
  let crossings = 0,
    wet = false,
    peak = 0,
    lastTrace = ''
  const run = await play({
    start: 'siloso',
    hz,
    seconds: 14,
    controls: ({ time }) => ({ forward: time < 12 ? 1 : 0 }),
    done({ game, view, time, frame }) {
      if (game.waterContact !== wet) {
        wet = game.waterContact
        crossings++
      }
      const mark = view.scene.getObjectByName('Shore prints') as Mesh | undefined
      const count = mark?.geometry.drawRange.count ?? 0
      if (crossings < 2) assert.equal(count, 0, 'dry start or swimming deposited a mark')
      if (count) {
        peak = Math.max(peak, count / 3)
        assert(count / 3 <= 256)
        const geo = mark!.geometry
        const points = geo.attributes.position
        for (let j = 0; j < count; j++) {
          const i = geo.index!.getX(j)
          const x = points.getX(i), z = points.getZ(i)
          assert(!game.buoyancy!.shore.wet(x, z, game.taken, game.visual), 'ink overlapped water')
        }
        if (!lastTrace) {
          const image = geo.attributes.color.array.slice()
          view.draw(0, time)
          assert.deepEqual(geo.attributes.color.array, image, 'a paused redraw aged the prints')
          lastTrace = `first at frame ${frame}`
        }
      }
      if (time === 14) assert.equal(count, 0, 'marks did not fade out completely')
      return false
    },
  })
  assert.equal(crossings, 2)
  assert(run.pickups.some((p) => p.kind === 152), 'did not make the actual Siloso crossing')
  assert(peak > 0, 'no marks on the real water-to-sand exit')
  console.log(`${hz} Hz: ${lastTrace}, peak ${peak} triangles, none before exit or at 14 s`)
}

let treadFrame = 0
let signature: number[] = []
for (const repeat of [false, true]) {
  const run = await play({
    start: { x: -5100, z: 3175, yaw: Math.PI, d: 7.3, pitch: 0.24 },
    hz: 30,
    seconds: 12,
    enter({ game }) {
      game.stock.push(makeProp('shore-proof/bike', 13, -5100, 3188))
    },
    controls: () => ({ forward: 1 }),
    done({ game, view, frame }) {
      const layer = view.scene.getObjectByName('Shore prints') as Mesh | undefined
      const geo = layer?.geometry
      const n = geo?.drawRange.count ?? 0
      if (frame === 330) assert(game.waterContact && !n, 're-entry left active marks offshore')
      if (!geo || !n || (!repeat && treadFrame)) return false
      const p = geo.attributes.position
      for (let i = 0; i < n / 48 * 20; i += 20) {
        // A tread lug is much shorter in the direction of travel than a rind dimple.
        if (Math.hypot(p.getX(i + 1) - p.getX(i), p.getZ(i + 1) - p.getZ(i)) >= view.d * 0.045) continue
        assert(game.taken.has('shore-proof/bike') && !game.waterContact)
        const sample = [...p.array, ...geo.attributes.color.array]
        if (!repeat) {
          treadFrame = frame
          signature = sample
          break
        }
        assert.equal(frame, treadFrame)
        assert.deepEqual(sample, signature, 'same route produced a different mark')
        view.arrive()
        assert(!layer!.visible && geo.drawRange.count === 0, 'arrivals did not clear the pool')
        return true
      }
      return false
    },
  })
  assert(run.pickups.some((p) => p.id === 'shore-proof/bike'))
  assert(treadFrame > 0, 'no tyre impression after collecting the bike and rolling ashore')
  if (repeat) assert.equal(run.seconds, treadFrame / 30)
}
console.log(`Bike: deterministic tread at frame ${treadFrame}; re-entry and arrival clear the marks`)
