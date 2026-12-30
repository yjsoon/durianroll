import assert from 'node:assert/strict'
import { Game, makeProp } from './src/game'
import { saves, readRoll } from './src/saves'
import { aisle, hallLocal, local } from './src/market'
import { surfaces } from './src/contact'

// Use the actual opening inputs, and restore in the middle of a skid.
for (const rate of [20, 30, 60, 90, 120]) {
  for (const quick of [false, true]) {
    const g = new Game()
    g.quick = quick
    let tilt = 0
    const s = g.stock.find((t) => t.id === 'kopistool')!
    const { x, z } = s
    while (!s.skid && g.elapsed < 3) g.step(1 / rate, 0, 1)
    assert(s.skid, 'missed first contact')
    assert(g.second.target === s)
    const dx = -g.hitX,
      dz = -g.hitZ
    for (let i = 0; i < rate * 0.75; i++) {
      g.step(1 / rate, 0, 0)
      if (s.skid) tilt = Math.max(tilt, Math.abs(s.skid.angle))
      assert(!g.taken.has(s.id))
      assert(Math.abs((s.x - x) * dz - (s.z - z) * dx) < 0.00001)
      assert((s.x - x) * dx + (s.z - z) * dz >= -0.00001)
      if (i === 2) {
        const pose = g.shunt.save(g)
        saves.setItem(
          'slide',
          JSON.stringify({
            version: 4,
            x: g.x,
            z: g.z,
            yaw: g.yaw,
            d: g.d,
            count: g.count,
            elapsed: g.elapsed,
            taken: [...g.taken],
            shifted: [...pose, null, ['kopistool', 0, 0], ['td5', 0, 0.1], ['h27', 900, 0]],
          }),
        )
        const copy = new Game()
        const state = readRoll('slide', copy)!
        copy.shunt.restore(copy, state.shifted)
        copy.shunt.restore(copy, state.shifted)
        assert.deepEqual(copy.shunt.save(copy), pose)
        assert.equal(copy.shunt.moving, 0)
      }
    }
    const reach = Math.hypot(s.x - x, s.z - z)
    assert(reach > 0.196 && reach <= 0.521 && tilt > 0.167)
    assert(!s.skid && g.shunt.moving === 0 && !g.eligible(s))
    g.d = s.s * 4
    g.contact(s)
    assert(g.taken.has(s.id))
    assert(!g.shunt.save(g).length)
    assert.equal(g.second.count, 1)
  }
}

function slide(k: number, angle: number) {
  const g = new Game()
  const { x, z } = aisle(4, 0)
  const it = makeProp('isolate', k, x, z, angle)
  it.indoor = true
  g.items = g.stock = [it]
  g.d = it.s
  g.elapsed = 1
  g.shunt.strike(g, it, -1, 0, 2.5)
  g.elapsed = 2
  g.shunt.advance(g)
  assert.equal(it.z, z)
  return it.x - x
}
assert.equal(slide(36, 0), 0)
assert.equal(slide(12, 0), 0)
assert.equal(slide(19, 0), 0)
assert(slide(8, 0) > 0.39)
assert(slide(11, 0) > 2 * slide(11, Math.PI / 2))
for (const k of [7, 13, 31, 32]) assert(slide(k, 0.15) > 0.1)

// Sweep the full compass, including hits against the kerb or stall wall.
// Replay in a new world each time to observe stable IDs and pose limits.
let attempts = 0,
  moved = 0
for (let i = 0; i < 16; i++) {
  const g = new Game()
  const dir = (Math.PI * 2 * i) / 16
  for (const t of g.stock) {
    if (![8, 7, 11, 31, 13, 32].includes(t.k)) continue
    const { x, z } = t,
      from = local(x, z)
    g.d = t.s * 1.31
    for (let j = 0; j < 3; j++) {
      g.shunt.strike(g, t, Math.cos(dir), Math.sin(dir), 5)
      g.elapsed += 1
      g.shunt.advance(g)
    }
    attempts++
    const dist = Math.hypot(t.x - x, t.z - z)
    assert(dist <= 1.181 && !t.skid)
    if (dist < 0.00001) continue
    moved++
    if (t.indoor) {
      const { u, v } = hallLocal(t.x, t.z)
      assert(u < 34.55 && u > -6.81 && v >= -3.31 && v <= 6.55)
    } else {
      const { r } = local(t.x, t.z)
      assert(from.r < 0 ? r < -3.51 : r > 8.1)
    }
    for (const it of g.stock)
      if (it !== t && it.indoor === t.indoor && it.s > 0.344 && !it.motion && !it.table && it.k >= 0)
        for (const h of surfaces(it, t.x, t.z, t.s)) assert(h.distance > 0, t.name + ' hit ' + it.name)
  }
  const copy = new Game(),
    poses = g.shunt.save(g)
  copy.shunt.restore(copy, poses)
  assert.equal(copy.shunt.save(copy).length, poses.length)
  for (const [id, dx, dz] of copy.shunt.save(copy))
    assert(poses.some((p) => p[0] === id && Math.abs(p[1] - dx) + Math.abs(p[2] - dz) < 1e-5))
}
assert(moved > attempts * 0.23)
console.log('Stool, cart, stop, pickup, and save passed.', moved, 'clear paths of', attempts, 'contacts')
