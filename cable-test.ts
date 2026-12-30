/** Clearance, map identities, controls and scoring for the Singapore Cable Car. */
import { strict as assert } from 'node:assert'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import * as T from 'three'
import { Game, type Sky, type Chunk } from './src/game'
import { cityItems, cityReplacements } from './src/districts'
import { cableArea, cableLines, cabinNames, hang, spot, connected } from './src/ropeway'
import { cableSite, cableSites, gondolaModel } from './src/cable-sites'
import { polygon } from './src/contact'
import { terrain, type Ridge } from './src/ridge'
import type { Pt } from './src/geo'
import { CableView } from './src/cable-view'

const read = (key: string) => JSON.parse(gunzipSync(readFileSync('public/map/' + key + '.bin')).toString())
const overview = read('overview'),
  sky: Sky[] = read('sky').sky,
  ridges: Ridge = read('ridges')
const g = new Game()
g.configure(overview, sky, cityItems())
assert.equal(cableSites.length, 17)
assert.equal(cityItems().filter((t) => cableSites.some((c) => c.name === t.name)).length, 17)
const check = (o: T.Group) => {
  const m = o.children[0] as T.Mesh
  assert(m.geometry.attributes.position.array.every(Number.isFinite), m.name)
  return m.geometry.attributes.position.count / 3
}
const record = cableSites.map((c) => [check(c.make()), check(c.makeFar())])
for (let j = 0; j < 3; j++) record.push([check(gondolaModel(j)), check(gondolaModel(j, true))])
console.log(
  'Triangles, near and far',
  record.reduce(([x, z], [a, b]) => [x + a, z + b], [0, 0]),
)
const structures: { x: number; z: number; r: number; h: number; lift: number; points: Pt[]; id: number }[] =
  []
for (let i = -3; i <= -2; i++)
  for (let j = 0; j <= 1; j++) {
    for (const [h, , , p, id] of (read(i + '_' + j) as Chunk).b) {
      const [x, z, w, b] = sky[id]
      if (!cableArea(x, z, 300) || cityReplacements.has(id)) continue
      const points: Pt[] = []
      for (let c = 0; c < p.length; c += 2) points.push([p[c], p[c + 1]])
      structures.push({
        x,
        z,
        r: Math.hypot(w, b) + 6,
        h: sky[id][4],
        lift: terrain(ridges, x, z),
        points,
        id,
      })
    }
  }
let low = 1000,
  what = '',
  floor = 1000,
  samples = 0
for (const [i, line] of cableLines.entries()) {
  assert(Math.abs(line.end - (i ? 885.8 : 1732.6)) < 0.1)
  for (const a of line.stops) {
    if (a.block !== undefined) assert(g.omitted.has(a.block))
    assert((a.index === 3 && i === 0) || Math.abs(a.base - terrain(ridges, a.x, a.z)) < 0.055)
    check(cableSite(a, false, true))
  }
  for (const hills of [false, true])
    for (let j = 0; j < line.stops.length - 1; j++) {
      const a = line.stops[j],
        b = line.stops[j + 1]
      for (const lane of [line.half, -line.half]) {
        const p = spot(line, b.s, lane, hills, j),
          q = spot(line, b.s, lane, hills)
        assert(Math.hypot(p.x - q.x, p.z - q.z, p.y - q.y) < 1e-5)
        for (let s = a.s; s <= b.s; s += 0.5) {
          samples++
          const { x, z, y } = spot(line, s, lane, hills, j)
          floor = Math.min(floor, y - hang - (hills ? terrain(ridges, x, z) : 0))
          for (const block of structures) {
            if (Math.abs(block.x - x) > block.r || Math.abs(block.z - z) > block.r) continue
            if (polygon(x, z, block.points, 0).distance > 1.6) continue
            const margin = y - hang - block.h - (hills ? block.lift : 0)
            if (margin < low) {
              low = margin
              what = block.id + ' at ' + s.toFixed(2) + 'm on ' + line.id + ' hills ' + hills
            }
          }
        }
      }
    }
}
console.log(
  'Clearance for',
  samples,
  'cabin poses. Ground',
  floor.toFixed(3),
  'm. Nearest building',
  low.toFixed(3),
  'm',
  what,
)
assert(floor > 0.3 && low > 0.3)
const traffic = g.cables!
const scene = new CableView()
scene.update(g)
assert.equal(traffic.byId.size, 126)
for (let j = 0; j < 3; j++) {
  const car = traffic
    .run(j === 2 ? 1 : 0, 10, false, g.taken)
    .find((t) => t.idx === j && t.lift > (j === 2 ? 13 : 23))!
  assert(car && car.name === cabinNames[j])
  g.x = car.x
  g.z = car.z
  g.d = j === 2 ? 21.59 : 21.6
  g.onDeck = false
  g.contact(car)
  assert.equal(g.taken.has(car.id), false)
  g.d = Math.max(21.6, car.lift + 0.01)
  traffic.contact(10, g.taken, g.x, g.z, g.d, (t) => g.contact(t))
  assert(g.taken.has(car.id))
  assert(g.hasFind(car))
  assert(!g.result && !g.showcase)
}
g.taken.add('LHarbourFront Tower Two')
assert(!connected(cableLines[0], 2, g.taken))
assert(!connected(cableLines[0], 1, g.taken))
assert(connected(cableLines[0], 0, g.taken))
assert(connected(cableLines[0], 3, g.taken))
scene.update(g)
for (const i of [1, 2]) assert(!scene.root.children[i].visible)
console.log('Cabins, altitude, souvenirs and station removal passed.')

import { CableRide } from './src/cable-ride'
for (const line of cableLines) {
  for (const hz of [5, 24, 30, 60, 144]) {
    for (const mode of ['brake', 'coast', 'fast', 'boost', 'idle']) {
      const player = new Game()
      const ride = (player.cableRide = new CableRide(line))
      Object.assign(player, ride.start)
      ride.place(player)
      player.step(1 / 60, 0, 0)
      assert.equal(player.elapsed, 0)
      assert.equal(player.count, 0)
      const steer = mode !== 'idle'
      ride.press(ride.lane)
      let frames = 0
      while (!player.result && frames < hz * 135) {
        const side = steer ? (ride.next?.lane ?? 0) : 0
        const steps = Math.ceil(90 / hz)
        for (let k = 0; k < steps; k++)
          player.step(1 / hz / steps, side, mode === 'brake' ? -1 : mode === 'fast' ? 1 : 0, mode === 'boost')
        assert(Number.isFinite(player.roof) && player.roof > 0)
        assert(player.d <= 3.601)
        frames++
      }
      assert(player.result)
      assert(!player.won)
      assert(!player.countdown)
      assert.equal(ride.next, undefined)
      assert.equal(ride.s, line.end)
      if (steer) {
        assert.equal(player.count, ride.rings.length, mode + ' ' + hz + ' ' + line.id)
        assert.equal(ride.longest, player.count)
      } else {
        assert(player.count > 0 && player.count <= Math.ceil(ride.rings.length * 0.62))
        assert(ride.longest <= 4)
      }
      const flags = [player.elapsed, player.count, player.x, player.z, ride.s]
      player.step(0.25, 1, 1, true)
      assert.deepEqual(flags, [player.elapsed, player.count, player.x, player.z, ride.s])
      if (hz === 60)
        console.log(
          line.title,
          mode,
          player.elapsed.toFixed(1) + 's',
          player.count + '/' + ride.cursor,
          'bells',
        )
    }
  }
}
