import { createCanvas, type Canvas } from '@napi-rs/canvas'
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import * as T from 'three'
import { LiteRenderer } from '../../../src/lite'
import { Yard } from '../../../src/swarm/container-port/yard'
import { PortView } from '../../../src/swarm/container-port/view'
import { pilot } from './play'

const folder = process.argv[2] ?? '.amp/in/artifacts/port'
mkdirSync(folder, { recursive: true })
const film = process.argv.includes('--film')
const cuts = {
  load: [
    [0, 20],
    [61, 71],
    [78, 90],
  ],
  unload: [[20, 37]],
  miss: [[96, 113]],
  giant: [[4, 8]],
  home: [[84, 94]],
}
let image = 0
Object.assign(globalThis, {
  innerWidth: 832,
  innerHeight: 468,
  devicePixelRatio: 1,
  document: { createElement: () => Object.assign(createCanvas(1, 1), { style: {}, remove() {} }) },
})
class Recorder extends LiteRenderer {
  capture = false
  override render(scene: T.Scene, camera: T.PerspectiveCamera) {
    if (this.capture) super.render(scene, camera)
  }
  calls = 0
  triangles = 0
  override mesh(...args: Parameters<LiteRenderer['mesh']>) {
    const g = args[0]
    this.calls++
    this.triangles +=
      Math.min(g.drawRange.count, (g.index?.count ?? g.attributes.position.count) - g.drawRange.start) / 3
    super.mesh(...args)
  }
}
const stats = (a: number[]) => {
  a.sort((x, y) => x - y)
  return [a.length, ...[0.5, 0.95].map((p) => +a[Math.floor(p * a.length)].toFixed(3))]
}
const scenes = {
  load: [0, 2, 3, 4, 5, 7, 8, 10, 11, 12, 14, 16, 19, 64, 68, 73, 76, 79, 81, 84, 87, 90],
  unload: [20, 24, 27, 29, 31, 34, 37],
  miss: [83, 97, 100, 102, 106, 109, 113],
  giant: [0, 5, 5.4, 5.6, 6, 7, 7.5, 8],
  home: [83, 84, 87, 90, 92, 93],
}
const loads: number[] = [],
  updates: number[] = [],
  raster: number[] = []
for (let i = 0; i < 20; i++) {
  const route = Object.keys(scenes)[i] as keyof typeof scenes
  const begin = performance.now()
  const data = JSON.parse(readFileSync('public/swarm/container-port/quay.json', 'utf8'))
  const g = new Yard(route === 'giant'),
    renderer = new Recorder(),
    view = new PortView(g, renderer, data.cranes)
  loads.push(performance.now() - begin)
  const trace = [],
    frames = new Set((scenes[route] ?? [0]).map((t) => t * 30))
  let objects = 0
  view.scene.traverse(() => objects++)
  assert.equal(g.streetTime, 0)
  assert.equal(g.taken.size, 0)
  const geometries = new Set<T.BufferGeometry>()
  view.scene.traverse((o) => {
    if (o instanceof T.Mesh) geometries.add(o.geometry)
  })
  for (const geometry of geometries) {
    geometry.addEventListener('dispose', function released() {
      geometries.delete(geometry)
      geometry.removeEventListener('dispose', released)
    })
  }
  for (let frame = 0; frame <= Math.max(...frames); frame++) {
    if (frame) {
      const input = pilot(g, route),
        start = performance.now()
      for (let k = 0; k < 3; k++) view.step(1 / 90, ...input)
      if (!i && frame > 30) updates.push(performance.now() - start)
    }
    if (frame % 6 === 0)
      trace.push({
        t: g.streetTime,
        x: g.x,
        z: g.z,
        y: g.roof,
        d: g.d,
        mode: g.phase,
        hook: g.hook,
        loose: g.loose,
        support: g.support,
        ship: g.shipX,
        wetGate: g.atHome,
        ring: [g.ringX, g.ringZ],
        bays: g.bays.map((b) => b.slice()),
        taken: [...g.taken],
        wet: g.waterContact,
        caught: g.caught,
      })
    const record =
      film && route && frame % 3 === 0 && cuts[route].some(([a, b]) => frame >= a * 30 && frame < b * 30)
    // Advance the same camera, wake, pickup flight and support clocks even
    // on frames that are not written to disk. Only skip rasterisation.
    renderer.capture = !!record || frames.has(frame)
    if (!renderer.capture) {
      view.draw(1 / 30)
      continue
    }
    renderer.calls = renderer.triangles = 0
    const before = performance.now()
    view.draw(1 / 30)
    if (!i) raster.push(performance.now() - before)
    if (record)
      writeFileSync(
        `${folder}/film-${image++}.png`,
        (renderer.domElement as unknown as Canvas).toBuffer('image/png'),
      )
    if (route && frames.has(frame)) {
      console.log(
        route,
        frame / 30,
        g.phase,
        g.support,
        g.x.toFixed(1),
        g.z.toFixed(1),
        renderer.calls,
        renderer.triangles,
      )
      const canvas = renderer.domElement as unknown as Canvas
      writeFileSync(`${folder}/${route}-${frame / 30}.png`, canvas.toBuffer('image/png'))
    }
    if (i === 0 && !frame) {
      const textures = new Set<T.Texture>()
      view.scene.traverse((o) => {
        if (o instanceof T.Mesh)
          for (const v of Object.values(o.material)) if (v instanceof T.Texture) textures.add(v)
      })
      console.log(
        'objects, texture dimensions',
        objects,
        [...textures].map((t) => [t.image.width, t.image.height]),
      )
    }
  }
  if (route) writeFileSync(`${folder}/${route}.json`, JSON.stringify(trace))
  view.dispose()
  assert.equal(view.scene.children.length, 0)
  assert.equal(geometries.size, 0)
}
console.log(
  'cold, warm, update, Lite incl draw',
  loads[0],
  stats(loads.slice(1)),
  stats(updates),
  stats(raster),
)
