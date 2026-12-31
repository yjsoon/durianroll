// A stand-in night track for judging the snacks. None of this ships.
import * as T from 'three'
import { treat, type Treat } from '../../../src/swarm/race-snacks'

export const night = 0x101d3d
const block = (color: number, x: number, y: number, z: number, w: number, h: number, d: number) => {
  const m = new T.Mesh(new T.BoxGeometry(w, h, d), new T.MeshBasicMaterial({ color }))
  m.position.set(x, y, z)
  return m
}
// `close` shows each snack at several turns. Otherwise they stand on the track.
export function stage(view: 'close' | 'track', turn = 0) {
  const scene = new T.Scene()
  scene.background = new T.Color(night)
  scene.fog = new T.Fog(night, 100, 350)
  const snacks: T.Mesh[] = []
  const put = (kind: Treat, x: number, y: number, z: number, yaw: number) => {
    const m = treat(kind)
    m.position.set(x, y, z)
    m.rotation.y = yaw
    snacks.push(m)
    scene.add(m)
  }
  if (view === 'close')
    for (const kind of [0, 1, 2] as const)
      for (let n = 0; n < 5; n++) put(kind, (n - 2) * 1.2, (1 - kind) * 1.15, 0, turn + [0, 0.7, 1.57, 3.14, 5.5][n])
  else {
    scene.add(block(0x39435c, 0, -0.1, -40, 12, 0.2, 100))
    for (let z = 8; z > -90; z -= 4) for (const x of [-6, 6]) scene.add(block(z % 8 ? 0xef4940 : 0xfffdf1, x, 0.05, z, 0.5, 0.25, 4))
    for (const [n, z] of [2, -6, -18].entries())
      for (const kind of [0, 1, 2] as const) put(kind, (kind - 1) * (2 + n), 0.8, z, turn)
  }
  const camera = new T.PerspectiveCamera(view === 'close' ? 32 : 55, 1, 0.04, 500)
  return { scene, camera, snacks, aim: (aspect: number) => {
    camera.aspect = aspect
    if (view === 'close') camera.position.set(0, 1.5, 6.6)
    else camera.position.set(0, 2.2, 8)
    camera.lookAt(0, view === 'close' ? 0 : 0.7, view === 'close' ? 0 : -3)
    camera.updateProjectionMatrix()
  } }
}
