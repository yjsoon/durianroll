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
    (g.indoors ? '&deck=2' : '')
  path.hash = ''
  return path.href
}
