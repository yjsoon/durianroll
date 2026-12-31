// Rewrites step.webp: one instant on Lim Liak Street through the game's
// portable renderer, with the historical floor above the integrated one.
// The slab is a stand-in for the road at its paint height. The vehicles
// and lamps are what Actors draws. Needs no browser.
import { readFileSync } from 'node:fs'
import { writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { gunzipSync } from 'node:zlib'
import { createCanvas } from '@napi-rs/canvas'
import * as T from 'three'
import { root, source } from './source'

const { LiteRenderer } = await import('../../../src/lite')
const { local } = await import('../../../src/market')
const { makeProp } = await import('../../../src/items')
const { motor, position } = await import('../../../src/motion')
const read = (name: string) => JSON.parse(gunzipSync(readFileSync(join(root, `public/map/${name}.bin`))).toString())
const life = read('life'),
  turns = read('turns')
// Three close views per row, each 3.2 m of road under a front wheel.
const w = 320,
  h = 190
Object.assign(globalThis, { innerWidth: w, innerHeight: h })
const sheet = createCanvas(w * 3, h * 2)
const pen = sheet.getContext('2d')
pen.font = '14px sans-serif'
for (const [row, patched] of [false, true].entries()) {
  const src = await source(patched)
  const { path } = new src.traffic.Traffic(life, turns).street(7002)
  // Find where the road line enters the strip. A van stops just short of
  // it, with a car and a bus just inside.
  const spot = { x: 0, z: 0, yaw: 0 }
  let edge = 0
  for (; edge < path.length; edge += 0.05) {
    position(path, edge, spot)
    if (local(spot.x, spot.z).f < 100) break
  }
  const items = (
    [
      ['van, outside the strip', 21, -4.4],
      ['car, inside', 54, 3.6],
      ['bus, inside', 19, 13.8],
    ] as const
  ).map(([name, k, at]) => {
    const it = makeProp('pavement/' + k, k, 0, 0)
    if (k === 19) Object.assign(it, { route: '33', dest: 'TEST' })
    it.motion = motor(path, 5.88, edge + at)
    position(path, edge + at, it)
    return Object.assign(it, { name })
  })
  const g = new src.game.Game()
  g.onDeck = false
  g.night = true
  g.actors = items
  const ahead = { x: Math.cos(spot.yaw), z: -Math.sin(spot.yaw) }
  const side = { x: ahead.z, z: -ahead.x }
  g.x = spot.x + side.x * 40
  g.z = spot.z + side.z * 40
  const scene = new T.Scene()
  scene.fog = new T.Fog(0x515988, 300, 1080)
  const actors = new src.actors.Actors()
  const slab = new T.Mesh(new T.BoxGeometry(80, 0.4, 14), new T.MeshBasicMaterial({ color: 0x3d4250 }))
  slab.position.set(spot.x, 0.036 - 0.2, spot.z)
  slab.rotation.y = spot.yaw
  scene.add(slab, actors.root)
  const camera = new T.PerspectiveCamera(4.8, w / 304, 0.5, 400)
  camera.position.set(g.x, 0.5, g.z)
  actors.update(g, camera.position, 0)
  scene.updateMatrixWorld()
  const lite = new LiteRenderer()
  lite.setSize(w, h)
  lite.backdrop = 0xff2a1d1a
  for (const [column, it] of items.entries()) {
    // Just behind the nose for the front tyre, and the lamp where it fits.
    const reach = it.s * 0.5 - (it.k === 19 ? 2.1 : 0.9)
    const x = it.x + ahead.x * reach,
      z = it.z + ahead.z * reach
    // Eye at paint height, so the road is a line: any gap under a tyre is air.
    camera.position.set(x + side.x * 36, 0.036, z + side.z * 36)
    camera.lookAt(x, 0.036, z)
    camera.setViewOffset(w, 304, 0, -13, w, h)
    camera.updateMatrixWorld()
    lite.render(scene, camera)
    const image = pen.createImageData(w, h)
    image.data.set(new Uint8ClampedArray(lite.buf.buffer, lite.buf.byteOffset, w * h * 4))
    pen.putImageData(image, column * w, row * h)
    const label = (patched ? 'after: ' : 'before: ') + it.name
    pen.fillStyle = '#1a1d2a'
    pen.fillRect(column * w, row * h, pen.measureText(label).width + 20, 28)
    pen.fillStyle = '#fff'
    pen.fillText(label, column * w + 10, row * h + 19)
  }
}
await writeFile(join(root, 'tools/swarm/pavement/step.webp'), await sheet.encode('webp', 88))
console.log('wrote tools/swarm/pavement/step.webp')
