import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { createCanvas } from '@napi-rs/canvas'
import * as T from 'three'
import { Game } from '../../../src/game'
import { LiteRenderer } from '../../../src/lite'
import { Interior } from '../../../src/swarm/jewel-interior/scene'
import { route } from './drive'

const out = process.argv[2], movie = process.argv.includes('--movie')
if (out) mkdirSync(out, { recursive: true })
Object.assign(globalThis, {
  innerWidth: 800, innerHeight: 450, devicePixelRatio: 1,
  window: { addEventListener() {} },
  document: { body: { prepend() {} }, createElement: () => Object.assign(createCanvas(8, 8), { style: {} }) },
})
const { View } = await import('../../../src/view')
const renderer = new LiteRenderer(), game = new Game(), view = new View(game, renderer)
const count = (root: T.Object3D, includeHidden = false) => {
  let nodes = 0, triangles = 0, calls = 0, textures = 0, geometry = 0
  const seen = new Set<T.BufferGeometry>()
  root[includeHidden ? 'traverse' : 'traverseVisible'](o => {
    nodes++
    if (!(o instanceof T.Mesh)) return
    const g = o.geometry as T.BufferGeometry
    if (!seen.has(g)) {
      seen.add(g)
      geometry += (g.index?.array.byteLength ?? 0) + Object.values(g.attributes).reduce((sum, a) => sum + a.array.byteLength, 0)
    }
    const image = o.material.map?.image
    if (image) textures += image.width * image.height * 4
    calls++
    triangles += ((g.index?.count ?? g.attributes.position.count) / 3) * (o instanceof T.InstancedMesh ? o.count : 1)
  })
  return { nodes, calls, triangles, geometry, textures }
}
const percentile = (values: number[]) => [0.5, 0.95].map(p => +values.sort((a, b) => a - b)[Math.floor(values.length * p)].toFixed(3))
const before = count(view.scene), start = performance.now(), scene = new Interior(view)
console.log('Cold scene ms', performance.now() - start)
const frames: number[] = [], updates: number[] = [], shots = new Set<string>()
const snap = (name: string) => {
  if (shots.has(name)) return
  shots.add(name)
  console.log(name, game.streetTime.toFixed(2), count(scene.scene))
  assert(new Set(renderer.buf).size > 120)
  if (out) writeFileSync(`${out}/${name}.png`, (renderer.domElement as any).toBuffer('image/png'))
}
scene.draw(0)
console.log('Resident interior', count(scene.scene, true))
snap('arrival')
let step = 0, frame = 0, x = game.x, z = game.z, last = performance.now()
route(scene.trip, 30, dt => {
  updates.push(performance.now() - last)
  view.roll(game.x - x, game.z - z)
  x = game.x; z = game.z
  const stride = movie ? 2 : 12
  if (step++ % stride === 0) {
    const t = game.streetTime
    // Pan with the right stick to see one carousel and look down from the rim.
    const look = t < 3 ? 0 : z > 80 ? (scene.trip.matched.has(-1) ? 0.88 : -0.84) :
      z > 26 ? 0 : x > 13 && !scene.trip.goals.has('train') ? -0.94 : x > 12 ? 1.57 :
      scene.trip.wet ? -1.03 : t > 33 && t < 40 ? -1.26 : 0
    game.yaw += T.MathUtils.clamp(look - game.yaw, -stride * dt * 1.63, stride * dt * 1.63)
    const tilt = t > 34 && t < 39 ? -0.46 : z < 32 && x < 15 ? -0.24 : 0
    view.tilt += T.MathUtils.clamp(tilt - view.tilt, -stride * dt * 0.5, stride * dt * 0.5)
    const then = performance.now()
    scene.draw(dt * stride)
    frames.push(performance.now() - then)
    assert(view.camera.matrixWorld.elements.every(Number.isFinite))
    if (t > 4 && z > 79) snap('bags')
    if (z < 42 && z > 35) snap('link')
    if (z < 27 && x < 6) snap('valley')
    if (z < 14 && x > 19) snap('upper')
    if (t > 36) snap('roof')
    if (scene.trip.goals.has('train') && t > scene.trip.until - 1.65) snap('train')
    if (scene.trip.wet && !shots.has('pool')) {
      snap('pool')
      const glass = scene.scene.getObjectByName('Glass canopy')!, water = scene.scene.getObjectByName('Rain Vortex')!
      console.log('Wet', count(water))
      if (!movie) {
        // Rotate test order so all three modes see the same warmup and pose.
        const samples: number[][] = [[], [], []]
        for (let i = 0; i < 60; i++) {
          const mode = (i + Math.floor(i / 3)) % 3
          glass.visible = mode !== 1
          water.visible = mode !== 2
          const start = performance.now()
          renderer.render(scene.scene, view.camera)
          samples[mode].push(performance.now() - start)
        }
        console.log('Pool raster ms full / no roof / no water', samples.map(percentile))
        glass.visible = water.visible = true
      }
    }
    if (movie) writeFileSync(`${out}/${String(frame++).padStart(4, '0')}.jpg`, (renderer.domElement as any).toBuffer('image/jpeg', 91))
  }
  last = performance.now()
})
assert.equal(shots.size, 8)
console.log('ms p50/p95', { simulation: percentile(updates), lite: percentile(frames) })
for (const name of ['Glass canopy', 'Rain Vortex', 'Terraces']) console.log(name, count(scene.scene.getObjectByName(name)!))
scene.dispose()
assert.equal(scene.scene.children.length, 0)
const after = count(view.scene), times: number[] = []
console.log({ before, after, carried: view.stickers.length })
const inventory = game.count
for (let cycle = 0; cycle < 20; cycle++) {
  const now = performance.now(), repeat = new Interior(view)
  times.push(performance.now() - now)
  repeat.step(1 / 30, 0, 0)
  repeat.draw(1 / 30)
  repeat.dispose()
  assert.equal(repeat.scene.children.length, 0)
  assert.equal(count(view.scene).nodes, after.nodes)
  assert.equal(game.count, inventory)
}
console.log('20 returns · warm scene ms p50/p95', percentile(times))
