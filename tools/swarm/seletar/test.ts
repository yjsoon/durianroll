import assert from 'node:assert/strict'
import { Trail } from '../../../src/swarm/seletar/trail'

// Use only stick axes and boost, including when reversing across the trail.
export function steer(g: Trail, x: number, z: number) {
  const dx = x - g.x,
    dz = g.z - z
  const distance = Math.hypot(dx, dz)
  const scale = Math.max(distance, g.d * 1.3, 0.7)
  return [dx / scale, dz / scale, distance > Math.max(2, g.d)] as const
}

for (const hz of [20, 30, 60]) {
  for (const mode of ['direct', 'detour', 'late', 'giant']) {
    const g = new Trail(mode === 'giant')
    const ids = new Set<string>()
    g.pickup = (item) => {
      assert(item.id.startsWith('seletar/'))
      assert(!ids.has(item.id) && item.s * 4 <= g.d + 1e-6)
      ids.add(item.id)
    }
    const n = Math.ceil(90 / hz)
    for (let frame = 0; frame < 42 * hz; frame++) {
      const t = frame / hz
      const x = t < 6 ? 0 : t < 17 ? 15 : t < 28 ? -15 : 0
      const control =
        mode === 'late' && t < 7
          ? ([0, 0, false] as const)
          : mode === 'detour' && t < 1.3
            ? steer(g, -3.5, 5)
            : steer(g, x, g.giant ? 3.8 : 0)
      for (let i = 0; i < n; i++) g.step(1 / (hz * n), ...control)
      if (frame === 6 * hz) assert.equal(g.spots.size, mode === 'late' ? 0 : 1, 'first pass')
      if (frame === 30 * hz) assert.equal(g.spots.size, mode === 'late' ? 2 : 3, mode)
    }
    assert.equal(g.spots.size, 3)
    assert(ids.size > 0)
    console.log(hz, mode, g.count, g.d.toFixed(2), [...g.spots])
  }
}

// Boost straight at the runway, look away for the pass, then back out.
for (const giant of [false, true]) {
  const g = new Trail(giant)
  for (let i = 0; i < 360; i++) {
    g.step(1 / 90, 0, 1, true)
    assert(g.z - g.d / 2 >= -3.00001)
  }
  assert(g.atGate)
  for (let i = 0; i < 225; i++) {
    if (i < 45) g.yaw += 2 / 90 // Hold E for half a second.
    g.step(1 / 90, 0, 0)
  }
  assert.equal(g.spots.size, 0)
  for (let i = 0; i < 45; i++) {
    g.yaw -= 2 / 90
    g.step(1 / 90, 0, 0)
  }
  for (let i = 0; i < 270; i++) g.step(1 / 90, 0, -1, true)
  assert(g.z >= 7 && g.z + g.d / 2 <= 21.00001)
}
