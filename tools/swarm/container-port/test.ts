import assert from 'node:assert/strict'
import { box } from '../../../src/contact'
import { Yard, height } from '../../../src/swarm/container-port/yard'
import { pilot } from './play'

for (const hz of [20, 30, 60]) {
  const edge = new Yard(),
    wall = new Yard()
  const steps = Math.ceil(90 / hz),
    dt = 1 / (hz * steps)
  let released = false
  for (let frame = 0; frame < hz * 16; frame++) {
    const input =
      edge.job && edge.streetTime > edge.job.start + 7.4 ? ([0, 1, false] as const) : pilot(edge, 'load')
    for (let i = 0; i < steps; i++) {
      wall.step(dt, 0, 1)
      const aboard = edge.support === 'lift',
        z = edge.lift.z
      edge.step(dt, ...input)
      if (aboard && !edge.support && !released) {
        const drift = (edge.lift.z - z) / dt
        assert(drift < -10 && Math.abs(edge.vz - drift + 2) < 0.2)
        released = true
      }
      // The trolley can catch up with a falling player, but it must not
      // keep adding a second trolley velocity on each edge crossing.
      assert(edge.vz > -14)
    }
  }
  assert(released && edge.waterContact && edge.roof === 0)
  assert(Math.abs(wall.z - (12 + 2.438 / 2 + wall.d / 2)) < 0.001)
  for (const route of ['load', 'alternate', 'unload', 'miss', 'home', 'giant']) {
    const g = new Yard(route === 'giant')
    const n = Math.ceil(90 / hz)
    let peak = 0,
      wet = false,
      wake = 0
    for (let frame = 0; frame < hz * 135; frame++) {
      const input = pilot(g, route)
      for (let i = 0; i < n; i++) {
        const x = g.x,
          z = g.z,
          crane = g.taken.has(g.crane.id),
          hook = g.hook
        g.step(1 / (hz * n), ...input)
        assert(
          Math.hypot(x - g.x + g.carriedX, z - g.z + g.carriedZ) < (g.giant ? 2 : 0.21),
          'collision launched the durian',
        )
        if (!crane && g.taken.has(g.crane.id)) {
          assert(g.d >= 108 && hook === g.manifest[0], 'lift must release the locked gold box')
          assert(g.loose === hook || g.taken.has(hook))
        }
        if (g.hook) {
          const item = g.boxes.find((b) => b.id === g.hook)!
          assert(Math.abs(item.lift! + height + 0.22 - g.lift.y) < 1e-5 && item.z === g.lift.z)
          const freeze = [g.streetTime, g.roof, g.lift.y, g.lift.z, g.hook]
          g.step(0, 1, -1, true)
          assert.deepEqual([g.streetTime, g.roof, g.lift.y, g.lift.z, g.hook], freeze)
        }
        if (!g.giant && g.sailing) {
          assert(box(g.ringX, g.ringZ, g.tugX, -12, g.tugYaw, 5, 2, 2).distance > 1.49)
          if (g.support === 'ship') assert(g.roof >= g.shipY - 1e-6)
        }
        if (g.support === 'lift') {
          assert(Math.abs(g.roof - g.lift.y) < 1e-5)
          peak = Math.max(peak, g.roof)
        }
        wet ||= g.waterContact
        wake = Math.max(wake, Math.abs(g.wash))
        const ids = [...g.bays.flat(), ...g.taken]
        if (g.hook) ids.push(g.hook)
        if (g.loose) ids.push(g.loose)
        assert.equal(new Set(ids).size, ids.length)
        for (const id of g.manifest) assert(ids.includes(id))
      }
      if (g.giant || route === 'home' ? g.atHome : g.caught && g.z > 1) break
    }
    console.log(
      hz,
      route,
      g.streetTime.toFixed(2),
      g.x.toFixed(2),
      g.z.toFixed(2),
      g.d.toFixed(3),
      g.moves,
      g.voyages,
      g.count,
    )
    if (g.giant) {
      assert(g.atHome && wet && g.neighbours.some((item) => g.taken.has(item.id)))
      assert(g.taken.has(g.crane.id) && g.d >= 108 && g.count > 45)
      assert(!g.job && !g.hook && !g.loose && g.manifest.every((id) => g.taken.has(id)))
    } else {
      assert(peak > 10 && wet && wake > 0 && g.caught)
      assert(route === 'home' ? g.atHome && g.waterContact : !g.waterContact)
      assert.equal(g.moves, route === 'unload' ? 6 : 4)
      assert.deepEqual(g.bays[3], g.manifest)
      assert.equal(g.voyages, +(route === 'miss'))
    }
  }
}
