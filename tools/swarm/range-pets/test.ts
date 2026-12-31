import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import * as T from 'three'
import { makeProp, type Item } from '../../../src/items'
import { motor, pathFor, tau } from '../../../src/motion'
import { bird as birdModel } from '../../../src/wildlife'
import type { Habitat } from '../../../src/habitats'
import { source } from './source'

type Actors = InstanceType<typeof import('../../../src/actors').Actors>
type Game = InstanceType<typeof import('../../../src/game').Game>
async function build(animated: boolean) {
  const load = source(animated, 'test')
  return {
    ...((await load('src/actors.ts')) as typeof import('../../../src/actors')),
    ...((await load('src/game.ts')) as typeof import('../../../src/game')),
    ...((await load('src/pavements.ts')) as typeof import('../../../src/pavements')),
    ...((await load('src/crowd.ts')) as typeof import('../../../src/crowd')),
    ...((await load('src/animals.ts')) as typeof import('../../../src/animals')),
    ...((await load('src/neighbours.ts')) as typeof import('../../../src/neighbours')),
    ...((await load('src/swarm/range-pets/index.ts')) as typeof import('../../../src/swarm/range-pets')),
  }
}
type Build = Awaited<ReturnType<typeof build>>
const before = await build(false), after = await build(true)
const { ranges, rangeAnimal, rangePose, distantAnimal, animal, isBird, isAnimal, corgi, villageDog, stand, peck } = after
const faces = (g: T.BufferGeometry) => g.index!.count / 3
const mean = (a: number[]) => a.reduce((s, x) => s + x, 0) / a.length

// 1. Models. Same triangles and markings, planted feet, and the same leading
// foot as the near gait on both footfalls.
const pets = Array.from({ length: 200 }, (_, k) => k).filter(ranges)
assert.equal(pets.length, 11)
let bytes = 0
// Forward offset between the two sides of the fore feet, or a bird's pair.
function lead(g: T.BufferGeometry, bird: boolean, top: number) {
  const p = g.attributes.position, at: number[][] = [[], []]
  for (let i = 0; i < p.count; i++)
    if (p.getY(i) < top && (bird || p.getX(i) > 0) && Math.abs(p.getZ(i)) > 0.02) at[p.getZ(i) > 0 ? 1 : 0].push(p.getX(i))
  return mean(at[1]) - mean(at[0])
}
for (const k of pets) {
  const base = distantAnimal(k), bird = isBird(k)
  const set = Array.from({ length: bird ? 4 : 3 }, (_, pose) => rangeAnimal(k, pose))
  assert.deepEqual(set[0].attributes.position.array, base.attributes.position.array)
  set.forEach((g, pose) => {
    assert.equal(rangeAnimal(k, pose), g, 'poses are cached')
    assert.equal(faces(g), faces(base))
    assert.equal(g.attributes.color, set[0].attributes.color)
    assert.equal(g.index, set[0].index)
    g.computeBoundingBox()
    const { min, max } = g.boundingBox!
    assert(min.y > -0.001 && max.y < 1.1 && min.x > -0.75 && max.x < 0.85, `${k}/${pose} ${JSON.stringify(g.boundingBox)}`)
    if (pose) bytes += g.attributes.position.array.byteLength * (pose === 3 ? 2 : 1)
    for (const other of set.slice(0, pose)) {
      const a = g.attributes.position, b = other.attributes.position
      let gap = 0
      for (let i = 0; i < a.count; i++) gap = Math.max(gap, Math.hypot(a.getX(i) - b.getX(i), a.getY(i) - b.getY(i), a.getZ(i) - b.getZ(i)))
      assert(gap > 0.08, `${k}/${pose} looks the same as another pose`)
    }
  })
  for (const quarter of [1, 3]) {
    const phase = (quarter * Math.PI) / 2
    const near = lead(animal(k, phase), bird, 0.09)
    const far = lead(rangeAnimal(k, rangePose({ k, motion: { phase, velocity: 1, speed: 1 } } as Item)), bird, 0.02)
    assert(Math.abs(near) > 0.02 && near * far > 0, `${k} changes feet at the switch: ${near} ${far}`)
  }
  if (bird) {
    // The bill reaches the crumbs without going through the pavement.
    const p = set[3].attributes.position, q = set[0].attributes.position
    let bill = 0
    for (let i = 0; i < q.count; i++) if (q.getX(i) > q.getX(bill)) bill = i
    assert(p.getY(bill) < 0.08, `${k} pecks at ${p.getY(bill)}`)
  }
}
// Resting animals hold still. Other animals keep their single model.
for (const k of pets)
  for (const velocity of [0, 0.099, 0.1])
    for (let i = 0; i < 40; i++)
      assert.equal(rangePose({ k, motion: { phase: i / 5, velocity, speed: 1 } } as Item), stand)
