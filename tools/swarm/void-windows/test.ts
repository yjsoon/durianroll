import assert from 'node:assert/strict'
import * as T from 'three'
import { inPoly } from '../../../src/geo'
import { blockId } from '../../../src/housing'
import { maxStoreys } from '../../../src/swarm/beacon-decks'
import { VoidWindows, light } from '../../../src/swarm/void-windows'
import { Sightline } from '../../../src/sightline'
import { soffit } from '../../../src/void-deck'
import { type Sheet, town } from './town'

const { game: g, scene, map, visit } = await town()
const down = new T.Vector3(0, -1, 0)
const ray = new T.Raycaster()
type Glow = NonNullable<ReturnType<typeof light>>
type Quad = { at: T.Vector3[]; normal: T.Vector3; middle: T.Vector3 }
function quads(p: number[]): Quad[] {
  return Array.from({ length: p.length / 12 }, (_, i) => {
    const at = [0, 1, 2, 3].map((k) => new T.Vector3().fromArray(p, i * 12 + k * 3))
    const face = (a: number, b: number, c: number) =>
      at[b].clone().sub(at[a]).cross(at[c].clone().sub(at[a])).normalize()
    const normal = face(0, 1, 2)
    assert(normal.dot(face(2, 1, 3)) > 0.99, 'Both halves of a quad face the same way')
    return { at, normal, middle: at[0].clone().add(at[3]).multiplyScalar(0.5) }
  })
}
const body = (root: T.Object3D) =>
  root.children.find((o) => o instanceof T.Mesh && o.geometry.attributes.color) as T.Mesh<
    T.BufferGeometry,
    T.MeshLambertMaterial
  >
const vertexColour = (mesh: T.Mesh, i: number) =>
  new T.Color().fromBufferAttribute(mesh.geometry.attributes.color as T.BufferAttribute, i).getHex()

// Colours the two atlases use for walls, frames, sills and railings. Light on
// any of these would mean that a pane has slipped off its painted window.
const solid = [
  '#ffffff', '#fefff6', '#3a6371', '#c9d0c8', '#dce4db', '#91a7ab', '#bfcfcf', '#e2e8e2', '#b5c3bf', '#5f7175',
  '#fffefb', '#fffef0', '#e7ebdd', '#91b6bf', '#fdf9e8', '#9cada8', '#d3d9d3', '#ecf4ef', '#819eab', '#738d99',
].map((c) => parseInt(c.slice(1), 16))
// Bamboo blinds and doors, which also have to stay dark.
const covered = ['#5c8186', '#977a58', '#af5754', '#2d666e', '#ded5be', '#a96551', '#6d827d', '#c18a4d', '#728a9e'].map(
  (c) => parseInt(c.slice(1), 16),
)

function onPaintedGlass(id: number, root: T.Object3D, glow: Glow) {
  const host = body(root)
  const flat = new T.Mesh(host.geometry, host.material)
  const sheet = host.material.map!.image as unknown as Sheet
  const panes = quads(glow.panes.p).filter((q) => Math.abs(q.normal.y) < 0.01 && (!root.userData.revealDeck || q.at[0].y > soffit))
  const outline = g.footprints.get(id)!
  for (const { at, normal, middle } of panes) {
    assert(!inPoly(middle.x + root.position.x, middle.z + root.position.z, outline), `${id}: pane is outside the wall`)
    for (const corner of [middle, ...at]) {
      const from = corner.clone().lerp(middle, 0.12).addScaledVector(normal, 0.02)
      ray.set(from, normal.clone().negate())
      ray.far = 0.08
      // Laundry, sills and planters may stand in front. They cover the light too.
      const wall = ray.intersectObject(flat).find((h) => Math.abs(h.distance - 0.05) < 0.004)
      assert(wall, `${id}: pane is backed by its own wall`)
      const paint = sheet.sample(wall.uv!.x, wall.uv!.y)
      const name = paint.toString(16).padStart(6, '0')
      assert(!solid.includes(paint), `${id}: pane covers a frame or wall, #${name}`)
      assert(!covered.includes(paint), `${id}: pane covers a blind or door, #${name}`)
    }
  }
  return panes.length
}

