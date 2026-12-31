// Lifetime of the handover batch and the dissolving atlas. This is the only
// script here that sets a diameter directly: it places a durian at a legal
// spot on Havelock Road and steps its size through each band twenty times.
// The real-play evidence is in play.ts.
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { createCanvas } from '@napi-rs/canvas'
import * as T from 'three'
import { finishTiles } from '../../../tiles-test'
import { Game } from '../../../src/game'
import { LiteRenderer } from '../../../src/lite'
import { canopyBand, poolSize, scaleBridge, veilBand } from '../../../src/swarm/scale-bridge'

class Disk {
  onmessage!: (e: { data: unknown }) => void
  postMessage(name: string) {
    const data = JSON.parse(gunzipSync(readFileSync('public/map/' + name + '.bin')).toString())
    this.onmessage({ data: { name, data } })
  }
}
Object.assign(globalThis, {
  innerWidth: 360,
  innerHeight: 640,
  devicePixelRatio: 1,
  Worker: Disk,
  window: { addEventListener() {} },
  document: { body: { prepend() {} }, createElement: () => Object.assign(createCanvas(8, 8), { style: {} }) },
})
const { View } = await import('../../../src/view')
const { IslandMap, load } = await import('../../../src/map')
class Still extends LiteRenderer {
  override render(scene: T.Scene, camera: T.PerspectiveCamera) {
    camera.updateMatrixWorld()
    scene.updateMatrixWorld()
  }
}
const game = new Game(),
  view = new View(game, new Still())
game.outing = true
game.quick = game.countdown = game.cinematic = false
const map = (view.map = new IslandMap(
  view.scene,
  game,
  await load('overview'),
  (await load<{ sky: never[] }>('sky')).sky,
))
await map.init()
game.d = view.d = 300
await map.jump(-1626, -739, true)
view.arrive()
await finishTiles()
const bridge = scaleBridge(game)
let time = 0
async function show(d: number) {
  game.d = d
  // Hold still with real controls so the street clock and the map advance.
  for (let i = 0; i < 12; i++) {
    game.step(1 / 60, 0, 0)
    game.d = d
    view.draw(1 / 20, (time += 1 / 20))
    await finishTiles()
    await new Promise<void>((resolve) => setImmediate(resolve))
  }
}
// Everything the aerial city owns, which is where the batch is attached.
const count = () => {
  let batches = 0,
    nodes = 0
  const geometries = new Set<T.BufferGeometry>(),
    materials = new Set<T.Material>()
  map.aerial!.root.traverse((o) => {
    nodes++
    if (o.name === 'Canopy handover') batches++
    if (o instanceof T.Mesh) {
      geometries.add(o.geometry)
      for (const m of [o.material].flat()) materials.add(m)
    }
  })
  return { batches, nodes, geometries: geometries.size, materials: materials.size }
}
const made = new Set<T.InstancedMesh>()
let disposed = 0
game.pickup = (item) => view.attach(item)
await show(300)
assert(map.aerial, 'the canopy survey loads with the map')
assert(map.relief?.overview, 'the island atlas loads with the map')
const first = count()
assert.equal(first.batches, 0)
assert.equal(bridge.bytes, 0)
for (let cycle = 0; cycle < 20; cycle++) {
  for (const d of [canopyBand[0] + 20, 400, canopyBand[1] - 4]) {
    await show(d)
    const mesh = bridge.early!.mesh
    assert(mesh.visible && mesh.count > 0 && mesh.count <= poolSize, `handover batch drawn at ${d} m`)
    assert.equal(mesh.geometry, map.aerial.trees.geometry)
    assert.equal(mesh.material, map.aerial.trees.material)
    assert.equal(bridge.bytes, poolSize * 76)
    assert.equal(count().batches, 1)
    if (!made.has(mesh)) {
      made.add(mesh)
      mesh.addEventListener('dispose', () => disposed++)
    }
  }
  for (const d of [canopyBand[1] + 30, canopyBand[0] - 30]) {
    await show(d)
    assert.equal(bridge.early, undefined)
    assert.equal(bridge.bytes, 0)
    assert.deepEqual(count(), first, `scene returns to its first census after cycle ${cycle + 1}`)
    assert.equal(map.aerial.trees.scale.y, 1)
  }
}
assert.equal(made.size, 20)
assert.equal(disposed, 20, 'every handover batch released its two instance buffers once')
for (const mesh of made) assert.equal(mesh.parent, null)

// The atlas goes back to its ordinary opaque material at both ends.
const patches = map.relief.patches
for (let cycle = 0; cycle < 20; cycle++) {
  await show((veilBand[0] + veilBand[1]) / 2)
  assert(map.relief.mesh.visible && map.terrain.visible, 'both grounds drawn inside the band')
  assert(
    patches.every(
      (p) => p.mesh.material.transparent && p.mesh.material.opacity === patches[0].mesh.material.opacity,
    ),
  )
  assert(patches[0].mesh.material.opacity > 0.3 && patches[0].mesh.material.opacity < 0.7)
  await show(veilBand[1] + 6)
  assert(map.relief.mesh.visible && !map.terrain.visible)
  assert(
    patches.every(
      (p) => !p.mesh.material.transparent && p.mesh.material.opacity === 1 && !p.mesh.renderOrder,
    ),
  )
  await show(veilBand[0] - 6)
  assert(!map.relief.mesh.visible && map.terrain.visible)
}
const report = JSON.stringify({ cycles: 20, batches: made.size, disposed, census: first })
if (process.argv[2]) writeFileSync(process.argv[2], report)
else console.log(report)
