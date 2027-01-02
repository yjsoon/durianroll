/** Exercise the real streamed neighbourhood data and actor clock. */
import assert from 'node:assert/strict'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import * as T from 'three'
import { Game } from './src/game'
import { advance } from './src/motion'
import type { Item } from './src/items'
import {
  isAnimal,
  isCat,
  isBird,
  mynah,
  pigeon,
  rooster,
  hen,
  villageDog,
  corgi,
  communityCats,
  firstRider,
} from './src/neighbours'
import { addNeighbours, corridor, gather, scenes, type Crowd, type Habitat } from './src/habitats'
import { Pavements } from './src/pavements'
import { region } from './src/regions'
import { Actors } from './src/actors'
import { wardrobe, walkerPose, distantAnimal, dress } from './src/crowd'
import { animateRiders, joinRide, riderPose } from './src/riders'
import { bird } from './src/wildlife'
import { ionBase } from './src/orchard'
import { segDist } from './src/geo'
import { polygon } from './src/contact'
import streets from './src/street-files.json'

const folder = 'public/map/habitats/'
const files = readdirSync(folder)
  .filter((s) => s.endsWith('.bin'))
  .sort()
const expected = Array.from(new Set(streets.map((k) => region(k) + '.bin'))).sort()
assert.deepEqual(files, expected)
const seen = new Set<string>(),
  tiles = new Map<string, Habitat>(),
  counts = new Map<number, number>()
const totals = scenes.map(() => ({ count: 0, length: 0, people: 0, flocks: 0, pets: 0 }))
let corridors = 0,
  samples = 0,
  people = 0,
  animals = 0,
  tracks = 0,
  plazas = 0
const empty = { x: -1e6, z: 0, d: 0.6 }
let dogPair: Item[] | undefined, birds: Item[] | undefined
for (const file of files) {
  assert(statSync(folder + file).size < 340000)
  const data: Record<string, Habitat> = JSON.parse(gunzipSync(readFileSync(folder + file)).toString())
  for (const [key, tile] of Object.entries(data)) {
    const [x, z] = key.split('_').map((n) => Number(n) * 2048),
      { c, p } = tile
    assert.equal(region(key) + '.bin', file)
    assert(!tiles.has(key))
    tiles.set(key, tile)
    assert(c.length % 5 === 0)
    for (const [style, ...pts] of p) {
      assert([2, 3, 4].includes(style) && pts.length >= 4 && pts.length % 2 === 0)
      for (let i = 2; i < pts.length; i += 2)
        tracks += Math.hypot(pts[i] - pts[i - 2], pts[i + 1] - pts[i - 1]) * 0.1
    }
    for (let i = 0; i < c.length; i += 5) {
      ++corridors
      const band = c[i + 4],
        category = (band >> 6) & 15,
        party = (band >> 3) & 7
      const t = totals[category],
        group = corridor(c, i, x, z)
      assert(t && group.length > 0)
      const length = group[0].motion!.path.length
      assert(length >= 4 && length < 24.2)
      t.length += length
      t.people += band & 7
      t.count++
      if (band >> 10 === 5) plazas++
      if (category === 8) assert.equal(party, 0, 'Pets in a protected reserve')
      if (party === 7) assert.equal(category, 9)
      if (party === 2 && !dogPair) dogPair = group
      if (party === 3 && !birds) birds = group.filter((t) => isBird(t.k))
      if (party === 5) assert(group.some((a) => a.k === rooster) && group.some((a) => a.k === hen))
      if (party === 6) assert(group.filter((t) => t.k === 10).length >= 2)
      if (party === 3 || party === 4) ++t.flocks
      for (const item of group) {
        assert(!seen.has(item.id), item.id)
        seen.add(item.id)
        const m = item.motion!,
          [a, b, u, v] = m.path.line
        if (item.k === -4) people++
        else {
          assert(isAnimal(item.k))
          animals++
          counts.set(item.k, (counts.get(item.k) ?? 0) + 1)
          if (isCat(item.k) || item.k === villageDog || item.k === corgi) t.pets++
        }
        for (const time of [0, 8.3, 22.7, 179.94]) {
          advance(item, time, 0, empty)
          assert(Number.isFinite(item.yaw) && Number.isFinite(m.phase))
          assert(segDist(item.x, item.z, [a, b], [u, v]) < 0.415)
          // ION uses its own four-storey footprint in place of the survey block.
          if (Math.abs(item.x + 2673) < 115 && Math.abs(item.z + 2095) < 110)
            assert(polygon(item.x, item.z, ionBase.points, 1).distance > 0.2, item.id)
          ++samples
        }
      }
    }
  }
}
assert.deepEqual([...tiles.keys()].sort(), [...streets].sort())
assert(people > 126000 && animals > 35000 && tracks > 250000 && plazas > 200)
for (const k of [...communityCats, 10, villageDog, corgi, mynah, pigeon, hen, rooster])
  assert((counts.get(k) ?? 0) > 300)
