// node --import tsx tools/swarm/hawker-glass/test.ts
// Builds the real hall with and without integrate.patch and compares them.
import assert from 'node:assert/strict'
import { createCanvas } from '@napi-rs/canvas'
import * as T from 'three'
import { caseFloor, caseTop, counterTop, counterware } from '../../../src/swarm/hawker-glass'
import { copy } from './patched'

Object.assign(globalThis, {
  document: { createElement: () => Object.assign(createCanvas(8, 8), { style: {} }) },
})
type HallFile = typeof import('../../../src/hall')
type GameFile = typeof import('../../../src/game')
type MarketFile = typeof import('../../../src/market')
type StallsFile = typeof import('../../../src/swarm/wok-hei/stalls')
type PropsFile = typeof import('../../../src/props')
type DinersFile = typeof import('../../../src/diners')
async function world(patched: boolean) {
  const load = copy(patched)
  const { Hall } = await load<HallFile>('hall.ts')
  const { Game } = await load<GameFile>('game.ts')
  const { aisle, hallLocal, hallYaw, deck } = await load<MarketFile>('market.ts')
  const { work } = await load<StallsFile>('swarm/wok-hei/stalls.ts')
  const { eating } = await load<DinersFile>('diners.ts')
  const { model, specs } = await load<PropsFile>('props.ts')
  return { hall: new Hall(), game: new Game(), aisle, hallLocal, hallYaw, deck, work, eating, model, specs }
}
const base = await world(false),
  next = await world(true)

type Part = { box: T.Box3; triangles: number[] }
/** Pieces of a mesh that share corners. */
function parts(g: T.BufferGeometry): Part[] {
  const at = g.attributes.position,
    index = g.index!.array
  const ids = new Map<string, number>(),
    up: number[] = []
  const find = (i: number): number => (up[i] === i ? i : (up[i] = find(up[i])))
  const corner = Array.from({ length: at.count }, (_, i) => {
    const key = [at.getX(i), at.getY(i), at.getZ(i)].map((n) => Math.round(n * 1e5)).join()
    if (!ids.has(key)) up.push(ids.set(key, up.length).get(key)!)
    return ids.get(key)!
  })
  for (let i = 0; i < index.length; i += 3)
    for (const k of [1, 2]) up[find(corner[index[i + k]])] = find(corner[index[i]])
  const found = new Map<number, Part>()
  for (let i = 0; i < index.length; i += 3) {
    const id = find(corner[index[i]])
    const part = found.get(id) ?? { box: new T.Box3(), triangles: [] }
    found.set(id, part)
    part.triangles.push(i)
    for (const k of [0, 1, 2]) part.box.expandByPoint(new T.Vector3().fromBufferAttribute(at, index[i + k]))
  }
  return [...found.values()]
}
const count = (g: T.BufferGeometry) => (g.index ?? g.attributes.position).count / 3
const part = (hall: typeof base.hall, i: number, name: string) => hall.bays[i].getObjectByName(name) as T.Mesh

const dressed = [0, 1, 3, 8]
const wares = new Map(dressed.map((i) => [i, counterware(i)!]))
const pieces = new Map([...wares].map(([i, g]) => [i, parts(g)]))
for (let i = 0; i < 12; i++) assert.equal(!!counterware(i), dressed.includes(i))

