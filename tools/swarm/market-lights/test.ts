import assert from 'node:assert/strict'
import * as T from 'three'
import { aisle, deck } from '../../../src/market'
import { lightMarket, type MarketLights } from '../../../src/swarm/market-lights'
import { town } from '../void-windows/town'

const { game: g, map, visit } = await town()
const { hall } = map
const night = g as typeof g & { night?: boolean }
let lights: MarketLights | undefined
const frame = () => (lights = lightMarket(lights, g, hall))
const layers = () => (lights?.root.children ?? []) as T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>[]
const drawn = () => layers().filter((m) => hall.root.visible && lights!.root.visible && m.visible)
const triangles = () => drawn().reduce((n, m) => n + m.geometry.drawRange.count / 3, 0)
/** Settle the hall as View.draw() does, from a camera behind the durian. */
async function enter(u: number, back = 2.2, height = 1.5) {
  const p = aisle(u, 0),
    cam = aisle(u - back, 0)
  await visit(p.x, p.z)
  // A jump lands on the street. Go back up, as tools/play-route does.
  Object.assign(g, { ...p, onDeck: true })
  hall.update(g)
  hall.cover(g, new T.Vector3(cam.x, deck + height, cam.z))
  hall.root.updateMatrixWorld(true)
}

type Quad = { at: T.Vector3[]; middle: T.Vector3; normal: T.Vector3; color: number }
function quads(m: T.Mesh<T.BufferGeometry>): Quad[] {
  const { position, color } = m.geometry.attributes,
    index = m.geometry.index!
  return Array.from({ length: m.geometry.drawRange.count / 6 }, (_, q) => {
    const ids = [0, 1, 2, 3, 4, 5].map((k) => index.getX(q * 6 + k)),
      first = ids[0]
    const world = (i: number) => new T.Vector3().fromBufferAttribute(position, i).applyMatrix4(m.matrixWorld)
    const face = ([a, b, c]: number[]) =>
      world(b).sub(world(a)).cross(world(c).sub(world(a))).normalize()
    const normal = face(ids.slice(0, 3))
    assert(normal.dot(face(ids.slice(3))) > 0.999, 'Both halves of a quad face the same way')
    const at = [0, 1, 2, 3].map((k) => world(first + k))
    return {
      at,
      normal,
      middle: at[0].clone().add(at[3]).multiplyScalar(0.5),
      color: new T.Color().fromBufferAttribute(color as T.BufferAttribute, first).getHex(),
    }
  })
}
type Hit = { distance: number; color: number }
/** World triangles by half-metre cell, so a short ray tests only its neighbours. */
function trace(meshes: T.Mesh[]) {
  const cells = new Map<string, number[]>(),
    wide: number[] = [],
    points: T.Vector3[] = [],
    paint: number[] = []
  const cell = (n: number) => Math.floor(n * 2)
  for (const m of meshes) {
    const { position, color } = m.geometry.attributes,
      index = m.geometry.index
    const end = Math.min(index?.count ?? position.count, m.geometry.drawRange.count)
    for (let i = 0; i + 2 < end; i += 3) {
      const ids = [0, 1, 2].map((k) => (index ? index.getX(i + k) : i + k)),
        id = paint.length
      const at = ids.map((n) => new T.Vector3().fromBufferAttribute(position, n).applyMatrix4(m.matrixWorld))
      points.push(...at)
      paint.push(new T.Color().fromBufferAttribute(color as T.BufferAttribute, ids[0]).getHex())
      const box = new T.Box3().setFromPoints(at).expandByScalar(0.05)
      const [x0, y0, z0] = box.min.toArray().map(cell),
        [x1, y1, z1] = box.max.toArray().map(cell)
      if ((x1 - x0 + 1) * (y1 - y0 + 1) * (z1 - z0 + 1) > 4000) wide.push(id)
      else
        for (let x = x0; x <= x1; x++)
          for (let y = y0; y <= y1; y++)
            for (let z = z0; z <= z1; z++) {
              const key = `${x},${y},${z}`
              const list = cells.get(key)
              if (list) list.push(id)
              else cells.set(key, [id])
            }
    }
  }
  const hit = new T.Vector3()
  // Rays are at most 5 cm long, which is the margin on each box above.
  return (from: T.Vector3, to: T.Vector3, far: number): Hit | undefined => {
    let best: Hit | undefined
    const ray = new T.Ray(from, to)
    for (const id of [...(cells.get(from.toArray().map(cell).join()) ?? []), ...wide]) {
      if (!ray.intersectTriangle(points[id * 3], points[id * 3 + 1], points[id * 3 + 2], false, hit)) continue
      const distance = hit.distanceTo(from)
      if (distance <= far && distance < (best?.distance ?? Infinity)) best = { distance, color: paint[id] }
    }
    return best
  }
}
const shown = (keep: (m: T.Mesh) => boolean) => {
  const out: T.Mesh[] = []
  hall.root.traverseVisible((o) => {
    if (o instanceof T.Mesh && !layers().includes(o as never) && keep(o)) out.push(o)
  })
  return out
}
// Colours the hall uses for each kind of fixture. Anything else is a miss.
const lamp = [0xfffef0, 0xfff7d7]
const signs = [
  ...[0x23967b, 0x238d87, 0xde6244, 0x16945d, 0xd25339, 0x409b87, 0xc53c3d, 0x307aa0, 0xe45b7e, 0xe07935],
  ...[0xc63e29, 0x197f69, 0x258e79, 0xe99135, 0x2b658d, 0xce4c39, 0x8fa636, 0xb74539],
  ...[0x26655d, 0xfff2d6],
]
const lit = [0x97acb1, 0x859398, 0x839293, 0xc8cabb, 0xfffdf1, 0xd9dfce, 0x9ebdb3]

