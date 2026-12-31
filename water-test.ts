import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import * as T from 'three'
import { Game, ring, makeProp, type Chunk, type Overview } from './src/game'
import { footway } from './src/promenade'
import { Art } from './src/art'
import { aboveWater, walkways } from './src/bay-paths'
import { Wake } from './src/wake'
import { surfaces } from './src/contact'
import { cityItems } from './src/districts'
import { museumPetals } from './src/landmarks'
import { lotusPools } from './src/lotus-pools'
import { Shore } from './src/water'
import { inPoly, mulberry } from './src/geo'
import { Harbour } from './src/harbour'
import { Cues, levels } from './src/ambience'
const read = (key: string) => JSON.parse(gunzipSync(readFileSync('public/map/' + key + '.bin')).toString())
const overview = read('overview') as Overview
const wet = new Shore(overview)
const land = overview.land.map(ring),
  water = overview.water.map(ring)
const g = new Game()
const rnd = mulberry(50377)
let count = 0
function compare(x: number, z: number) {
  const reference =
    !land.some((r, i) => !g.taken.has('i' + i) && inPoly(x, z, r)) || water.some((r) => inPoly(x, z, r))
  assert.equal(wet.wet(x, z, g.taken), reference, 'shoreline disagreement ' + x + ' ' + z)
  count++
}
// Test vertices as well as random points. Tiny islands, narrow canals and
// exact row boundaries used to be easy to miss with a raster water mask.
for (const r of land.concat(water)) {
  const p = r[Math.floor(rnd() * r.length)]
  compare(...p)
  compare(p[0] + rnd() * 1.25, p[1] + rnd() * 1.25)
}
for (let i = 0; i < 2000; i++) {
  if (i === 1000) g.taken.add('i1').add('i4').add('i12')
  compare(rnd() * 55000 - 30800, rnd() * 40000 - 26700)
}
g.taken.clear()
console.log(count, 'water samples agree with the unindexed land, waterways and removed islands')
const wake = new Wake({
  land: [
    [-20, -20, 0, -20, 0, 20, -20, 20],
    [7, -3, 14, -3, 14, 3, 7, 3],
  ],
  water: [[-9, -2, -7, -2, -7, 2, -9, 2]],
})
Object.assign(g, { x: -8, z: 0, onDeck: false, d: 2, vx: 0, vz: 0 })
const draw = (dt = 1 / 30) => {
  g.streetTime += dt
  g.elapsed += dt
  return wake.update(g, 0)
}
assert(draw())
assert.equal(wake.drops.count, 0)
assert(levels(g).waves > 0 && levels(g).street === 0)
g.passages.add([[8, 'bridge', [-11, 0, -6, 0]]])
assert(!draw())
assert.equal(levels(g).waves, 0)
g.x = 9
assert(!draw())
g.taken.add('i1')
assert(draw())
g.roof = 2
assert(!draw())
g.roof = 0
g.carriage = {} as any
assert(!draw())
assert(!wake.root.visible)
g.carriage = undefined
g.x = -0.004
g.vx = 3
assert(!draw())
assert.equal(wake.drops.count, 0)
g.x = 0.04
assert(draw())
const stamp = g.lastSplash
assert.equal(g.lastSplash, g.streetTime)
assert(draw())
assert(wake.drops.count > 9)
const notes: string[] = []
const cues = new Cues()
const audio = () =>
  cues.sample(g, g.streetTime, (id, gain) => {
    assert(gain > 0 && gain < 0.3)
    notes.push(id)
  })
audio()
audio()
assert.deepEqual(notes, ['plunge'])
const foam = (wake.root.children[0] as T.Mesh).geometry
const old = foam.getAttribute('position')
const indexes = foam.index!.array
let inside = 0,
  outside = 0
