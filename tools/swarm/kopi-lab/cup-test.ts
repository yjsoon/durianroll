import assert from 'node:assert/strict'
import * as T from 'three'
import { Cup } from '../../../src/swarm/kopi-lab/cup'
import type { View } from '../../../src/view'

// Isolate the vertices that a renderer actually receives. Test the liquid
// independently of the decorative walls, highlights and lid.
const shell = new T.Group(), pivot = new T.Group()
const game = { steady: false, traction: { lean: 0, brake: 0 } }
const view = { shell, game } as View
const cup = new Cup(0xba6034)
shell.add(pivot)
pivot.add(cup.glass)
const liquid = cup.glass.getObjectByName('Kopi • pour') as T.Mesh
const { geometry } = liquid
function extent() {
  const n = geometry.drawRange.count
  const p = geometry.attributes.position
  assert(n > 3 && n <= p.count)
  let min = Infinity, max = -Infinity
  for (let i = 0; i < n; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i)
    assert(Math.hypot(x, z) < 0.32001, 'sealed wall')
    assert(y >= 0.10999 && y <= 0.71001, 'foot and lid')
    min = Math.min(min, y)
    max = Math.max(max, y)
  }
  return { min, max }
}
for (const parts of [0, 1, 2]) {
  shell.rotation.set(0, 0, 0)
  pivot.rotation.set(0, 0, 0)
  cup.update(view, parts, 0)
  const upright = extent()
  assert(Math.abs(upright.max - 0.11 - 0.60 * (0.24 + parts * 0.31)) < 1e-5)
  // Exactly 180 degrees was a degenerate case for the old vector lerp.
  shell.rotation.x = Math.PI
  for (let frame = 0; frame < 90; frame++) {
    cup.update(view, parts, 1 / 60)
    extent()
  }
  const flipped = extent()
  assert(Math.abs(flipped.max - 0.71) < 1e-5)
  assert(Math.abs(flipped.max - flipped.min - (upright.max - upright.min)) < 1e-5)
}
game.traction.lean = 1
game.traction.brake = 1
cup.update(view, 2, 1 / 30)
const bank = extent()
assert(bank.min < 0.19)
game.steady = true
cup.update(view, 2, 1 / 30)
assert(Math.abs(extent().min - 0.194) < 1e-5)
game.steady = false
for (let frame = 0; frame < 1800; frame++) {
  pivot.rotation.set(frame * 0.003, frame * 0.23, -frame * 0.033)
  shell.rotation.set(frame * 0.107, frame * 0.09, frame * 0.021)
  game.traction.lean = Math.sin(frame * 0.7)
  game.traction.brake = Math.cos(frame * 0.37)
  cup.update(view, 2, 1 / 30, { tint: 0x552913, level: frame < 900 ? 0.52 : 0.86 })
  extent()
}
console.log('Hot and cold tumblers retained all three fill levels through inversions, braking and 1,800 turns.')