// Each piece stands on the worktop, in the case, on top of it or on a tin.
let standing = 0
const edge = { x: 1.975, back: -0.826, front: 0.174 }
for (const [i, list] of pieces) {
  const feet = list.filter(({ box }) =>
    [counterTop, caseFloor, caseTop, caseTop + 0.082].some((y) => Math.abs(box.min.y - y) < 1e-4),
  )
  standing += feet.length
  for (const { box } of feet) {
    const y = box.min.y
    if (y < 1) assert(box.min.x > -edge.x && box.max.x < edge.x && box.min.z > edge.back && box.max.z < edge.front)
    else assert(box.min.x > 0.442 && box.max.x < 1.82 && box.min.z > -0.622 && box.max.z < 0.022, `stall ${i}: ${JSON.stringify(box)}`)
    if (y <= caseTop + 0.01) continue
    const below = feet.filter((f) => Math.abs(f.box.max.y - y) < 1e-4 && f.box.min.x < box.max.x && f.box.max.x > box.min.x)
    assert.equal(below.length, 2, 'An upper tin rests on two')
  }
  // Two things never share the same space.
  for (const [k, a] of feet.entries())
    for (const b of feet.slice(k + 1)) assert(!a.box.clone().expandByScalar(-0.0005).intersectsBox(b.box))
  // Spoons, straws, kueh and reflections belong to something that stands.
  for (const p of list) {
    if (feet.includes(p)) continue
    const c = p.box.getCenter(new T.Vector3())
    const pane = c.z > 0.056 && c.x > 0.478 && c.x < 1.772 && c.y > caseFloor && c.y < 1.65
    assert(pane || feet.some((f) => f.box.clone().expandByScalar(0.055).containsPoint(c)), `stall ${i}: loose piece`)
  }
  // Life size: cups and tins are 75 mm across, kueh cups 70 mm.
  if (i) for (const { box } of feet) assert(box.max.x - box.min.x < 0.091 && box.max.y - box.min.y < 0.31)
  // Culling back faces is safe only when nothing faces in.
  const g = wares.get(i)!,
    { position, normal } = g.attributes,
    index = g.index!.array
  for (const { box, triangles } of feet) {
    // The racked tray is a wedge, tall at the back. The rest is turned.
    const size = box.getSize(new T.Vector3()),
      wedge = size.x > 0.2
    const middle = wedge
      ? new T.Vector3(0.5, 0.25, 0.25).multiply(size).add(box.min)
      : box.getCenter(new T.Vector3())
    for (const t of triangles) {
      const [a, b, c] = [0, 1, 2].map((k) => new T.Vector3().fromBufferAttribute(position, index[t + k]))
      const face = b.clone().sub(a).cross(c.clone().sub(a)).normalize()
      assert(face.dot(new T.Vector3().fromBufferAttribute(normal, index[t])) > 0.999)
      if (Math.min(a.y, b.y, c.y) > box.max.y - 1e-6) assert(face.y > 0.99, `stall ${i}: a lid faces down`)
      const out = a.add(b).add(c).divideScalar(3).sub(middle)
      assert(face.x * out.x + face.z * out.z + (wedge ? face.y * out.y : 0) > -1e-6, `stall ${i}: a face looks inwards`)
    }
  }
}

// The patch adds this geometry to four stalls and changes nothing else.
const shape = (root: T.Object3D) => {
  const out: string[] = []
  root.traverse((o) => out.push([o.name, o.type, o.position.toArray(), (o as T.Mesh).geometry?.attributes.position.count].join()))
  return out
}
const was = shape(base.hall.root),
  now = shape(next.hall.root)
assert.equal(now.length, was.length, 'No object, mesh or draw is added')
assert.equal(was.filter((line, k) => line !== now[k]).length, 4)
const added: Record<number, number> = {}
for (let i = 0; i < 10; i++) {
  const [a, b] = [part(base.hall, i, 'fine').geometry, part(next.hall, i, 'fine').geometry]
  added[i] = count(b) - count(a)
  const moulds = i ? 0 : 16 * 48
  assert.equal(added[i], dressed.includes(i) ? count(wares.get(i)!) - moulds : 0)
  assert(a.userData.closed === b.userData.closed, 'The stall keeps its back-face culling')
  a.computeBoundingBox()
  b.computeBoundingBox()
  assert.deepEqual(b.boundingBox, a.boundingBox, 'Nothing leaves the stall that cover() already clears')
  assert.deepEqual(part(next.hall, i, 'far').geometry.attributes.position.array, part(base.hall, i, 'far').geometry.attributes.position.array)
  assert(b.attributes.position.count < 65536)
}

