// Proof stage shared by both renderers: the game's own Aerodrome at night.
// Pavement is darkened here because YJ's terrain grade is not on this base.
import * as T from 'three'
import { Aerodrome } from '../../../src/aerodrome'
import { changi } from '../../../src/changi'
import type { Game } from '../../../src/game'
import { RunwayStars } from '../../../src/swarm/runway-stars'

export const haze = 0x515988
// Eye u, height, v; then target u, v; durian diameter; fog far.
export const shots: Record<string, number[]> = {
  'Approach to 02L': [-782, 150, 2010, -782, 1450, 120],
  'Across 02C from T9': [600, 120, 2480, 770, 2640, 90],
  'Holding at A9': [2495, 9, 2545, 2530, 2482, 3],
  'Leaving 02L at W5': [-715, 12, -590, -648, -650, 6],
  '20R threshold': [-720, 18, -2410, -770, -2290, 8],
  'Three runways': [900, 1500, 5200, 900, 1400, 900],
}
export function stage(name: string, night = true) {
  const [u, y, v, a, b, d] = shots[name]
  const scene = new T.Scene()
  scene.background = new T.Color(haze)
  scene.fog = new T.Fog(haze, Math.max(155, Math.min(1030, d * 12), d * 5), Math.max(1080, Math.min(2250, d * 23 + 810), d * 13.5))
  scene.add(new T.HemisphereLight(0xfffaff, 0xc4d8ff, 0.56), new T.DirectionalLight(0xfff1d2, 0.86))
  const [x, z] = changi(a, b)
  const g = {
    x, z, visual: d, night, streetTime: 0, indoors: false, won: false,
    taken: new Set<string>(),
    trail: { paint() {} },
    air: { open: true, near() {}, apron: { nearby: () => false } },
  } as unknown as Game
  const airport = new Aerodrome(scene)
  // Without integrate.patch applied, attach the lights as it would.
  const land = airport.root.children[0]
  airport.update(g, () => 0)
  if (!land.getObjectByName('Changi · runway stars')) new RunwayStars(land).update(g)
  land.children.forEach((o) => {
    if (o.name === 'Changi · aprons and runways') ((o as T.Mesh).material as T.MeshBasicMaterial).color.set(0x5b6590)
  })
  const field = new T.Mesh(new T.PlaneGeometry(24000, 24000, 200, 200), new T.MeshBasicMaterial({ color: 0x2b4452 }))
  field.geometry.userData.ground = true
  field.rotation.x = -Math.PI / 2
  field.position.set(x, -0.5, z)
  scene.add(field)
  const camera = new T.PerspectiveCamera(62, 16 / 9, Math.max(0.035, d * 0.039), Math.max(11100, d * 23))
  const [ex, ez] = changi(u, v)
  camera.position.set(ex, y, ez)
  camera.lookAt(x, 0, z)
  return { scene, camera }
}
