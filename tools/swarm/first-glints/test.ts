import assert from 'node:assert/strict'
import { firstGlint, firstGlintSize } from '../../../src/swarm/first-glints'
import type { Item } from '../../../src/items'

const food = (id: string, x: number, fields: Partial<Item> = {}): Item => ({
  id, x, z: 0, k: 3, s: 0.125, yaw: 0, name: 'Curry puff', r: 0.046, indoor: true, ...fields,
})
const taken = new Set(['taken'])
const g = {
  count: 4, x: 0, z: 0, d: 0.6, indoors: true,
  eligible: (it: Item) => it.s * 4 <= 0.6 && !taken.has(it.id) && !it.toss?.airborne,
  items: [
    food('behind camera', -0.2),
    food('tissue', 0.3, { k: 1 }),
    food('wrong floor', 0.4, { indoor: false }),
    food('taken', 0.5),
    food('oversize', 0.6, { s: 0.16 }),
    food('table', 0.7, { table: 't0' }),
    food('lifted', 0.8, { lift: 0.2 }),
    food('tiny', 0.9, { s: 0.081 }),
    food('tossed', 1, { toss: { airborne: true } as NonNullable<Item['toss']> }),
    food('special crown', 1.1, { k: 58, s: 0.15 }),
    food('paved trail', 1.2, { pavingY: 0 }),
    food('near', 2, { s: 0.082 }),
    food('next', 3, { z: 1 }),
    food('too far diagonally', 3.9, { z: 1 }),
  ],
}
const inView = (it: Item) => it.x > 0
assert.equal(firstGlint(g, inView)?.id, 'near', 'only eligible floor food in view during pickup five')
g.items.reverse()
assert.equal(firstGlint(g, inView)?.id, 'near', 'refresh order does not move the star')
taken.add('near')
assert.equal(firstGlint(g, inView)?.id, 'next', 'the collected food loses its star immediately')
taken.add('next')
assert.equal(firstGlint(g, inView), undefined, 'no star for out-of-range or rejected food')
g.count = 5
taken.clear()
assert.equal(firstGlint(g, inView), undefined, 'the sixth pickup uses ordinary glints')

const size = (t: number, steady = false) => firstGlintSize(0.125, t, steady, 1)
assert.ok(size(0) > size(1.2), 'ordinary motion gently pulses')
for (let t = 0; t < 6; t += 0.025) {
  assert.ok(size(t) >= 0.06 && size(t) < 0.08, 'never blink out or overwhelm the puff')
  assert.equal(size(t, true), size(0, true), 'reduced motion is constant')
}
assert.equal(firstGlintSize(0.125, 0, false, 0.035), 0.035, 'near-camera stars respect the projected cap')
assert.ok(firstGlintSize(0.125, 1.2, false, 0.035) < 0.035, 'the cap preserves the gentle pulse')
console.log('First glints: pickup cutoff, target eligibility, refresh order, replacement, and steady motion pass')
