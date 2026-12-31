// Close views of the real game geometry, rendered by the game's CPU renderer.
// Runs unchanged with and without integrate.patch.
import { createCanvas, GlobalFonts, type Canvas } from '@napi-rs/canvas'
import { mkdirSync, writeFileSync } from 'node:fs'
import * as T from 'three'
import { mat } from '../../../src/art'
import { busBody, BusDoors } from '../../../src/bus-body'
import { LiteRenderer } from '../../../src/lite'
import { roadModel } from '../../../src/vehicles'
import { batteryBus, singleDeck } from '../../../src/fleet'

const out = process.argv[2] ?? '/tmp/green-deck'
mkdirSync(out, { recursive: true })
GlobalFonts.registerFromPath('node_modules/@fontsource/nunito/files/nunito-latin-900-normal.woff', 'Nunito')
Object.assign(globalThis, {
  document: { createElement: () => Object.assign(createCanvas(1, 1), { style: {} }) },
  innerWidth: 1280,
  innerHeight: 720,
})
const renderer = new LiteRenderer()
const frame = renderer.domElement as unknown as Canvas
type Eye = [name: string, eye: number[], look: number[], fov: number]
// Metres from the middle of the bus. The kerb is at -Z.
const eyes: Eye[] = [
  ['kerb', [7.5, 1.7, -11], [0, 1.9, 0], 46],
  ['road', [9, 1.7, 10], [0, 1.9, 0], 46],
  ['side', [0, 2.1, -60], [0, 2.1, 0], 12.5],
  ['entrance', [5.3, 1.5, -3.6], [4.7, 1.35, 0], 50],
  ['exit', [0.2, 1.5, -3.5], [-1.2, 1.3, 0], 56],
  ['window', [2.6, 1.9, 2.5], [0.9, 1.75, 0], 54],
  ['upstairs', [3.4, 3.9, -3.9], [0.6, 3.25, 0], 52],
  ['front', [11.2, 3.3, -1.6], [5.5, 2.6, 0], 42],
  ['tail', [-11, 2.6, 4.5], [-3, 2.1, 0], 40],
]
const w = 640,
  h = 400
renderer.setSize(w * 2, h * 2)
for (const [route, dest] of [['106', 'SHENTON WAY'], ['33', 'BEDOK'], ['107', 'MARINA CTR']]) {
  const sheet = createCanvas(3 * w, 4 * h),
    ctx = sheet.getContext('2d')
  ctx.font = '900 20px Nunito'
  const single = singleDeck(route),
    electric = batteryBus(route)
  const shots: [Eye, 'open' | 'shut' | 'far'][] = eyes.map((e) => [e, ['kerb', 'entrance', 'exit'].includes(e[0]) ? 'open' : 'shut'])
  shots.push([eyes[3], 'shut'], [eyes[0], 'far'], [eyes[2], 'far'])
  for (const [i, [[name, eye, look, fov], state]] of shots.entries()) {
    const scene = new T.Scene()
    scene.fog = new T.Fog(0xcde9f2, 3400, 5000)
    const ground = new T.Mesh(
      new T.PlaneGeometry(90, 90).rotateX(-Math.PI / 2),
      new T.MeshLambertMaterial({ color: 0x8d979a }),
    )
    const pose = new T.Matrix4().makeScale(12, 12, 12)
    const mesh = new T.Mesh(
      state === 'far' ? roadModel(19, 0, true, single, electric) : busBody(route, dest, state === 'open'),
      mat,
    )
    mesh.applyMatrix4(pose)
    scene.add(ground, mesh)
    if (state === 'open') {
      const doors = new BusDoors()
      doors.begin()
      doors.place(pose, route, 0.5)
      doors.end()
      scene.add(doors.mesh)
    }
    const camera = new T.PerspectiveCamera(fov, w / h, 0.05, 500)
    camera.position.fromArray(name === 'upstairs' && single ? [3.4, 2.1, -3.4] : eye)
    camera.lookAt(...((name === 'upstairs' && single ? [0.6, 1.7, 0] : look) as [number, number, number]))
    renderer.render(scene, camera)
    const x = (i % 3) * w,
      y = Math.floor(i / 3) * h
    ctx.drawImage(frame, x, y, w, h)
    ctx.fillStyle = '#fff7d5'
    ctx.fillRect(x + 6, y + 6, 250, 28)
    ctx.fillStyle = '#15243c'
    ctx.fillText(`${route} ${name} ${state}`, x + 12, y + 26)
  }
  writeFileSync(`${out}/${route}.webp`, sheet.toBuffer('image/webp', 92))
}
