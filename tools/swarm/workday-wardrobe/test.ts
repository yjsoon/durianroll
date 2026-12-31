// Apply integrate.patch first, then from the repository root:
// node --import tsx tools/swarm/workday-wardrobe/test.ts
import assert from 'node:assert/strict'
import * as T from 'three'
import { Actors } from '../../../src/actors'
import { dress, wardrobe, walkerPose } from '../../../src/crowd'
import { Game } from '../../../src/game'
import { firstRider } from '../../../src/neighbours'
import { walker } from '../../../src/people'
import { animateRiders, joinRide, riderPose } from '../../../src/riders'
import { inventory, readRoll, saves } from '../../../src/saves'
import { workday } from '../../../src/swarm/workday-wardrobe/outfits'
import { heading, start } from '../../../src/market'
import { play } from '../../play-route/route'

type Pose = { name: string; geo: T.BufferGeometry; near: boolean }
function poses(style: number): Pose[] {
  const all: Pose[] = []
  const put = (name: string, geo: T.BufferGeometry, near = true) => all.push({ name, geo, near })
  for (let i = 0; i < 16; i++) put('walk' + i, walkerPose(style, i, false, 0))
  for (let i = 0; i <= 16; i += 2) put('lunch' + i, walkerPose(style, i, false, 0, true))
  for (let i = 0; i < 4; i++) put('far' + i, walkerPose(style, i, true, 0), false)
  for (let i = 0; i < 18; i++) {
    put('ride' + i, riderPose(firstRider + style, i))
    put('gesture' + i, riderPose(firstRider + style, i, true))
  }
  return all
}

// Front surface at a height and depth, by exact triangle intersection.
function surface(g: T.BufferGeometry, from: number, to: number) {
  const p = g.attributes.position.array, idx = g.index!.array, tris: number[][] = []
  for (let i = from; i < to; i += 3) tris.push([0, 1, 2].flatMap((k) => { const j = idx[i + k] * 3; return [p[j], p[j + 1], p[j + 2]] }))
  return (y: number, z: number) => {
    let best = -Infinity
    for (const [ax, ay, az, bx, by, bz, cx, cy, cz] of tris) {
      const d = (by - ay) * (cz - az) - (bz - az) * (cy - ay)
      if (Math.abs(d) < 1e-12) continue
      const u = ((y - ay) * (cz - az) - (z - az) * (cy - ay)) / d,
        v = ((by - ay) * (z - az) - (bz - az) * (y - ay)) / d
      if (u >= 0 && v >= 0 && u + v <= 1) best = Math.max(best, ax + u * (bx - ax) + v * (cx - ax))
    }
    return best
  }
}

