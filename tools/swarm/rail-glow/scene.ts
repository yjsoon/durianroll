// Night preview shared by both renderers. render.ts runs it from a copy of
// the game with integrate.patch applied. Sky and lamp values follow the
// night brief; the parent game owns the real ones.
import * as T from 'three'
import { mat } from '../../../src/art'
import { durian } from '../../../src/durian'
import { keepsake } from '../../../src/districts'
import { MRT, MRTView, mrtModel } from '../../../src/mrt'
import { glowHaul, RailGlow } from '../../../src/swarm/rail-glow'
import { Waterline } from '../../../src/waterline'

export const shots = ['passing', 'tail', 'line', 'haul'] as const
export const haze = 0x515988
const network = new MRT([])

export function night(shot: (typeof shots)[number], on: boolean, lite: boolean) {
  const scene = new T.Scene()
  scene.fog = new T.Fog(haze, 155, 1080)
  if (!lite) scene.background = new T.Color(haze)
  scene.add(new T.HemisphereLight(0xffffff, 0x8090a8, 0.56))
  const moon = new T.DirectionalLight(0xffffff, 0.86)
  moon.position.set(-0.84, 1.76, -0.45)
  scene.add(moon)
  // Lite on this base has a fixed sun and day mist. Darken the shared paint for this preview only.
  ;(mat as T.MeshToonMaterial).color.set(lite ? 0x7f88b0 : 0xffffff)
  const camera = new T.PerspectiveCamera(shot === 'line' ? 40 : 46, 16 / 9, 0.1, 6000)
  const ground = new T.Mesh(new T.PlaneGeometry(9000, 9000), new T.MeshBasicMaterial({ color: 0x24384a, fog: !lite }))
  ground.rotation.x = -Math.PI / 2
  scene.add(ground)
  if (shot === 'haul') {
    // Two caught ends and a middle car, NS and EW, on the real husk.
    const shell = durian()
    const stickers = [
      ['mC:EW02:0:0', -0.42, 0.42, 0.3],
      ['mC:NS00:0:2', 0.05, 0.6, 0.1],
      ['mC:NS00:0:5', 0.46, 0.34, 0.25],
    ].map(([id, x, y, z]) => {
      const a = network.byId.get(id as string)!
      const o = new T.Group()
      o.add(mrtModel(a, 'sticker'))
      o.position.set(x as number, y as number, z as number).setLength(0.6)
      o.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), o.position.clone().normalize())
      o.rotateY(-0.95)
      o.scale.setScalar(0.42)
      o.userData.item = keepsake(a)
      shell.add(o)
      return o
    })
    shell.scale.setScalar(100)
    shell.position.y = 50
    const glow = new RailGlow(128, 3)
    shell.add(glow.mesh)
    // The game wraps every material on the shell this way.
    new Waterline().use(shell)
    if (on) glowHaul(glow, stickers)
    scene.add(shell)
    camera.position.set(12, 105, 172)
    camera.lookAt(0, 62, 0)
    return { scene, camera }
  }
  const time = shot === 'tail' ? 34 : 12
  network.update(time)
  const cars = network.trains.find((t) => t.path.key === 'EW02')!.cars
  // Look at whichever end carries the red or the white lamps just now.
  const [head, tail] = cars[0].reversed ? [cars[5], cars[0]] : [cars[0], cars[5]]
  const a = shot === 'tail' ? tail : shot === 'passing' ? head : cars[2]
  const [ahead, across, up, d] = { passing: [18, 8.5, 3.4, 8], tail: [19, 7, 3.6, 8], line: [70, 150, 45, 96] }[shot]
  const x = Math.cos(a.yaw),
    z = -Math.sin(a.yaw)
  camera.position.set(a.x + x * ahead - z * across, a.lift! + up, a.z + z * ahead + x * across)
  camera.lookAt(a.x, a.lift! + 1.5, a.z)
  ground.position.set(a.x, -0.1, a.z)
  new MRTView(scene, network).update(a.x, a.z, d, time, new Set(), undefined, on)
  return { scene, camera }
}