assert.equal(rangePose({ k: 10, motion: { phase: 1.57, velocity: 1, speed: 1 } } as Item), 0)
console.log('models', { kinds: pets.length, addedBytes: bytes, triangles: Object.fromEntries(pets.map((k) => [k, faces(distantAnimal(k))])) })

// 2. Streets from the shipped habitat data.
const tiles = new Map<string, Habitat>()
for (const file of readdirSync('public/map/habitats').filter((s) => s.endsWith('.bin')))
  for (const [key, tile] of Object.entries(JSON.parse(gunzipSync(readFileSync('public/map/habitats/' + file)).toString())))
    tiles.set(key, tile as Habitat)
function street(b: Build, x: number, z: number, d = 1.6) {
  const map = new b.Pavements()
  const [u, v] = [Math.floor(x / 2048), Math.floor(z / 2048)]
  for (let i = -1; i <= 1; i++)
    for (let j = -1; j <= 1; j++) {
      const key = `${u + i}_${v + j}`, habitat = tiles.get(key)
      if (habitat) map.add(key, { bollard: [], rail: [], foot: [], habitat })
    }
  const g = new b.Game()
  Object.assign(g, { x, z, d, onDeck: false, streetTime: 4.8 })
  g.items = map.around(x, z, d).filter((t: Item) => t.motion)
  return g
}
// The mesh that drew each animal, found by where its instance stands.
function drawn(actors: Actors, g: Game) {
  const at = new Map<string, T.InstancedMesh>(), m = new T.Matrix4()
  const place = (x: number, z: number, s: number) => [x, z, s].map((n) => Math.fround(n).toFixed(3)).join()
  for (const mesh of actors.active)
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, m)
      const e = m.elements
      at.set(place(e[12], e[14], Math.hypot(e[0], e[1], e[2])), mesh)
    }
  const found = new Map<string, T.InstancedMesh>()
  for (const it of g.actors) {
    const mesh = isAnimal(it.k) && at.get(place(it.x, it.z, it.s))
    if (mesh) found.set(it.id, mesh)
  }
  return found
}
const load = (actors: Actors) => {
  let triangles = 0, instances = 0
  for (const m of actors.active) (triangles += m.count * faces(m.geometry)), (instances += m.count)
  return { draws: actors.active.size, instances, triangles, shades: actors.shades.count }
}
const views = [0, 1, 2, 3].map((i) => (i * Math.PI) / 2)
const eye = (g: Game, yaw: number) => new T.Vector3(g.x + 4.2 * Math.cos(yaw), 2.6, g.z + 4.2 * Math.sin(yaw))

