// A stand-in night bay for judging the fireworks. None of this ships.
import * as T from 'three'
import { Art } from '../../../src/art'
import { mulberry } from '../../../src/geo'

export const night = 0x101d3d
export function nightBay(root: T.Object3D) {
  const scene = new T.Scene()
  scene.background = new T.Color(night)
  scene.fog = new T.Fog(night, 900, 1200)
  // Blue-white circuit lighting.
  scene.add(new T.HemisphereLight(0xb8d4ff, 0x26345c, 1.6))
  const key = new T.DirectionalLight(0xe4f0ff, 1.8)
  key.position.set(-60, 90, 120)
  scene.add(key)
  const rand = mulberry(8)
  const city = new Art(),
    lit = new Art()
  city.box(0x0c1730, 0, -1, 0, 1400, 1, 900)
  for (let i = 0; i < 30; i++) {
    const x = -290 + i * 20,
      h = 18 + rand() * 34
    city.box(0x24345e, x, h / 2, -190, 17, h, 16)
    for (let y = 5; y < h - 3; y += 4)
      for (let k = -6; k <= 6; k += 4) if (rand() < 0.4) lit.box(0xffdf9e, x + k, y, -181.8, 1.6, 1.3, 0.2)
  }
  city.box(0x46536f, 0, 0.1, 150, 14, 0.2, 60)
  for (const x of [-7.3, 7.3]) {
    city.box(0xa9bbd6, x, 0.5, 150, 0.4, 1, 60)
    lit.box(0xdceaff, x, 1.05, 150, 0.12, 0.1, 60)
  }
  scene.add(new T.Mesh(city.geo(), new T.MeshLambertMaterial({ vertexColors: true })))
  scene.add(new T.Mesh(lit.geo(), new T.MeshBasicMaterial({ vertexColors: true })), root)
  return scene
}
// A rider's eye on the bayfront, 170 m from the centre of the display.
export function rider(aspect: number, yaw = 0, distance = 170) {
  const c = new T.PerspectiveCamera(62, aspect, 0.04, 1250)
  c.position.set(Math.sin(yaw) * distance, 3, Math.cos(yaw) * distance)
  c.lookAt(0, aspect < 1 ? 48 : 40, 0)
  return c
}
