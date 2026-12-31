import assert from 'node:assert/strict'
import { readFileSync, statSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import * as T from 'three'
import { Art } from './src/art'
import { Central } from './src/central'
import { cityItems, isSite } from './src/districts'
import { jelutongTower, jelutongColumns } from './src/forest-tower'
import { Forest, macRitchieStart, type ForestData, type TrailSection } from './src/forest'
import { Groves } from './src/groves'
import { addFixtures, fixture } from './src/grounds'
import { along, dist, lineLength } from './src/geo'
import { surfaces, yields } from './src/contact'
import { model, smallModel, specs } from './src/props'
import { keruing, petai, rhododendron, taro, trailMarker, giantTaro } from './src/forest-art'
import { forestPaint } from './src/forest-paint'
import { rainforestTree } from './src/forest-canopy'
import { Pollinators } from './src/forest-wings'
import { Game, canTake, ring, type Item } from './src/game'
import { place } from './src/guide'
import { advance } from './src/motion'
import { macaque, mynah } from './src/neighbours'
import { Shore } from './src/water'
import files from './src/forest-files.json'
import streets from './src/street-files.json'

const read = (id: string) => JSON.parse(gunzipSync(readFileSync('public/map/' + id + '.bin')).toString())
const start = macRitchieStart
const key = Math.floor(start.x / 2048) + '_' + Math.floor(start.z / 2048)
const land = read(key)
const survey = {
  ...read('streets/' + key),
  grounds: read('grounds/' + key),
  forest: read('forest/' + key) as ForestData,
}
const shore = new Shore(read('overview'))
const taken = new Set<string>()
const trails = new Forest()
const items: Item[] = []
const names = new Set<string>()
const groups = new Set<string>()
const ids = new Set<string>()
let m = 0,
  kmPosts = 0,
  crowns = 0,
  bytes = 0,
  rails = 0,
  monkeys = 0,
  shrubs = 0,
  flowers = 0
for (const tile of files) {
  const size = statSync('public/map/forest/' + tile + '.bin').size
  assert(size < 50000 && streets.includes(tile))
  bytes += size
  const data: ForestData = read('forest/' + tile)
  trails.add(tile, data, (_, __, make) => items.push(...make()))
  const sections = trails.paths.get(tile)!
  assert.equal(sections.length, data.paths.length)
  const [x, z] = tile.split('_').map((n) => Number(n) * 2048)
  for (const [u, v] of data.blooms ?? []) {
    assert(!shore.wet(x + u * 0.1, z + v * 0.1, taken))
    flowers++
  }
  for (const s of sections) {
    names.add(s.name)
    assert(s.path.length > 0 && s.path.length < 36.5)
    for (let j = 1; j < s.points.length; j++) assert(s.path.distance[j] > s.path.distance[j - 1])
    assert(trails.onPath(s.x, s.z))
    m += s.path.length
  }
  if (data.parallel) {
    const grounds = read('grounds/' + tile)
    for (const i of data.parallel) assert.equal(grounds.w[i][0], 0)
  }
  for (const i of data.shore ?? []) assert(sections[i] && sections[i].style !== 1)
}
for (const name of [
  'MacRitchie Nature Trail',
  'Prunus Trail',
  'Petai Trail',
  'Chemperai Trail',
  'Bukit Timah Summit',
  'Hanguana Trail',
  'Venus Loop',
])
  assert(names.has(name))
assert(names.size >= 24 && m > 25500 && bytes < 100000 && flowers > 500)
for (const item of items) {
  assert.equal(ids.has(item.id), false, item.id)
  ids.add(item.id)
  assert([item.x, item.z, item.s, item.yaw].every(Number.isFinite) && item.s > 0)
  if (item.crown) {
    crowns++
    assert(item.s >= 5 && item.s <= 31)
    assert(!shore.wet(item.x, item.z, taken))
    assert(!trails.onPath(item.x, item.z, 2.2), item.id)
  }
  if (item.k === giantTaro) {
    shrubs++
    assert(!shore.wet(item.x, item.z, taken))
    assert(!trails.onPath(item.x, item.z, 0.8), item.id)
  }
  if (item.k === trailMarker) {
    assert(item.stop && !shore.wet(item.x, item.z, taken))
    if (/km$/i.test(item.stop)) kmPosts++
  }
  if (item.rail) {
    rails++
    assert(item.rail <= 2.601)
  }
  if (item.k === macaque || item.k === mynah) {
    assert(item.motion?.turn && item.motion.speed > 0)
    if (item.k === macaque) {
      monkeys++
      groups.add(item.id.startsWith('troop/') ? 'troop' : item.id.split('/wild/')[0])
    }
    // Clock-based movement covers pauses and both directions of a turn.
    const a = { x: 0, z: 0, d: 0.5 }
    let min = Infinity,
      max = -Infinity
    for (let t = 0; t <= 18; t += 0.36) {
      advance(item, t, 0.36, a)
      assert(Number.isFinite(item.yaw))
      assert(trails.onPath(item.x, item.z, 2.85), item.id)
      const axis = item.motion.path.line
      const moved = Math.hypot(item.x - axis[0], item.z - axis[1])
      min = Math.min(min, moved)
      max = Math.max(max, moved)
    }
    assert(max - min > 0.32, item.id)
  }
}

// Compare optional verge replacements to their source survey. A shifted
// bench keeps its identity across visits. The named huts replace generic
// pavilions only when the matching optional data is loaded.
let shifted = 0,
  duplicates = 0
for (const tile of files) {
  const { verge }: ForestData = read('forest/' + tile)
  if (!verge) continue
  const [west, north] = tile.split('_').map((x) => Number(x) * 2048)
  const grounds = read('grounds/' + tile)
  const positions = new Map<string, Item>()
  addFixtures(
    tile,
    { g: grounds.g },
    (x, z, make) => {
      const [item] = make()
      assert.equal(item.x, x)
      assert.equal(item.z, z)
      positions.set(item.id, item)
    },
    verge,
  )
  for (const row of verge) {
    const [i, kind, u, v] = row,
      entry = grounds.g[i]
    assert.deepEqual(entry.slice(0, 3), [u, v, kind])
    const source = fixture(west + 0.1 * u, north + 0.1 * v, entry)
    const current = positions.get(source.id)
    if (row.length === 4) {
      assert(!current && kind === 81)
      assert(
        items.some(
          (t) =>
            t.id.startsWith('hut/') &&
            t.name.endsWith(' Hut') &&
            Math.hypot(t.x - source.x, t.z - source.z) < 18,
        ),
      )
      duplicates++
      continue
    }
    assert(current && current.k === kind)
    assert(Math.hypot(current.x - source.x, current.z - source.z) < 8)
    assert(!shore.wet(current.x, current.z, taken))
    assert(!trails.onPath(current.x, current.z, kind === 81 ? 2.85 : 0.75))
    shifted++
  }
}
assert(shifted >= 20 && duplicates >= 2)
assert.equal(items.filter((t) => t.id.startsWith('hut/')).length, 8)
const junction = items.filter((t) => t.id === 'trailsign/4313' || t.id === 'trailsign/4310')
assert(junction.length === 2 && junction.every((t) => !trails.onPath(t.x, t.z, 0.8)))
assert(crowns > 6000 && kmPosts > 10 && rails > 100 && groups.size > 60 && monkeys > 150)
assert(items.some((t) => t.stop === '0/11 KM') && items.some((t) => t.stop === 'Petai Hut'))
assert.equal(trails.place(start.x, start.z), 'MacRitchie Nature Trail')
assert.equal(trails.place(-2229.96, -6711.67), 'Prunus Trail')
assert.equal(trails.place(17, -1698), undefined)
assert(shrubs > 2500)
const taroPlant = items.find((t) => t.k === giantTaro && Math.hypot(t.x - start.x, t.z - start.z) < 6)!
assert(taroPlant && specs[giantTaro][0] === 'Giant taro')
assert(!canTake(5.119, taroPlant.s) && canTake(5.12, taroPlant.s))
assert(yields(taroPlant, start.d))
assert(
  surfaces(taroPlant, taroPlant.x, taroPlant.z, 0.15)[0].distance >
    surfaces(taroPlant, taroPlant.x, taroPlant.z, 1)[0].distance,
)
const full = model(giantTaro),
  simple = smallModel(giantTaro)
assert(simple.index!.count * 3 < full.index!.count)
for (const plant of [full, simple]) {
  plant.computeBoundingBox()
  const box = plant.boundingBox!
  assert(Math.abs(box.max.y - 1) < 0.001 && Math.abs(box.min.y) < 0.001)
  assert(box.max.x > 0.29 && box.max.z > 0.29)
}
// Paint each block once. All surfaces must be valid indexed triangles.
let faces = 0
for (const tile of files) {
  forestPaint(trails, tile, read('forest/' + tile), (_, __, bake) => {
    const art = new Art()
    bake(art)
    assert.equal(art.p.length, art.c.length)
    assert.equal(art.p.length, art.n.length)
    assert(art.p.every(Number.isFinite) && art.n.every(Number.isFinite))
    assert(art.i.length % 3 === 0 && art.i.every((i) => i >= 0 && i * 3 < art.p.length))
    faces += art.i.length / 3
  })
}
const trees = [5, 6, 7].map((form) => rainforestTree(form))
assert(trees[2].index!.count * 4 < trees[0].index!.count)
for (const model of trees) {
  model.computeBoundingBox()
  const box = model.boundingBox!
  assert(box.max.y >= 0.92 && box.max.y < 1.12 && box.min.y < 0.025)
  model.dispose()
}
// The boardwalk covers water. Moving off the timber exposes the
// reservoir, unloading the street tile also restores the water surface.
const g = new Game()
Object.assign(g, start, { onDeck: false, cinematic: false })
g.pavements.add(key, survey)
const wetPath = trails.paths.get(key)!.find((s) => s.style === 1 && shore.wet(s.x, s.z, taken))!
assert(wetPath)
g.x = wetPath.x
g.z = wetPath.z
assert(!shore.contact(g))
g.pavements.remove(key)
assert(shore.contact(g))
assert(!g.pavements.forest.onPath(g.x, g.z))
const root = new T.Group()
const butterflies = new Pollinators(root)
const swarm = root.children[0] as T.InstancedMesh
butterflies.add(key, survey.forest.blooms!)
Object.assign(g, start)
butterflies.update(g)
assert(swarm.visible && swarm.count >= 2 && swarm.count <= 28)
const pose = Array.from(swarm.instanceMatrix.array)
butterflies.update(g)
assert.deepEqual(Array.from(swarm.instanceMatrix.array), pose)
g.streetTime += 0.22
butterflies.update(g)
assert.notDeepEqual(Array.from(swarm.instanceMatrix.array), pose)
butterflies.remove(key)
butterflies.update(g)
assert(!swarm.visible)
// A player can hold forward to find the troop and earn its size
// requirement with real pickups in either mode, with or without boost.
for (const quick of [true, false]) {
  for (const boost of [true, false]) {
    const player = new Game()
    Object.assign(player, start, { onDeck: false, quick, countdown: quick, cinematic: false, streetTime: 0 })
    player.pavements.add(key, survey)
    player.refresh([land])
    assert.equal(place(player), 'MacRitchie Nature Trail')
    const first = player.items.find((t) => t.id === 'troop/0')!
    assert(first && !player.eligible(first))
    const flora = new Set<number>()
    const encounters: number[] = []
    let travel = 0
    const bumps: string[] = []
    player.bump = (t) => bumps.push(t.id)
    player.pickup = (t) => {
      assert(canTake(player.d, t.s), t.id)
      if (t.k === macaque) encounters.push(travel)
      else if (!encounters.length) flora.add(t.k)
    }
    for (let i = 0; i < 9 * 60 && travel < 33; i++) {
      player.step(1 / 60, 0, 1, boost)
      travel = Math.hypot(player.x - start.x, player.z - start.z)
    }
    assert.deepEqual(bumps, [])
    assert(travel >= 33 && player.count >= 20 && player.d >= 4.05)
    for (const k of [keruing, petai, rhododendron, taro]) assert(flora.has(k))
    assert(encounters.length >= 2 && encounters[0] > 8 && encounters[0] < 15)
    assert(encounters[1] - encounters[0] > 4)
  }
}
// The surveyed lookout is a permanent site. It remains available after
// the camera passes the street layer, and changes detail without popping
// back into the skyline after it goes into the collection.
const tower = cityItems().find((it) => it.id === 'LJelutong Tower')!
assert(tower && isSite(tower) && tower.r < 3.5)
assert.deepEqual([tower.x, tower.z, tower.s], [-5516.37, -7333.53, 21.7])
assert.equal(trails.place(tower.x, tower.z), 'Sime Track')
assert(!trails.onPath(tower.x, tower.z, tower.r))
const scene = new T.Scene()
const central = new Central(scene)
assert(central.replaceCivic(tower.name, true, false, 1.7))
const distant = scene.getObjectByName(tower.name)!
assert(distant.visible && distant.position.equals(new T.Vector3(tower.x, 1.7, tower.z)))
assert(!central.replaceCivic(tower.name, true, true, 1.7) && !distant.visible)
const triangles = [jelutongTower.make(), distant].map((group) => {
  assert.equal(group.children.length, 1)
  const geometry = (group.children[0] as T.Mesh).geometry
  const { position, normal } = geometry.attributes
  assert.equal(position.count, normal.count)
  geometry.computeBoundingBox()
  const { min, max } = geometry.boundingBox!
  assert(Math.abs(min.y) < 0.02 && Math.abs(max.y - tower.s) < 0.04)
  for (let i = 0; i < normal.count; i++)
    assert(Math.hypot(normal.getX(i), normal.getY(i), normal.getZ(i)) > 0.99)
  return position.count / 3
})
assert(triangles[0] < 6000 && triangles[1] < triangles[0] * 0.26)
// A durian under the first platform fits beside the spiral stairs.
// The four steel columns and the stairs themselves are always solid.
const tiny = new Game()
Object.assign(tiny, { d: 0.7, x: tower.x - 1.36, z: tower.z + 1.02 })
const open = [tiny.x, tiny.z]
tiny.contact(tower)
assert.deepEqual([tiny.x, tiny.z], open)
for (const [x, z] of [[tower.x, tower.z], ...jelutongColumns]) {
  Object.assign(tiny, { x, z })
  tiny.contact(tower)
  assert(Math.hypot(tiny.x - x, tiny.z - z) > 0.56)
}
// Roll into it at street scale, then grow past the tile cut-off and
// catch it exactly once at the four-times gate. The roll continues.
const roller = new Game()
Object.assign(roller, { d: start.d, x: tower.x, z: tower.z + 12, yaw: 0, onDeck: false, cinematic: false })
roller.special = [tower]
let bumps = 0
roller.bump = () => bumps++
for (let i = 0; i < 180; i++) roller.step(1 / 60, 0, 1, false)
assert(bumps > 0 && roller.count === 0)
roller.d = tower.s * 4 - 0.01
roller.contact(tower)
assert(!roller.taken.has(tower.id))
roller.d = tower.s * 4
roller.step(1 / 60, 0, 1, false)
roller.contact(tower)
assert(roller.taken.has(tower.id) && !roller.showcase && !roller.won)
assert.deepEqual([roller.count, roller.landmarks, roller.finds[0].id], [1, 1, tower.id])
assert(!central.replaceCivic(tower.name, !roller.taken.has(tower.id), false, 1.7) && !distant.visible)
console.log({
  tower: triangles,
  metres: Math.round(m),
  paths: names.size,
  crowns,
  kmPosts,
  shifted,
  duplicates,
  flowers,
  shrubs,
  rails,
  groups: groups.size,
  monkeys,
  faces,
  bytes,
})

// Longer regression pass over the actual decoded and rounded trail geometry.
// Each run holds its initial diameter so earlier pickups cannot conceal
// a blocked section. Chain contiguous sections across survey tile edges.
function rollTrails(d: number) {
  const game = new Game()
  game.configure(read('overview'), read('sky').sky, cityItems())
  game.groves = new Groves(read('greenery'))
  game.air = game.mrt = game.cables = undefined
  game.quick = game.countdown = game.cinematic = game.onDeck = false
  const chunks = files.map((tile) => {
    const chunk = read(tile)
    for (const [, , name, flat, index] of chunk.b) {
      if (game.omitted.has(index)) continue
      game.footprints.set(index, ring(flat))
      if (name) game.names.set(index, name)
    }
    game.pavements.add(tile, {
      ...read('streets/' + tile),
      grounds: read('grounds/' + tile),
      forest: read('forest/' + tile),
    })
    return chunk
  })
  const left = new Set([...game.pavements.forest.paths.values()].flat())
  const linked = (a: TrailSection, b: TrailSection) =>
    a.name === b.name && dist(a.points.at(-1)!, b.points[0]) < 0.01
  let metres = 0,
    steps = 0,
    runs = 0
  const hz = 30
  while (left.size) {
    const pieces = [...left]
    let section = pieces.find((p) => !pieces.some((q) => linked(q, p))) ?? pieces[0]
    const points = [...section.points]
    left.delete(section)
    while (true) {
      const next = [...left].find((p) => linked(section, p))
      if (!next) break
      section = next
      points.push(...next.points.slice(1))
      left.delete(next)
    }
    metres += lineLength(points)
    runs++
    Object.assign(game, { d, x: points[0][0], z: points[0][1], vx: 0, vz: 0, roof: 0 })
    let lastX = Infinity,
      lastZ = Infinity
    for (const { x, z } of along(points, 1)) {
      let frames = 0
      while (Math.hypot(game.x - x, game.z - z) > d * 0.32 + 0.54) {
        if (++frames > 3 * hz)
          assert.fail(`Stalled on ${section.name} near (${x.toFixed(1)}, ${z.toFixed(1)}) at ${d} m`)
        if (Math.hypot(game.x - lastX, game.z - lastZ) > 22) {
          game.refresh(chunks)
          lastX = game.x
          lastZ = game.z
        }
        game.yaw = Math.atan2(x - game.x, game.z - z)
        game.step(1 / hz, 0, 1, false)
        game.d = d
        steps++
      }
    }
  }
  assert(Math.abs(metres - m) < 0.01)
  console.log({ diameter: d, metres: Math.round(metres), runs, steps, collected: game.count })
}
if (process.argv.includes('--roll')) for (const d of [start.d, 2.2]) rollTrails(d)
