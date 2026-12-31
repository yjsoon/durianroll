// node --import tsx tools/swarm/roadside-kiosk/test.ts
// Runs on the bare branch. With integrate.patch applied it also checks that
// the game serves this art for prop 48, near and far.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import * as T from 'three'
import { surfaces } from '../../../src/contact'
import type { Chunk } from '../../../src/game'
import { PolyIndex, segDist, type Pt } from '../../../src/geo'
import { makeProp, type Item } from '../../../src/items'
import { promenadeItems } from '../../../src/promenade'
import { model, smallModel, specs } from '../../../src/props'
import { opening } from '../../../src/stock'
import type { SurveyData } from '../../../src/survey'
import { iceCreamCart, span } from '../../../src/swarm/roadside-kiosk/cart'
import { Traffic, type Network } from '../../../src/traffic'
import { play } from '../../play-route/route'
import { bay, estate, facing } from './play'

const read = <D>(name: string): D => JSON.parse(gunzipSync(readFileSync(`public/map/${name}.bin`)).toString())
const pairs = (line: number[]): Pt[] => Array.from({ length: line.length / 2 }, (_, i) => [line[2 * i], line[2 * i + 1]])
const near = iceCreamCart(),
  far = iceCreamCart(true)
const triangles = (g: T.BufferGeometry) => g.index!.count / 3

// 1. Same prop. The bounds are the old cart's, measured at 72a340a.
assert.equal(specs[48][0], 'Ice cream cart')
assert.equal(specs[48][1], span)
const old = new T.Box3(new T.Vector3(-0.475, 0, -0.558), new T.Vector3(0.4645, 0.9915, 0.318))
const proto = makeProp('cart', 48, 0, 0)
const reachOver = (x: number, z: number) => surfaces(proto, x * span, z * span, 0.6)[0].distance
for (const g of [near, far]) {
  const p = g.attributes.position as T.BufferAttribute
  assert(p.array.every(Number.isFinite))
  const b = new T.Box3().setFromBufferAttribute(p)
  assert(old.containsBox(b), `outgrew the old cart: ${JSON.stringify(b)}`)
  assert(b.min.y < 0.004 && b.max.y > 0.96, 'must stand on the ground at full height')
  // Everything a small durian can touch stays with the existing contact box.
  // The handlebar and mudguard may overhang by as much as the old wheels did.
  let low = 0
  for (let i = 0; i < p.count; i++)
    if (p.getY(i) < 0.7) low = Math.max(low, reachOver(p.getX(i), p.getZ(i)))
  assert(low < 0.13, `solid parts stick ${low.toFixed(3)} m out of the contact box`)
}

// 2. Phone budget: one shared material, no texture coordinates.
assert(triangles(near) <= 3600, `near ${triangles(near)}`)
assert(triangles(far) <= 500, `far ${triangles(far)}`)
for (const g of [near, far]) assert.deepEqual(Object.keys(g.attributes).sort(), ['color', 'normal', 'position'])

// 3. Correct proportions, in metres, from the drawn vertices.
const at = (test: (c: T.Color) => boolean) => {
  const b = new T.Box3(),
    v = new T.Vector3(),
    c = new T.Color()
  const { position, color } = near.attributes
  for (let i = 0; i < position.count; i++)
    if (test(c.fromBufferAttribute(color as T.BufferAttribute, i)))
      b.expandByPoint(v.fromBufferAttribute(position as T.BufferAttribute, i).multiplyScalar(span))
  return b.getSize(new T.Vector3())
}
const is = (hex: number) => {
  const q = new T.Color(hex)
  return (c: T.Color) => Math.hypot(c.r - q.r, c.g - q.g, c.b - q.b) < 1e-4
}
const chest = at(is(0x8fdcc0))
// The real ice box in README.md is 100 x 60 x 70 cm.
assert(Math.abs(chest.x - 1) < 0.12 && Math.abs(chest.z - 0.6) < 0.12 && Math.abs(chest.y - 0.7) < 0.12)

