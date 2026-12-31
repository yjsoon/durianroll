import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import * as T from 'three'
import { inPoly } from '../../../src/geo'
import { streetWall } from '../../../src/rows'
import { Sightline } from '../../../src/sightline'
import { RiverLanterns, clarkeQuay, dress } from '../../../src/swarm/river-lanterns'
import { town } from '../void-windows/town'

const { game: g, scene, map, visit } = await town()
await visit(-735, -240)
const layers = () => (scene.getObjectByName('River lanterns')?.children ?? []) as T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>[]
const drawn = () => (scene.getObjectByName('River lanterns')?.visible ? layers().filter((m) => m.visible) : [])
const triangles = () => drawn().reduce((n, m) => n + m.geometry.drawRange.count / 3, 0)

// The frontage, surveyed separately: walk out from each wall in 25 cm steps
// until the river or another building. Only an open view of the water counts.
const near = [...g.footprints].filter(([id]) => Math.hypot(g.sky[id][0] + 950, g.sky[id][1] + 330) < 600)
function facesRiver(id: number, x: number, z: number, s: number, c: number) {
  for (let q = 0.25; q <= 25; q += 0.25) {
    const [u, v] = [x + s * q, z + c * q]
    if (g.buoyancy!.shore.wet(u, v, g.taken)) return true
    if (near.some(([other, p]) => other !== id && inPoly(u, v, p))) return false
  }
  return false
}
const dressed = near.map(([id]) => id).filter((id) => dress(g, id))
const rows = [...g.rows!.byIndex.values()].filter((r) => r.district === 'BOAT QUAY')
const expected = rows
  .filter((r) =>
    r.elevations.some(([edge]) => {
      const w = streetWall(g.footprints.get(r.id)!, edge)
      return w.w > 3 && facesRiver(r.id, w.x, w.z, w.s, w.c)
    }),
  )
  .map((r) => r.id)
assert.deepEqual(dressed.filter((id) => !clarkeQuay.includes(id)).sort(), expected.sort(), 'Exactly the open Boat Quay frontage')
assert.deepEqual(dressed.filter((id) => clarkeQuay.includes(id)).sort(), clarkeQuay, 'All five Clarke Quay blocks')
const river = g.shops!.rows.filter((s) => dressed.includes(s[0]) && facesRiver(s[0], s[1], s[2], Math.sin(s[3]), Math.cos(s[3])))
const awnings = dressed.flatMap((id) => dress(g, id)!.awnings)
assert.deepEqual(new Set(awnings.map((a) => a.shop[7])), new Set(river.map((s) => s[7])), 'Lights only on mapped riverside shops')
assert.equal(new Set(river.map((s) => s[1] + '/' + s[2])).size, river.length, 'A shop position names one awning')

// Every piece against the block and awning that were actually built.
const lights = new RiverLanterns(scene)
const ray = new T.Raycaster()
let strings = 0,
  hung = 0,
  lampGap = Infinity,
  most = 0
const checked = new Set<number>(),
  checkedShops = new Set<number>()