const seconds = 6, hz = 30
function watch(b: Build, x: number, z: number) {
  const g = street(b, x, z), actors = views.map(() => new b.Actors())
  const seen = new Map<string, { it: Item; poses: Set<T.InstancedMesh>; moved: number; changes: number; last?: T.InstancedMesh; x: number; z: number; restless: number }>()
  const log: ReturnType<typeof load>[] = []
  let far = 0
  for (let f = 0; f < seconds * hz; f++) {
    if (f) (g.streetTime += 1 / hz), g.moveActors(1 / hz)
    views.forEach((yaw, i) => {
      actors[i].update(g, eye(g, yaw), 0)
      log.push(load(actors[i]))
      for (const [id, mesh] of drawn(actors[i], g)) {
        const it = g.actors.find((t: Item) => t.id === id)!
        if (Math.hypot(it.x - g.x, it.z - g.z) <= 12 || !ranges(it.k)) continue
        far++
        const key = id + '@' + i
        let s = seen.get(key)
        if (!s) seen.set(key, (s = { it, poses: new Set(), moved: 0, changes: 0, x: it.x, z: it.z, restless: 0 }))
        s.moved += Math.hypot(it.x - s.x, it.z - s.z)
        if (s.last && s.last !== mesh) {
          s.changes++
          if (it.motion!.velocity === 0 && !it.motion!.peck) s.restless++
        }
        Object.assign(s, { last: mesh, x: it.x, z: it.z })
        s.poses.add(mesh)
      }
    })
  }
  return { seen, log, far }
}
const scenes = [
  ['Bishan', -891.27, -8534.58],
  ['Orchard', -2315, -2029],
  ['Busiest pet corner', -7720, -4600],
] as const
for (const [name, x, z] of scenes) {
  const a = watch(before, x, z), b = watch(after, x, z)
  assert.equal(a.far, b.far)
  assert.deepEqual([...a.seen.keys()].sort(), [...b.seen.keys()].sort())
  // Culling, instance count, contact shadows and triangles match every frame.
  a.log.forEach((l, i) => {
    const { draws, ...rest } = l, { draws: _, ...same } = b.log[i]
    assert.deepEqual(same, rest)
  })
  const walkers = [...b.seen.values()].filter((s) => s.moved > 2)
  assert(walkers.length > 2)
  for (const s of a.seen.values()) assert.equal(s.poses.size, 1)
  for (const s of walkers) assert(s.poses.size >= 3, `${s.it.id} still slides`)
  for (const s of b.seen.values()) assert.equal(s.restless, 0, `${s.it.id} shuffles at rest`)
  const ids = (dogs: boolean) => new Set([...b.seen.values()].filter((s) => (s.it.k === corgi || s.it.k === villageDog) === dogs).map((s) => s.it.id)).size
  const draws = (r: typeof a) => ({ mean: +mean(r.log.map((l) => l.draws)).toFixed(1), max: Math.max(...r.log.map((l) => l.draws)) })
  console.log(name, {
    farDogs: ids(true), farCatsAndBirds: ids(false), walking: new Set(walkers.map((s) => s.it.id)).size,
    posesBefore: 1, posesAfter: Math.min(...walkers.map((s) => s.poses.size)) + ' to ' + Math.max(...walkers.map((s) => s.poses.size)),
    changesPerSecond: +mean(walkers.map((s) => s.changes / seconds)).toFixed(1),
    actorDrawsBefore: draws(a), actorDrawsAfter: draws(b),
    triangles: Math.round(mean(b.log.map((l) => l.triangles))),
  })
}
// The finding that started this: one frame at 4.8 s, no lens.
{
  const [, x, z] = scenes[0]
  const count = (b: Build) => {
    const g = street(b, x, z), actors = new b.Actors()
    const dogs = g.actors.filter((t: Item) => (t.k === corgi || t.k === villageDog) && Math.hypot(t.x - x, t.z - z) < 43)
    const far = dogs.filter((t: Item) => Math.hypot(t.x - x, t.z - z) > 12)
    const poses = new Set<T.BufferGeometry>()
    for (const yaw of views) {
      actors.update(g, eye(g, yaw), 0)
      for (const [id, m] of drawn(actors, g)) if (far.some((t: Item) => t.id === id)) poses.add(m.geometry)
    }
    return { dogs: dogs.length, far: far.length, meshes: poses.size }
  }
  const a = count(before), b = count(after)
  assert.deepEqual([a.dogs, a.far], [10, 8])
  assert.deepEqual([b.dogs, b.far], [10, 8])
  assert.equal(a.meshes, 2)
  assert(b.meshes > a.meshes)
  console.log('Bishan at 4.8 s', { before: a, after: b })
}

// 3. Sample the actual renderer on either side of the switch, using the
// same actor instance throughout. An out-of-range pet must never leave its
// previous pose visible. Only the gait directly under test differs here.
function renderPet(b: Build, k: number) {
  const g = new b.Game(), actors = new b.Actors()
  Object.assign(g, { x: -2315, z: -2029, d: 1.6, onDeck: false })
  const it = makeProp('pet', k, g.x, g.z)
  const m = motor(pathFor([it, { x: it.x + 2, z: it.z }]), 1, 0)
  it.motion = m
  g.actors = [it]
  const cam = new T.Vector3(g.x + 4, 2.6, g.z)
  return (r: number, phase: number, velocity = 1, peck = 0) => {
    it.x = g.x - r
    Object.assign(m, { phase, velocity, peck })
    actors.update(g, cam, 0)
    assert.equal(actors.active.size, r <= 43 ? 1 : 0)
    if (r > 43) return
    const [mesh] = actors.active
    assert.equal(mesh.count, 1)
    assert(mesh.visible)
    return mesh.geometry as T.BufferGeometry
  }
}
for (const k of pets) {
  const live = renderPet(after, k), old = renderPet(before, k)
  const dog = k === corgi || k === villageDog, bird = isBird(k)
  const close = dog ? 16 : 12
  for (const [render, far] of [[old, 1], [live, 3]] as const) {
    const poses = (r: number) => {
      const set = new Set<T.BufferGeometry>()
      for (let i = 0; i < 48; i++) {
        const geo = render(r, i * tau / 48)
        if (geo) set.add(geo)
      }
      return set.size
    }
    assert.deepEqual([11.9, 12, 12.1, 42.9, 43, 43.1].map(poses), [close, close, far, far, far, 0])
  }

  const stride = Array.from({ length: close }, (_, i) => animal(k, i * tau / close))
  const beats = [stand, after.left, stand, after.right]
  for (let i = -60; i < 60; i++) {
    // Sample between rounding boundaries, including a negative cycle.
    const cycle = (i + 0.125) / 120
    const phase = cycle * tau
    const near = live(11.99, phase)!, far = live(12.01, phase)!
    const step = beats[(Math.round(cycle * 4) + 4) % 4]
    const expected = stride[(Math.round(cycle * close) + close) % close]
    assert.deepEqual(near.attributes.position.array, expected.attributes.position.array, 'wrong near phase for ' + k)
    assert.equal(far, rangeAnimal(k, step))
    if (step === stand) continue
    const a = lead(near, bird, 0.09), b = lead(far, bird, 0.02)
    assert(Math.abs(a) > 0.02 && a * b > 0, `${k} switches leading feet at ${phase}`)
  }
  assert.equal(live(12.01, tau / 4, 0), rangeAnimal(k, stand))
  if (bird) {
    assert.equal(live(12.01, tau / 4, 0, 0.5), rangeAnimal(k, stand))
    for (const p of [0.51, 0.75, 1]) {
      const bow = live(11.99, tau / 4, 0, p)!
      const expected = birdModel(k, 0, false, Math.round(p * 4) / 4)
      assert.deepEqual(bow.attributes.position.array, expected.attributes.position.array)
      assert.equal(live(12.01, tau / 4, 0, p), rangeAnimal(k, peck))
      assert.equal(live(12.01, tau / 4, 0, 0), rangeAnimal(k, stand))
    }
  }
}
console.log('Checked 120 stride phases either side of 12 m for all 11 kinds, including four bird pecks.')

