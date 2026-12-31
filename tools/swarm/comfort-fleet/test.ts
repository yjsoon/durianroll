import assert from 'node:assert/strict'
import { createCanvas } from '@napi-rs/canvas'
import * as T from 'three'
import { bodyVariant, vehicleDimensions } from '../../../src/fleet'
import { roadModel, vehicle } from '../../../src/vehicles'
import { cabModel } from '../../../src/swarm/taxi-ranks/cabs'
import { fleet as ranks } from '../../../src/swarm/taxi-ranks/cabs'
import { mat } from '../../../src/art'
import { Game } from '../../../src/game'
import { inventory, readRoll, saves } from '../../../src/saves'
import { play } from '../../play-route/route'

// Phone budget, in triangles per cab. The previous cab used 1392 and 212.
const budget = { near: 1600, far: 150 }
const blue = [0, 1, 2, 3, 10, 13, 16, 19]
const tris = (g: T.BufferGeometry) => g.index!.count / 3

const size = 240
Object.assign(globalThis, {
  innerWidth: size,
  innerHeight: size,
  devicePixelRatio: 1,
  document: { createElement: () => Object.assign(createCanvas(8, 8), { style: {} }) },
})
const { LiteRenderer } = await import('../../../src/lite')
const lite = new LiteRenderer()
lite.setSize(size, size)
lite.backdrop = 0xffff00ff
function shot(g: T.BufferGeometry, turn: number, lift: number) {
  const scene = new T.Scene()
  scene.fog = new T.Fog(0xffffff, 900, 1000)
  const car = new T.Mesh(g, mat)
  car.scale.setScalar(4.5)
  scene.add(car)
  const camera = new T.PerspectiveCamera(30, 1, 0.1, 100)
  const flat = 11 * Math.cos(lift)
  camera.position.set(flat * Math.cos(turn), 0.8 + 11 * Math.sin(lift), flat * Math.sin(turn))
  camera.lookAt(0, 0.8, 0)
  lite.render(scene, camera)
  return lite.buf.slice()
}
const angles = [0, 0.6, 1.57, 2.5, 3.14, 4, 4.71, 5.6].flatMap((a) => [0.06, 0.5, 1.1].map((b) => [a, b]))
const overlap = (a: Uint32Array, b: Uint32Array) => {
  let both = 0,
    either = 0
  for (let i = 0; i < a.length; i++) {
    const p = a[i] !== lite.backdrop,
      q = b[i] !== lite.backdrop
    if (p && q) both++
    if (p || q) either++
  }
  return both / either
}

const [width, height] = vehicleDimensions(15)
for (const trim of blue) {
  const near = roadModel(15, trim),
    far = roadModel(15, trim, true)
  const roof = trim < 10 ? height : ranks[0].height
  for (const g of [near, far]) {
    g.computeBoundingBox()
    const { min, max } = g.boundingBox!
    for (const name of ['position', 'normal', 'color']) assert(g.attributes[name].array.every(Number.isFinite))
    assert(min.x * 4.5 > -2.3 && max.x * 4.5 < 2.3, `${trim} length`)
    assert(min.y * 4.5 > -0.001 && max.y * 4.5 <= roof + 0.001, `${trim} roof`)
    // Mirrors may overhang the contact box, as on every other car.
    assert(max.z * 4.5 < width / 2 + 0.13 && min.z * 4.5 > -width / 2 - 0.13, `${trim} width`)
  }
  near.computeBoundingBox()
  assert(near.boundingBox!.min.y < 1e-3, 'tyres on the road')
  assert(tris(near) <= budget.near && tris(far) <= budget.far, `${trim} budget ${tris(near)} ${tris(far)}`)
  let least = 1
  for (const [turn, lift] of angles) {
    const a = shot(near, turn, lift)
    least = Math.min(least, overlap(a, shot(far, turn, lift)))
    // The Lite renderer skips faces turned away. That may trim the raised
    // edge of a decal seen side on, but must never open a panel.
    for (const g of [near, far]) {
      const culled = shot(g, turn, lift)
      g.userData.closed = false
      const whole = shot(g, turn, lift)
      g.userData.closed = true
      let holes = 0,
        car = 0
      for (let i = 0; i < whole.length; i++) {
        if (whole[i] !== lite.backdrop) car++
        if (whole[i] !== culled[i]) holes++
      }
      assert(holes < car * 0.03, `${trim} loses ${holes} of ${car} pixels at ${turn}, ${lift}`)
    }
  }
  assert(least > 0.9, `${trim} changes outline with distance: ${least}`)
  console.log('cab', trim, 'triangles', tris(near), tris(far), 'outline match', least.toFixed(3))
}
// Tell them apart from the side, without paint.
for (let a = 0; a < 4; a++)
  for (let b = a + 1; b < 4; b++) {
    const same = overlap(shot(roadModel(15, a), 1.57, 0.06), shot(roadModel(15, b), 1.57, 0.06))
    assert(same < 0.975, `${a} and ${b} share a silhouette: ${same}`)
  }
