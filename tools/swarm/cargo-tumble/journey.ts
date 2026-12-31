// Same arrival, driver and 60 Hz steering as ?watch=full. Render at 20 Hz.
import assert from 'node:assert/strict'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { createCanvas } from '@napi-rs/canvas'
import * as T from 'three'
import { finishTiles } from '../../../tiles-test'
import { Driver } from '../../../src/drive'
import { Game } from '../../../src/game'
import { LiteRenderer } from '../../../src/lite'
import { hallFloor, hallLocal } from '../../../src/market'

const out = process.argv[2]
if (out) mkdirSync(out, { recursive: true })
const read = (key: string) => JSON.parse(gunzipSync(readFileSync(`public/map/${key}.bin`)).toString())
Object.assign(globalThis, {
  innerWidth: 864, innerHeight: 486, devicePixelRatio: 1,
  Worker: class {
    onmessage!: (event: unknown) => void
    postMessage(name: string) { this.onmessage({ data: { name, data: read(name) } }) }
  },
  window: { addEventListener() {} },
  document: { body: { prepend() {} }, createElement: () => Object.assign(createCanvas(8, 8), { style: {} }) },
})
const { IslandMap } = await import('../../../src/map')
const { View } = await import('../../../src/view')
class Sample extends LiteRenderer {
  override render(scene: T.Scene, camera: T.PerspectiveCamera) {
    scene.updateMatrixWorld()
    camera.updateMatrixWorld()
  }
  save(name: string) {
    if (!out) return
    super.render(v.scene, v.camera)
    writeFileSync(`${out}/${name}.png`, (this.domElement as any).toBuffer('image/png'))
  }
}
const g = new Game(), driver = new Driver(g, true), renderer = new Sample(), v = new View(g, renderer)
const map = v.map = new IslandMap(v.scene, g, read('overview'), read('sky').sky)
await map.init()
const keepsakes = new Set<string>()
const expected = ['market', 'LMerlion', 'LArtScience Museum', 'LMarina Bay Sands',
  'LION Orchard', 'LSupertree Grove', 'LSingapore Flyer', 'LJewel Changi Airport']
g.pickup = t => {
  v.attach(t)
  if (t.k === -2 && expected.includes(t.id)) keepsakes.add(t.id)
}
const p = new T.Vector3()

// Side elevation in the direction of travel. Use the actual transformed
// vertices, including the leg hidden behind the fruit in the chase camera.
function supports(stool: T.Object3D, time: number) {
  const canvas = createCanvas(800, 460), ctx = canvas.getContext('2d')
  const origin = v.shell.position, floor = v.grounding.floor, scale = 207 / v.d
  const ahead = new T.Vector3(g.vx, 0, g.vz).normalize()
  ctx.fillStyle = '#132f38'
  ctx.fillRect(0, 0, 800, 460)
  ctx.fillStyle = '#87a9af'
  ctx.fillRect(24, 409, 752, 2)
  ctx.font = 'bold 22px sans-serif'
  ctx.fillStyle = '#ffffff'
  ctx.fillText(`Market  /  ${time.toFixed(2)} s`, 24, 39)
  ctx.font = '16px sans-serif'
  ctx.fillText(`Centre ${(origin.y - floor).toFixed(2)} m`, 24, 68)
  ctx.fillText(`Diameter ${v.d.toFixed(2)} m`, 24, 91)
  ctx.fillText('Travel →', 689, 440)
  ctx.fillStyle = '#70efda'
  ctx.fillText('Lowest point per load', 592, 39)
  ctx.fillStyle = '#ffbf48'
  ctx.fillText('Stool touching tile', 592, 66)
  const markers: [number, number, boolean][] = []
  for (const o of [...v.stickers.filter(o => o !== stool), stool]) {
    if (o.userData.flying) continue
    let bottom = -Infinity, foot = 0
    ctx.fillStyle = o === stool ? '#ffbf48' : '#85acb67a'
    o.traverseVisible(m => {
      if (!(m instanceof T.Mesh)) return
      const a = m.geometry.attributes.position
      for (let i = 0; i < a.count; i++) {
        p.fromBufferAttribute(a, i).applyMatrix4(m.matrixWorld)
        const y = 410 - scale * (p.y - floor), x = 400 + scale * p.sub(origin).dot(ahead)
        ctx.fillRect(x, y, 1.6, 1.6)
        if (y > bottom) { bottom = y; foot = x }
      }
    })
    if (Number.isFinite(bottom)) markers.push([foot, bottom, o === stool])
  }
  for (const [x, y, contact] of markers) {
    ctx.beginPath()
    ctx.arc(x, y, contact ? 7 : 3.5, 0, 2 * Math.PI)
    ctx.fillStyle = contact ? '#ffbf48' : '#70efda'
    ctx.fill()
    ctx.strokeStyle = '#132f38'
    ctx.stroke()
  }
  ctx.fillStyle = '#fff'
  ctx.fillRect(392, 409 - scale * (origin.y - floor), 16, 2)
  ctx.fillRect(399, 402 - scale * (origin.y - floor), 2, 16)
  writeFileSync(`${out}/support.png`, canvas.toBuffer('image/png'))
}