const roles = new Set<string>()
let most = 0, farMost = 0, streetBytes = 0, allBytes = 0, checked = 0, rays = 0, made = 0, spent = 0
for (let style = 0; style < 6; style++)
  for (const pose of poses(style)) {
    const base = pose.geo, before = base.attributes.color.array.slice()
    for (let choice = 0; choice < 4; choice++) {
      const outfit = workday(style, choice)
      const t = performance.now()
      const g = dress(base, style, choice)
      if (outfit) { made++; spent += performance.now() - t }
      assert.equal(dress(base, style, choice), g, 'one cached mesh per pose')
      if (!outfit) {
        assert.equal(g.attributes.position, base.attributes.position, 'everyday outfits share the base mesh')
        continue
      }
      roles.add(outfit.role)
      if (g.attributes.position === base.attributes.position) {
        assert(!outfit.wear && pose.name.startsWith('lunch'), 'only a hand already holding lunch leaves a tote behind')
        continue
      }
      // The rig, limbs, props and winding are the first part of the new mesh.
      for (const name of ['position', 'normal'] as const)
        assert.deepEqual(g.attributes[name].array.slice(0, base.attributes[name].array.length), base.attributes[name].array)
      const n = base.index!.count, v = base.attributes.position.count
      assert.deepEqual(Array.from(g.index!.array.slice(0, n)), Array.from(base.index!.array))
      const label = `${outfit.role} ${pose.name}`
      const extra = (g.index!.count - n) / 3
      if (pose.near) most = Math.max(most, extra)
      else farMost = Math.max(farMost, extra)
      const bytes = (g.attributes.position.count * 9 - v * 3) * 4 + g.index!.count * 2
      allBytes += bytes
      if (/walk|far/.test(pose.name)) streetBytes += bytes
      const p = g.attributes.position.array, box = base.boundingBox ?? new T.Box3().setFromBufferAttribute(base.attributes.position as T.BufferAttribute)
      for (let i = v * 3; i < p.length; i += 3) {
        assert(Number.isFinite(p[i] + p[i + 1] + p[i + 2]), label)
        // Nothing drags on the ground, leaves the shoulders or widens the walker much.
        assert(p[i + 1] > 0.12 && p[i + 1] < 0.8, `${label} height ${p[i + 1]}`)
        assert(p[i] < box.max.x + 0.09 && p[i] > box.min.x - 0.09, `${label} depth ${p[i]}`)
        assert(Math.abs(p[i + 2]) < Math.max(0.315, box.max.z + 0.09), `${label} width ${p[i + 2]}`)
      }
      for (let i = n; i < g.index!.count; i++) assert(g.index!.array[i] >= v && g.index!.array[i] < p.length / 3)
      assert(g.boundingBox!.containsBox(box))
      if (outfit.wear && pose.near) {
        // No knee, button or stripe may show through the cloth.
        const { hip, sy } = base.userData.fit
        const body = surface(base, 0, n), cloth = surface(g, n, g.index!.count)
        // A rider's raised thigh passes in front of a shirt or vest hem.
        const low = outfit.wear === 'vest' ? hip + (base.userData.fit.riding ? 0.075 : -0.005) : hip - (outfit.wear === 'long' ? 0.26 : outfit.wear === 'waist' ? 0.16 : 0.195)
        const high = outfit.wear === 'vest' ? sy - 0.08 : outfit.wear === 'waist' ? hip + 0.065 : sy - 0.04
        // The rucksack straps and staff pass belong on top of the vest.
        const across = outfit.wear === 'vest' ? [-0.05, 0.05] : [-0.0855, -0.0605, -0.0355, -0.0105, 0.0145, 0.0395, 0.0645, 0.0835]
        for (let y = low; y < high; y += 0.0137) for (const z of across) {
          const c = cloth(y, z)
          assert(c > -Infinity, `${label} hole at ${y} ${z}`)
          const b = body(y, z)
          assert(b < c + 0.0015, `${label} pokes out ${(b - c).toFixed(4)} at y ${y.toFixed(3)} z ${z}`)
          rays++
        }
      }
      checked++
    }
    assert.deepEqual(base.attributes.color.array, before, 'the everyday outfit keeps its colours')
  }
assert.equal(roles.size, 8)
for (const style of [1, 4]) for (let i = 0; i < 4; i++) assert.equal(workday(style, i), undefined, 'joggers stay in kit')
assert.equal(walker(0, 0).userData.fit.style, 0)
const mb = (n: number) => +(n / 1048576).toFixed(2)
console.log({ roles: [...roles], poses: checked, rays, most, farMost, streetMB: mb(streetBytes), everyPoseMB: mb(allBytes), dressMs: +(spent / made).toFixed(3) })
// Phone budget. Close walkers 330 triangles of cloth, distant ones 36.
assert(most <= 330 && farMost <= 36)
assert(mb(streetBytes) < 8 && mb(allBytes) < 24)
assert(spent / made < 4, 'dressing one new pose fits inside a frame')

