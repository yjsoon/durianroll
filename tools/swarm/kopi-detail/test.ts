import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import * as T from 'three'
import { Game } from '../../../src/game'
import { aisle, deck } from '../../../src/market'
import { CeilingFans, spots } from '../../../src/swarm/kopi-detail'
import { town } from '../void-windows/town'

const { game: g, map, visit } = await town()
const { hall } = map
const { roof } = hall
async function enter(u: number) {
  const p = aisle(u, 0)
  await visit(p.x, p.z)
  Object.assign(g, { ...p, onDeck: true })
  hall.update(g)
  hall.root.updateMatrixWorld(true)
}
await enter(0)

type Tri = [T.Vector3, T.Vector3, T.Vector3]
const toHall = () => hall.root.matrixWorld.clone().invert()
/** Triangles in hall coordinates, from the geometry actually on show. */
function triangles(m: T.Mesh, matrix = new T.Matrix4()) {
  const { position } = m.geometry.attributes,
    index = m.geometry.index,
    to = toHall().multiply(m.matrixWorld).multiply(matrix)
  return Array.from({ length: (index?.count ?? position.count) / 3 }, (_, i) =>
    [0, 1, 2].map((k) =>
      new T.Vector3().fromBufferAttribute(position, index ? index.getX(i * 3 + k) : i * 3 + k).applyMatrix4(to),
    ) as Tri,
  )
}
type Sweep = { u: number; v: number; radius: number; low: number; high: number; top: number }
/** The cylinder one fan's blades pass through, and the top of its rod. */
function sweep(blades: Tri[], rod = blades): Sweep {
  const box = new T.Box3().setFromPoints(rod.flat())
  const { x: u, z: v } = new T.Box3().setFromPoints(rod.flat().filter((p) => p.y > box.max.y - 0.001)).getCenter(new T.Vector3())
  const reach = blades.flat().filter((p) => Math.hypot(p.x - u, p.z - v) > 0.3)
  const heights = reach.map((p) => p.y)
  return {
    u, v,
    radius: Math.max(...reach.map((p) => Math.hypot(p.x - u, p.z - v))),
    low: Math.min(...blades.flat().map((p) => p.y)),
    high: Math.max(...heights),
    top: box.max.y,
  }
}
function clip(points: T.Vector3[], y: number, side: number) {
  return points.flatMap((p, i) => {
    const q = points[(i + 1) % points.length],
      a = side * (p.y - y),
      b = side * (q.y - y)
    const out = a >= 0 ? [p] : []
    if (a * b < 0) out.push(p.clone().lerp(q, a / (a - b)))
    return out
  })
}
/** Sideways room between the sweep and anything within 5 cm of its height. */
function room(f: Sweep, tris: Tri[]) {
  let best = Infinity
  for (const t of tris) {
    const part = clip(clip(t, f.low - 0.05, 1), f.high + 0.05, -1)
    let inside = part.length > 2 ? 0 : 1
    part.forEach((p, i) => {
      const q = part[(i + 1) % part.length],
        dx = q.x - p.x, dz = q.z - p.z,
        k = Math.min(1, Math.max(0, ((f.u - p.x) * dx + (f.v - p.z) * dz) / (dx * dx + dz * dz || 1)))
      best = Math.min(best, Math.hypot(p.x + dx * k - f.u, p.z + dz * k - f.v) - f.radius)
      inside += Math.sign(dx * (f.v - p.z) - dz * (f.u - p.x))
    })
    if (part.length > 2 && Math.abs(inside) === part.length) best = -f.radius
  }
  return best
}
/** Air between the top of a rod and the ceiling above it. Zero means it is held. */
function gap(f: Sweep, tris: Tri[]) {
  const from = new T.Vector3(f.u, f.top - 0.3, f.v),
    ray = new T.Ray(from, new T.Vector3(0, 1, 0)),
    hit = new T.Vector3()
  const above = tris.flatMap((t) => (ray.intersectTriangle(...t, false, hit) ? [hit.y] : []))
  return Math.max(0, Math.min(...above) - f.top)
}
const meshes = (skip: (o: T.Object3D) => boolean) => {
  const out: T.Mesh[] = []
  const walk = (o: T.Object3D) => {
    if (skip(o)) return
    if (o instanceof T.Mesh) out.push(o)
    o.children.forEach(walk)
  }
  walk(roof)
  return out
}

// Without integrate.patch, measure the six original fans, then swap them out.
const current = hall.fans as unknown as CeilingFans | T.Mesh[]
let fans: CeilingFans
const patch = 'tools/swarm/kopi-detail/integrate.patch'
if (Array.isArray(current)) {
  execFileSync('git', ['apply', '--check', patch])
  const solid = meshes((o) => current.includes(o as T.Mesh)).flatMap((m) => triangles(m))
  const old = current.map((m) => sweep(triangles(m)))
  const gaps = old.map((f) => gap(f, solid)),
    rooms = old.map((f) => room(f, solid))
  console.log('before: rod gaps', gaps.map((n) => n.toFixed(3)).join(' '), '· sideways room', rooms.map((n) => n.toFixed(2)).join(' '))
  assert(gaps.filter((n) => n > 0.2).length === 5 && rooms[5] < -0.3, 'The faults this fixes are present')
  current.forEach((m) => m.removeFromParent())
  fans = new CeilingFans()
  roof.add(fans.root)
} else {
  execFileSync('git', ['apply', '--check', '--reverse', patch])
  fans = current
}
hall.root.updateMatrixWorld(true)

