import { passageContacts } from './passages'
import { deckLimit, deckContacts } from './void-deck'
import { crossesBox, segDist } from './geo'
import { box, surfaces, type Contact } from './contact'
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
export function clearViewpoint(g: Game, sign?: { x: number; z: number; id?: string }) {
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
      if (t.k === -1 && t.points && t.idx !== undefined) {
        const plan = g.opening(t.idx)
        if (plan && d <= plan.limit) {
          passageContacts(plan, u, v, margin, (hit) => {
            if (!closest || hit.distance < closest.distance) closest = hit
          })
          continue
        }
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
  // Recheck a named street against the actual props streamed here.
  // Trees, railings, street lamps and other signs may be closer than
  // the nominal sightline suggested by the static name layer.
  if (sign && d <= 2 && !g.taken.has(sign.id ?? '')) {
    const length = Math.hypot(x - sign.x, z - sign.z)
    const subject = g.items.find((t) => t.id === sign.id)
    if (subject && length > 1) {
      const nearby = g.items.filter(
        (t) =>
          !t.indoor &&
          !t.motion &&
          t.id !== subject.id &&
          !g.taken.has(t.id) &&
          t.s > 0.56 &&
          Math.hypot(t.x - x, t.z - z) < 16,
      )
      const width = (p: Item) => {
        if (p.k === 18 || p.k === 17 || p.k === 65 || p.k === 62)
          return p.crown ? p.crown[0] * 0.13 : p.s * (p.k === 18 ? 0.117 : 0.067)
        if (p.k === 63) return 0.68
        if (p.k === 41) return p.s * 0.41
        return p.r
      }
      const heading = Math.atan2(sign.x - x, z - sign.z)
      let best = Infinity,
        bx = x,
        bz = z
      for (const side of [0, 0.62, -0.62, 1.18, -1.18, 1.72, -1.72, 2.34, -2.34]) {
        for (const near of [0, 0.83, -0.83]) {
          const yaw = heading + Math.atan2(side, length)
          const u = sign.x - Math.sin(yaw) * (length - near),
            v = sign.z + Math.cos(yaw) * (length - near)
          const cost = Math.abs(side) + Math.abs(near)
          if (cost >= best || length - near < 2.75 || Math.abs(Math.cos(yaw + subject.yaw)) < 0.44) continue
          if (g.traffic && !g.traffic.verge.allows({ x: u, z: v, s: d })) continue
          if (nearest(u, v)) continue
          const ax = u - Math.sin(yaw) * 3.7 * d,
            az = v + Math.cos(yaw) * 3.7 * d
          let loss = cost
          for (const t of nearby) {
            if (Math.hypot(t.x - u, t.z - v) < width(t) + margin + 0.09) {
              loss = Infinity
              break
            }
            if (t.s < 0.95) continue
            if (t.k === 41) {
              if (crossesBox(u, v, ax, az, t.x, t.z, t.yaw, t.rail ?? t.s, 0.098, d * 0.28)) loss += 7
              continue
            }
            const across = segDist(t.x, t.z, [ax, az], [sign.x, sign.z])
            if (across < width(t) + 0.23) loss += t.s > 2.3 ? 5 : 1.1
          }
          if (loss < best) {
            best = loss
            bx = u
            bz = v
          }
        }
        if (best === 0) break
      }
      if (Number.isFinite(best)) {
        g.x = bx
        g.z = bz
        g.yaw = Math.atan2(sign.x - bx, bz - sign.z)
        return
      }
    }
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
