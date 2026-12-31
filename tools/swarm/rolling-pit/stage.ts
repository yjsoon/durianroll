// The same night scene for the WebGL page, the Lite stills and the test.
import * as T from 'three'
import { mat } from '../../../src/art'
import { crew, work } from '../../../src/swarm/rolling-pit/index'

export type Shot = { time: number; steady?: boolean; from: number[]; to: number[]; fov: number }
export const near: Omit<Shot, 'time'> = { from: [6.2, 2.7, 1.5], to: [-0.1, 0.78, 0], fov: 33 }
export const shots: Record<string, Shot> = {
  tighten: { time: 0.5, ...near },
  cheer: { time: 1.8, ...near },
  catch: { time: 6.9, ...near },
  steady: { time: 0, steady: true, ...near },
  track: { time: 6.2, from: [13, 1.4, 9], to: [0, 0.9, 0], fov: 40 },
  above: { time: 6.2, from: [2.5, 8, 0.01], to: [-0.1, 0, 0], fov: 36 },
}
export function stage(lite: boolean) {
  const scene = new T.Scene()
  scene.fog = new T.Fog(0x0b1730, 60, 400)
  const root = crew()
  scene.add(root)
  const floor = new T.Mesh(
    new T.PlaneGeometry(80, 80).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({ color: 0x27344c, fog: false }),
  )
  scene.add(floor)
  if (lite) (mat as T.MeshToonMaterial).color.set(0xb9cdf5)
  else {
    // Floodlit night: cool sky fill and one blue-white key from the track side.
    scene.background = new T.Color(0x0b1730)
    scene.add(new T.HemisphereLight(0xbfd2ff, 0x33405f, 1.7))
    const key = new T.DirectionalLight(0xe2ecff, 2.1)
    key.position.set(5, 8, 3)
    scene.add(key)
  }
  return { scene, root, floor }
}
export function aim(shot: Shot, aspect: number) {
  const camera = new T.PerspectiveCamera(shot.fov, aspect, 0.04, 1250)
  camera.position.fromArray(shot.from)
  camera.lookAt(new T.Vector3().fromArray(shot.to))
  camera.updateMatrixWorld()
  return camera
}
export const act = (root: T.Group, shot: Shot) => work(root, shot.time, !!shot.steady)