const density = (n: number) => totals[n].people / totals[n].length
assert(density(6) > 3 * density(1) && density(6) > 1.45 * density(5))
assert(totals[4].flocks / totals[4].count > (5 * totals[1].flocks) / totals[1].count)
assert(totals[9].pets / totals[9].count > (6 * totals[1].pets) / totals[1].count)
assert(totals[1].pets > 3000 && totals[7].pets === 0)
console.log(
  corridors,
  'walks,',
  people,
  'pedestrians,',
  animals,
  'animals,',
  samples,
  'positions,',
  Math.round(tracks),
  'm of additional paths',
)
console.log([...counts].sort((a, b) => a[0] - b[0]))
const map = new Pavements()
const simple = { bollard: [], rail: [], foot: [[-2344, -2043, -2317, -2031]] }
for (const [key, habitat] of tiles)
  if (['-2_-1', '-2_-2', '-2_0', '-1_-5'].includes(key)) map.add(key, { ...simple, habitat })
function nearby(x: number, z: number, d = 1.6, time = 4.8) {
  return map.around(x, z, d).filter((t) => {
    if (!t.motion) return false
    advance(t, time, 0, empty)
    return Math.hypot(t.x - x, t.z - z) < 33
  })
}
const popular = nearby(-2315, -2029).filter((t) => t.k === -4),
  quiet = nearby(-2709, -24).filter((t) => t.k === -4)
