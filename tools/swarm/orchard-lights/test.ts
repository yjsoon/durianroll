import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { createCanvas } from '@napi-rs/canvas'
import { Group, Mesh, Vector3, type BufferGeometry, type MeshBasicMaterial } from 'three'
import type { Sky } from '../../../src/game'
import { malls } from '../../../src/malls'
import { ionBase, ionOrigin } from '../../../src/orchard'
import { Passages, type PassageRow } from '../../../src/passages'
import { addOrchardLights } from '../../../src/swarm/orchard-lights'
import type { play } from '../../play-route/route'

Object.assign(globalThis, { document: { createElement: () => createCanvas(1, 1) } })
const data = (name: string) => JSON.parse(gunzipSync(readFileSync(`public/map/${name}.bin`)).toString())
const { sky }: { sky: Sky[] } = data('sky')
const passages = new Passages(data('passages') as PassageRow[], sky)
const orchard = new Set([56854, 60539, 60537, 60540, 60677, 60538, 64267, 64279, 64396, 64260, 67276])
const materials = new Set<MeshBasicMaterial>(), cells = new Set<string>()
let triangles = 0, bytes = 0, max = 0

for (const mall of [{ index: -1, name: 'ION Orchard', x: ionOrigin[0], z: ionOrigin[1], points: ionBase.points }, ...malls.values()]) {
  const { index, name, x, z, points } = mall
  const passage = passages.get(index)
  const group = new Group()
  addOrchardLights(group, index, [x, z], points, passage)
  const expected = orchard.has(index) || index === -1
  assert.equal(group.children.length, Number(expected), name)
  if (!expected) continue
  const mesh = group.children[0] as Mesh<BufferGeometry, MeshBasicMaterial>
  assert(mesh instanceof Mesh && !mesh.castShadow && !mesh.receiveShadow)
  materials.add(mesh.material)
  const geo = mesh.geometry
  const pos = geo.attributes.position, uv = geo.attributes.uv
  const tiled = new Set<string>()
  const a = new Vector3(), b = new Vector3(), c = new Vector3()
  let down = 0
  for (let i = 0; i < pos.count; i += 4) {
    a.fromBufferAttribute(pos, i); b.fromBufferAttribute(pos, i + 1).sub(a); c.fromBufferAttribute(pos, i + 2).sub(a)
    b.cross(c)
    assert(b.lengthSq() > 0, `${name}: degenerate quad`)
    if (b.y < 0 && a.y > 3.5) down++
    if (uv.getX(i) === uv.getX(i + 1)) continue
    assert(b.y === 0 && a.y > .3 && a.y < 1, `${name}: display height`)
    assert(uv.getX(i) < uv.getX(i + 1) && uv.getY(i) < uv.getY(i + 2), name)
    tiled.add(`${Math.floor(uv.getX(i) * 4)}:${Math.floor((1 - uv.getY(i)) * 8)}`)
  }
  assert(down >= 4 && tiled.size === 2, `${name}: two window compositions and underside fixtures`)
  for (const cell of tiled) {
    assert(!cells.has(cell), `${name}: reused illustrated tile`)
    cells.add(cell)
  }
  geo.computeBoundingBox()
  assert(geo.boundingBox!.max.y <= Math.min(passage?.clearance ?? 4.16, 4.16), name)
  const n = geo.index!.count / 3
  triangles += n
  max = Math.max(max, n)
  bytes += geo.index!.array.byteLength + Object.values(geo.attributes).reduce((sum, a) => sum + a.array.byteLength, 0)
  if (passage) {
    const open = new Group()
    addOrchardLights(open, index, [x, z], points, { ...passage, parts: [] })
    assert.equal(open.children.length, 0, `${name}: no fixtures in an unbacked opening`)
  }
  geo.dispose()
}
assert.equal(cells.size, 24)
assert.equal(materials.size, 1)
const [material] = materials
const canvas = material.map!.image as ReturnType<typeof createCanvas>
assert.equal(canvas.width, 512)
assert.equal(canvas.height, 512)
const context = canvas.getContext('2d')
for (const cell of cells) {
  const [x, y] = cell.split(':').map(Number)
  const pixels = context.getImageData(x * 128 + 24, y * 64 + 12, 80, 40).data
  const inks = new Set<number>()
  for (let i = 0; i < pixels.length; i += 4) inks.add(pixels[i] << 16 | pixels[i + 1] << 8 | pixels[i + 2])
  assert(inks.size > 64, `unpainted window at ${cell}`)
}
assert(max <= 250 && triangles <= 1800 && bytes <= 128 * 1024, { max, triangles, bytes })
console.log(`12 unique storefronts; ${triangles} triangles total, ${max} max/site; ${bytes} geometry bytes; one shared 512² atlas.`)

const [before, after] = process.argv.slice(2)
if (before && after) {
  const controls = new Set([74091, -2]) // Bugis+ and distant ION
  const record = (dir: string, id: number): Awaited<ReturnType<typeof play>> =>
    JSON.parse(readFileSync(`${dir}/${id}.json`, 'utf8'))
  const poses = ({ trace }: Awaited<ReturnType<typeof play>>) => trace.map(({ scene, ...pose }) => pose)
  let peak = 0
  for (const id of [-1, ...orchard, ...controls]) {
    const control = controls.has(id)
    const a = record(before, id), b = record(after, id)
    assert.deepEqual(poses(a), poses(b), `${id}: roll changed`)
    assert.deepEqual(a.pickups, b.pickups, `${id}: pickups changed`)
    assert.deepEqual(a.stalls, b.stalls, `${id}: stall profile changed`)
    for (const [i, old] of a.captures.entries()) {
      const next = b.captures[i]
      assert.equal(next.frame, old.frame)
      const added = next.triangles - old.triangles
      assert.equal(next.calls - old.calls, control ? 0 : 1, `${id}: draw budget`)
      assert(control ? added === 0 : added > 0 && added <= 250, `${id}: triangle budget`)
      peak = Math.max(peak, added)
      const png = (dir: string) => readFileSync(`${dir}/${id}-${old.frame}.png`)
      assert.equal(png(before).equals(png(after)), control, `${id}: visible comparison`)
    }
  }
  console.log(`14 paired runs have identical sampled poses, pickups and stalls. All 6 control frames match byte for byte. Orchard peak: +1 draw and +${peak} triangles.`)
}
