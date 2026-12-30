import { passageContacts } from './passages'
import { deckLimit, deckContacts } from './void-deck'
import { box, surfaces, type Contact } from './contact'
import { cbd } from './cbd'
import type { Item } from './items'
import type { Game } from './game'
import { hallLocal } from './market'

const east = 111291.6,
  north = 110574.6
const degrees = (yaw: number) => ((((yaw * 180) / Math.PI) % 360) + 360) % 360

// Same link convention as SingaRide, WGS84 degrees and heading clockwise
// from north. A location is a new outing. It carries no progress or identity.
export function readLocation(params: URLSearchParams) {
  const coords = params.get('at')?.split(',')
  if (!coords || coords.length !== 2 || coords.some((v) => !v.trim())) return
  const [lat, lon] = coords.map(Number)
  const x = (lon - 103.856) * east,
    z = (1.285 - lat) * north
  const h = Number(params.get('heading') ?? 0),
    d = Number(params.get('d') ?? 0.6)
  if (
    ![x, z, d, h].every(Number.isFinite) ||
    d < 0.6 ||
    d > 1600 ||
    x < -29800 ||
    x > 27500 ||
    z < -21900 ||
    z > 15000
  )
    return
  const { u, v } = hallLocal(x, z)
  const hall = params.get('deck') === '2' && d < 9 && u >= -7 && u <= 49.5 && v >= -3.35 && v <= 6.65
  return { x, z, yaw: ((h % 360) * Math.PI) / 180, d, hall }
}

export function rollLink(url: string, g: Game) {
  const path = new URL(url)
  const lat = (1.285 - g.z / north).toFixed(7),
    lon = (103.856 + g.x / east).toFixed(7)
  path.search =
    '?at=' +
    lat +
    ',' +
    lon +
    '&heading=' +
    degrees(g.yaw).toFixed(2) +
    '&d=' +
    Number(Math.min(g.d, 1600).toFixed(3)) +
    (g.indoors ? '&deck=2' : '') +
    (g.carriage ? '&carriage=' + g.carriage.road.id : '')
  path.hash = ''
  return path.href
}

/** A coordinate copied from another map can land inside an outer wall.
 * Keep exact points when clear. Resolve a blocked street-level start
 * against the same walls as the game without collecting or running time. */
export function clearViewpoint(g: Game) {
  if (g.indoors || g.d >= 10) return
  const { x, z, d } = g
  const margin = d * 0.5 + 0.035
  const obstacles: Item[] = []
  g.nearby(x, z, 510, (i) => {
    const [u, v, w, b] = g.sky[i]
    if (!g.taken.buildings[i] && Math.abs(x - u) < w / 2 + 245 && Math.abs(z - v) < b / 2 + 245)
      obstacles.push(g.building(i))
  })
  for (const t of g.footbridges)
    if (Math.abs(x - t.x) < t.r + 60 && Math.abs(z - t.z) < t.r + 60 && !g.taken.has(t.id)) obstacles.push(t)
  for (const t of g.special)
    if (Math.hypot(t.x - x, t.z - z) < t.r + 250 && !g.taken.has(t.id)) obstacles.push(t)

  function nearest(u: number, v: number) {
    let closest: Contact | undefined
    for (const t of obstacles) {
      if (Math.abs(u - t.x) > t.r + margin + 1 || Math.abs(v - t.z) > t.r + margin + 1) continue
      if (t.k === -1 && d <= deckLimit && t.idx !== undefined) {
        const deck = g.deck(t.idx)
        if (deck) {
          deckContacts(deck, u, v, margin, (hit) => {
            if (!closest || hit.distance < closest.distance) closest = hit
          })
          continue
        }
      }
      if (t.k === -1 && t.points && t.idx !== undefined && !cbd.has(t.idx)) {
        const plan = g.openings.get(t.idx)
        if (plan && d <= plan.limit) {
          passageContacts(plan, u, v, margin, (hit) => {
            if (!closest || hit.distance < closest.distance) closest = hit
          })
          continue
        }
        if (!plan && d <= 3.6 && g.passages.has(u, v, t.points)) continue
      }
      const hits =
        t.k === -1 && !t.points
          ? [
              box(
                u,
                v,
                t.x,
                t.z,
                t.yaw,
                g.sky[t.idx!][5] || g.sky[t.idx!][2],
                g.sky[t.idx!][6] || g.sky[t.idx!][3],
                t.height!,
              ),
            ]
          : surfaces(t, u, v, d)
      for (const hit of hits) {
        if (hit.distance >= margin || (hit.bottom ?? 0) > d || hit.top < d * 0.25) continue
        if (!closest || hit.distance < closest.distance) closest = hit
      }
    }
    g.shops?.contact(
      g,
      (_, hit) => {
        if (!closest || hit.distance < closest.distance) closest = hit
      },
      u,
      v,
      margin,
    )
    return closest
  }
  let u = x,
    v = z
  for (let n = 0; n < 9; n++) {
    const hit = nearest(u, v)
    if (!hit) {
      g.x = u
      g.z = v
      return
    }
    const shift = margin - hit.distance + Math.min(0.2, d * 0.25)
    u += shift * hit.nx
    v += shift * hit.nz
  }
  // Escape shared party walls and adjoining feet of a complex. Expand
  // the search around the requested spot, starting in the view direction.
  for (let r = margin * 1.3; r < 240; r = r * 1.27 + 0.48)
    for (let n = 0; n < 32; n++) {
      const angle = g.yaw + (n * Math.PI) / 16
      u = x + Math.sin(angle) * r
      v = z - Math.cos(angle) * r
      if (!nearest(u, v)) {
        g.x = u
        g.z = v
        return
      }
    }
}