// Static cars batch trims 0 to 3. Every one must turn up in traffic.
const seen = new Set(Array.from({ length: 200 }, (_, i) => bodyVariant(15, 'car' + i)))
assert.deepEqual([...seen].sort(), [0, 1, 2, 3])

// Catalog and traffic share the same taxi, including on older saved rolls.
for (const trim of [0, 1, 2, 3, 10, 11, 12, 13, 18, 21])
  assert.equal(vehicle(15, undefined, undefined, trim), roadModel(15, trim))
for (const invalid of [-2, 5, 8, 11.2, 22, 127, NaN])
  assert.equal(roadModel(15, invalid), roadModel(15, 0))

// Hire status reads at both distances. The other rank cabs are as they were.
const colours = (g: T.BufferGeometry) => [...g.attributes.color.array].join()
for (const far of [false, true]) {
  for (const code of [10, 13]) assert.notEqual(colours(roadModel(15, code, far)), colours(roadModel(15, code + 6, far)))
  for (const code of [11, 12, 14, 15, 17, 18, 20, 21])
    assert.deepEqual(roadModel(15, code, far).attributes.position.array, cabModel(code, far).attributes.position.array)
}

// Hunt cabs by steering. Each one taken from traffic must keep its body
// on the durian and after a save.
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))
const run = await play({
  start: { x: -730, z: 660, yaw: -0.55, d: 19, pitch: 0.1 },
  hz: 30,
  seconds: 14,
  controls: ({ game }) => {
    const [car] = game.actors
      .filter((t) => t.k === 15 && !t.cabTrim && !game.taken.has(t.id) && t.motion!.fade > 0.9)
      .sort((a, b) => Math.hypot(a.x - game.x, a.z - game.z) - Math.hypot(b.x - game.x, b.z - game.z))
    const turn = car ? wrap(Math.atan2(car.x - game.x, game.z - car.z) - game.yaw) : 0
    return { forward: 1, turn: Math.max(-1, Math.min(1, turn * 2)) }
  },
  done: ({ game, view, frame }) => {
    if (frame < 419) return false
    const cabs = view.stickers.filter((o) => o.userData.item.k === 15)
    assert(cabs.length >= 3)
    const sticky = cabs.map((o) => {
      const { item } = o.userData
      const mesh = (o.children[0] as T.Mesh) ?? o
      assert.equal(mesh.geometry, roadModel(15, item.cabTrim ?? bodyVariant(15, item.id)), item.id)
      return { item, p: o.position.toArray(), q: o.quaternion.toArray(), s: item.s, d: game.d }
    })
    const { x, z, d, count, yaw, elapsed } = game
    saves.setItem('sgSave', JSON.stringify({ version: 4, x, z, d, count, yaw, elapsed, ...inventory(game), sticky }))
    const restored = readRoll('sgSave', new Game())!.sticky!
    for (const [i, { item }] of restored.entries())
      assert.equal(
        roadModel(15, item.cabTrim ?? bodyVariant(15, item.id)),
        roadModel(15, sticky[i].item.cabTrim ?? bodyVariant(15, sticky[i].item.id)),
      )
    return true
  },
})
const caught = run.pickups.filter((p) => p.kind === 15)
assert(caught.some((p) => !p.id.startsWith('taxi-ranks/')), 'an ordinary cab')
assert(caught.some((p) => p.id.startsWith('taxi-ranks/')), 'a waiting cab')
assert(caught.every((p) => p.d >= 4 * p.span))
assert.equal(new Set(caught.map((p) => p.id)).size, caught.length)
console.log('collected', caught.map((p) => p.id).join(' '))