function onFixtures() {
  const solid = trace(shown((m) => !(m instanceof T.InstancedMesh) && !!m.geometry.attributes.color))
  const kinds = new Map<number, number>()
  for (const [k, m] of layers().entries())
    for (const { at, middle, normal, color } of quads(m)) {
      const allowed = k ? lit : color === 0xfff0cc ? lamp : signs
      for (const p of [middle, ...at.map((c) => c.clone().lerp(middle, 0.02))]) {
        const hit = solid(p.clone().addScaledVector(normal, 0.0005), normal.clone().negate(), 0.04)
        const where = `${m.name} at ${hall.root.worldToLocal(p.clone()).toArray().map((n) => n.toFixed(2))}`
        assert(hit, `${where} floats free`)
        const paint = hit.color
        assert(allowed.includes(paint), `${where} is on #${paint.toString(16)}`)
        // Only the tiles behind the cook, with raised grout, sit any deeper.
        if (![0xd9dfce, 0x9ebdb3].includes(paint)) assert(hit.distance < 0.0045, `${where}: ${hit.distance}`)
        kinds.set(paint, (kinds.get(paint) ?? 0) + 1)
      }
    }
  return kinds
}
/** Look out from every painted board, right to its edges, for light in the way. */
function clearOfText() {
  let boards = 0
  const glow = trace(layers())
  // The floor tiles repeat a texture too, but carry no lettering.
  for (const m of shown((m) => !(m instanceof T.InstancedMesh) && !!(m.material as T.MeshBasicMaterial).map)) {
    const { position } = m.geometry.attributes,
      index = m.geometry.index!
    const end = Math.min(index.count, m.geometry.drawRange.count)
    for (let i = 0; i < end; i += 6) {
      const ids = [...new Set([0, 1, 2, 3, 4, 5].map((k) => index.getX(i + k)))]
      const [a, b, c, d] = ids.map((id) => new T.Vector3().fromBufferAttribute(position, id).applyMatrix4(m.matrixWorld))
      // Order the last two so that a,b,d,c reads as rows whichever way it was built.
      const normal = b.clone().sub(a).cross(c.clone().sub(a)).normalize()
      const box = [a, b, c, d]
      const centre = box.reduce((s, v) => s.add(v), new T.Vector3()).multiplyScalar(0.25)
      for (const p of box)
        for (const q of box)
          for (const f of [0, 0.25, 0.5, 0.75])
            for (const inset of [0.002, 0.3, 0.7]) {
              const spot = p.clone().lerp(q, f).lerp(centre, inset)
              for (const side of [-1, 1]) {
                const near = glow(spot, normal.clone().multiplyScalar(side), 0.05)
                assert(!near, `${m.name || 'label'}: light ${near?.distance.toFixed(4)} m from lettering`)
              }
            }
      boards++
    }
  }
  return boards
}