console.log('Paragon and estate walkers in 33 m', popular.length, quiet.length)
assert(popular.length >= 14 && quiet.length < popular.length / 2)
assert(nearby(-855, -8517).filter((t) => t.k === corgi || t.k === villageDog).length >= 3)
const a = nearby(-2315, -2029)
map.remove('-2_-1')
assert(!map.hasNeighbours(-2315, -2029))
map.add('-2_-1', simple)
assert(nearby(-2315, -2029).some((t) => t.id.startsWith('foot')))
map.add('-2_-1', { ...simple, habitat: tiles.get('-2_-1') })
const b = nearby(-2315, -2029)
assert.deepEqual(
  a.sort((u, v) => u.id.localeCompare(v.id)),
  b.sort((u, v) => u.id.localeCompare(v.id)),
)
assert(b.every((t) => !t.id.startsWith('foot')))
assert.equal(map.around(-2315, -2029, 25).filter((t) => t.motion).length, 0)
// Ridership moves people about. It never changes what a pavement is worth or
// who a saved roll has already met.
const crowdAt = (x: number, z: number, night: boolean) => {
  const key = Math.floor(x / 2048) + '_' + Math.floor(z / 2048),
    { c } = tiles.get(key)!
  const cells = new Map<string, Crowd[]>(),
    surveyed = new Map<string, Item>()
  let j = 0
  addNeighbours(key, tiles.get(key)!, (u, v, crowd) => {
    const [i, k] = key.split('_').map((n) => Number(n) * 2048)
    for (const t of corridor(c, j, i, k)) surveyed.set(t.id, t)
    j += 5
    if (Math.hypot(u - x, v - z) > 200) return
    const cell = Math.floor(u / 96) + '/' + Math.floor(v / 96)
    cells.set(cell, [...(cells.get(cell) ?? []), crowd])
  })
  let people = 0,
    before = 0
  for (const crowds of cells.values()) {
    const walkers = gather(crowds, night).filter((t) => t.k === -4),
      count = crowds.reduce((n, crowd) => n + crowd.surveyed, 0)
    assert(Math.abs(walkers.reduce((n, t) => n + t.share!, 0) - count) < 1e-6)
    assert(walkers.length > 0 || !count)
    for (const t of walkers) {
      const known = surveyed.get(t.id)
      if (known) assert.deepEqual([t.s, t.motion!.walk, t.motion!.path.line], [known.s, known.motion!.walk, known.motion!.path.line])
    }
    people += walkers.length
    before += count
  }
  return people / before
}
const raffles = crowdAt(-520, 137, false)
assert(raffles > 2 && raffles > crowdAt(-520, 137, true) * 1.05)
assert(crowdAt(-2710, -2157, false) > 1.5)
assert(crowdAt(-855, -8517, false) < 1)
assert(crowdAt(-7733, -16808, true) > crowdAt(-7733, -16808, false))
const colourways = new Set<number>()
for (const t of popular) colourways.add(wardrobe(t.id))
assert(colourways.size >= 3)
for (let j = 0; j < 6; j++) {
  const g = walkerPose(j, 1, false, 0),
    h = walkerPose(j, 1, false, 2)
  assert.equal(h.attributes.position, g.attributes.position)
  assert.notDeepEqual(h.attributes.color.array, g.attributes.color.array)
  assert(walkerPose(j, 1, true, 2).attributes.position.count < g.attributes.position.count * 0.5)
}
const city = new Game()
city.x = -2315
city.z = -2029
city.onDeck = false
city.d = 1.6
city.streetTime = 4.8
city.items = b
const actors = new Actors()
actors.update(city, new T.Vector3(city.x - 4, 3, city.z - 2), 0)
const far = Array.from(actors.active).filter((mesh) => mesh.count > 0 && !mesh.castShadow)
assert(far.length > 0)
// A full buffer is legal. A crowded scene must grow instead of silently
// dropping the extra walkers, pets and vehicles. Duplicate the visible
// Orchard scene in place so every copy has the exact same culling result.
const originals = new Map([...actors.active].map((m) => [m, m.count]))
const streetActors = city.actors
for (const copies of [5, 67, 1]) {
  city.actors = streetActors.flatMap((t) => Array(copies).fill(t))
  actors.update(city, new T.Vector3(city.x - 4, 3, city.z - 2), 0)
  assert.equal(actors.active.size, originals.size)
  for (const [m, n] of originals) {
    assert.equal(m.count, n * copies)
    assert(m.count <= m.instanceMatrix.count)
    assert.equal(m.instanceMatrix.updateRanges[0].count, m.count * 16)
  }
}
city.actors = streetActors
const sample = popular.find((t) => wardrobe(t.id) > 0)!
const passenger = firstRider + sample.motion!.walk!,
  piece = new T.Group()
piece.add(new T.Mesh())
joinRide(piece, sample.id, passenger)
animateRiders([piece], 7.6)
const pose = riderPose(passenger, piece.userData.rider.frame)
assert.equal((piece.children[0] as T.Mesh).geometry, dress(pose, passenger - firstRider, wardrobe(sample.id)))
for (const k of [pigeon, mynah, hen, rooster]) {
  for (let i = 0; i <= 4; i++) {
    const g = bird(k, 0, false, i * 0.25)
    g.computeBoundingBox()
    assert(g.boundingBox!.min.y >= -0.002)
    assert(distantAnimal(k).attributes.position.count < g.attributes.position.count * 0.3)
  }
}
assert(dogPair && birds)
const dog = dogPair.find((t) => isAnimal(t.k))!,
  walker = dogPair[0]
assert(walker.k === -4)
for (let i = 0; i < 60 * 45; i++) {
  advance(dog, i / 60, 1 / 60, empty)
  advance(walker, i / 60, 1 / 60, empty)
  assert(Math.abs(Math.hypot(dog.x - walker.x, dog.z - walker.z) - 0.66) < 0.001)
}
const creature = birds[0]
const g = new Game()
g.onDeck = false
g.d = 0.7
advance(creature, 1, 0, empty)
g.x = creature.x
g.z = creature.z
advance(creature, 1, 0.01, g)
advance(creature, 1.44, 0.01, g)
assert(creature.lift! > 0.75)
g.contact(creature)
assert(!g.taken.has(creature.id))
advance(creature, 1.91, 0.01, g)
assert.equal(creature.lift, 0)
g.d = 4 * creature.s
g.x = creature.x
g.z = creature.z
g.contact(creature)
g.contact(creature)
assert.equal(g.count, 1)
assert(g.taken.has(creature.id))
console.log(
  'Walkers and dogs, outfits, courtyard distribution, bird takeoff, landing, pickup and reload passed.',
)