// Existing small fixtures, the moving cooks and the served dish keep their room.
for (const [i, list] of pieces) {
  const kept = parts(part(next.hall, i, 'fine').geometry)
  const fixtures = kept.filter(({ box }) => {
    const size = box.getSize(new T.Vector3())
    if (Math.max(size.x, size.y, size.z) > 0.6 || Math.min(size.x, size.y, size.z) < 0.004) return false
    return !list.some((p) => p.box.min.distanceTo(box.min) < 1e-4 && p.box.max.distanceTo(box.max) < 1e-4)
  })
  assert(fixtures.length > 40)
  for (const p of list)
    for (const f of fixtures) {
      const both = p.box.clone().intersect(f.box)
      if (both.isEmpty()) continue
      const s = both.getSize(new T.Vector3())
      assert(Math.min(s.x, s.y, s.z) < 0.002, `stall ${i}: overlaps a fixture at ${both.min.toArray().map((n) => n.toFixed(3))}`)
    }
  const cook = part(next.hall, i, 'cook'),
    v = new T.Vector3()
  cook.updateMatrix()
  for (let f = 0; f < 48; f++) {
    Object.assign(next.game, { elapsed: f < 12 ? f * 0.052 : 9, streetTime: f / 12 })
    const g = i < 2 ? next.work(i, next.game) : next.eating(4 + (i % 4), f * 0.27)
    for (let k = 0; k < g.attributes.position.count; k++) {
      v.fromBufferAttribute(g.attributes.position, k).applyMatrix4(cook.matrix)
      assert(!list.some((p) => p.box.distanceToPoint(v) < 0.02), `stall ${i}: the cook reaches the display`)
    }
  }
}
Object.assign(next.game, { elapsed: 0, streetTime: 0 })
assert.deepEqual(next.game.stock.map((t) => [t.id, t.k, t.x, t.z, t.s]), base.game.stock.map((t) => [t.id, t.k, t.x, t.z, t.s]))
let nearest = Infinity
for (const t of next.game.stock) {
  if (!t.indoor || t.toss || t.motion || !next.specs[t.k]) continue
  const { u, v } = next.hallLocal(t.x, t.z)
  const at = next.model(t.k).attributes.position,
    pose = new T.Matrix4().makeRotationY(t.yaw - next.hallYaw).scale(new T.Vector3(t.s, t.s, t.s)).setPosition(u, t.lift || 0, v),
    p = new T.Vector3()
  for (const i of dressed) {
    const bay = next.hall.bays[i].position
    if (v > -2 || Math.abs(u - bay.x) > 3) continue
    for (let k = 0; k < at.count; k++) {
      p.fromBufferAttribute(at, k).applyMatrix4(pose).sub(bay)
      for (const { box } of pieces.get(i)!) nearest = Math.min(nearest, box.distanceToPoint(p))
    }
  }
}
assert(nearest > 0.05, `a pickup is ${nearest} m from the counter display`)
const { service } = next.game
for (let t = 0; t < 7; t += 0.01) {
  service.advance(t)
  for (const item of [service.dish, service.lime]) {
    const { u, v } = next.hallLocal(item.x, item.z)
    for (const i of dressed) {
      const at = new T.Vector3(u, (item.lift || 0) + item.s / 4, v).sub(next.hall.bays[i].position)
      assert(!pieces.get(i)!.some((p) => p.box.distanceToPoint(at) < item.s / 2), `${item.id} flies through stall ${i}`)
    }
  }
}

// Same distance switch and camera cutaway as the stall. Walk the whole aisle.
let most = 0
for (let u = -6; u <= 34; u += 0.5) {
  const drawn = [base, next].map(({ hall, game, aisle, deck }) => {
    Object.assign(game, aisle(u, 0), { d: 0.6, onDeck: true })
    hall.update(game)
    const eye = aisle(u - 2, 0)
    hall.cover(game, new T.Vector3(eye.x, deck + 1.5, eye.z))
    let meshes = 0,
      triangles = 0
    hall.root.traverseVisible((o) => {
      if (!(o instanceof T.Mesh)) return
      meshes++
      triangles += count(o.geometry)
    })
    return { meshes, triangles }
  })
  assert.equal(drawn[1].meshes, drawn[0].meshes)
  for (const i of dressed) assert.equal(next.hall.bays[i].visible && part(next.hall, i, 'fine').visible, Math.abs(next.hall.bays[i].position.x - u) < 12)
  most = Math.max(most, drawn[1].triangles - drawn[0].triangles)
}
// A camera pressed behind the counter loses the stall and its contents.
const { hall, game, aisle, deck } = next
Object.assign(game, aisle(hall.bays[1].position.x, -1))
hall.update(game)
const behind = aisle(hall.bays[1].position.x, -5)
hall.cover(game, new T.Vector3(behind.x, deck + 1.5, behind.z))
assert(!hall.bays[1].visible)

const start = performance.now()
for (let k = 0; k < 20; k++) for (const i of dressed) counterware(i)
const build = (performance.now() - start) / 20
const bytes = dressed.reduce((n, i) => {
  const size = (g: T.BufferGeometry) => Object.values(g.attributes).reduce((m, a) => m + a.array.byteLength, g.index!.array.byteLength)
  return n + size(part(next.hall, i, 'fine').geometry) - size(part(base.hall, i, 'fine').geometry)
}, 0)
assert(most <= 7000, `${most} triangles`)
console.log(`${standing} pieces standing on 4 stalls; nearest pickup ${(nearest * 100).toFixed(1)} cm away`)
console.log(`0 extra meshes; triangles added per stall ${JSON.stringify(added)}, at most ${most} along the aisle`)
console.log(`${(bytes / 1024).toFixed(0)} KB of buffers; ${build.toFixed(1)} ms to build all four, once`)
