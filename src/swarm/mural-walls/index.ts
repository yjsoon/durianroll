import * as T from 'three'
import { ring } from '../../game'
import { streetWall, type RowHouse } from '../../rows'
import { paint, texHeight, texWidth, type Subject } from './paint'

type Site = { edge: number; subject: Subject; width: number; height: number; bottom: number }
export const muralSites: ReadonlyMap<number, Site> = new Map([
  [57270, { edge: 3, subject: 'kopi', width: 6.8, height: 3.4, bottom: 0.94 }],
  [67674, { edge: 4, subject: 'kueh', width: 7.4, height: 3.7, bottom: 0.97 }],
  [67691, { edge: 2, subject: 'moon', width: 5.4, height: 2.7, bottom: 0.94 }],
])

// Cut a softly irregular perimeter into the paint surface. No alpha sorting or
// inset board; the original plaster shows at the corners on either renderer.
const rim = [
  [0.01, 0.18], [0.05, 0.066], [0.2, 0.032], [0.73, 0.032], [0.94, 0.057], [0.989, 0.165],
  [0.989, 0.8], [0.955, 0.916], [0.81, 0.963], [0.22, 0.963], [0.057, 0.927], [0.012, 0.805],
] as const
const paints = new Map<Subject, T.MeshLambertMaterial>()

export function paintRow(group: T.Group, house: RowHouse, height: number, path: number[]) {
  const site = muralSites.get(house.id)
  if (!site || house.arcade || house.elevations.some(([edge]) => edge === site.edge)) return
  const points = ring(path)
  if (!points[site.edge]) return
  const wall = streetWall(points, site.edge)
  wall.x -= group.position.x
  wall.z -= group.position.z
  // Keep clear of the pitched-roof overhang even at its maximum 0.415 m inset.
  const art = muralWall(site, wall, height - 0.415)
  if (art) group.add(art)
}

export function muralWall(site: Site, wall: ReturnType<typeof streetWall>, top: number) {
  if (site.width + 0.5 > wall.w) return
  if (site.bottom + site.height > top - 0.3) return
  let material = paints.get(site.subject)
  if (!material) {
    const canvas = document.createElement('canvas')
    canvas.width = texWidth
    canvas.height = texHeight
    paint(canvas.getContext('2d')!, site.subject)
    const map = new T.CanvasTexture(canvas)
    map.colorSpace = T.SRGBColorSpace
    map.anisotropy = 2
    material = new T.MeshLambertMaterial({ map })
    paints.set(site.subject, material)
  }

  // The building owns this geometry. Its normal, winding and origin match
  // rowBuilding, so the art follows the host's streaming and removal.
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(rim.flatMap(([u, v]) => [
    (u - 0.5) * site.width, (1 - v) * site.height, 0,
  ]), 3))
  geometry.setAttribute('uv', new T.Float32BufferAttribute(rim.flatMap(([u, v]) => [u, 1 - v]), 2))
  geometry.setIndex(rim.slice(2).flatMap((_, i) => [0, i + 2, i + 1]))
  geometry.computeVertexNormals()
  const art = new T.Mesh(geometry, material)
  art.name = 'mural/' + site.subject
  // A few centimetres ahead of plaster avoids depth flicker at shallow angles.
  const offset = 0.032
  art.position.set(wall.x + wall.s * offset, site.bottom, wall.z + wall.c * offset)
  art.rotation.y = wall.yaw
  art.receiveShadow = true
  return art
}
