import * as T from 'three'
import { Art } from '../../../src/art'
import { marshal, wave } from '../../../src/swarm/finish-flag'

// Camera positions relative to the marshal's rail at x = 0.
export const views = {
  driver: { from: [-4.6, 2, 9], to: [-0.3, 3.8, 0], fov: 34 },
  close: { from: [-2.6, 4.3, 4.6], to: [0.2, 4.35, 0], fov: 32 },
  face: { from: [-1.5, 4.4, 2.1], to: [0.5, 4.05, 0], fov: 32 },
  road: { from: [-6.5, 1.2, 0.4], to: [0, 3.9, 0.1], fov: 40 },
  back: { from: [3.6, 4.6, -5], to: [0.2, 3.4, 0], fov: 42 },
  whole: { from: [-3.4, 3.2, 8.5], to: [0.1, 2.7, 0], fov: 42 },
  far: { from: [-7, 2.6, 34], to: [-3, 3, 0], fov: 46 },
} as const
export type Name = keyof typeof views

// The road and the 3 m barrier belong to this stage, not to the model.
export function stage(name: Name, aspect: number, seconds: number, steady: boolean, barrier = true) {
  const { from, to, fov } = views[name]
  const scene = new T.Scene()
  scene.background = new T.Color(0x0b1730)
  scene.fog = new T.Fog(0x0b1730, 120, 400)
  scene.add(new T.HemisphereLight(0xa9c2ff, 0x26345c, 1.35))
  const flood = new T.DirectionalLight(0xe2ecff, 1.9)
  flood.position.set(-12, 22, 26)
  scene.add(flood)
  const ground = new Art()
  ground.box(0x263a44, 0, -0.16, 0, 140, 0.1, 240)
  ground.box(0x39455a, -7.2, -0.06, 0, 14, 0.12, 240)
  if (barrier) {
    ground.box(0x7f93a6, 0, 0.5, 0, 0.06, 1, 80)
    for (let z = -40; z <= 40; z += 2) ground.box(0x7f93a6, 0, 1.5, z, 0.06, 3, 0.06)
    for (let y = 1.25; y <= 3; y += 0.25) ground.box(0x7f93a6, 0, y - 0.01, 0, 0.02, 0.02, 80)
  }
  scene.add(ground.mesh())
  const model = marshal()
  wave(model, seconds, steady)
  scene.add(model)
  const camera = new T.PerspectiveCamera(fov, aspect, 0.2, 500)
  camera.position.set(from[0], from[1], from[2])
  camera.lookAt(to[0], to[1], to[2])
  return { scene, camera, model }
}
