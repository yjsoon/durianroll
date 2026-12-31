import * as T from 'three'
import { Art } from '../../../src/art'
import { gantry, lights } from '../../../src/swarm/grid-lights'

export const views = {
  driver: { from: [0, 2.6, 25], to: [0, 5.9, 0], reds: 5, finish: false },
  three: { from: [0, 2.6, 25], to: [0, 5.9, 0], reds: 3, finish: false },
  go: { from: [0, 2.6, 25], to: [0, 5.9, 0], reds: 0, finish: false },
  finish: { from: [0, 2.6, 25], to: [0, 5.9, 0], reds: 0, finish: true },
  corner: { from: [-13, 2.2, 15], to: [1, 5.8, 0], reds: 5, finish: false },
  under: { from: [2.5, 1.5, 9], to: [-0.5, 7.2, 0], reds: 5, finish: false },
  behind: { from: [9, 4, -19], to: [0, 5.8, 0], reds: 5, finish: false },
  far: { from: [0, 4, 80], to: [0, 5, 0], reds: 4, finish: false },
} as const
export type Name = keyof typeof views

// The road and rails belong to this test stage, not to the exported model.
export function stage(name: Name, aspect: number) {
  const { from, to, reds, finish } = views[name]
  const scene = new T.Scene()
  scene.background = new T.Color(0x0b1730)
  scene.fog = new T.Fog(0x0b1730, 120, 400)
  scene.add(new T.HemisphereLight(0xa9c2ff, 0x26345c, 1.35))
  const flood = new T.DirectionalLight(0xe2ecff, 1.9)
  flood.position.set(-12, 22, 26)
  scene.add(flood)
  const ground = new Art()
  ground.box(0x263a44, 0, -0.16, 0, 140, 0.1, 240)
  ground.box(0x39455a, 0, -0.06, 0, 14, 0.12, 240)
  for (const x of [-7.2, 7.2])
    for (let i = -40; i < 40; i++) ground.box(i % 2 ? 0xef4940 : 0xe8eef2, x, 0, i * 2, 0.4, 0.12, 2)
  scene.add(ground.mesh())
  const model = gantry()
  lights(model, reds, finish)
  scene.add(model)
  const camera = new T.PerspectiveCamera(46, aspect, 0.2, 500)
  camera.position.set(from[0], from[1], from[2])
  camera.lookAt(to[0], to[1], to[2])
  return { scene, camera, model }
}
