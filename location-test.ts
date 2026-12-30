import assert from 'node:assert/strict'
import { Game } from './src/game'
import { readLocation, rollLink } from './src/location'
const g = new Game()
function check() {
  const url = rollLink('https://example.org/?private=both&trial=2#private', g)
  assert(!url.includes('private') && !url.includes('trial'))
  const p = readLocation(new URL(url).searchParams)!
  assert(Math.abs(g.x - p.x) < 0.009 && Math.abs(g.z - p.z) < 0.009)
  assert.equal(p.hall, g.indoors)
  assert(Math.abs(g.d - p.d) < 0.001)
  assert(Math.abs(Math.sin(g.yaw - p.yaw)) < 0.0001)
}
check()
const start = readLocation(new URLSearchParams('at=1.27850,103.84966&heading=30'))!
assert(start && !start.hall && Math.abs(start.x + 705.59) < 0.1 && Math.abs(start.z - 718.73) < 0.1)
Object.assign(g, start, { d: 18 })
check()
for (const at of [
  '',
  '1.285,',
  '-90,103.8',
  'NaN,103',
  '1.278,103.89&d=-.1',
  '1.278,103.89&heading=Infinity',
  '1,2,3',
])
  assert.equal(readLocation(new URLSearchParams('at=' + at)), undefined)
console.log('Shared outing round-trips, Singapore coordinates and invalid input passed.')

import { clearViewpoint } from './src/location'
import { polygon } from './src/contact'
import { cbdBase, cbd } from './src/cbd'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { Boom } from './src/boom'
const read = (key: string) => JSON.parse(gunzipSync(readFileSync('public/map/' + key + '.bin')).toString())
const street = new Game()
street.configure(read('overview'), read('sky').sky, [])
street.loadOpenings(read('passages'))
const tile = read('-1_0')
street.passages.add(tile.r)
for (const [, , , p, i] of tile.b)
  if (!cbd.has(i))
    street.footprints.set(
      i,
      Array.from({ length: p.length / 2 }, (_, k) => [p[k * 2], p[k * 2 + 1]]),
    )
Object.assign(street, { x: start.x, z: start.z, yaw: start.yaw, d: 0.6, onDeck: false })
clearViewpoint(street)
assert.equal(street.x, start.x)
assert.equal(street.z, start.z)
const boom = new Boom()
const cast = (dt = 0) => boom.measure(street, street.d, street.d * 3.81, 0.1, 0, dt, 0)
assert.deepEqual(cast(), { radius: street.d * 3.81, lift: 0 })
for (const [idx, t] of cbd) {
  // At street level, test every lobby wall independently. Also check
  // the original podium footprint with a ball too big to fit underneath.
  const floors = t.arcade
    ? ([
        [1, t.arcade.parts.map((p) => p.wall)],
        [4.2, [cbdBase(idx)!]],
      ] as const)
    : ([[1, [cbdBase(idx)!]]] as const)
  for (const [d, faces] of floors)
    for (const face of faces) {
      const [x, z] = face[0]
      Object.assign(street, { x, z, d })
      clearViewpoint(street)
      for (const plan of faces)
        assert(polygon(street.x, street.z, plan, t.height).distance >= d * 0.49, t.name + ' ' + d)
      assert(Math.hypot(street.x - x, street.z - z) < 47, t.name)
    }
}
Object.assign(street, { x: -717.6, z: 707, d: 1, yaw: 2.09 })
const close = cast()
assert(close.lift >= 0 && close.radius < 3.81 && close.radius >= 2.28)
street.yaw -= Math.PI
const away = cast(1 / 60)
assert(away.radius > close.radius && away.radius < 3.81)
for (let j = 0; j < 180; j++) cast(1 / 60)
assert(cast(1 / 60).radius > 3.8)
assert.equal(street.elapsed, 0)
assert.equal(street.count, 0)
console.log('Clear coordinate preserved, blocked starts resolved, camera moves in and eases back out at SGX.')
