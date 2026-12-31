// Run unchanged with and without integrate.patch. Isolate each tower to keep
// the same entrance, scale and sun, then put the neighbours back for the river.
import { createCanvas, GlobalFonts, type Canvas } from '@napi-rs/canvas'
import { mkdirSync, writeFileSync } from 'node:fs'
import * as T from 'three'
import { cbd, cbdModel, cbdSticker } from '../../../src/cbd'
import { Tower, edge } from '../../../src/cbd-mesh'
import { husk } from '../../../src/durian'
import { LiteRenderer } from '../../../src/lite'

const out = process.argv[2]
mkdirSync(out, { recursive: true })
GlobalFonts.registerFromPath('node_modules/@fontsource/nunito/files/nunito-latin-900-normal.woff', 'Nunito')
Object.assign(globalThis, {
  document: { createElement: () => Object.assign(createCanvas(1, 1), { style: {} }) },
})
const renderer = new LiteRenderer()
const frame = renderer.domElement as unknown as Canvas
const scene = new T.Scene()
scene.fog = new T.Fog(0xcde9f2, 3400, 5000)
const towers = [
  [74441, 3, 1.35], [74451, 1, 1.28], [71489, 13, 2.5],
  [71484, 4, -0.65], [74495, 0, -0.08], [74500, 2, 1.67],
]
const w = 310, h = 300
const sheet = createCanvas(6 * w, h * 3 + 46)
const ctx = sheet.getContext('2d')
ctx.fillStyle = '#12334b'
ctx.fillRect(0, 0, sheet.width, sheet.height)
ctx.font = '900 24px Nunito'
ctx.textAlign = 'center'
ctx.fillStyle = '#fff7d5'
const shell = new T.Mesh(husk(true, false, false), new T.MeshLambertMaterial({ vertexColors: true }))
renderer.setSize(w * 2, h * 2)
for (const [col, [id, side, bearing]] of towers.entries()) {
  const site = cbd.get(id)!
  const { base } = new Tower(site, false)
  const entrance = edge(base[side], base[(side + 1) % base.length])
  ctx.fillText(site.short, (col + 0.5) * w, 31)
  for (let row = 0; row < 3; row++) {
    scene.clear()
    const model = row === 2 ? cbdSticker(id) : cbdModel(id, row === 1)
    scene.add(model)
    const cam = new T.PerspectiveCamera([56, 5.4, 24][row], w / h, 0.04, 4000)
    if (!row) {
      const [x, z] = entrance.along(0.5, 17)
      const [u, v] = entrance.along(0.5)
      cam.position.set(x - site.x, 1.7, z - site.z)
      cam.lookAt(u - site.x, 7.8, v - site.z)
    } else if (row === 1) {
      cam.position.set(3000 * Math.sin(bearing), 27, -3000 * Math.cos(bearing))
      cam.lookAt(0, site.height / 2, 0)
    } else {
      // Four spans per diameter; tilt the model as a unit for an overhead inspection.
      shell.scale.setScalar(4)
      shell.position.y = -1.89
      scene.add(shell)
      cam.position.set(4.1 * Math.sin(bearing), 2.14, -4.1 * Math.cos(bearing))
      cam.lookAt(0, 0.33, 0)
    }
    renderer.render(scene, cam)
    ctx.drawImage(frame, col * w + 2, row * h + 46, w - 4, h - 4)
  }
}
writeFileSync(`${out}/towers.webp`, sheet.toBuffer('image/webp', 95))
scene.clear()
for (const [id, site] of cbd) {
  const mesh = cbdModel(id, true)
  mesh.position.set(site.x, 0, site.z)
  scene.add(mesh)
}
renderer.setSize(1700, 450)
for (const [x, z] of [[-920, -2620], [870, 2900]]) {
  const cam = new T.PerspectiveCamera(7.8, 1700 / 450, 1, 5200)
  cam.position.set(x, 80, z)
  cam.lookAt(-540, 125, 440)
  renderer.render(scene, cam)
  writeFileSync(`${out}/${z < 0 ? 'north' : 'south'}.webp`, frame.toBuffer('image/webp', 94))
}
