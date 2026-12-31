import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import * as T from 'three'
import { createCanvas } from '@napi-rs/canvas'
import { Game } from './src/game'
import { area, offsetLine } from './src/geo'
import { streamlineBlock } from './src/tiong-bahru'
import { finishTiles } from './tiles-test'

const read = (key: string) => JSON.parse(gunzipSync(readFileSync('public/map/' + key + '.bin')).toString())
class DiskWorker {
  onmessage: any
  postMessage(name: string) {
    this.onmessage({ data: { name, data: read(name) } })
  }
}
Object.assign(globalThis, {
  Worker: DiskWorker,
  document: { createElement: () => createCanvas(8, 8) },
})
const { IslandMap } = await import('./src/map')
const game = new Game()
const scene = new T.Scene()
const map = new IslandMap(scene, game, read('overview'), read('sky').sky)
await map.init()
game.d = 2
await map.jump(-2807, 222, true)
await finishTiles()
map.update(1)
scene.updateMatrixWorld(true)

const sites = [
  [57291, 78, 'Moh Guan Terrace', 15.5],
  [57244, 79, 'Chay Yan Street', 19],
  [57236, 80, 'Chay Yan Street', 19],
] as const
assert.deepEqual(
  game.sky.flatMap((_, i) => (streamlineBlock(i) ? [i] : [])),
  [57236, 57244, 57291],
)
const neighbour = map.details.get(57290)!.children[0] as T.Mesh
for (const [i, block, street, h] of sites) {
  const flat = game.housing!.byIndex.get(i)!
  assert.deepEqual(
    [streamlineBlock(i), ...flat.slice(1, 3), ...flat.slice(4, 6)],
    [block, String(block), street, 5, 1937],
  )
  assert.equal(game.sky[i][4], h)
  const wall = game.footprints.get(i)!
  assert(area(wall) < 0, 'balcony courses sweep outwards')
  const group = map.details.get(i)!
  assert.equal(group.children.length, 2)
  const [shell, plate] = group.children as T.Mesh[]
  assert.equal(shell.material, neighbour.material, 'shared walk-up atlas')
  assert.equal(plate.name, 'Blk ' + block + ' ' + street)
  assert.equal(plate.geometry.attributes.position.count, 8, 'address and one upper number')
  const geo = shell.geometry
  for (const attr of Object.values(geo.attributes)) {
    assert.equal(attr.count, geo.attributes.position.count)
    assert(attr.array.every(Number.isFinite))
  }
  // On each floor the projected lip of the balcony must follow every
  // facet, including the short turns dropped by the straight-wall renderer.
  const lip = offsetLine([wall[wall.length - 1], ...wall, wall[0]], 0.74)
  const base = game.opening(i)?.clearance ?? h / 5
  const p = geo.attributes.position
  for (let floor = 0; floor < 4; floor++) {
    const y = base + (floor * (h - base)) / 4
    for (const [x, z] of lip.slice(1, -1)) {
      let join = 0
      for (let j = 0; j < p.count; j++)
        if (
          Math.abs(p.getY(j) - y) < 0.001 &&
          Math.abs(p.getX(j) + group.position.x - x) < 0.001 &&
          Math.abs(p.getZ(j) + group.position.z - z) < 0.001
        )
          join++
      assert(join >= 2, 'open corner on ' + [i, floor, x, z])
    }
  }
  console.log(plate.name, geo.index!.count / 3, 'triangles')
  assert(geo.index!.count / 3 < 5400)
  assert(geo.index!.array.every((index) => index < geo.attributes.position.count))
}

// Exercise the actual collision and rendered clearance together, including
// both ends of the arcade where a ground-level balcony would seal the lane.
const centre = map.details.get(57291)!
const plan = game.opening(57291)!
assert.equal(centre.userData.passage, plan)
assert.equal(plan.source, 'w1173008761')
assert.equal(plan.clearance, 3.88)
assert.equal(plan.limit, 3.58)
const contact = (x: number, z: number, d: number) => {
  Object.assign(game, { x, z, d, onDeck: false, underLink: undefined, bank: 0 })
  game.contact(game.building(57291))
  return Math.hypot(game.x - x, game.z - z)
}
for (let step = -10; step <= 130; step++) {
  const t = step / 120
  assert.equal(contact(-2860.85 + 14.78 * t, 150.79 + 19.225 * t, plan.limit), 0)
}
assert.equal(contact(-2853.46, 160.402, plan.limit), 0)
assert.equal(game.underLink, plan)
assert(contact(-2853.46, 160.402, plan.limit + 0.01) > 0.2)
const direction = new T.Vector3(14.78, 0, 19.225).normalize()
const across = new T.Vector3(direction.z, 0, -direction.x)
for (const y of [0.15, 0.85, 1.5, 2.75, 3.57]) {
  for (const offset of [-1.35, 0, 1.35]) {
    const start = new T.Vector3(-2860.85, y, 150.79)
      .addScaledVector(across, offset)
      .addScaledVector(direction, -3)
    const ray = new T.Raycaster(start, direction, 0, 31)
    assert(!ray.intersectObject(centre, true).length, 'visible arcade clear')
  }
}
console.log('Tiong Bahru · three 1937 facades and the 3.58 m playable route under Block 78')