function hungLamps(id: number, root: T.Object3D, glow: Glow) {
  const deck = g.deck(id)!,
    host = body(root),
    flat = new T.Mesh(host.geometry, host.material),
    outline = g.footprints.get(id)!
  const lenses = quads(glow.panes.p).filter((q) => q.normal.y < -0.99)
  assert.equal(lenses.length, deck.bays.length - 1, `${id}: one lamp in each void-deck bay`)
  const above = (p: T.Vector3) => {
    ray.set(p, down.clone().negate())
    ray.far = 0.05
    return ray.intersectObject(flat)[0]
  }
  for (const { at, middle } of lenses)
    for (const p of [middle, ...at.map((c) => c.clone().lerp(middle, 0.1))]) {
      const hit = above(p)
      assert(hit && hit.distance < 0.02, `${id}: lens floats below its fixture`)
      assert.equal(vertexColour(host, hit.face!.a), 0xfff7c5, `${id}: lens is on the modelled tube`)
      assert(inPoly(p.x + root.position.x, p.z + root.position.z, outline))
    }
  for (const { normal, middle } of quads(glow.wash.p)) {
    assert(normal.y < -0.99, `${id}: ceiling wash faces the deck`)
    // The outer edge may pass a stepped wall, where the slab no longer covers it.
    if (!inPoly(middle.x + root.position.x, middle.z + root.position.z, outline)) continue
    assert(above(middle), `${id}: ceiling wash has a slab above it`)
  }
  return lenses.length
}

const layers = () => scene.getObjectByName('Void windows')?.children as T.Mesh<T.BufferGeometry>[] | undefined
const drawn = () => (layers() ?? []).filter((m) => m.visible && m.geometry.drawRange.count > 0)
const triangles = () => drawn().reduce((n, m) => n + m.geometry.drawRange.count / 3, 0)
/** How many of one block's own quads are in the submitted buffers. */
function present(root: T.Object3D, glow: Glow) {
  let n = 0
  for (const [k, key] of (['panes', 'wash'] as const).entries()) {
    const m = layers()![k]
    if (!drawn().includes(m)) continue
    const a = m.geometry.attributes.position.array,
      end = m.geometry.drawRange.count * 2,
      { p } = glow[key]
    const [x, z] = [root.position.x - m.position.x, root.position.z - m.position.z]
    for (let q = 0; q < p.length; q += 12)
      for (let i = 0; i < end; i += 12)
        if (
          Math.abs(a[i] - p[q] - x) < 0.002 &&
          Math.abs(a[i + 1] - p[q + 1] - root.position.y) < 0.002 &&
          Math.abs(a[i + 2] - p[q + 2] - z) < 0.002
        ) {
          n++
          break
        }
  }
  return n
}

