import assert from 'node:assert/strict'
import { Game } from './src/game'
import { bridgeModel, poleModel } from './src/crossings'
import { ways, overpasses, signal, crossing, lampState, lightLimit, poles } from './src/wayfinding'
import { surfaces } from './src/contact'
import { model, specs } from './src/props'
const g = new Game()
const lamps = Object.keys(ways.lights).flatMap(poles)
assert.equal(new Set(lamps.map((i) => i.id)).size, lamps.length)
assert(lamps.length >= 5000 && overpasses.length >= 150)
assert(Object.values(ways.words).flat().length >= 740)
for (const p of lamps) {
  assert.equal(specs[p.k][0], p.name)
  assert.equal(specs[p.k][1], p.s)
  assert.equal(surfaces(p, p.x, p.z, 0.6).length, 1)
  assert(lampState(p.yaw, 0) !== lampState(p.yaw, 14))
}
let halted = 0
for (const p of lamps.filter((p) => p.k === signal)) {
  const dx = -Math.sin(p.yaw),
    dz = -Math.cos(p.yaw)
  const t = lampState(p.yaw, 0) === 2 ? 14 : 0
  const check = (t: number) => lightLimit(p.x - 4 * dx, p.z - 4 * dz, Math.atan2(-dz, dx), t, 4, g.taken)
  if (check(t) < 0.01 && check(t + 14) === 1) halted++
}
assert(halted > 2000)
for (const k of [signal, crossing]) {
  const mesh = poleModel(k, false)
  assert(mesh.attributes.position.count > 500)
  assert(model(k).attributes.position.count > 500)
}
g.onDeck = false
const shenton = overpasses.find((b) => b.id === 'overpass/29801_28965')!
assert(Math.abs(shenton.clearance - 4.5) < 0.1)
assert(Math.hypot(shenton.x + 705.6, shenton.z - 718.7) < 34)
for (const o of overpasses) {
  const geo = bridgeModel(o)
  assert(geo.attributes.position.count >= 90 && geo.attributes.position.array.every(Number.isFinite))
  assert.equal(specs[o.k][0], o.name)
  for (const [x, z] of o.piers) {
    assert(surfaces(o, x, z, 1).some((b) => b.distance < 0))
    assert(surfaces(o, x, z, 1).every((b) => !b.bottom))
  }
  const a = o.points[0]
  const x = (a[0] + o.points[1][0]) * 0.5,
    z = (a[1] + o.points[1][1]) * 0.5
  const deck = surfaces(o, x, z, o.clearance + 0.1).at(-1)!
  assert.equal(deck.bottom, o.clearance)
  assert(Math.abs(deck.distance) < 0.001)
  g.x = x
  g.z = z
  g.d = o.s * 4 - 0.01
  g.contact(o)
  assert(!g.taken.has(o.id))
  g.d = o.s * 4
  g.contact(o)
  assert(g.taken.has(o.id))
}
console.log(
  overpasses.length,
  'bridge clearances, supports and size gates,',
  lamps.length,
  'signal poles,',
  halted,
  'red to green approaches passed.',
)