// The same person wears the same clothes on the street, on the husk and
// after a reload. Existing walkers keep the outfit number they always had.
const old = { 'walk/-114034/-2574/1': 3, 'local/x': wardrobe('local/x'), stop10141: 0 }
for (const [id, choice] of Object.entries(old)) assert.equal(wardrobe(id), choice)
for (let i = 0; i < 24; i++) assert.equal(wardrobe('patron' + i), wardrobe('patron' + (i + 4)))
assert.equal(new Set([0, 1, 2, 3].map((i) => wardrobe('patron' + i))).size, 4)

for (const hz of [20, 30, 60] as const) {
  // Real controls down the first aisle, then the street by a hawker centre.
  const seen = new Set<string>()
  const hall = await play({
    start: { ...start, yaw: heading, d: 0.6, hall: true }, hz, seconds: 4,
    controls: ({ game }) => {
      for (const t of game.actors) if (t.k === -4 && Math.hypot(t.x - game.x, t.z - game.z) < 23) {
        const role = workday(t.motion!.walk!, wardrobe(t.id))?.role
        if (role) seen.add(role)
      }
      return { forward: 1 }
    },
  })
  assert(seen.size >= 3 && hall.stalls.length === 0 && hall.pickups.length > 0)
  let world: { game: Game } | undefined, ridden = 0
  const haul = await play({
    start: { x: -5709, z: -117, yaw: 0.567, d: 7.2, pitch: 0.1 }, hz, seconds: 5,
    controls: ({ game, view }) => {
      world = { game }
      ridden = 0
      for (const piece of view.stickers) {
        const ride = piece.userData.rider, t = piece.userData.item
        if (!ride || ride.k < firstRider || ride.k >= firstRider + 6) continue
        assert.equal(ride.clothes, wardrobe(t.id))
        if (ride.frame < 0 || !workday(ride.k - firstRider, ride.clothes)) continue
        const mesh = piece.children[0] as T.Mesh
        assert(mesh.geometry.attributes.position.count > riderPose(ride.k, ride.frame, ride.gesture).attributes.position.count)
        ridden++
      }
      return { forward: 0.7 }
    },
  })
  assert(ridden >= 4, 'workers ride in their work clothes')
  assert.equal(haul.stalls.length, 0)
  const { game } = world!, { x, z, d, yaw, count, elapsed, streetTime } = game
  for (const slot of ['sgSave', 'sgMarketSave']) {
    saves.setItem(slot, JSON.stringify({ x, z, d, yaw, count, elapsed, streetTime, ...inventory(game) }))
    const taken = readRoll(slot, game)!.taken
    for (const p of haul.pickups.filter((p) => p.id.startsWith('walk/'))) {
      assert(taken.includes(p.id))
      const piece = new T.Group()
      piece.add(new T.Mesh())
      joinRide(piece, p.id, p.kind)
      animateRiders([piece], 3)
      assert.equal(piece.userData.rider.clothes, wardrobe(p.id))
    }
  }
  console.log(hz, 'Hz', [...seen].join(', '), '|', ridden, 'workers aboard,', haul.pickups.length, 'pickups')
}

// Coming back twenty times makes no more batches or meshes.
const g = new Game(), actors = new Actors(), eye = new T.Vector3(-2310, 3, -2030)
g.onDeck = false
g.x = -2316; g.z = -2033; g.d = 1.35
let batches = 0
for (let i = 0; i < 20; i++) {
  g.pavements.add('-2_-1', { foot: [], rail: [], bollard: [] })
  g.items = g.pavements.around(g.x, g.z, g.d)
  for (let j = 0; j <= 60; j++) {
    g.streetTime = j / 30
    g.moveActors(1 / 30)
    actors.update(g, eye)
  }
  if (!i) batches = actors.groups.size
  assert.equal(actors.groups.size, batches)
  g.pavements.remove('-2_-1')
  g.items = []
  actors.update(g, eye)
}
console.log('20 returns,', batches, 'batches throughout')
