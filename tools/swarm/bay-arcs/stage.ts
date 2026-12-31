/** A neutral night set for reviewing the bridge. The asphalt and river are
 * stand-ins for the circuit and are not part of the exported model. */
import * as T from 'three'
import { Art } from '../../../src/art'
import { anderson } from '../../../src/swarm/bay-arcs'

export const night = 0x0a1730
type View = { eye: number[]; look: number[]; fov: number }
export const views: Record<string, View> = {
  drive: { eye: [1.4, 3.1, 44], look: [0, 3.7, 0], fov: 58 },
  middle: { eye: [-2, 2.2, 17], look: [2.5, 3.4, -20], fov: 65 },
  bank: { eye: [50, 13, 38], look: [0, 3, 0], fov: 45 },
  side: { eye: [78, 5, 0], look: [0, 4, 0], fov: 50 },
  portal: { eye: [2, 2.4, 45], look: [9, 3.6, 33], fov: 50 },
}
export function stage(name: string, aspect: number) {
  const scene = new T.Scene()
  scene.background = new T.Color(night)
  scene.fog = new T.Fog(night, 120, 420)
  scene.add(new T.HemisphereLight(0x9fc4ff, 0x3a4868, 2.1))
  const moon = new T.DirectionalLight(0xdbe8ff, 2.5)
  moon.position.set(-30, 60, 45)
  scene.add(moon)
  const set = new Art()
  set.box(0x3a4454, 0, -0.1, 0, 14.5, 0.2, 240)
  for (const x of [-6.7, 6.7]) set.box(0xffffff, x, 0.01, 0, 0.16, 0.02, 240)
  set.box(0x14304c, 0, -3.2, 0, 400, 0.2, 400)
  scene.add(set.mesh(false), anderson())
  const { eye, look, fov } = views[name]
  const camera = new T.PerspectiveCamera(fov, aspect, 0.1, 600)
  camera.position.fromArray(eye)
  camera.lookAt(look[0], look[1], look[2])
  return { scene, camera }
}
