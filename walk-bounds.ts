/** Ground-level footprints that replace or extend the ordinary block data.
 * Keep paths in front of the actual model, including places where the map
 * uses an untiled landmark. Pipe these outlines into build_habitats.py.
 */
import { cityItems } from './src/districts'
import { cbd, cbdBase } from './src/cbd'
import { malls } from './src/malls'
import { ionOrigin, ionPosts } from './src/orchard'
import { duxton, sandsFeet, sandsLobby, supertrees } from './src/landmarks'

const polygons: number[][][] = [],
  discs: number[][] = [],
  boxes: number[][] = []
for (const t of cityItems()) {
  const { x, z, points, name } = t
  if (points) {
    polygons.push(points)
    continue
  }
  if (name === 'Marina Bay Sands') {
    for (const [u, v, l, yaw, w] of sandsFeet)
      boxes.push([x + u - Math.sin(yaw) * w * 0.5, z + v + Math.cos(yaw) * w * 0.5, -yaw, l, w])
    for (let i = 1; i < sandsLobby.length; i++) {
      const [a, b] = sandsLobby[i - 1],
        [c, d] = sandsLobby[i]
      boxes.push([
        x + (a + c) * 0.5,
        z + (b + d) * 0.5,
        Math.atan2(b - d, c - a),
        Math.hypot(c - a, d - b) + 2.4,
        22.8,
      ])
    }
  } else if (name === 'The Pinnacle@Duxton') {
    for (const [a, b, yaw] of duxton) boxes.push([x + a, z + b, -yaw, 39, 23])
  } else if (name === 'Supertree Grove') {
    for (const [a, b, , w] of supertrees) discs.push([x + a, z + b, w * 0.15])
  } else if (name === 'Flower Dome') boxes.push([x, z, -0.32, 146, 80])
  else if (name === 'Cloud Forest') boxes.push([x, z, -0.46, 95, 75])
  else if (name === 'Esplanade') discs.push([x + 19, z - 46, 46], [x - 21, z + 47, 46])
  else if (name === 'Changi Control Tower') discs.push([x, z, 3.2])
  else if (name === 'Jewel Changi Airport')
    polygons.push(
      Array.from({ length: 32 }, (_, i) => [
        x - 10 + 104 * Math.cos((i * Math.PI) / 16),
        z - 2 + 84.8 * Math.sin((i * Math.PI) / 16),
      ]),
    )
  else discs.push([x, z, t.r])
}
for (const [x, z] of ionPosts) discs.push([ionOrigin[0] + x, ionOrigin[1] + z, 0.91])
for (const key of cbd.keys()) polygons.push(cbdBase(key)!)
for (const mall of malls.values()) polygons.push(mall.points)
console.log(JSON.stringify({ polygons, discs, boxes }))