const radius = 4.75 / (60 * 0.075)
for (let i = 0; i < 180; i++) {
  const a = i * 0.075
  g.vx = 4.75 * Math.cos(a)
  g.vz = 4.75 * Math.sin(a)
  g.x = 2.4 + radius * Math.sin(a)
  g.z = -radius * Math.cos(a)
  assert(draw(1 / 60))
  assert(wake.drops.count <= 156)
  assert(foam.drawRange.count > 0 && foam.drawRange.count <= indexes.length)
  assert(old === foam.getAttribute('position'))
  assert(foam.index!.array === indexes)
  if (i > 90) {
    for (let j = 0; j < wake.drops.count; j++) {
      const e = wake.drops.instanceMatrix.array
      // Once a particle has left the ball it moves on its own trajectory.
      // Compare to the entire rolling circle, even a half-turn later.
      const d = Math.hypot(e[j * 16 + 12] - 2.4, e[j * 16 + 14])
      if (d > radius) outside++
      else inside++
    }
  }
  audio()
}
console.log('Outside and inside spray', outside, inside)
assert(outside > inside * 1.8, 'throw spray to the outside of a turn')
assert.equal(notes.length, 1)
assert(stamp === g.lastSplash)
assert(old.array.every(Number.isFinite))
assert(wake.drops.instanceMatrix.array.every(Number.isFinite))
const foamCount = foam.drawRange.count
draw(0)
assert.equal(foam.drawRange.count, foamCount)
const dropData = wake.drops.instanceMatrix.array.slice()
draw(0)
assert.deepEqual(wake.drops.instanceMatrix.array, dropData)
const port = new Harbour(read('harbour'))
const ferry = port.byId.get('hm27')!
g.d = 196
g.x = ferry.x
g.z = ferry.z
g.vx = g.vz = 0
wake.clear(g)
draw()
assert(g.waterContact)
wake.scoop(g, makeProp('paper', 2, g.x, g.z))
assert.equal(g.lastSplash, -100)
wake.scoop(g, ferry)
draw(0.067)
assert(wake.drops.count >= 25)
audio()
assert.deepEqual(notes, ['plunge', 'plunge'])
g.lastImpact = ferry
g.lastHit = g.elapsed
g.hitPower = 0.9
draw()
audio()
assert.equal(notes.length, 2, 'suppress a second sound inside cooldown')
for (let i = 0; i < 60; i++) draw()
assert.equal(wake.drops.count, 0)
g.vx = 90
draw()
assert(wake.drops.count > 0)
g.x = -11
g.z = 7
g.d = 2
g.vx = 0
assert(!draw())
assert(!wake.root.visible)
assert(!levels(g).waves)
g.d = 29000
g.sea = true
assert(!draw())
assert.equal(levels(g).waves, 0, 'size alone does not mean water')
g.x = 40
assert(draw())
g.won = true
assert(!draw())
assert(!wake.root.visible)
assert(!g.waterContact)
console.log(
  'Contact, bridge, replay, pooled wake, turn bias, impact, audio gating, teleport and final island passed',
)

// The three small pools are absent from the island-scale coastline.
// Cross the actual Olympic Walk kerbs in both directions. A roll on
// the dry strip between them stays quiet even with the foam fading out.
const pools = lotusPools.map(ring)
const bay = new Wake(overview, lotusPools)
const fruit = new Game()
fruit.onDeck = false
for (const [index, [x, z0, z1]] of [
  [368.4, -174, -156],
  [399.2, -155.5, -132.5],
  [419.6, -157.5, -139],
].entries()) {
  for (const sign of [1, -1]) {
    bay.clear(fruit)
    Object.assign(fruit, { x, d: 0.6, vz: sign * 1.8 })
    let hits = 0,
      entered = 0,
      exits = 0
    const start = sign === 1 ? z0 : z1
    for (let j = 0; j <= Math.floor((z1 - z0) / 0.06); j++) {
      fruit.z = start + sign * j * 0.06
      fruit.streetTime += 1 / 30
      fruit.elapsed += 1 / 30
      const before = fruit.waterContact
      const contact = bay.update(fruit, 0)
      const expected = inPoly(x, fruit.z, pools[index])
      assert.equal(contact, expected, 'pool ' + index + ' x ' + x + ' z ' + fruit.z)
      if (contact) hits++
      if (contact && !before) {
        entered++
        assert(bay.drops.count > 0)
        assert.equal(fruit.streetTime, fruit.lastSplash)
      }
      if (!contact && before) exits++
    }
    assert.equal(entered, 1)
    assert.equal(exits, 1)
    assert(hits > 200)
    assert(!fruit.waterContact)
    fruit.z = (z0 + z1) / 2
    fruit.d = 68
    assert.equal(bay.shore.contact(fruit), false, 'dry when survey ends')
  }
}
console.log(
  'Both directions across all three ArtScience Museum ponds, entry splash, dry kerbs and LOD passed',
)

// A 3D footbridge has a raised span and solid supports. A duplicate
// line at the water surface must not interrupt the wake beneath it.
const marina: Chunk['r'] = read('0_-1').r
fruit.d = 1.6
fruit.passages.add(marina, '0_-1')
fruit.roof = 0
const deck = marina.filter(([, name]) => name === 'The Helix')
assert.equal(deck.length, 12)
const span = deck.sort((a, b) => b[2].length - a[2].length)[0][2]
let beneath = 0
for (let j = 2; j < span.length; j += 2) {
  fruit.x = (span[j - 2] + span[j]) / 2
  fruit.z = (span[j - 1] + span[j + 1]) / 2
  if (!wet.wet(fruit.x, fruit.z, fruit.taken)) continue
  assert(bay.shore.contact(fruit), 'interrupted wake under The Helix at ' + fruit.x + ', ' + fruit.z)
  beneath++
}
assert(beneath >= 12)
fruit.roof = 9
assert(!bay.shore.contact(fruit))
fruit.passages.remove('0_-1')
console.log('Continuous surface contact at', beneath, 'water crossings under The Helix')

