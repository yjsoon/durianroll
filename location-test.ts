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