const stops = [[-690, -145], [-722, -190], [-735, -240], [-735, -300], [-735, -350], [-745, -395], [-1140, -520], [-1060, -565], [-1225, -500], [-1255, -590]]
for (const [x, z] of stops) {
  await visit(x, z)
  lights.update(g, map)
  assert(drawn().length === 2, 'Two draws for the whole frontage')
  most = Math.max(most, triangles())
  const shopMesh = map.shopfronts!.root.children[0] as T.Mesh<T.BufferGeometry, T.MeshLambertMaterial>
  const shops = new T.Mesh(shopMesh.geometry, new T.MeshBasicMaterial({ side: T.DoubleSide }))
  const red = new T.Color(0xef482e),
    paint = shopMesh.geometry.attributes.color as T.BufferAttribute,
    at = shopMesh.geometry.attributes.position as T.BufferAttribute
  for (const [id, root] of map.details) {
    const site = dressed.includes(id) && dress(g, id)
    if (!site) continue
    assert.equal(root.position.y, 0, 'The quay is level with its shopfronts')
    const host = root.children[0] as T.Mesh
    const outline = g.footprints.get(id)!
    if (!checked.has(id)) {
      checked.add(id)
      strings++
      const { p } = site.strings.solid
      const walls = outline.map((_, i) => streetWall(outline, i))
      for (let i = 0; i < p.length; i += 3) {
        const v = new T.Vector3(p[i] + root.position.x, p[i + 1], p[i + 2] + root.position.z)
        // Brackets start at the wall. Everything else hangs clear of it.
        const wall = walls.find((w) => Math.abs((v.x - w.x) * w.s + (v.z - w.z) * w.c) < 0.001 && w.w > 3)
        if (wall) continue
        assert(!inPoly(v.x, v.z, outline), `${id}: part of a string is inside its building`)
        assert(v.y > 3.55 && v.y < 4.9, `${id}: string height ${v.y}`)
        for (const lamps of [20, 3020].map((k) => map.props.get(k)))
          for (let k = 0; k < (lamps?.count ?? 0); k++) {
            const m = lamps!.instanceMatrix.array
            lampGap = Math.min(lampGap, Math.hypot(m[k * 16 + 12] - v.x, m[k * 16 + 14] - v.z))
          }
      }
      // From the promenade, nothing on the facade may poke through a lantern.
      for (const w of walls.filter((w) => w.w > 3 && facesRiver(id, w.x, w.z, w.s, w.c)))
        for (let i = 0; i < p.length; i += 12) {
          const v = new T.Vector3(p[i] + root.position.x, p[i + 1], p[i + 2] + root.position.z)
          const out = (v.x - w.x) * w.s + (v.z - w.z) * w.c,
            along = (v.x - w.x) * w.c - (v.z - w.z) * w.s
          if (out < 0.4 || out > 1 || Math.abs(along) > w.w / 2 - 0.1) continue
          const from = v.clone().add(new T.Vector3(w.s * (2.5 - out), 0, w.c * (2.5 - out)))
          ray.set(from, new T.Vector3(-w.s, 0, -w.c))
          ray.far = 2.5 - out
          assert(!ray.intersectObjects([host, shops]).length, `${id}: string passes through the facade`)
        }
    }
    for (const { shop, piece } of site.awnings) {
      const [, sx, sz, yaw, w, , style, num] = shop
      const screen = map.shopfronts!['screens'].find((s) => s.x === sx && s.z === sz)
      if (!screen || checkedShops.has(num)) continue
      checkedShops.add(num)
      hung++
      assert.equal(screen.shade, 2.1, `${shop[5]} has a striped awning`)
      const c = Math.cos(yaw),
        s = Math.sin(yaw)
      const world = (i: number, q: number[]) => new T.Vector3(q[i] + piece.x, q[i + 1], q[i + 2] + piece.z)
      // The awning underside is lit from just below the real cloth.
      for (let i = 0; i < 24; i += 3) {
        const v = world(i, piece.glow.p)
        v.x -= c * Math.sign((v.x - sx) * c - (v.z - sz) * s) * 0.05
        v.z += s * Math.sign((v.x - sx) * c - (v.z - sz) * s) * 0.05
        ray.set(v, new T.Vector3(0, 1, 0))
        ray.far = 0.12
        assert(ray.intersectObject(shops).length, `${shop[5]}: glow has cloth above it`)
      }
      // Bulbs follow the valance.
      const front = piece.solid.p.map((_, i) => i).filter((i) => i % 3 === 0 && world(i, piece.solid.p).y > 2.2 && world(i, piece.solid.p).y < 2.34)
      assert(front.length > 14, 'Bulbs along the edge')
      // Existing red lanterns sit wholly inside their lit silk.
      const silk = new T.Mesh(new T.BufferGeometry(), new T.MeshBasicMaterial({ side: T.DoubleSide }))
      silk.geometry.setAttribute('position', new T.Float32BufferAttribute(piece.solid.p, 3))
      silk.geometry.setIndex(Array.from({ length: piece.solid.p.length / 12 }, (_, k) => [0, 1, 2, 1, 3, 2].map((i) => k * 4 + i)).flat())
      let old = 0
      for (let i = 0; i < at.count; i++) {
        if (Math.abs(paint.getX(i) - red.r) + Math.abs(paint.getY(i) - red.g) + Math.abs(paint.getZ(i) - red.b) > 1e-5) continue
        const v = new T.Vector3().fromBufferAttribute(at, i)
        const along = (v.x - sx) * c - (v.z - sz) * s,
          out = (v.x - sx) * s + (v.z - sz) * c
        if (Math.abs(along) > w / 2 || Math.abs(out - 1.1) > 0.3 || Math.abs(v.y - 2.15) > 0.3) continue
        old++
        const axis = new T.Vector3(sx + c * Math.sign(along) * (w / 2 - 0.069) * 0.77 + s * 1.1, v.y, sz - s * Math.sign(along) * (w / 2 - 0.069) * 0.77 + c * 1.1)
        const away = v.clone().sub(axis)
        ray.set(axis.clone().sub(new T.Vector3(piece.x, 0, piece.z)), away.clone().normalize())
        ray.far = 0.3
        const skin = ray.intersectObject(silk)[0]
        assert(skin && skin.distance > away.length() + 0.004, `${shop[5]}: lantern shows through its silk`)
      }
      assert.equal(old > 0, style === 'food' && num % 3 !== 0, `${shop[5]}: silk only where a lantern hangs`)
    }
  }
}
assert.equal(strings, dressed.length, 'Every dressed block was built and checked')
assert(lampGap > 1, `Street lamp ${lampGap} m from a string`)

