// Run from the repository root with node --import tsx tools/night/check-weekend.ts
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import * as T from 'three'
import type { Game, Chunk } from '../../src/game'
import type { IslandMap } from '../../src/map'
import type { Network } from '../../src/traffic'
import { segDist, inPoly, type Pt } from '../../src/geo'
import { RaceWeekend } from '../../src/night/weekend'
import { Parade, station, inside, outside, median } from '../../src/night/weekend-line'

const read = (key: string) => JSON.parse(gunzipSync(readFileSync('public/map/' + key + '.bin')).toString())
const tile: Chunk = read('0_-1')
const pit = 81958
assert.equal(tile.b[710][4], pit)
assert.equal(tile.b[710][2], 'F1 Pit Building')
const points = (p: number[]): Pt[] => Array.from({ length: p.length / 2 }, (_, i) => [p[i * 2], p[i * 2 + 1]])
const wall = points(tile.b[710][3])
const parade = new Parade()
const grid = station(0, median)
const line = parade.path
// Real centre lines, including roads whose endpoints fall outside the
// test rectangle. Check the entire car, with extra room for interpolation.
const minX = Math.min(...line.map((p) => p.x)),
  maxX = Math.max(...line.map((p) => p.x))
const minZ = Math.min(...line.map((p) => p.z)),
  maxZ = Math.max(...line.map((p) => p.z))
let closest = Infinity
function checkSegment(a: Pt, b: Pt, radius: number, id: string) {
  const limit = radius + 12
  if (
    Math.max(a[0], b[0]) < minX - limit ||
    Math.min(a[0], b[0]) > maxX + limit ||
    Math.max(a[1], b[1]) < minZ - limit ||
    Math.min(a[1], b[1]) > maxZ + limit
  )
    return
  for (const p of line) {
    const dist = segDist(p.x, p.z, a, b) - radius
    closest = Math.min(closest, dist)
    assert(dist > 3.35, id + ' enters a parade lane')
  }
}
const traffic: Network = read('life')
for (const [name, width, , flat] of traffic.roads) {
  const path = points(flat)
  for (let i = 1; i < path.length; i++) checkSegment(path[i - 1], path[i], width / 2, name)
}
for (const [, , name, flat, id] of tile.b) {
  const poly = points(flat)
  for (let i = 0; i < poly.length; i++) checkSegment(poly[i], poly[(i + 1) % poly.length], 0, name + ' ' + id)
  assert(!inPoly(grid.x, grid.z, poly))
}
for (const [w, name, p] of tile.r) {
  const path = points(p)
  for (let i = 1; i < path.length; i++) checkSegment(path[i - 1], path[i], w / 2, name)
}
const meadow: Record<string, number[]> = read('park-meadow')
for (const [x, z] of tile.t) {
  checkSegment([x, z], [x, z], 0.3, 'street tree')
}
for (const j of [-4, -3, -2]) {
  for (const [x, z] of points(meadow['3_' + j] ?? [])) {
    const a: Pt = [768 + x, j * 256 + z]
    checkSegment(a, a, 0, 'park grass')
  }
}
const check = (n: number) => n.toFixed(2)
console.log('Nearest road, building, tree or meadow centre', check(closest), 'm')
for (const pose of line) {
  assert(Math.abs(pose.yaw) < Math.PI * 2)
}
const first = station(0, inside)
const a = { ...first },
  b = { ...first }
let pace = 0
for (let i = 0; i < parade.cycle * 120; i++) {
  const t = i / 120
  parade.sample(t, a)
  parade.sample(t + 1 / 120, b)
  const movement = Math.hypot(a.x - b.x, a.z - b.z) * 120
  pace = Math.max(pace, movement)
  assert(movement > 6.9 && movement < 31, 'speed discontinuity')
  assert(Math.abs(Math.atan2(Math.sin(b.yaw - a.yaw), Math.cos(b.yaw - a.yaw))) < 0.012, 'snap turn')
}
parade.sample(parade.cycle + parade.grid, a)
assert(Math.hypot(a.x - first.x, a.z - first.z) < 1e-6)

