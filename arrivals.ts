// Build the place list from the same data as the in-game picker.
import { jelutongTower } from './src/forest-tower'
import { overpasses } from './src/wayfinding'
import { ionOrigin, ionPosts } from './src/orchard'
import { spots } from './src/game'
import { gunzipSync } from 'node:zlib'
import { readFileSync } from 'node:fs'
import type { Network } from './src/traffic'
import { MRT, mrtBounds, mrtConcourse, mrtPier } from './src/mrt-data'
import { landmarksForTrips, landingPlace } from './src/visits'
import { sandsFeet, sandsLobby, duxton } from './src/landmarks'
import type { Pt } from './src/geo'

const { centres }: Network = JSON.parse(gunzipSync(readFileSync('public/map/life.bin')).toString())
const mrt = new MRT([])
const collection = landmarksForTrips(mrt)
const fixed: Pt[][] = []
function box(x: number, z: number, yaw: number, length: number, width: number, offset = 0) {
  const c = Math.cos(yaw),
    s = Math.sin(yaw)
  fixed.push(
    [
      [-1, -1],
      [-1, 1],
      [1, 1],
      [1, -1],
    ].map(([a, b]) => {
      const u = a * length * 0.5,
        v = b * width * 0.5 + offset
      return [x + u * c + v * s, z - u * s + v * c] as Pt
    }),
  )
}
for (const [x, z, l, a, w] of sandsFeet) box(x + 520, z + 140, -a, l, w, w * 0.5)
for (let i = 1; i < sandsLobby.length; i++) {
  const [x, z] = sandsLobby[i - 1],
    [u, v] = sandsLobby[i]
  box(
    (x + u) * 0.5 + 520,
    (z + v) * 0.5 + 140,
    Math.atan2(z - v, u - x),
    Math.hypot(u - x, v - z) + 2.4,
    22.8,
  )
}
for (const [x, z, a] of duxton) box(x - 1640, z + 905, -a, 39, 23)
for (const site of collection) if (site.points) fixed.push(site.points)
for (const [x, z] of ionPosts) box(ionOrigin[0] + x, ionOrigin[1] + z, 0, 1.82, 1.82)
for (const o of overpasses) for (const [x, z] of o.piers) box(x, z, 0, 1.17, 1.17)
for (const site of mrt.gates) {
  const b = mrtBounds(site)
  box(site.x, site.z, site.yaw, b.length, b.width)
}
for (const site of mrt.stations) {
  const b = mrtConcourse(site)
  box(b.x, b.z, b.yaw, b.length, b.width)
}
for (const site of mrt.items) {
  const p = mrtPier(site)
  if (p) box(p.x, p.z, 0, p.r * 2, p.r * 2)
}
// Preserve the indices of the previous save's picnic IDs.
console.log(
  JSON.stringify({
    fixed: fixed.map((a) => a.flat()),
    landmarks: collection.map(({ name, x, z, r, points, k }) => [name, x, z, points || k !== -2 ? 0 : r]),
    destinations: [
      ...spots.slice(1).map(([s, x, z]) => [s, x, z, 0]),
      ...collection.slice(0, 19).map((t) => [t.name, ...landingPlace(t), 1]),
      ...centres.filter((p) => p[2] !== 'Tiong Bahru Market').map(([x, z, s]) => [s, x, z, 2]),
      ...collection.slice(19).map((t) => [t.name, ...landingPlace(t), t.name === jelutongTower.name ? 3 : 1]),
    ],
  }),
)
