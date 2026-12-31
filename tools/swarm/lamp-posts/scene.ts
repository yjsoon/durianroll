// A bare night road for judging the lamps. None of this ships with the model.
import * as T from 'three'
import { Art } from '../../../src/art'
import { lamps, pitch } from '../../../src/swarm/lamp-posts'

export const sky = 0x0b1730
export const shots = ['drive', 'side', 'detail', 'far'] as const
export type Shot = (typeof shots)[number]

export function night(shot: Shot) {
  const scene = new T.Scene()
  scene.background = new T.Color(sky)
  scene.fog = new T.Fog(sky, 400, 900)
  scene.add(new T.HemisphereLight(0xbcd6ff, 0x24324c, 1.5))
  const key = new T.DirectionalLight(0xe4f0ff, 2.2)
  key.position.set(-6, 14, 9)
  scene.add(key)
  const road = new Art()
  road.ground(0x33415a, -7, 0, -130, 14, 340)
  road.ground(0x1b2940, 6, -0.02, -130, 12, 340)
  road.ground(0x1b2940, -20, -0.02, -130, 12, 340)
  for (const x of [-0.8, -13.2]) road.ground(0xdce9f5, x, 0.02, -130, 0.18, 340)
  scene.add(road.mesh(false))

  // Instance each child just as the parent circuit will.
  const count = shot === 'detail' ? 1 : 10
  for (const part of lamps(shot === 'far').children as T.Mesh<T.BufferGeometry, T.Material>[]) {
    const row = new T.InstancedMesh(part.geometry, part.material, count)
    row.renderOrder = part.renderOrder
    for (let i = 0; i < count; i++) row.setMatrixAt(i, new T.Matrix4().makeTranslation(0, 0, -i * pitch))
    scene.add(row)
  }
  const camera = new T.PerspectiveCamera(shot === 'detail' ? 42 : 58, 16 / 9, 0.1, 1200)
  const [eye, look] = {
    drive: [[-7.5, 2.4, 22], [-5, 6, -20]],
    side: [[-25, 5, 13], [-3, 6, -14]],
    detail: [[-15, 3.5, 17], [-3.4, 7, 0]],
    far: [[-7.5, 2.4, 22], [-5, 6, -20]],
  }[shot]
  camera.position.fromArray(eye)
  camera.lookAt(new T.Vector3().fromArray(look))
  return { scene, camera }
}