let seen = 0, frames = 0, sea = 0, high = -Infinity, low = Infinity, worst = 0, sampled = 0
let leg = 0, largest = 0, lastFoot = -Infinity, peak = 0, drop = 0
for (let i = 0; i < 400 * 20 && !driver.done; i++) {
  if (g.d > 27) await finishTiles()
  v.draw(i ? 0.05 : 0, i / 20)
  const trophy = v.stickers.find(o => o.userData.item.id === 'kopistool')
  if (g.taken.has('kopistool')) frames++
  if (trophy?.visible) seen++
  if (g.sea && !g.won && trophy?.visible) sea++
  largest = Math.max(largest, v.stickers.length)
  if (!process.argv.includes('--base')) {
    for (const id of keepsakes) {
      const pin = v.stickers.find(o => o.userData.item.id === id)
      assert(pin?.visible, 'lost skyline miniature ' + id)
      if (!pin.userData.flying && !pin.userData.finalRot) assert(pin.scale.x >= 0.246)
    }
  }
  if (i % 20 === 0 && !g.won) {
    const grade = v.grounding
    const h = (v.shell.position.y - grade.floor) / v.d
    low = Math.min(low, h)
    high = Math.max(high, h)
    if (!g.sea && !g.buoyancy?.wet) {
      sampled++
      for (const o of v.stickers) if (!o.userData.flying) o.traverseVisible(m => {
        if (!(m instanceof T.Mesh)) return
        const a = m.geometry.attributes.position
        for (let j = 0; j < a.count; j++) {
          p.fromBufferAttribute(a, j).applyMatrix4(m.matrixWorld)
          const u = grade.ramp ? hallLocal(p.x, p.z).u : 0
          const ramp = grade.ramp ? hallFloor(u) - hallFloor(grade.hallU) + (u > 35 && u < 46 ? 0.031 : 0) : 0
          worst = Math.max(worst, (grade.floor + ramp - p.y) / v.d)
        }
      })
    }
  }
  if (trophy && !trophy.userData.flying && g.indoors && !v.grounding.ramp) {
    const height = (v.shell.position.y - v.grounding.floor) / v.d
    const m = trophy.children[0] as T.Mesh, a = m.geometry.attributes.position
    for (let j = 0; j < a.count; j++) {
      if (a.getY(j) > 0.1) continue // only the tips, never the seat
      p.fromBufferAttribute(a, j).applyMatrix4(m.matrixWorld)
      if (Math.abs(p.y - v.grounding.floor) < 1e-5) {
        peak = lastFoot === i - 1 ? Math.max(peak, height) : height
        lastFoot = i
        if (!leg++) {
          renderer.save('foot')
          if (out) supports(trophy, i / 20)
          console.log('stool contact', i / 20, v.shell.position.y - v.grounding.floor, v.d)
        }
        break
      }
    }
    if (i > lastFoot && i - lastFoot <= 5) drop = Math.max(drop, peak - height)
  }
  if (out && process.argv.includes('--clip') && i >= 180 && i < 300) renderer.save(`frame-${i}`)
  if ([8, 10, 12, 15, 25, 47, 110, 145, 165, 190].includes(i / 20)) {
    renderer.save(`roll-${i / 20}`)
    const kinds = v.stickers.map(o => o.userData.item.k)
    const counts = [2, 8, 13, -1, -3].map(k => kinds.filter(kind => kind === k).length)
    console.log(i / 20, g.d, g.count, v.stickers.length, counts, trophy?.scale.x)
    if (i === 190 * 20 && !process.argv.includes('--base')) assert(counts.every(n => n > 0))
  }
  for (let j = 0; j < 3; j++) {
    const { x, z } = g
    driver.tick(1 / 60)
    v.roll(g.x - x, g.z - z)
  }
}
console.log({ seen, frames, sea, leg, drop, largest, low, high, worst, sampled, islands: g.collectedIslands, time: driver.duration })
assert(g.won && g.collectedIslands === 22 && largest <= 86)
if (!process.argv.includes('--base')) {
  assert.equal(seen, frames)
  assert.deepEqual(keepsakes, new Set(expected))
  console.log(keepsakes.size, 'landmarks stayed attached until the end')
  assert(leg && drop > 0 && sea && worst < 1e-5)
}