// The label and width alone are insufficient. Recheck every street index
// including the asphalt walkways, vehicle links and named bridge approaches.
let footCount = 0,
  vehicleSix = 0,
  walkSix = 0,
  metres = 0
const types = new Map<number, number>()
const bridged = new Map<string, number>()
for (const file of readdirSync('public/map').filter((k) => /^-?\d+_-?\d+\.bin$/.test(k))) {
  const key = file.slice(0, -4)
  const data = read(key) as Chunk
  walkways(key, data.r)
  for (const road of data.r) {
    const [width, name, path] = road
    if (!road.foot) {
      if (width === 6) vehicleSix++
      continue
    }
    footCount++
    if (width === 6) walkSix++
    types.set(road.foot, (types.get(road.foot) ?? 0) + 1)
    for (let i = 2; i < path.length; i += 2)
      metres += Math.hypot(path[i] - path[i - 2], path[i + 1] - path[i - 1])
    if (aboveWater(road)) continue
    const mesh = new Art()
    footway(mesh, path, width, road.foot, path[0], path[1], 260)
    assert(mesh.p.length > 0 && mesh.p.every(Number.isFinite))
    assert.equal(mesh.c.length, mesh.p.length)
    assert(mesh.i.every((i) => i >= 0 && i * 3 < mesh.p.length))
    const far = new Art()
    footway(far, path, width, road.foot, path[0] + 22000, path[1], 260)
    assert.equal(far.p.length, 0)
  }
  if (key === '-1_-1') {
    fruit.passages.add(data.r, key)
    fruit.roof = 0
    assert(data.r.some((r) => r[1] === 'Merlion Park' && r.foot === 1))
    assert(data.r.some((r) => r[1] === 'Jubilee Bridge' && r.foot === 1))
    for (const road of data.r) {
      if (!aboveWater(road)) continue
      const [, name, p] = road
      for (let j = 2; j < p.length; j += 2) {
        fruit.x = (p[j] + p[j - 2]) * 0.5
        fruit.z = (p[j + 1] + p[j - 1]) * 0.5
        if (!wet.wet(fruit.x, fruit.z, fruit.taken)) continue
        assert(bay.shore.contact(fruit), 'interrupted wake at ' + name + ' ' + fruit.x + ',' + fruit.z)
        bridged.set(name, (bridged.get(name) ?? 0) + 1)
      }
    }
    fruit.passages.remove(key)
  }
}
assert.deepEqual([footCount, walkSix, vehicleSix], [505, 477, 16])
assert(Math.abs(metres - 37286.7) < 0.1)
assert.equal(types.size, 6)
assert.equal(types.get(6), 16)
for (const name of ['Jubilee Bridge', 'Cavenagh Bridge']) assert((bridged.get(name) ?? 0) > 3)
console.log(
  footCount,
  'pedestrian segments,',
  metres.toFixed(1),
  'm and',
  vehicleSix,
  'six-metre streets preserved. Verified crossings',
  Object.fromEntries(bridged),
)

// Include the obstacle pass in a real roll. The old museum cylinder
// stopped a 3.9 m durian inside open water at (384,-169). A smaller
// one should cross the whole pool and bounce on the 2 m podium.
const museum = cityItems().find((it) => it.name === 'ArtScience Museum')!
for (const d of [0.6, 1.15, 3.9]) {
  const g = new Game()
  Object.assign(g, { x: 388, z: -176, yaw: -2.587, d, onDeck: false, items: [], special: [museum] })
  bay.clear(g)
  const speed = d > 3 ? 6 : 1.5
  let water = 0,
    spray = 0,
    clear = false,
    edge = false
  for (let n = 0; n < (120 * 36) / speed; n++) {
    g.step(1 / 120, 0, 1)
    if (bay.update(g, 0)) {
      water++
      spray += bay.drops.count
    } else if (water) clear = true
    const base = surfaces(museum, g.x, g.z, d + g.roof)[0]
    if (d < 2) assert(base.distance >= d * 0.489, 'through a podium')
    if ((base.distance <= d * 0.501 && d < 2) || (g.roof > 1.9 && d > 3)) {
      edge = true
      break
    }
  }
  assert(clear && edge && spray > 0, 'cannot reach the museum across water at ' + d)
  assert(!g.taken.has(museum.id))
}
for (const { angle, sections } of museumPetals) {
  const x = museum.x + Math.cos(angle) * sections[6].x
  const z = museum.z + Math.sin(angle) * sections[6].x
  const low = surfaces(museum, x, z, 1)
  assert.equal(low.length, 1)
  const raised = surfaces(museum, x, z, 66)
  assert(raised.some((h) => h.bottom === 11 && h.distance <= 1e-6))
}
console.log('Three rolling diameters crossed the pond. Checked museum plinth and ten raised petals')
