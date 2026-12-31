import assert from 'node:assert/strict'
import { play } from '../../play-route/route'

assert(global.gc, 'Run with node --expose-gc --import tsx')
const worlds: WeakRef<object>[] = []
let first
for (let i = 0; i < 20; i++) {
  const r = await play({
    start: { x: 9228, z: -8520.3, yaw: -3.1416, d: 2.15 },
    hz: 20, seconds: 4,
    enter({ view, game, map }) {
      assert.equal(game.elapsed, 0)
      assert.equal(view.stickers.length, 0)
      worlds.push(new WeakRef(view), new WeakRef(game), new WeakRef(map.actors))
    },
    controls: () => ({ forward: 1, boost: true }),
    done({ frame, view }) {
      if (frame === 80) worlds.push(new WeakRef(view.stickers[0]))
      return false
    },
  })
  const last = r.trace.at(-1)!
  assert(last.count > 10 && last.elapsed > 3.9)
  first ??= last
  assert.deepEqual(last, first)
  await new Promise(resolve => setImmediate(resolve))
  global.gc()
  console.log(i + 1, last.scene, 'live refs:', worlds.filter(o => o.deref()).length)
}
assert(!worlds.slice(0, -4).some(o => o.deref()), 'a prior route survived')
