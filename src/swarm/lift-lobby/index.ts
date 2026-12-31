import { BufferGeometry, Float32BufferAttribute, Mesh, type Group } from 'three'
import type { VoidDeck } from '../../void-deck'
import { atlasSize, lobbyMaterial, panels } from './atlas'

export function liftLobby(group: Group, { home, point, piers }: VoidDeck, x: number, z: number) {
  const lift = piers[0]
  let detail: Mesh | undefined
  return (px: number, pz: number, close: boolean) => {
    // Keep the distant kit intact. Hysteresis avoids toggling on the same
    // kerb while braking or rolling back and forth across the near boundary.
    const dx = px - lift.x, dz = pz - lift.z
    const show = close && dx * dx + dz * dz <= (detail?.visible ? 121 : 81)
    if (detail) detail.visible = show
    else if (show) {
      const positions: number[] = [], uvs: number[] = [], indices: number[] = []
      const yaw = home[10], side = home[0] % 2 ? 1 : -1, u = side * 2.7
      function face(tile: keyof typeof panels, u: number, y: number, v: number, w: number, h: number, a = yaw) {
        const [cx, cz] = point(u, v)
        const [tx, ty, tw, th] = panels[tile]
        const i = positions.length / 3
        const dx = (w / 2) * Math.cos(a), dz = -(w / 2) * Math.sin(a)
        for (const top of [0, 1]) for (const side of [-1, 1]) {
          positions.push(cx - x + side * dx, y + (top - 0.5) * h, cz - z + side * dz)
          uvs.push((tx + (side > 0 ? tw : 0)) / atlasSize[0], 1 - (ty + (top ? 0 : th)) / atlasSize[1])
        }
        indices.push(i, i + 1, i + 2, i + 2, i + 1, i + 3)
      }
      // Sit just proud of the existing indicator, jamb, door and notice case.
      face('indicator', u, 2.588, 2.917, 0.624, 0.265)
      face('call', u - side * 0.787, 1.064, 2.974, 0.122, 0.336)
      face('access', u - side * 0.31, 1.58, 2.984, 0.44, 0.186)
      face('notices', u - side * 1.077, 1.53, 4.24, 1.714, 1.172, yaw - side * Math.PI / 2)
      const geo = new BufferGeometry()
      geo.setAttribute('position', new Float32BufferAttribute(positions, 3))
      geo.setAttribute('uv', new Float32BufferAttribute(uvs, 2))
      geo.setIndex(indices)
      geo.computeVertexNormals() // Lite uses normals even for unlit materials.
      detail = new Mesh(geo, lobbyMaterial())
      detail.name = 'Void-deck lift details'
      group.add(detail)
    }
  }
}