// 4. Phone budget. Look for the busiest pets in the whole habitat map, then
// measure the real loop there.
const cells = new Map<string, number>()
for (const [key, { c }] of tiles) {
  const [u, v] = key.split('_').map((n) => Number(n) * 2048)
  for (let i = 0; i < c.length; i += 5)
    if ((c[i + 4] >> 3) & 7) {
      const cell = Math.round((u + (c[i] + c[i + 2]) / 20) / 40) * 40 + ',' + Math.round((v + (c[i + 1] + c[i + 3]) / 20) / 40) * 40
      cells.set(cell, (cells.get(cell) ?? 0) + 1)
    }
}
const busy = [...cells].sort((a, b) => b[1] - a[1]).slice(0, 60)
let worst = { extra: -1, before: 0, after: 0, x: 0, z: 0 }
const extras: number[] = []
for (const [cell] of busy) {
  const [x, z] = cell.split(',').map(Number)
  const pair = [before, after].map((b) => ({ g: street(b, x, z), actors: new b.Actors() }))
  for (let f = 0; f < 12; f++) {
    for (const p of pair) (p.g.streetTime += 0.17), p.g.moveActors(0.17)
    for (const yaw of views) {
      const [a, b] = pair.map((p) => (p.actors.update(p.g, eye(p.g, yaw), 0), load(p.actors)))
      assert.equal(a.triangles, b.triangles)
      const extra = b.draws - a.draws
      extras.push(extra)
      if (extra > worst.extra) worst = { extra, before: a.draws, after: b.draws, x, z }
    }
  }
}
assert.equal(extras.length, 2880)
assert(worst.extra > 0 && worst.extra <= 8, 'far-pet draw delta outside the expected budget')
console.log('busiest 60 places', { samples: extras.length, meanExtraDraws: +mean(extras).toFixed(1), worst })

const time = (b: Build, x: number, z: number) => {
  const g = street(b, x, z), actors = new b.Actors(), cam = eye(g, 0), ms: number[] = []
  for (let f = 0; f < 900; f++) {
    g.streetTime += 1 / 60
    g.moveActors(1 / 60)
    const t = performance.now()
    actors.update(g, cam, 0)
    if (f >= 300) ms.push(performance.now() - t)
  }
  ms.sort((p, q) => p - q)
  return ms
}
const runs = [before, after, after, before].map((b) => time(b, worst.x, worst.z))
const p = (a: number[], f: number) => +a[Math.floor(a.length * f)].toFixed(4)
console.log('actor update at the worst place, ms', {
  before: [0.5, 0.95].map((f) => Math.min(p(runs[0], f), p(runs[3], f))),
  after: [0.5, 0.95].map((f) => Math.min(p(runs[1], f), p(runs[2], f))),
})
const started = performance.now()
// The static comparison has not baked any animated far poses yet.
for (const k of pets) for (let pose = 0; pose < (isBird(k) ? 4 : 3); pose++) before.rangeAnimal(k, pose)
console.log('bake every pose, ms', +(performance.now() - started).toFixed(2))
console.log('range-pets ok')
