import assert from 'node:assert/strict'
import { createCanvas } from '@napi-rs/canvas'
import { mkdirSync, writeFileSync } from 'node:fs'
import * as T from 'three'
import { LiteRenderer } from '../../../src/lite'
import { Trail } from '../../../src/swarm/seletar/trail'
import { Boardwalk } from '../../../src/swarm/seletar/scene'
import { steer } from './test'

const out = process.argv[2]
if (out) mkdirSync(out, { recursive: true })
Object.assign(globalThis, {
  innerWidth: 640,
  innerHeight: 360,
  devicePixelRatio: 1,
  document: { createElement: () => Object.assign(createCanvas(8, 8), { style: {}, remove() {} }) },
})

class Counter extends LiteRenderer {
  calls = 0
  triangles = 0
  raster = false
  override mesh(...args: Parameters<LiteRenderer['mesh']>) {
    const g = args[0]
    this.calls++
    this.triangles +=
      Math.min((g.index?.count ?? g.attributes.position.count) - g.drawRange.start, g.drawRange.count) / 3
    super.mesh(...args)
  }
  override render(scene: T.Scene, camera: T.PerspectiveCamera) {
    this.calls = this.triangles = 0
    if (this.raster) super.render(scene, camera)
    else {
      camera.updateMatrixWorld()
      scene.updateMatrixWorld()
    }
  }
}
function summary(a: number[]) {
  a.sort((a, b) => a - b)
  return [a.length, ...[0.5, 0.95].map((p) => +a[Math.ceil(a.length * p) - 1].toFixed(3))]
}
function objects(scene: T.Scene) {
  let count = 0
  scene.traverse(() => count++)
  return count
}
for (let visit = 0; visit < 20; visit++) {
  const giant = visit === 2,
    before = performance.now()
  const g = new Trail(giant),
    renderer = new Counter(),
    view = new Boardwalk(g, renderer)
  const load = performance.now() - before
  const entered = objects(view.scene),
    textures = new Set<T.Texture>()
  view.scene.traverse((o) => {
    if (o instanceof T.Mesh && o.material.map) textures.add(o.material.map)
  })
  const update: number[] = [],
    draw: number[] = [],
    raster: number[] = []
  const shots = []
  let finishes = 0
  g.cue = (cue) => {
    if (cue === 'finish') finishes++
  }
  for (let frame = 1; frame <= 30 * 36; frame++) {
    const t = (frame - 1) / 30
    const control = steer(g, t < 6 ? 0 : t < 17 ? 15 : t < 28 ? -15 : 0, giant ? 3.8 : 0)
    const start = performance.now()
    for (let i = 0; i < 3; i++) view.step(1 / 90, ...control)
    const middle = performance.now()
    renderer.raster =
      visit < 3 && (frame === 1 || frame % 30 === 0 || [135, 165, 495, 825, 945].includes(frame))
    view.draw(1 / 30)
    const end = performance.now()
    if (frame > 30) {
      update.push(middle - start)
      if (!renderer.raster) draw.push(end - middle)
    }
    if (renderer.raster) {
      raster.push(end - middle)
      shots.push([frame, renderer.calls, renderer.triangles])
      if (out && visit !== 1)
        writeFileSync(
          `${out}/${giant ? 'giant' : 'trail'}-${frame}.png`,
          renderer.domElement.toBuffer('image/png'),
        )
    }
  }
  assert.equal(finishes, 1)
  assert.equal(g.spots.size, 3)
  const end = objects(view.scene)
  view.dispose()
  assert.equal(objects(view.scene), 1)
  if (visit < 3)
    console.log({
      visit,
      load,
      entered,
      end,
      after: objects(view.scene),
      labelBytes: [...textures].reduce((n, m) => n + m.image.width * m.image.height * 4, 0),
      update: summary(update),
      draw: summary(draw),
      lite: summary(raster),
      peak: shots.sort((a, b) => b[2] - a[2])[0],
      maxCalls: Math.max(...shots.map((a) => a[1])),
    })
}
console.log('20 entries, 20 finishes, 20 empty scenes after exit')