// Visibility. One house at a time: hidden, folded, picked up, outgrown.
await visit(-733, -232)
lights.update(g, map)
const all = triangles()
const id = 70885,
  root = map.details.get(id)!,
  shop = river.find((s) => s[0] === id)!,
  site = dress(g, id)!
const size = (q: { solid: { p: number[] }; glow: { p: number[] } }) => (q.solid.p.length + q.glow.p.length) / 6
const whole = size(site.strings) + size(site.awnings[0].piece)
root.visible = false
lights.update(g, map)
assert.equal(triangles(), all - whole, 'A block hidden for the camera takes its lights with it')
root.visible = true
// The game's own test folds an awning between the lens and the durian.
const [s, c] = [Math.sin(shop[3]), Math.cos(shop[3])]
const eye = new T.Vector3(shop[1] + s * 2.4, 3.4, shop[2] + c * 2.4),
  fruit = new T.Vector3(shop[1] + s * 1.3, 0.4, shop[2] + c * 1.3)
map.shopfronts!.screen(eye, fruit, 0.8)
assert(map.shopfronts!['screens'].find((f) => f.x === shop[1])!.hidden > 0)
lights.update(g, map)
assert(triangles() <= all - size(site.awnings[0].piece), 'A folded awning is dark')
map.shopfronts!.screen(new T.Vector3(g.x, 3, g.z), new T.Vector3(g.x, 0.4, g.z), 0.8)
lights.update(g, map)
assert.equal(triangles(), all)
g.taken.add('b' + id)
assert(g.taken.buildings[id])
lights.update(g, map)
assert.equal(triangles(), all - whole, 'Nothing left hanging after a pickup')
g.taken.delete('b' + id)
map.shopfronts!.root.visible = false
lights.update(g, map)
assert(triangles() > 0 && triangles() < all, 'Strings stay once shopfronts are too small to draw')
map.shopfronts!.root.visible = true

// Static, so steady mode has nothing to calm. No upload while nothing moves.
lights.update(g, map)
const version = () => layers().map((m) => (m.geometry.attributes.position as T.BufferAttribute).version)
const before = version()
g.streetTime += 7
const start = performance.now()
for (let i = 0; i < 2000; i++) lights.update(g, map)
const idle = (performance.now() - start) / 2
assert.deepEqual(version(), before)
let build = 0
for (let i = 0; i < 20; i++) {
  const fresh = new RiverLanterns(new T.Scene())
  const t = performance.now()
  fresh.update(g, map)
  build = Math.max(build, performance.now() - t)
  fresh.dispose()
}
g.sea = true
lights.update(g, map)
assert.equal(drawn().length, 0, 'Nothing in island play')
g.sea = false

for (const [x, z, d, why] of [[-733, -232, 60, 'outgrown'], [-820, -330, 0.85, 'behind the rows'], [5171, -2786, 0.85, 'Koon Seng Road']] as const) {
  await visit(x, z, d)
  lights.update(g, map)
  if (why === 'behind the rows') {
    // The river rows are close enough to be modelled here, and nothing else.
    const lit = [...map.details.keys()].filter((i) => dressed.includes(i))
    assert.equal(drawn().length > 0, lit.length > 0)
  } else assert.equal(drawn().length, 0, why)
}

await visit(-733, -232)
lights.update(g, map, new Sightline())
for (const { material } of layers())
  assert(material instanceof T.MeshBasicMaterial && material.userData.durianEye, 'Takes the durian cutaway')
const glow = layers()[1].material
// three.js draws a double-sided transparent mesh twice without this.
assert(glow.transparent && !glow.depthWrite && glow.forceSinglePass)
assert(!layers()[0].material.transparent)
scene.getObjectByName('River lanterns')!.traverse((o) => assert(!(o as T.Light).isLight))
let freed = 0
for (const m of layers()) m.geometry.addEventListener('dispose', () => freed++)
lights.dispose()
assert.equal(freed, 2)
assert(!scene.getObjectByName('River lanterns'), 'Day leaves nothing in the scene')
if (!readFileSync('src/view.ts', 'utf8').includes('RiverLanterns'))
  execFileSync('git', ['apply', '--check', 'tools/swarm/river-lanterns/integrate.patch'])
assert(most <= 20000, `${most} triangles`)
console.log(`${dressed.length} blocks, ${hung} of ${awnings.length} awnings checked; nearest street lamp ${lampGap.toFixed(1)} m`)
console.log(`2 draws, ${most} triangles at most; ${idle.toFixed(1)} µs a frame, ${build.toFixed(1)} ms worst build`)
