import { shell, spade, pail, ball, ring, castle, umbrella } from './beach-finds'
import { sandFloor } from './beaches'
import { sandCrab } from './sand-crab'
import { makeProp, type Item } from './items'
import { motor, pathFor } from './motion'

type Add = (x: number, z: number, make: () => Item[]) => void
// Centred on a short, shallow approach at Siloso and a picnic area at
// East Coast Park. Use local, persistent IDs so an excursion to a second
// beach never repopulates a first one. Do not scatter into adjoining lanes.
export function beachProps(key: string, add: Add) {
  const west = key === '-3_1'
  if (!west && key !== '3_-2') return
  const beach = west ? 'siloso/' : 'east-coast/'
  function place(tag: string, k: number, x: number, z: number, yaw = 0, size?: number, wave?: number) {
    add(x, z, () => {
      const it = makeProp(beach + tag, k, x, z, yaw, size)
      it.pavingY = sandFloor
      if (k === umbrella) it.r = 0.059
      if (k === sandCrab) {
        const u = (x + z) * 0.81
        it.motion = motor(
          pathFor([
            { x: x - 0.82, z },
            { x: x + 0.82, z },
          ]),
          0.364 + 0.084 * Math.abs(Math.sin(u)),
          Math.abs(u) % 3,
          0.189,
          true,
        )
        it.motion.foraging = Math.abs(u) % 4
      }
      if (wave !== undefined) {
        it.afloat = wave
        it.pavingY = 0
        it.lift = k === ring ? -0.057 : k === ball ? -0.068 : -0.008
      }
      return [it]
    })
  }
  // Playthings at the edge of a towel, with room to go around a palm
  // or squeeze underneath a canopy while still small.
  function picnic(i: number, x: number, z: number, yaw: number) {
    const t = 'picnic/' + i + '/'
    const dx = Math.cos(yaw),
      dz = Math.sin(yaw)
    function near(tag: string, k: number, u: number, v: number, a = 0) {
      place(t + tag, k, x + dx * u + dz * v, z - dz * u + dx * v, a + yaw)
    }
    near('shade', umbrella, 0, 0)
    near('bottle', i % 2 ? 137 : 134, 0.52, -0.26, 1.3)
    near('sand', i % 3 === 1 ? castle : pail, -1.42, 0.28, 0.37)
    near('tools', spade, -1.04, 0.68, -0.93)
    near('toy', i % 2 ? ball : 139, 0.91, 1.36, 2.14)
    near('shell', shell, -0.31, 1.42, 1.71)
    if (i % 2 === 0) near('crab', sandCrab, 1.7, 1.82)
    if (i % 3 !== 1) place(t + 'palm', 17, x - 1.92, z - 1.62, i * 2.1, 6.7 + i * 0.23)
  }
  const spots = west
    ? [
        [-5125, 3199, -0.26],
        [-5117, 3193, 1.1],
        [-5109, 3189, 0.46],
        [-5093, 3177, -0.84],
        [-5085, 3175, 0.47],
        [-5077, 3177, 1.638],
        [-5127, 3232, -1.17],
        [-5119, 3234, 0.2],
        [-5113, 3240, -0.1],
        [-5105, 3242, 0.52],
      ]
    : [
        [7673, -2057, -0.41],
        [7681, -2059, 1.32],
        [7689, -2061, 0.57],
        [7705, -2063, -0.74],
        [7713, -2065, 0.23],
        [7721, -2067, 1.47],
      ]
  spots.forEach(([x, z, yaw], i) => picnic(i, x, z, yaw))
  const x = west ? -5100 : 7700,
    z = west ? 3183 : -2063
  // The shallows are at z + 8. A handful of shells and shovels leads
  // off the towels. Crabs move along the strand, in either direction.
  const trail = [
    [shell, -0.265, 1.85],
    [spade, 0.12, 2.51],
    [pail, -0.055, 3.29],
    [sandCrab, 0.23, 4.08],
    [ball, 0.42, 5.16],
    [shell, -0.05, 5.82],
    [ball, -0.44, 6.83],
    [shell, -1.04, 6.65],
    [spade, 2.61, 4.78],
    [castle, 3.23, 4.38],
    [pail, 2.52, 4.02],
    [sandCrab, -3.55, 5.61],
    [ball, -4.61, 5.22],
    [139, -3.75, 2.64],
    [ring, -4.5, 1.43],
    [shell, -3.56, 1.69],
    [sandCrab, 4.57, 3.53],
  ]
  trail.forEach(([k, u, v], i) => place('sand/' + i, k, x + u, z + v, Math.PI + i * 0.74))
  if (!west) return
  // Paper boats form two little fleets out of the swimming line.
  const crossing = [
    [ring, 0.21, 10],
    [ball, -0.23, 13.45],
    [ball, 0.41, 17],
    [ring, -0.57, 20.54],
    [ball, -0.15, 24.68],
    [ball, 0.44, 29.53],
    [ring, 0.12, 34.71],
    [ball, -0.63, 40.28],
    [ball, -0.17, 44.91],
    [ring, 0.54, 50.66],
    [ball, 0.21, 54.51],
  ]
  crossing.forEach(([k, u, v], i) => place('swim/' + i, k, x + u, z + v, i * 0.64, undefined, 1.75 * i))
  for (const side of [-1, 1])
    for (let i = 0; i < 5; i++)
      place(
        'fleet/' + side + '/' + i,
        135,
        x + side * (2.26 + Math.sin(i) * 0.93),
        z + (side === 1 ? 23 : 40) + i * 0.98,
        side * 1.73 + 0.42 * Math.sin(i),
        undefined,
        3.14 + i,
      )
  const island = [
    [shell, -0.31, 57.88],
    [spade, 0.65, 58.75],
    [castle, 0, 60.33],
    [pail, 0.96, 60.41],
    [sandCrab, -1.47, 60.29],
    [sandCrab, 0.69, 61.42],
    [shell, -0.04, 62.48],
    [ball, 0.12, 64.42],
    [139, -1.21, 65.51],
    [ring, 0.15, 67.61],
  ]
  island.forEach(([k, u, v], i) => place('fort/' + i, k, x + u, z + v, k === castle ? Math.PI : 0.83 * i))
}
