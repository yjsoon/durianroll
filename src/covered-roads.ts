/** Covered stretches at Bidadari and Mandai were tagged as tunnels.
 * Both sit at street level below wildlife bridges. Keep the path, stop
 * distances and artwork on the same surveyed axes. See ECOLINKS.txt. */
import { links } from './ecolinks.json'
import type { Network, Service } from './traffic'
import type { Art } from './art'

export const coveredRoads = links
function metres(line: number[]) {
  let length = 0
  for (let i = 2; i < line.length; i += 2)
    length += Math.hypot(line[i] - line[i - 2], line[i + 1] - line[i - 1])
  return length
}
export function stitchRoutes(source: Network) {
  let roads = source.roads
  for (const { street, before, after, path } of links) {
    const a = roads[before],
      b = roads[after]
    // Tiny test networks and future map extracts may have different IDs.
    if (
      !a ||
      !b ||
      a[0] !== street ||
      b[0] !== street ||
      !a[2] ||
      !b[2] ||
      a[3].at(-2) !== path[0] ||
      a[3].at(-1) !== path[1] ||
      b[3][0] !== path.at(-2) ||
      b[3][1] !== path.at(-1)
    )
      continue
    if (roads === source.roads) roads = roads.slice()
    const delta = metres(a[3]) + metres(path)
    const stops: Service[4] = b[4].map(([d, code, no, to]) => [d + delta, code, no, to])
    // Use the common lanes for through traffic. Keep all other indices,
    // including positions in the exclusion and lay-by tables, unchanged.
    roads[before] = [
      street,
      Math.min(a[1], b[1]),
      1,
      [...a[3], ...path.slice(2, -2), ...b[3]],
      [...a[4], ...stops],
    ]
    roads[after] = [street, 0, 1, [], []]
  }
  return roads === source.roads ? source : { ...source, roads }
}

export function paintUnderpasses(key: string, group: (x: number, z: number, f: (a: Art) => void) => void) {
  for (const {
    lanes,
    street,
    path: [x, z, u, v],
  } of links) {
    // Bidadari already has surveyed lane markings, asphalt and kerbs.
    if (street !== 'Mandai Lake Road' || Math.floor(x / 2048) + '_' + Math.floor(z / 2048) !== key) continue
    const dx = u - x,
      dz = v - z,
      length = Math.hypot(dx, dz),
      angle = Math.atan2(-dz, dx)
    const w = lanes * 3.4
    group((x + u) / 2, (z + v) / 2, (a) => {
      const ribbon = (along: number, off: number, len: number, width: number, y: number, tone: number) => {
        a.ground(
          tone,
          x + (along * dx - off * dz) / length,
          y,
          z + (along * dz + off * dx) / length,
          len,
          width,
          angle,
        )
      }
      ribbon(length / 2, 0, length + 1, w + 2.1, 0.002, 0xcac2b0)
      ribbon(length / 2, 0, length + 0.85, w + 0.23, 0.012, 0x858e96)
      for (const sign of [-1, 1]) ribbon(length / 2, sign * (w / 2 - 0.14), length, 0.12, 0.025, 0xffde72)
      for (let l = 1; l < lanes; l++)
        for (let s = 1.25; s < length; s += 6) ribbon(s, (l - lanes / 2) * 3.4, 2.34, 0.145, 0.027, 0xfffbea)
    })
  }
}
