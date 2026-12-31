import * as T from 'three'
import type { Expressways } from '../../expressways'

// At sea the relief becomes a flat chart. Trace one carriageway per pair,
// towards the median. Keep tunnel gaps, bridges and the game's true bends.
// The cream shoulder and blue-grey asphalt are map symbols, not collisions.
export function routes(network: Expressways) {
  const positions: number[] = [], colours: number[] = [], indices: number[] = []
  const ink = new T.Color(0x647981), paper = new T.Color(0xfff1bb)
  const drawn = new Set<string>()
  for (const road of network.roads) {
    if (drawn.has(road.code)) continue
    drawn.add(road.code)
    for (let i = 0; i < road.distance.length; i++) {
      const { x, z, yaw } = road.point(road.distance[i], 9)
      const first = positions.length / 3
      for (const offset of [-29, -16, 16, 29]) {
        positions.push(x + Math.cos(yaw) * offset, 2, z + Math.sin(yaw) * offset)
        const c = Math.abs(offset) === 29 ? paper : ink
        colours.push(c.r, c.g, c.b)
      }
      if (!i || road.segment[i - 1].grade < 0) continue
      for (let k = first; k < first + 3; k++) indices.push(k - 4, k - 3, k, k, k - 3, k + 1)
    }
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('color', new T.Float32BufferAttribute(colours, 3))
  geometry.setIndex(indices)
  const mesh = new T.Mesh(geometry, new T.MeshBasicMaterial({ vertexColors: true }))
  mesh.name = 'Island expressways'
  return mesh
}