const homes = g.housing!
const night = new VoidWindows(scene)
const cases = [
  ['310174', '1972 slab, corridor flats', true],
  ['560231', '1977 slab', true],
  ['163006', '1993 block', true],
  ['522619', '2021 block', true],
  ['440076', '1975 slab of 14 storeys', true],
  ['120115', '1984 slab of 15 storeys', true],
  ['521619', '2021 block of 16 storeys', true],
  ['162078', '1937 walk-up over a passage', false],
  ['160079', '1937 walk-up', false],
  ['160058', '1938 market flats', false],
] as const
for (const [postal, about, open] of cases) {
  const home = homes.byPostal.get(postal)!
  const id = home[0]
  await visit(home[8], home[9])
  const site = map.specials.get(blockId(id)),
    root = map.details.get(id) ?? site!
  assert(root?.visible, `${postal} is on show`)
  const before = body(root).geometry.attributes.position.array.slice()
  const glow = light(g, id, root)!
  let panes: number
  if (site) {
    const host = body(root)
    const flat = new T.Mesh(host.geometry, host.material)
    flat.quaternion.copy(root.quaternion)
    flat.updateMatrixWorld()
    const all = quads(glow.panes.p)
    for (const { at, normal, middle } of all)
      for (const p of [middle, ...at.map((c) => c.clone().lerp(middle, 0.05))]) {
        ray.set(p.clone().addScaledVector(normal, 0.01), normal.clone().negate())
        ray.far = 0.1
        const [hit] = ray.intersectObject(flat)
        assert(hit && Math.abs(hit.distance - 0.04) < 0.002, `${postal}: pane is backed by a glass box`)
        assert.equal(vertexColour(host, hit.face!.a), 0x285562, `${postal}: pane is on glass`)
      }
    panes = all.length
  } else panes = onPaintedGlass(id, root, glow)
  assert(panes > 12, `${postal} has lit homes`)
  assert.equal(!!glow.wash.p.length, open)
  const lamps = open ? hungLamps(id, root, glow) : 0
  assert.deepEqual(light(g, id, root), glow, 'The same homes are lit every time')
  assert.deepEqual(body(root).geometry.attributes.position.array, before, 'The day model is untouched')

  night.update(g, map)
  assert(drawn().length <= 2, 'At most two draws for the whole neighbourhood')
  const all = (glow.panes.p.length + glow.wash.p.length) / 12
  assert.equal(present(root, glow), all, `${postal} is lit in the scene`)
  // Hidden for the camera, then back.
  root.visible = false
  night.update(g, map)
  assert.equal(present(root, glow), 0, `${postal}: no light on a hidden block`)
  root.visible = true
  night.update(g, map)
  assert.equal(present(root, glow), all)
  // Picked up. The block's model may outlive the pickup until the next map update.
  g.taken.add(blockId(id))
  night.update(g, map)
  assert.equal(present(root, glow), 0, `${postal}: nothing left after the pickup`)
  map.update(0)
  night.update(g, map)
  assert.equal(present(root, glow), 0)
  g.taken.delete(blockId(id))
  console.log(`${postal} ${about}: ${panes} panes, ${lamps} deck lamps`)
}

// A taller neighbour stays dark, and growing past street scale drops the lot.
const tall = homes.byPostal.get('570269')!
assert(tall[4] > maxStoreys)
await visit(tall[8], tall[9])
assert.equal(light(g, tall[0], map.details.get(tall[0])!), undefined)
night.update(g, map)
assert(triangles() > 0, 'Its lower neighbours are lit')
await visit(tall[8], tall[9], 60)
night.update(g, map)
assert.equal(drawn().length, 0, 'No detailed blocks, no light')

// Budget across estates, chosen by postal code order rather than by density.
let most = 0,
  slowest = 0
const rows = homes.rows.filter((r) => r[4] <= maxStoreys)
for (let i = 0; i < rows.length; i += Math.floor(rows.length / 60)) {
  await visit(rows[i][8], rows[i][9])
  const start = performance.now()
  night.update(g, map, undefined, new T.Vector3(rows[i][8], 2, rows[i][9]))
  slowest = Math.max(slowest, performance.now() - start)
  assert(drawn().length <= 2)
  most = Math.max(most, triangles())
}
const start = performance.now()
for (let i = 0; i < 2000; i++) night.update(g, map)
const idle = (performance.now() - start) / 2000
assert(most <= 16000, `${most} triangles`)

// On a GPU the panes take the same cutaway as the wall behind them.
night.update(g, map, new Sightline())
for (const { material } of layers()! as T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>[])
  assert(material.userData.durianEye && material.vertexColors && material.polygonOffset)

let freed = 0
for (const m of layers()!) m.geometry.addEventListener('dispose', () => freed++)
night.dispose()
assert.equal(freed, 2)
assert.equal(layers(), undefined, 'Night off leaves nothing in the scene')
console.log(`60 estates: at most 2 draws and ${most} triangles; build ${slowest.toFixed(1)} ms at worst, then ${(idle * 1000).toFixed(1)} µs a frame`)
