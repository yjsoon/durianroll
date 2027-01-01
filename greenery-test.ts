/** The scenery in an expressway verge also has physical pickups. Check
 * the full conversion, approaches at road level and transfer to cargo. */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import * as T from 'three'
import { Game } from './src/game'
import { Groves, type Greenery } from './src/groves'
import { Woodland } from './src/woodland'
import { Expressways } from './src/expressways'
import { Traffic } from './src/traffic'
import { underWildlife } from './src/footbridges'
import { surfaces, yields } from './src/contact'
import { overpasses } from './src/wayfinding'
import { inPoly } from './src/geo'
const read = (key: string) => JSON.parse(gunzipSync(readFileSync('public/map/' + key + '.bin')).toString())
const network = new Expressways(read('expressways'))
const traffic = new Traffic(read('life'))
const source: Greenery = read('greenery')
const groves = new Groves(source)
let n = 0
const loaded = new Set<string>()
const all = new Set<number>()
const roads = new Set<string>()
for (const [key, rows] of Object.entries(source)) {
  assert(rows.length % 5 === 0)
  const [i, j] = key.split('_').map(Number)
  for (let k = 0; k < rows.length; k += 5) {
    const x = i * 256 + rows[k],
      z = j * 256 + rows[k + 1],
      h = rows[k + 2]
    assert(rows[k] >= 0 && rows[k] < 256 && rows[k + 1] >= 0 && rows[k + 1] < 256)
    assert(h >= 4 && h <= 27 && rows[k + 3] > 0 && rows[k + 4] <= 8)
    assert(!underWildlife(x, z, 1.7))
    assert(traffic.verge.allows({ x, z, s: h }), 'in traffic at ' + x + '/' + z)
    network.around(
      x,
      z,
      31,
      ({ road }, at, _, gap) => {
        if (gap < road.width(at) + 1.4)
          throw new Error('on road ' + road.id + ' ' + x + '/' + z + ' gap ' + gap)
        if (road.id < 20 && road.span(at).grade >= 0) {
          roads.add(road.code)
        }
      },
      true,
    )
    all.add(x * 100000 + z)
    n++
  }
}
assert(n > 100000)
assert.equal(n, all.size, 'two new trees share a trunk')
assert.equal(roads.size, 10)
const game = new Game()
game.onDeck = false
game.groves = groves
// Side branches used to hang under the leaves at the Blk 18 bus stop.
// Verify both kinds of roadside crowns using the instanced mesh vertices.
// A five-sided open cylinder has two rings, each with a repeated seam point.
const branchScene = new T.Scene(),
  branches = new Woodland(branchScene)
for (const [kind, form, limbs] of [
  [1, 0, 4],
  [7, 1, 3],
]) {
  branches.draw(
    { id: 'anchor', x: 0, z: 0, s: 10, r: 2, yaw: 0, k: 18, name: 'Tree', crown: [4, kind] },
    4,
    1,
    [],
  )
  const tree = branchScene.getObjectByName('Roadside foliage ' + form) as T.InstancedMesh
  const p = tree.geometry.attributes.position,
    c = tree.geometry.attributes.color,
    brown = new T.Color(0x855135)
  let roots = 0,
    tips = 0
  for (let i = 0; i < p.count; i++) {
    if (Math.abs(c.getX(i) - brown.r) + Math.abs(c.getY(i) - brown.g) + Math.abs(c.getZ(i) - brown.b) > 1e-5)
      continue
    const r = Math.hypot(p.getX(i), p.getZ(i))
    if (r < 0.06 && p.getY(i) > 0.23 && p.getY(i) < 0.43) roots++
    if (r > 0.51 && p.getY(i) > 0.46) tips++
  }
  assert.equal(roots, limbs * 6, 'Every limb has one ring inside the trunk')
  assert.equal(tips, limbs * 6, 'Every limb reaches the leaves')
}
const scene = new T.Scene()
const wood = new Woodland(scene)
for (const o of overpasses.filter((o) => o.banks)) {
  assert.equal(o.banks!.length, 2)
  for (const bank of o.banks!) {
    for (let i = 0; i < bank.length; i++) {
      const [x, z] = bank[i],
        [u, v] = bank[(i + 1) % bank.length]
      const count = Math.ceil(Math.hypot(x - u, z - v) * 2)
      for (let j = 0; j < count; j++) {
        const px = x + ((u - x) * j) / count,
          pz = z + ((v - z) * j) / count
        assert(traffic.verge.allows({ x: px, z: pz, s: 3.4 }))
        assert(Math.hypot(px - o.x, pz - o.z) <= o.r + 0.01)
        network.around(
          px,
          pz,
          18,
          ({ road }, at, _, gap) => assert(gap >= road.width(at) + 0.8, 'overlaps ' + road.code),
          true,
        )
      }
    }
    const x = bank.reduce((t, p) => t + p[0] * 0.25, 0)
    const z = bank.reduce((t, p) => t + p[1] * 0.25, 0)
    assert(inPoly(x, z, bank) && surfaces(o, x, z, 1).some((r) => r.distance < 0))
  }
  const extra = groves.around(o.x, o.z, 2)
  assert(extra.length > 140)
  const obstacles: { item: import('./src/items').Item; m: T.InstancedMesh; slot: number }[] = []
  wood.begin()
  for (const t of extra) {
    wood.draw(t, Math.hypot(o.x - t.x, o.z - t.z), 2, obstacles)
    loaded.add(t.id)
  }
  wood.finish()
  const drawn = scene.children.filter((m) => m.visible) as T.InstancedMesh[]
  assert(drawn.length <= 6)
  let count = 0
  for (const mesh of drawn) {
    assert(mesh.count && mesh.count <= mesh.instanceMatrix.count)
    if (mesh.instanceColor) count += mesh.count
  }
  assert(count >= extra.length * 0.84)
  const first = extra.find((t) => t.s > 8)!
  game.x = first.x
  game.z = first.z
  game.d = 0.6
  game.refresh([])
  assert(game.items.includes(first))
  assert(!yields(first, game.d))
  assert(surfaces(first, first.x, first.z, game.d)[0].distance < 0)
  game.d = first.s * 2
  assert(yields(first, game.d))
  game.d = first.s * 4 - 0.01
  game.contact(first)
  assert(!game.taken.has(first.id))
  game.x = first.x
  game.z = first.z
  game.d = first.s * 4
  game.contact(first)
  assert(game.taken.has(first.id))
  const old = game.count
  game.contact(first)
  assert.equal(game.count, old)
}
assert.equal(groves.around(-8062, -7923, 150).length, 0)
assert.deepEqual(groves.around(0, 0, 2), [])
console.log(
  n,
  'distinct trees, clear lanes and all',
  roads.size,
  'expressways represented.',
  loaded.size,
  'trees streamed by the three wildlife bridges.',
)