// 4. Every cart in the game stands off the road. Scan all sources of props.
const carts: Item[] = opening().filter((t) => t.k === 48)
promenadeItems((_x, _z, make) => carts.push(...make().filter((t) => t.k === 48)))
const traffic = new Traffic(read<Network>('life'))
traffic.data.roads.forEach((_, i) => {
  carts.push(...traffic.street(i).objects.filter((t) => t.k === 48))
  traffic.cached.delete(i)
})
assert.deepEqual(carts.map((t) => [t.x, t.z]), [estate, bay].map((c) => [c.x, c.z]))
const report: string[] = []
for (const t of carts) {
  const key = `${Math.floor(t.x / 2048)}_${Math.floor(t.z / 2048)}`
  const street = read<SurveyData>(`streets/${key}`),
    tile = read<Chunk>(key)
  const asphalt = new PolyIndex(street.rd.map(([p, ...holes]) => ({ poly: pairs(p), holes: holes.map(pairs) })))
  const homes = new PolyIndex(tile.b.map(([, , , p]) => ({ poly: pairs(p) })))
  // The drawn outline, parasol included, in the world.
  const turn = new T.Matrix4().makeRotationY(t.yaw).scale(new T.Vector3(t.s, t.s, t.s)).setPosition(t.x, 0, t.z)
  const p = near.attributes.position as T.BufferAttribute,
    v = new T.Vector3()
  let gap = Infinity
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).applyMatrix4(turn)
    assert(!asphalt.has(v.x, v.z), `${t.id} touches surveyed road`)
    assert(!homes.has(v.x, v.z), `${t.id} touches a building`)
  }
  const edge = (line: Pt[], half: number) => {
    for (let i = 1; i < line.length; i++) gap = Math.min(gap, segDist(t.x, t.z, line[i - 1], line[i]) - half)
  }
  for (const [p0] of street.rd) edge([...pairs(p0), pairs(p0)[0]], 0)
  for (const [w, , line] of tile.r) edge(pairs(line), w / 2)
  for (const [, w, , line] of traffic.data.roads) edge(pairs(line), w / 2)
  // 1.25 m is the furthest any part of the cart reaches from its centre.
  assert(gap > 1.25 + 0.5, `${t.id} is ${gap.toFixed(2)} m from a road`)
  report.push(`${t.id} ${gap.toFixed(1)} m from the nearest road`)
}

// 5. Real rolls. Too small, from every open side: stop at the cart, never
// inside it, then reverse away. Large enough: take it once.
let deepest = Infinity,
  rolls = 0
for (const [i, cart] of carts.entries())
  for (const [j, bearing] of (i ? [20, 200, 300] : [90, 160, 225, 270]).entries()) {
    const hz = ([20, 30, 60] as const)[(i + j) % 3]
    const d = j % 2 ? 2.4 : 0.9
    let touch = Infinity
    const run = await play({
      start: facing(cart, (bearing * Math.PI) / 180, 4.5, d),
      hz,
      seconds: 4,
      controls: ({ time, game }) => {
        touch = Math.min(touch, surfaces(cart, game.x, game.z, game.d)[0].distance / (game.d / 2))
        return { forward: time < 2.4 ? 1 : -1 }
      },
    })
    rolls++
    assert(!run.pickups.some((t) => t.kind === 48), `${d} m took the cart`)
    assert(touch < 1.25, `${cart.id} from ${bearing}: never reached the cart (${touch.toFixed(2)})`)
    deepest = Math.min(deepest, touch)
    const end = run.trace.at(-1)!
    assert(Math.hypot(end.x - cart.x, end.z - cart.z) > d / 2 + 1, `${cart.id} from ${bearing}: stuck`)
  }
assert(deepest > 0.85, `rolled ${(100 - deepest * 100).toFixed(0)}% into the cart`)
for (const hz of [20, 30, 60] as const) {
  const run = await play({ start: facing(estate, 2.8, 11, 9.1), hz, seconds: 2, controls: () => ({ forward: 1 }) })
  assert.deepEqual(run.pickups.filter((t) => t.kind === 48).map((t) => t.id), ['estate6'])
}

const patched = readFileSync('src/estate.ts', 'utf8').includes('roadside-kiosk')
if (patched) {
  const same = (a: T.BufferGeometry, b: T.BufferGeometry) =>
    assert.deepEqual(a.attributes.position.array, b.attributes.position.array)
  same(model(48), near)
  same(smallModel(48), far)
  assert.equal(smallModel(48), smallModel(48))
}
console.log(
  `Roadside kiosk passed ${patched ? 'in the game' : 'standalone (integrate.patch not applied)'}.`,
  `Near ${triangles(near)}, far ${triangles(far)} triangles. ${report.join(', ')}.`,
  `${rolls} bumps, closest ${deepest.toFixed(2)} radii. Collected at 20, 30 and 60 Hz.`,
)
