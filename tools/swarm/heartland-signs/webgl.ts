// Browser half of render.ts. Sky, ground and moonlight belong to this preview.
import * as T from 'three'
import { MRT, MRTView } from '../../../src/mrt'

const canvas = Object.assign(document.createElement('canvas'), { width: 960, height: 540 })
const renderer = new T.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true })
renderer.setSize(960, 540, false)
const network = new MRT([])
const shots = {
  entrance: ['mE:TE6:4', [11, 3.4, 10], 2.8],
  maxwell: ['mE:TE18:1', [11, 3.4, 5], 2.8],
  station: ['mS:NS16', [9, 4, 24], 4.5],
  distant: ['mE:TE6:4', [60, 9, 58], 2.8],
} as const
const images: Record<string, string> = {}
const calls: Record<string, number> = {}
for (const [name, [id, offset, look]] of Object.entries(shots)) {
  const a = network.byId.get(id)!
  const scene = new T.Scene()
  scene.background = new T.Color(0x2b3158)
  scene.fog = new T.Fog(0x515988, 155, 1080)
  const moon = new T.DirectionalLight(0xa6cfff, 0.86)
  moon.position.set(-0.84, 1.76, -0.45)
  scene.add(new T.HemisphereLight(0xa7bcff, 0x9363af, 0.56), moon)
  const ground = new T.Mesh(new T.PlaneGeometry(900, 900), new T.MeshBasicMaterial({ color: 0x24384a }))
  ground.rotation.x = -Math.PI / 2
  ground.position.set(a.x, -0.1, a.z)
  scene.add(ground)
  const view = new MRTView(scene, network)
  // The widest depth range the game uses for a small durian.
  const camera = new T.PerspectiveCamera(name === 'distant' ? 9 : 46, 16 / 9, 0.04, 1250)
  camera.position.set(...offset).applyAxisAngle(new T.Vector3(0, 1, 0), a.yaw)
  camera.position.add(new T.Vector3(a.x, 0, a.z))
  camera.lookAt(a.x, look, a.z)
  view.update(a.x + (name === 'distant' ? 60 : 0), a.z, 1, 12, new Set(), undefined, true)
  const trim = scene.getObjectByName('Heartland signs')!
  for (const on of [false, true]) {
    trim.visible = on
    renderer.render(scene, camera)
    calls[name + on] = renderer.info.render.calls
    images[name + on] = canvas.toDataURL('image/png')
  }
}
Object.assign(globalThis, { result: { images, calls, error: renderer.getContext().getError() } })
