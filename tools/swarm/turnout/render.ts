// node --import tsx tools/swarm/turnout/render.ts <folder> <label>
// Lite renderer frames of the Jurong East set mC:NS10:0 on the current tree:
// half a second either side of its cab change, then on the crossover.
import { mkdirSync, writeFileSync } from 'node:fs'
import { createCanvas, type Canvas } from '@napi-rs/canvas'
import * as T from 'three'

Object.assign(globalThis, { document: { createElement: () => Object.assign(createCanvas(8, 8), { style: {} }) } })
const { MRT, MRTView } = await import('../../../src/mrt')
const { LiteRenderer } = await import('../../../src/lite')
const [out, label] = process.argv.slice(2)
mkdirSync(out, { recursive: true })
const network = new MRT([]), none = new Set<string>()
const scene = new T.Scene()
scene.fog = new T.Fog(0xbbe6ee, 400, 2500)
scene.add(new T.HemisphereLight(0xffffff, 0x8090a8, 1.1))
const ground = new T.Mesh(new T.PlaneGeometry(9000, 9000), new T.MeshBasicMaterial({ color: 0x9fc48a }))
ground.rotation.x = -Math.PI / 2
scene.add(ground)
const view = new MRTView(scene, network)
const lite = new LiteRenderer(), camera = new T.PerspectiveCamera(38, 16 / 9, 0.05, 3000)
lite.setSize(640, 360)
const t = network.trains.find((a) => a.path.key === 'NS10')!
const lap = t.cycle / t.speed, turn = ((((-t.offset / t.speed) % lap) + lap) % lap) + lap
const station = network.byId.get('mS:NS1')!, car = t.cars[2]
for (const [name, after] of [['before', -0.5], ['after', 0.5], ['crossover', 60.5]] as const) {
  network.update(turn + after, none)
  // From beyond the buffers at the station; from ahead of the set on the crossover.
  const [a, back, side, up] = name === 'crossover' ? [car, -95, 18, 62] : [station, 168, 6, 40]
  const x = Math.cos(a.yaw), z = -Math.sin(a.yaw)
  ground.position.set(a.x, -0.1, a.z)
  view.update(a.x, a.z, 4, turn + after, none)
  camera.position.set(a.x - x * back - z * side, up, a.z - z * back + x * side)
  camera.lookAt(a.x - x * (name === 'crossover' ? 0 : 60), 11, a.z - z * (name === 'crossover' ? 0 : 60))
  lite.render(scene, camera)
  writeFileSync(`${out}/${label}-${name}.png`, (lite.domElement as unknown as Canvas).toBuffer('image/png'))
}
