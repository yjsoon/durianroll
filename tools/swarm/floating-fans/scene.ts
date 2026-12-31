// A stretch of night road lit like the circuit, shared by both renderers.
import * as T from 'three'
import { Art, white } from '../../../src/art'
import { cheer, grandstand } from '../../../src/swarm/floating-fans/index'

export const shots = {
  hero: [[-13, 5.2, 24], [6, 4.6, -4], 58],
  road: [[-10, 1.7, 33], [2, 4.2, 0], 62],
  close: [[-6.5, 4, 3], [3, 3.6, -1.5], 50],
  front: [[-46, 9, 0], [6, 5, 0], 50],
  side: [[-8, 5, 48], [7, 5, 20], 50],
  rear: [[38, 9, 42], [7, 5, 0], 50],
  far: [[-105, 14, 40], [6, 5, 0], 40],
} as Record<string, [number[], number[], number]>

export function night(shot: string, time: number, far: boolean, steady = false) {
  const scene = new T.Scene()
  scene.background = new T.Color(0x0b1530)
  scene.fog = new T.Fog(0x0b1530, 200, 600)
  scene.add(new T.HemisphereLight(0xc4d8ff, 0x40507c, 1.5))
  const lamp = new T.DirectionalLight(0xe6f0ff, 2.6)
  lamp.position.set(-30, 48, 14)
  scene.add(lamp)
  const a = new Art()
  a.ground(0x26364a, 0, -0.04, 0, 400, 400)
  a.ground(0x4c586b, -8, -0.02, 0, 200, 13, Math.PI / 2)
  for (let i = 0; i < 50; i++) a.ground(i % 2 ? 0xef4940 : white, -1.3, 0, -98 + i * 4, 4, 0.8, Math.PI / 2)
  scene.add(a.mesh(false))
  const root = grandstand(far)
  scene.add(root)
  cheer(root, time, steady)
  const [eye, aim, fov] = shots[shot]
  const camera = new T.PerspectiveCamera(fov, 16 / 9, 0.1, 700)
  camera.position.fromArray(eye)
  camera.lookAt(new T.Vector3().fromArray(aim))
  camera.updateMatrixWorld()
  return { scene, camera, root }
}