// By day the hall is exactly as it was.
await enter(0)
const census = () => {
  let n = 0
  hall.root.traverse(() => n++)
  return n
}
const before = census()
night.night = undefined
frame()
night.night = false
frame()
assert.equal(lights, undefined)
assert.equal(census(), before, 'Nothing is added by day')

// Night, but still in town.
g.onDeck = false
hall.root.visible = false
night.night = true
frame()
assert.equal(lights, undefined, 'Nothing is built until the hall is on show')

let most = 0
const seen = new Map<number, number>()
let boards = 0
for (const u of [0, 7, 14, 24, 33]) {
  await enter(u)
  frame()
  hall.root.updateMatrixWorld(true)
  assert.equal(drawn().length, 2)
  most = Math.max(most, triangles())
  for (const [k, n] of onFixtures()) seen.set(k, (seen.get(k) ?? 0) + n)
  boards = Math.max(boards, clearOfText())
}
for (const paint of [...lamp, ...lit.slice(0, 6), 0x26655d, 0xfff2d6])
  assert(seen.has(paint), `#${paint.toString(16)} was checked`)

// Every part goes dark with the thing it lights, and comes back.
await enter(0)
frame()
const full = triangles()
const count = (near: (p: T.Vector3) => boolean) =>
  drawn().flatMap((m) => quads(m)).filter((q) => near(hall.root.worldToLocal(q.middle.clone()))).length
const bay = hall.bays[0]
const inBay = (p: T.Vector3) => Math.abs(p.x - bay.position.x) < 1.99 && p.z < -3.1 && p.z > -6
assert(count(inBay) > 10)
bay.visible = false
frame()
assert.equal(count(inBay), 0, 'A stall cut from the view takes its light with it')
bay.visible = true
frame()
assert.equal(triangles(), full)
const fine = bay.getObjectByName('fine')!,
  far = bay.getObjectByName('far')!
assert(fine.visible && !far.visible)
fine.visible = false
far.visible = true
frame()
assert(count(inBay) < 10 && count(inBay) > 4, 'The simple stall keeps its edge and shutter only')
onFixtures()
fine.visible = true
far.visible = false
const lamps = (p: T.Vector3) => p.y > 3.5 && p.z > -1.9 && p.z < 5.5
hall.roof.visible = false
frame()
assert.equal(count(lamps), 0, 'No lamps without the ceiling they hang from')
hall.roof.visible = true
frame()
assert.equal(triangles(), full)

// Nothing moves, so steady mode has nothing to calm.
const snapshot = () => layers().map((m) => [m.geometry.index!.array.slice(), m.geometry.attributes.color.array.slice(), m.matrix.toArray()])
const still = snapshot()
for (const steady of [true, false]) {
  g.steady = steady
  g.streetTime += 1.7
  frame()
  assert.deepEqual(snapshot(), still)
}
const material = layers().map((m) => m.material)
assert(material.every((m) => m.type === 'MeshBasicMaterial' && !m.map && m.polygonOffset))
assert(!material[0].transparent && material[1].transparent && !material[1].depthWrite)
assert(layers().every((m) => !m.castShadow && !m.receiveShadow))

const start = performance.now()
for (let i = 0; i < 20000; i++) frame()
const idle = (performance.now() - start) / 20
let repack = 0
for (let i = 0; i < 200; i++) {
  bay.visible = !bay.visible
  const t = performance.now()
  frame()
  repack += performance.now() - t
}

// Only the travelator is left on the way out, then nothing at all.
hall.showRamp()
frame()
assert.equal(drawn().length, 0, 'The ramp cutaway has no lights')
hall.update(g)
frame()
assert.equal(drawn().length, 2)
g.onDeck = false
hall.root.visible = false
frame()
assert.equal(drawn().length, 0)

let freed = 0
for (const m of layers()) {
  m.geometry.addEventListener('dispose', () => freed++)
  m.material.addEventListener('dispose', () => freed++)
}
night.night = false
frame()
assert.equal(lights, undefined)
assert.equal(freed, 4)
assert.equal(census(), before, 'Daylight leaves nothing behind')
assert(most <= 3500, `${most} triangles`)
console.log(`2 draws, at most ${most} triangles; ${boards} boards clear; ${[...seen.values()].reduce((a, b) => a + b)} points on ${seen.size} fixture colours`)
console.log(`${idle.toFixed(2)} µs a frame unchanged, ${(repack * 5).toFixed(0)} µs when a stall changes`)
