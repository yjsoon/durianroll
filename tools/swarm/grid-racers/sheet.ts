// Draws the night sheet in WebGL and in LiteRenderer. Bundled by sheet.sh.
import * as T from 'three'
import { racer } from '../../../src/swarm/grid-racers'
import { Art } from '../../../src/art'
import { LiteRenderer } from '../../../src/lite'

const query = new URLSearchParams(location.search)
const [w, h] = [innerWidth, innerHeight]
const scene = new T.Scene()
scene.background = new T.Color(0x0b1230)
scene.fog = new T.Fog(0x0b1230, 60, 240)
// Floodlit asphalt: cool white from high on one side, blue fill from the sky.
scene.add(new T.HemisphereLight(0xbcd2ff, 0x3a4a78, 1.5))
const flood = new T.DirectionalLight(0xe6efff, 2.5)
flood.position.set(-6, 14, 5)
flood.castShadow = true
flood.shadow.mapSize.set(2048, 2048)
flood.shadow.radius = 2
flood.shadow.bias = -0.0004
flood.shadow.normalBias = 0.03
Object.assign(flood.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, far: 50 })
scene.add(flood)
const road = new Art()
road.ground(0x2c3448, 0, 0, 0, 300, 300)
for (const x of [-4.6, 4.6]) road.ground(0xe8eefc, x, 0.004, 0, 0.14, 120)
for (let i = -30; i < 30; i++)
  for (const s of [-1, 1]) road.box(i % 2 ? 0xe5433b : 0xf4f6ff, s * 5.1, 0.03, i * 1.4, 0.6, 0.06, 1.4)
scene.add(road.mesh())

const camera = new T.PerspectiveCamera(42, w / h, 0.05, 400)
const place = (id: number, x: number, z: number, yaw = 0, far = false) => {
  const g = racer(id, far)
  g.position.set(x, 0, z)
  g.rotation.y = yaw
  scene.add(g)
}
const look = (p: number[], at: number[], fov = 42) => {
  camera.fov = fov
  camera.position.set(p[0], p[1], p[2])
  camera.lookAt(at[0], at[1], at[2])
  camera.updateProjectionMatrix()
}
const view = query.get('view') ?? 'grid',
  id = +(query.get('id') ?? 0),
  far = query.has('far')
if (view === 'grid') {
  // The staggered start as the durian meets it from behind.
  place(0, -2.1, 2.2)
  place(2, 2.1, -1.4)
  place(1, -2.1, -6)
  place(3, 2.1, -9.6)
  look([0.9, 3.5, 11.4], [-0.15, 0.1, -2.6], 33)
} else if (view === 'quarter') {
  ;[0, 1, 2, 3].forEach((i) => place(i, -3.9 + (i % 2) * 5.6 + (i > 1 ? 1.6 : 0), i > 1 ? -4.8 : 0.6, 0.0))
  look([-8.5, 4.1, -11.5], [-0.7, 0.2, -2], 34)
} else {
  place(id, 0, 0, 0, far)
  const eye: Record<string, number[]> = {
    behind: [0, 1.5, 7.6],
    chase: [2.6, 2.7, 6.6],
    side: [7.6, 1.1, 0],
    front: [-4, 2.2, -6],
    top: [0.01, 9, 0.3],
  }
  look(eye[view], [0, 0.45, 0], 34)
}
let result: object = {}
if (query.has('lite')) {
  const r = new LiteRenderer()
  r.setPixelRatio(1)
  r.setSize(w, h)
  r.backdrop = 0xff30120b
  r.render(scene, camera)
  document.body.append(r.domElement)
} else {
  const r = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true })
  r.setPixelRatio(devicePixelRatio)
  r.setSize(w, h)
  r.shadowMap.enabled = true
  r.shadowMap.type = T.PCFSoftShadowMap
  document.body.append(r.domElement)
  r.render(scene, camera)
  result = { ...r.info.render, error: r.getContext().getError() }
}
Object.assign(window, { result })