// Guard an ordinary run from accidental writes by this art-only module.
const building = new T.Group()
const terrain = new T.Group()
const map = Object.freeze({ terrain, details: new Map([[pit, building]]) }) as unknown as IslandMap
const taken = { buildings: new Uint8Array(85000) }
const player = {
  night: false,
  x: first.x,
  z: first.z,
  roof: 0,
  visual: 1.82,
  streetTime: 0,
  steady: false,
  taken,
  footprints: new Map([[pit, wall]]),
}
const camera = new T.PerspectiveCamera(58, 16 / 9, 0.025, 3200)
const scene = new T.Scene()
const event = new RaceWeekend(scene)
function near(s: number, off: number, d = 1.82) {
  const p = station(s, off)
  player.x = p.x
  player.z = p.z
  player.visual = d
  camera.position.set(p.x - Math.sin(p.yaw) * d * 3, d * 1.16, p.z + Math.cos(p.yaw) * d * 3)
  camera.lookAt(p.x, d * 0.49, p.z)
  camera.updateMatrixWorld()
}
function run(dt = 0) {
  player.streetTime += dt
  event.update(Object.freeze({ ...player }) as unknown as Game, map, camera)
}
near(-25, 4)
run()
assert.equal(event.root.children.length, 0)
player.night = true
near(-30, 420)
run()
assert.equal(event.root.children.length, 0)
near(-25, 4)
run()
assert(!event.root.parent, 'partial circuit became visible')
player.night = false
const count = event.root.children.length
for (let i = 0; i < 10; i++) run()
assert.equal(event.root.children.length, count, 'daytime setup advanced')
player.night = true
for (let i = 0; i < 6; i++) run()
assert.equal(event.root.parent, scene)
const race = event.root
const cars = race.children.filter((o): o is T.Mesh => o instanceof T.Mesh && o.name.startsWith('Pit parade'))
assert.equal(cars.length, 6)
const flag = race.getObjectByName('Flag')!
const yellow = race.getObjectByName('Yield lamps')!
const gate = race.getObjectByName('Pit demo timing bridge')!
const detail = race.getObjectByName('Pit building lights')!
assert(detail.visible)
building.visible = false
run()
assert(!detail.visible)
building.visible = true
let triangles = 0,
  draws = 0
race.traverse((o) => {
  if (!(o instanceof T.Mesh)) return
  draws++
  const geo = o.geometry
  const p = geo.attributes.position
  triangles += (geo.index?.count ?? p.count) / 3
  for (const v of p.array) assert(Number.isFinite(v))
})
assert(triangles < 12000 && draws <= 22)
console.log({ cars: cars.length, triangles, draws, peakSpeed: check(pace) })
let closestPair = Infinity
function clearance() {
  for (let i = 0; i < cars.length; i++) {
    const c = cars[i]
    assert(Math.abs(c.position.y - 0.008) < 1e-5)
    for (let j = 0; j < i; j++) {
      const gap = c.position.distanceTo(cars[j].position)
      closestPair = Math.min(closestPair, gap)
      assert(gap > 5.74, 'cars overlap')
    }
    if (c.visible) {
      const x = player.x - c.position.x,
        z = player.z - c.position.z
      const sn = Math.sin(c.rotation.y),
        cs = Math.cos(c.rotation.y)
      const dx = Math.max(0, Math.abs(x * cs - z * sn) - 0.95)
      const dz = Math.max(0, Math.abs(x * sn + z * cs) - 2.675)
      assert(Math.hypot(dx, dz) > player.visual * 0.5, 'visible body inside durian')
    }
  }
}
const save = () => cars.map((c) => c.position.clone())
const before = save()
for (let i = 0; i < 30; i++) run()
assert.deepEqual(save(), before)
const arm = flag.rotation.z
run(0.1)
assert.notEqual(arm, flag.rotation.z)
player.steady = true
run(0.1)
const still = flag.rotation.z
run(0.1)
assert.equal(still, flag.rotation.z)
const moving = save()
for (let i = 0; i < 2400; i++) {
  run(1 / 60)
  clearance()
}
assert(!yellow.visible)
assert(cars.every((o, i) => o.position.distanceTo(moving[i]) > 5))
for (const off of [inside, outside]) {
  near(38, off)
  for (let i = 0; i < 1200; i++) {
    run(1 / 20)
    clearance()
  }
  assert(yellow.visible)
  const stopped = save()
  run(0.1)
  assert(
    cars.every((o, i) => o.position.distanceTo(stopped[i]) < 0.02),
    'queue crept into player',
  )
  near(37, 4)
  for (let i = 0; i < 220; i++) {
    run(0.05)
    clearance()
  }
  assert(
    cars.every((o, i) => o.position.distanceTo(stopped[i]) > 1),
    'queue failed to restart',
  )
}
// Watch every car go around the closed circuit with an open public path,
// then cross it repeatedly at a low frame rate with a growing fruit.
for (let i = 0; i < 700; i++) {
  near(-13 + Math.sin(0.046 * i) * 127, median + Math.cos(i * 0.098) * 16, 0.8 + (i % 140) * 0.095)
  run([0.033, 0.18, 0.016, 0.24][i % 4])
  clearance()
}
near(0, inside - 2.89)
run()
assert(!gate.visible)
near(0, inside - 2.89 - 5)
const post = station(0, inside - 2.89)
camera.position.set(post.x, 2.4, post.z)
run()
assert(!gate.visible)
near(25, 13, 37)
run()
assert(!race.parent)
near(25, 13)
taken.buildings[pit] = 1
run()
assert(!race.parent)
taken.buildings[pit] = 0
run()
assert.equal(race.parent, scene)
terrain.visible = false
run()
assert(!race.parent)
terrain.visible = true
run()
player.night = false
run()
assert(!race.parent)
player.night = true
run()
event.hide()
event.hide()
assert(!race.parent)
run()
assert.equal(race.parent, scene)
event.dispose()
event.dispose()
run()
assert(!race.parent && race.children.length === 0)
console.log(
  'Closest two car centres',
  check(closestPair),
  'm. Day, off-site, occlusion, yield and disposal passed.',
)
