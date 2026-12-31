import assert from 'node:assert/strict'
import type { SkyVille, Level } from '../../../src/swarm/skyville/trip'

export function drive(t: SkyVille, hz: number, frame = (_dt: number) => {}) {
  const g = t.game, dt = 1 / hz
  function tick(x = 0, north = 0, boost = true) {
    const c = Math.cos(g.yaw), s = Math.sin(g.yaw)
    t.step(dt, x * c - north * s, north * c + x * s, boost)
    frame(dt)
    assert(Math.abs(g.x) + g.d / 2 <= 24.001 && Math.abs(g.z) + g.d / 2 <= 22.001)
  }
  function go(x: number, z: number) {
    for (let i = 0; i < 20 * hz; i++) {
      const dx = x - g.x, dz = g.z - z, d = Math.hypot(dx, dz)
      if (d < 0.22 || t.ride) return
      const scale = Math.max(d, g.d * 0.55)
      tick(dx / scale, dz / scale, d > g.d * 1.3)
    }
    assert.fail(`Stuck on ${t.level} at ${g.x},${g.z}, d=${g.d} heading to ${x},${z}`)
  }
  function lift(x: number, dest: Level) {
    go(x, t.level === 36 ? -6 : 6)
    go(x, 0)
    assert.equal(t.ride?.to, dest)
    const { x: a, z: b, count } = g
    while (t.ride) {
      tick()
      assert.deepEqual([g.x, g.z, g.count], [a, b, count])
    }
    assert.equal(t.level, dest)
    assert.equal(t.floor, (dest - 1) * 3)
  }
  function lap(outer = false) {
    go(0, 12)
    lift(0, 36)
    go(0, -12)
    assert(g.book.has('Ixora'))
    if (outer) {
      if (g.d <= 1.6) go(0, -19)
      else {
        for (let i = 0; i < hz; i++) tick(0, 1)
        assert(g.z >= -15.3 + g.d / 2 - 0.001, 'oversize fruit stops at trellis')
        go(0, -12)
        go(-16, -12)
      }
      go(-16, -19)
      go(16, -19)
    }
    go(16, -12)
    lift(16, 47)
    go(16, 12)
    assert(g.book.has('Frangipani'))
    go(-16, 12)
    if (outer) {
      go(-16, 19)
      go(16, 19)
      go(-16, 19)
      go(-16, 12)
    }
    lift(-16, 1)
    go(-16, 14)
    assert(t.complete)
    go(-16, 12)
    go(0, 12)
  }
  return { go, lift, tick, lap }
}