// Every rod is held by the ceiling, and no blade can reach anything.
const [mount] = fans.root.children as T.Mesh[],
  { rotors } = fans
const solid = meshes((o) => o === fans.root).flatMap((m) => triangles(m))
const rods = triangles(mount)
const matrix = new T.Matrix4()
const swept = spots.map((u, i) => {
  rotors.getMatrixAt(i, matrix)
  const f = sweep(triangles(rotors, matrix)),
    own = rods.filter((t) => Math.abs(t[0].x - u) < 0.5),
    clamp = new T.Box3().setFromPoints(own.flat())
  assert(Math.abs(f.u - u) < 1e-4 && Math.abs(clamp.getCenter(new T.Vector3()).z - f.v) < 1e-4, 'The blades turn about the rod')
  assert(clamp.min.y < f.low + 0.27 && clamp.min.y < 4.07, 'The rod reaches the motor')
  const held = solid.some((t) => clamp.intersectsTriangle(new T.Triangle(...t)))
  assert(held, `Fan ${i} hangs from nothing`)
  // The rail itself runs through the clamp: it starts below the clamp's top.
  assert.equal(gap({ ...f, top: clamp.max.y }, solid), 0)
  return f
})
const rooms = swept.map((f) => room(f, solid))
assert(Math.min(...rooms) > 0.05, `Sideways room ${rooms}`)

// The roof, and so every fan, goes before a lens can rise as far as the blades.
let lens = 0
for (let h = 0.5; h < 6; h += 0.01) {
  hall.update(g)
  const cam = aisle(-2.2, 0)
  hall.cover(g, new T.Vector3(cam.x, deck + h, cam.z))
  if (roof.visible) lens = h
}
const low = Math.min(...swept.map((f) => f.low)) + hall.root.position.y - deck
assert(lens > 3 && low - lens > 0.2, `Lens to ${lens}, blades from ${low}`)
g.d = 1.9
hall.update(g)
assert(!roof.visible, 'A fruit too big for the ceiling loses the fans with it')
g.d = 0.85
hall.update(g)

// They turn slowly, at the pace the Soundwalk plays, and not in step.
const angles = () => spots.map((_, i) => (rotors.getMatrixAt(i, matrix), Math.atan2(-matrix.elements[2], matrix.elements[0])))
const step = (a: number, b: number) => Math.atan2(Math.sin(b - a), Math.cos(b - a))
fans.update(12, false)
const from = angles()
fans.update(12.1, false)
const rpm = angles().map((a, i) => (step(from[i], a) * 10 * 60) / (2 * Math.PI))
rpm.forEach((n, i) => assert(Math.abs(n - ((i % 2 ? 3.7 : 4.1) * 60) / (2 * Math.PI)) < 0.01 && n < 40))
const fifth = (Math.PI * 2) / 5
const phases = from.map((a) => ((a % fifth) + fifth) % fifth)
phases.forEach((a, i) => phases.slice(i + 1).forEach((b) => assert(Math.abs(a - b) > 0.01, 'Two fans turn in step')))

// Steady mode stops them where they are, without an upload, then lets them go.
const pose = rotors.instanceMatrix.array.slice(),
  version = rotors.instanceMatrix.version
for (let i = 0; i < 60; i++) fans.update(13 + i / 60, true)
assert.deepEqual(rotors.instanceMatrix.array, pose)
assert.equal(rotors.instanceMatrix.version, version)
fans.update(14, false)
assert.notDeepEqual(rotors.instanceMatrix.array, pose)

// Scenery only: two draws, no cast shadow, and no trace in the game.
const draws = [mount, rotors]
assert.equal(fans.root.children.length, 2)
assert(draws.every((m) => !m.castShadow), 'The fans cast nothing')
const state = (o: Game) => JSON.stringify([o.x, o.z, o.vx, o.vz, o.d, o.items.length, o.actors.length, o.taken.size])
const before = state(g)
const start = performance.now()
for (let i = 0; i < 20000; i++) fans.update(i / 60, false)
const cost = (performance.now() - start) / 20
assert.equal(state(g), before)
const tris = mount.geometry.index!.count / 3 + (rotors.geometry.index!.count / 3) * spots.length
console.log(`after: every rod held · sideways room ${rooms.map((n) => n.toFixed(2)).join(' ')}`)
console.log(`blades ${(low - lens).toFixed(2)} m above the highest lens (${lens.toFixed(2)} m) · ${Math.min(...rpm).toFixed(1)} to ${Math.max(...rpm).toFixed(1)} rpm`)
console.log(`${draws.length} draws, ${tris} triangles, ${cost.toFixed(2)} µs a frame`)
