import { createCanvas, type Canvas } from '@napi-rs/canvas'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import * as T from 'three'
import { LiteRenderer } from '../../../src/lite'
import { Grove, height } from '../../../src/swarm/supertrees/grove'
import { GardenView } from '../../../src/swarm/supertrees/scene'

const dir = process.argv[2]
if (dir) mkdirSync(dir, { recursive: true })
Object.assign(globalThis, {
  innerWidth: 640,
  innerHeight: 360,
  devicePixelRatio: 1,
  window: { addEventListener() {} },
  document: { createElement: () => Object.assign(createCanvas(8, 8), { style: {}, remove() {} }) },
})
class Meter extends LiteRenderer {
  calls = 0
  triangles = 0
  raster = 0
  show = false
  override mesh(...args: Parameters<LiteRenderer['mesh']>) {
    const [g] = args
    this.calls++
    this.triangles += Math.floor(
      Math.min(g.drawRange.count, (g.index?.count ?? g.attributes.position.count) - g.drawRange.start) / 3,
    )
    super.mesh(...args)
  }
  override render(scene: T.Scene, camera: T.PerspectiveCamera) {
    this.calls = this.triangles = 0
    if (this.show) {
      const begin = performance.now()
      super.render(scene, camera)
      this.raster = performance.now() - begin
    } else scene.updateMatrixWorld()
  }
}
function percentiles(ms: number[]) {
  ms.sort((a, b) => a - b)
  return [ms.length, ...[0.5, 0.95].map((p) => +ms[Math.ceil(ms.length * p) - 1].toFixed(3))]
}
const pack = readFileSync('public/swarm/supertrees/paths.json', 'utf8')
// A diagnostic cross section of the *same* frame. The only change is the
// lens, not the pose, shell, supports, camera controls or simulation.
function section(view: GardenView, renderer: Meter) {
  const { x, z, yaw, roof } = view.r.g
  assert.equal(roof, height)
  const c = view.camera.clone(),
    centre = new T.Vector3(x, roof, z)
  c.position.set(x + Math.cos(yaw) * 5, roof + 1.55, z + Math.sin(yaw) * 5)
  c.lookAt(centre)
  renderer.render(view.scene, c)
  const p = centre.project(c),
    u = (1 + p.x) * 320,
    v = (1 - p.y) * 180
  const ctx = renderer.ctx
  ctx.fillStyle = '#143448'
  ctx.fillRect(18, 258, 282, 44)
  ctx.fillStyle = '#fffbea'
  ctx.font = 'bold 18px sans-serif'
  ctx.fillText(`Skyway deck · Y = ${roof} m`, 32, 287)
  ctx.strokeStyle = '#143448'
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.moveTo(295, 278)
  ctx.lineTo(u, v)
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(u, v, 6, 0, Math.PI * 2)
  ctx.fill()
  ctx.stroke()
  writeFileSync(`${dir}/support.png`, (renderer.domElement as unknown as Canvas).toBuffer('image/png'))
}
const frames = [74, 150, 180, 240, 300, 370, 468, 550, 640, 750, 886, 945, 979, 1019, 1040]
for (let trial = 0; trial < 20; trial++) {
  const before = performance.now()
  const r = new Grove(JSON.parse(pack)),
    renderer = new Meter(),
    view = new GardenView(r, renderer)
  view.draw(0)
  const load = performance.now() - before
  const update: number[] = [],
    draw: number[] = [],
    samples = [],
    fixed: number[] = []
  let size = 0
  view.scene.traverse(() => size++)
  const c = view.camera.clone()
  if (dir && trial === 1)
    writeFileSync(
      `${dir}/camera.json`,
      JSON.stringify([c.position.toArray(), c.quaternion.toArray(), c.fov, c.near, c.far]),
    )
  for (let n = 1; n <= 1050; n++) {
    const start = performance.now()
    r.ride = r.open
    for (let i = 0; i < 3; i++) view.step(1 / 90, 0, 1, r.s < 116)
    const t = performance.now()
    renderer.show = trial < 2 && (frames.includes(n) || n % 30 === 0)
    view.draw(1 / 30)
    if (n > 30) update.push(t - start)
    if (trial < 2 && n <= 20) {
      renderer.show = true
      renderer.render(view.scene, c)
      fixed.push(renderer.raster)
      if (n === 1) console.log({ calls: renderer.calls, triangles: renderer.triangles })
      if (n === 20) console.log({ fixed: percentiles(fixed) })
      renderer.show = false
      if (n === 1 && dir && trial === 1)
        writeFileSync(`${dir}/1.png`, (renderer.domElement as unknown as Canvas).toBuffer('image/png'))
    }
    if (renderer.show) {
      draw.push(performance.now() - t)
      if (frames.includes(n)) {
        samples.push([n, renderer.calls, renderer.triangles, r.mode, Math.round(r.g.roof)])
        if (dir && trial === 1)
          writeFileSync(`${dir}/${n}.png`, (renderer.domElement as unknown as Canvas).toBuffer('image/png'))
        if (dir && trial === 1 && n === 640) section(view, renderer)
      }
    }
    if (dir && trial === 1 && n === 700) {
      Object.assign(globalThis, { innerWidth: 960, innerHeight: 480 })
      view.resize()
      renderer.show = true
      renderer.render(view.scene, view.camera)
      writeFileSync(`${dir}/card.png`, (renderer.domElement as unknown as Canvas).toBuffer('image/png'))
      Object.assign(globalThis, { innerWidth: 640, innerHeight: 360 })
      view.resize()
    }
  }
  assert(r.splashed && r.complete && r.bullseye)
  const count = r.g.count
  let end = 0
  view.scene.traverse(() => end++)
  view.dispose()
  assert.equal(view.scene.children.length, 0)
  if (trial < 2)
    console.log(
      JSON.stringify({
        load,
        update: percentiles(update),
        draw: percentiles(draw),
        size,
        end,
        count,
        samples,
      }),
    )
}
console.log('20 crossings and disposals')
