// node --import tsx tools/play-route/shoreline.ts
import assert from 'node:assert/strict'
import { readLocation } from '../../src/location'
import { play } from './route'

// Public 60 cm starts and independent shoreline checkpoints from the shoreline audit.
// South is positive z. Take the same line out and back using movement input alone.
const lanes = [
  ['siloso', '1.2561786,103.8101879', 3189.91, 1],
  ['siloso-float', '1.2561697,103.8101744', 3190.9, 1],
  ['east-coast', '1.3036141,103.9251876', -2055.25, 1],
  ['timber', '1.2867404,103.8596777', -195.44, -1],
  ['pontoon', '1.2866643,103.8600344', -187.03, -1],
  ['flyer', '1.2893236,103.8632333', -481.08, -1],
] as const

for (const [name, at, edge, south] of lanes) {
  const start = readLocation(new URLSearchParams({ at, heading: south > 0 ? '180' : '0', d: '0.6' }))!
  const changes: number[] = [], splashes: number[] = []
  let forward = 1, stop = Infinity, splash = -100, wet = false
  let peak = 0, bank = 0, drops = 0, overRing = false, settled = false
  await play({
    start, hz: 30, seconds: 10,
    controls: () => ({ forward }),
    done({ game: g, view, map, time, frame }) {
      const distance = (g.z - edge) * south
      const b = g.buoyancy!, w = view.wake!
      if (forward === 1 && distance >= 2.3) forward = -1
      if (forward === -1 && distance <= -1.7) {
        forward = 0
        stop = time
      }
      if (wet !== g.waterContact) {
        wet = g.waterContact
        changes.push(frame)
        assert(Math.abs(distance) < 0.4, name + ' changed water contact away from shore')
      }
      if (g.lastSplash > splash) {
        splash = g.lastSplash
        splashes.push(frame)
        assert(g.splashPower > 0.28, name + ' missing entry spray')
      }
      assert(Math.abs(g.x - start.x) < 0.45, name + ' veered away')
      peak = Math.max(peak, w.immersion)
      if (g.streetTime - splash < 0.35) drops = Math.max(drops, w.drops.count)
      bank = Math.max(bank, b.bankLift)
      if (name === 'siloso-float' && distance > 1.4) {
        assert(wet && w.root.visible && b.resistance > 0, 'swim ring broke water contact')
        const ring = g.items.find(t => t.id === 'siloso/swim/0')
        if (ring && Math.hypot(ring.x - g.x, ring.z - g.z) < ring.s / 2 && w.immersion < 0.22) overRing = true
      }
      if (time < stop + 1.75 || Math.hypot(g.vx, g.vz) >= 0.09) return false
      const sand = !!map.beaches?.onSand(g.x, g.z)
      assert.equal(sand, south > 0, name)
      const floor = (map.relief?.at(g.x, g.z) || 0) + (sand ? -0.058 : 0.039)
      const base = view.shell.position.y - (0.511 + view.support.lift) * view.d
      assert(Math.abs(base - floor) < 0.035, name + ' did not settle')
      assert(!wet && !w.immersion && !b.resistance && !w.root.visible && !w.drops.count, name + ' wet on land')
      settled = true
      return true
    },
  })
  assert(settled && drops >= 14 && peak > 0.2 && bank > 0.18, name + ' incomplete crossing')
  assert.equal(changes.length, 2, name + ' needs one entry and one return')
  assert.deepEqual(splashes, [changes[0]], name + ' splash must coincide with entry')
  if (name === 'siloso-float') assert(overRing, 'no upward response to the first ring')
  console.log(name, 'entry / return', changes, 'splash', splashes)
}
