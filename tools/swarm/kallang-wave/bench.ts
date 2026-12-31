import assert from 'node:assert/strict'
import { createCanvas } from '@napi-rs/canvas'
import * as T from 'three'
import { LiteRenderer } from '../../../src/lite'

// Run this control in both checkouts. The ordinary map and football
// game use the same camera and unboosted input as tools/play-route.
if (process.argv.includes('--control')) {
  const { play } = await import('../../play-route/route')
  const { AfterSchool } = await import('../../../src/after-school')
  for (let i = 0; i < 2; i++) {
    const a = new AfterSchool('football')
    const result = await play({
      start: a.start, hz: 30, seconds: 6, controls: () => ({ forward: 1 }),
      capture: ({ frame }) => frame === 1 || frame === 74,
      enter: ({ game }) => { game.afterSchool = a; a.bind(game) },
    })
    const { loadMs, updateMs, viewMs, captures, mapBytes } = result
    assert(a.scored)
    console.log({ loadMs, updateMs, viewMs, captures, mapBytes, scene: result.trace.at(-1)?.scene })
  }
  process.exit(0)
}

const listeners = new Set<Function>(), canvases = new Set<HTMLCanvasElement>()
Object.assign(globalThis, {
  innerWidth: 640, innerHeight: 360, devicePixelRatio: 1,
  window: {
    addEventListener: (_: string, fn: Function) => listeners.add(fn),
    removeEventListener: (_: string, fn: Function) => listeners.delete(fn),
  },
  document: {
    body: { prepend: (c: HTMLCanvasElement) => canvases.add(c) },
    createElement: () => Object.assign(createCanvas(8, 8), {
      style: {}, remove(this: HTMLCanvasElement) { canvases.delete(this) },
    }),
  },
})
const { View } = await import('../../../src/view')
const { Stadium } = await import('../../../src/swarm/kallang-wave/trip')
const { Arena } = await import('../../../src/swarm/kallang-wave/scene')
class Counter extends LiteRenderer {
  calls = 0
  triangles = 0
  present = false
  override render(scene: T.Scene, camera: T.PerspectiveCamera) {
    if (this.present) super.render(scene, camera)
    else {
      camera.updateMatrixWorld()
      scene.updateMatrixWorld()
    }
  }
  override mesh(...args: Parameters<LiteRenderer['mesh']>) {
    const [geo] = args, { start, count } = geo.drawRange
    this.calls++
    this.triangles += Math.min(count, (geo.index?.count ?? geo.attributes.position.count) - start) / 3
    super.mesh(...args)
  }
}
function stats(values: number[]) {
  values.sort((a, b) => a - b)
  const p = (f: number) => +values[Math.ceil(values.length * f) - 1].toFixed(3)
  return { n: values.length, p50: p(0.5), p95: p(0.95) }
}
const init = [], times = [], frames = []
for (let cycle = 0; cycle < 20; cycle++) {
  const start = performance.now()
  const t = new Stadium(), renderer = new Counter(), v = new View(t.game, renderer), arena = new Arena(t, v)
  init.push(performance.now() - start)
  assert.equal(listeners.size, 1)
  assert.equal(canvases.size, 1)
  for (let i = 1; i <= 1000; i++) {
    const before = performance.now()
    t.step(1 / 30, 0, 1, true)
    if (cycle < 2 && i > 30) times.push(performance.now() - before)
    renderer.present = (cycle === 1 && i >= 360 && i % 5 === 0) || i === 1 || i === 74 || i === 1000
    renderer.calls = renderer.triangles = 0
    const draw = performance.now()
    arena.draw(1 / 30)
    if (renderer.present) {
      const ms = performance.now() - draw
      if (cycle === 1 && i >= 360) frames.push(ms)
      if (cycle < 2 && [1, 74, 1000].includes(i)) console.log(cycle, i, +ms.toFixed(2), renderer.calls, renderer.triangles)
    }
  }
  assert.equal(t.game.play.moving.size, 1)
  const geometries = new Set<T.BufferGeometry>(), maps = new Set<T.Texture>()
  arena.scene.traverse(o => {
    if (!(o instanceof T.Mesh)) return
    geometries.add(o.geometry)
    if (o.material.map) maps.add(o.material.map)
  })
  if (!cycle) console.log('shot', geometries.size, 'geometries', maps.size, 'textures',
    [...maps].reduce((n, m) => n + 4 * m.image.width * m.image.height, 0), 'RGBA bytes')
  for (const g of geometries) g.addEventListener('dispose', () => geometries.delete(g))
  for (const m of maps) m.addEventListener('dispose', () => maps.delete(m))
  const time = t.game.elapsed
  arena.leave()
  t.step(1, 0, 1, true)
  assert.equal(t.game.elapsed, time)
  assert.deepEqual([canvases.size, listeners.size, arena.scene.children.length, geometries.size, maps.size,
    t.game.play.moving.size], [0, 0, 0, 0, 0, 0])
}
console.log({ cold: init[0], warm: stats(init.slice(1)), step: stats(times), liteDraw: stats(frames) })
