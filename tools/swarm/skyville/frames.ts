import { createCanvas, type Canvas } from '@napi-rs/canvas'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'
import * as T from 'three'
import { LiteRenderer } from '../../../src/lite'
import { SkyVille } from '../../../src/swarm/skyville/trip'
import { Gardens } from '../../../src/swarm/skyville/scene'
import { drive } from './drive'

const dir = process.argv[2]
if (dir) mkdirSync(dir, { recursive: true })
Object.assign(globalThis, {
  window: { addEventListener() {} }, innerWidth: 864, innerHeight: 486, devicePixelRatio: 1,
  document: { body: { prepend() {} }, createElement: () => Object.assign(createCanvas(8, 8), { style: {} }) },
})
const { View } = await import('../../../src/view')
class Recorder extends LiteRenderer {
  capture = false
  calls = 0
  triangles = 0
  override mesh(...args: Parameters<LiteRenderer['mesh']>) {
    this.calls++
    const g = args[0]
    this.triangles += Math.min(g.drawRange.count, g.index?.count ?? g.attributes.position.count) / 3
    super.mesh(...args)
  }
  override render(scene: T.Scene, camera: T.PerspectiveCamera) {
    if (!this.capture) return
    this.calls = this.triangles = 0
    super.render(scene, camera)
  }
}
function sample(a: number[]) {
  a.sort((x, y) => x - y)
  return [a.length, ...[0.5, 0.95].map(p => +a[Math.ceil(p * a.length) - 1].toFixed(3))]
}
for (let run = 0; run < 2; run++) {
  const start = performance.now(), pack = readFileSync('public/swarm/skyville/dawson.json')
  const t = new SkyVille(), g = t.game, renderer = new Recorder(), v = new View(g, renderer)
  const gardens = new Gardens(t, v, JSON.parse(pack.toString()))
  const load = performance.now() - start, updates: number[] = [], draws: number[] = [], raster: number[] = []
  const count = () => { let n = 0; gardens.scene.traverse(() => n++); return n }
  const entry = count(), textures = new Set<T.Texture>()
  gardens.scene.traverse(o => { if (o instanceof T.Mesh && o.material.map) textures.add(o.material.map) })
  const bytes = [...textures].reduce((s, tex) => s + tex.image.width * tex.image.height * 4, 0)
  let last = performance.now(), f = 0
  const draw = (dt: number) => {
    if (f > 30) updates.push(performance.now() - last)
    // Hold Q/E through the two turns, leaving the stick in world bearing.
    if (t.level === 36 && g.x > 0.5 && g.yaw < Math.PI) g.yaw += Math.min(2 * dt, Math.PI - g.yaw)
    if (t.level === 47 && g.x < 15.5 && g.yaw < 2 * Math.PI) g.yaw += Math.min(2 * dt, 2 * Math.PI - g.yaw)
    if (t.level === 1 && t.found === 2 && g.yaw < 3 * Math.PI) g.yaw += Math.min(2 * dt, 3 * Math.PI - g.yaw)
    renderer.capture = !run && f % 30 === 0
    const before = performance.now()
    gardens.draw(dt)
    const ms = performance.now() - before
    assert(Math.abs(v.grounding.floor - t.floor - 0.063) < 1e-5, 'cargo and lift share a floor')
    assert(v.shell.position.y > t.floor)
    if (renderer.capture) {
      raster.push(ms)
      if (dir) writeFileSync(`${dir}/${String(f / 30).padStart(2, '0')}.png`, (renderer.domElement as unknown as Canvas).toBuffer('image/png'))
      console.log(f / 30, t.level, Math.round(t.floor), g.x.toFixed(1), g.z.toFixed(1), g.d.toFixed(2), renderer.calls, renderer.triangles)
    } else if (f > 30) draws.push(ms)
    f++
    last = performance.now()
  }
  draw(0)
  const { lap } = drive(t, 30, draw)
  lap()
  assert(v.stickers.some(p => p.userData.rider))
  assert.equal(v.stickers.filter(p => p.name === 'SkyVille miniature').length, 1)
  const end = count()
  if (run) {
    for (let i = 0; i < 20; i++) lap()
    assert.equal(count(), end)
    assert.equal(v.stickers.filter(p => p.name === 'SkyVille miniature').length, 1)
  }
  gardens.leave()
  assert.equal(count(), 1)
  console.log({ load, entry, end, after: count(), bytes, pack: pack.length, update: sample(updates), draw: sample(draws), raster: raster.length && sample(raster) })
}
