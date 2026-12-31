import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { inPoly, segDist, type Pt } from '../../../src/geo'
import { KampongFlock, sites } from '../../../src/swarm/kampong-flock/flock'

const ring = (xy: number[]): Pt[] => Array.from({ length: xy.length / 2 }, (_, i) => [xy[i * 2], xy[i * 2 + 1]])
const tile = JSON.parse(gunzipSync(readFileSync('public/map/1_-6.bin')).toString()) as {
  r: [number, string, number[]][]
  b: [number, string, string, number[]][]
  a: [string, number[]][]
  t: [number, number, number][]
}
const edge = (x: number, z: number, line: Pt[], closed = false) =>
  Math.min(...line.slice(closed ? 0 : 1).map((p, i) => segDist(x, z, p, line[closed ? (i + line.length - 1) % line.length : i])))

for (const { x, z, radius } of sites) {
  const extent = radius + 0.48 // furthest adult geometry, even while pecking
  const lane = Math.min(...tile.r.map(([width, , xy]) => edge(x, z, ring(xy)) - width * 0.5))
  assert.ok(lane - extent >= 8, `Only ${lane - extent} m clear of the nearest street/path`)
  for (const [, , , xy] of tile.b) {
    const wall = ring(xy)
    assert.ok(!inPoly(x, z, wall) && edge(x, z, wall, true) > extent + 2)
  }
  for (const [tx, tz] of tile.t) assert.ok(Math.hypot(x - tx, z - tz) > extent + 1)
  assert.ok(tile.a.some(([kind, xy]) => kind === 'green' && inPoly(x, z, ring(xy)) && edge(x, z, ring(xy), true) > extent))
  console.log(`${x}, ${z}: ${(lane - extent).toFixed(1)} m clear of mapped routes`)
}

for (const hz of [20, 30, 60]) {
  const flock = new KampongFlock(), site = sites[0]
  const roll = { x: site.x, z: site.z + 5, d: 0.6, sea: false, tunnel: false, indoors: false }
  const tick = () => {
    flock.step(roll, 1 / hz)
    for (const { site, birds } of flock.active) {
      for (const b of birds) assert.ok(Math.hypot(b.x - site.x, b.z - site.z) <= site.radius + 1e-8)
    }
  }
  tick()
  assert.equal(flock.active.length, 2)
  const [hen, ...chicks] = flock.active[0].birds
  assert.equal(chicks.length, 4)
  const henGap = () => Math.hypot(hen.x - roll.x, hen.z - roll.z)
  const chickGap = () => Math.max(...chicks.map((b) => Math.hypot(b.x - hen.x, b.z - hen.z)))
  let adultPeck = false, chickPeck = false
  for (let i = 0; i < 3 * hz; i++) {
    tick()
    adultPeck ||= hen.peck > 0.8
    chickPeck ||= chicks.some((b) => b.peck > 0.8)
  }
  assert.ok(adultPeck && chickPeck, `Hen and chicks forage at ${hz} Hz`)
  roll.x = hen.x - 0.08
  roll.z = hen.z + 0.5
  const before = henGap()
  for (let i = 0; i < hz; i++) tick()
  assert.ok(henGap() > before + 0.55, `Hen should yield ground to the roll at ${hz} Hz`)
  let widest = chickGap()
  for (let i = 0; i < 7 * hz; i++) {
    // Keep pressing them from different angles, including along the reserve rim.
    roll.x = hen.x + 0.75 * Math.cos(i / hz)
    roll.z = hen.z + 0.75 * Math.sin(i / hz)
    tick()
    widest = Math.max(widest, chickGap())
    assert.ok(hen.peck === 0, 'Flushed hens should not peck')
  }
  roll.x = site.x
  roll.z = site.z + 5
  for (let i = 0; i < 6 * hz; i++) tick()
  assert.ok(chickGap() < 1.5 && chickGap() < widest, `Brood should close up once the roll leaves at ${hz} Hz`)
  roll.x += 1000
  tick()
  assert.equal(flock.active.length, 0)
  roll.x -= 1000
  tick()
  assert.equal(flock.active.length, 2)
  roll.tunnel = true
  tick()
  assert.equal(flock.active.length, 0)
}
console.log('Kampong flock: site clearance, peck, yield, regroup and lifetime at 20/30/60 Hz')
