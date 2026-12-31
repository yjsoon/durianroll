// Run this file by absolute path in either checkout. Imports resolve from cwd.
import { createCanvas } from '@napi-rs/canvas'
import type * as T from 'three'
import { pathToFileURL } from 'node:url'

Object.assign(globalThis, {
  innerWidth: 640,
  innerHeight: 360,
  devicePixelRatio: 1,
  document: { createElement: () => Object.assign(createCanvas(8, 8), { style: {}, remove() {} }) },
})
const src = pathToFileURL(process.cwd() + '/src/').href
const control = process.argv[2] === 'seletar'
const trip = src + 'swarm/' + (control ? 'seletar' : 'mandai-wings') + '/'
const { LiteRenderer } = await import(src + 'lite.ts')
const { Trail } = await import(trip + 'trail.ts')
const View = control ? (await import(trip + 'scene.ts')).Boardwalk : (await import(trip + 'view.ts')).Aviary

class Meter extends LiteRenderer {
  calls = 0
  triangles = 0
  raster = 0
  mesh(g: T.BufferGeometry, ...rest: unknown[]) {
    this.calls++
    const { start, count } = g.drawRange
    this.triangles += Math.floor(Math.min(count, (g.index?.count ?? g.attributes.position.count) - start) / 3)
    super.mesh(g, ...rest)
  }
  render(scene: T.Scene, camera: T.PerspectiveCamera) {
    this.calls = this.triangles = 0
    const t = performance.now()
    super.render(scene, camera)
    this.raster = performance.now() - t
  }
}

function stats(values: number[]) {
  values.sort((a, b) => a - b)
  return [0.5, 0.95].map((p) => +values[Math.ceil(p * values.length) - 1].toFixed(2))
}
for (const pass of ['cold', 'warm']) {
  const start = performance.now(),
    meter = new Meter(),
    view = new View(new Trail(), meter)
  const draw = () => {
    if (control) view.draw(1 / 30)
    else {
      view.update(1 / 30)
      meter.render(view.scene, view.camera)
    }
  }
  draw()
  const first = performance.now() - start
  const frames: number[] = [],
    updates: number[] = []
  const { calls, triangles } = meter
  if (pass === 'warm')
    for (let i = 0; i < 60; i++) {
      const t = performance.now()
      for (let k = 0; k < 3; k++) view.step(1 / 90, 0, 0, false)
      draw()
      const elapsed = performance.now() - t
      frames.push(elapsed)
      updates.push(elapsed - meter.raster)
    }
  const textures = new Set<T.Texture>(),
    shapes = new Set<T.BufferGeometry>()
  view.scene.traverse((o: T.Mesh) => {
    if (!o.isMesh) return
    shapes.add(o.geometry)
    const tex = (o.material as T.MeshBasicMaterial).map
    if (tex) textures.add(tex)
  })
  const bytes = [...textures].reduce((n, t) => n + t.image.width * t.image.height * 4, 0)
  const before = [shapes.size, textures.size]
  for (const g of shapes) g.addEventListener('dispose', () => shapes.delete(g))
  for (const t of textures) t.addEventListener('dispose', () => textures.delete(t))
  view.dispose()
  console.log(
    pass,
    first.toFixed(2),
    'ms to first draw;',
    calls,
    'calls;',
    triangles,
    'triangles;',
    bytes,
    'RGBA bytes; geometry/texture',
    before,
    '->',
    [shapes.size, textures.size],
  )
  if (frames.length)
    console.log('p50/95 ms, n=', frames.length, 'update', stats(updates), 'full', stats(frames))
}
