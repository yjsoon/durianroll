import type { Traffic } from '../../traffic'
import type { Motion } from '../../items'
import { pathFor, position } from '../../motion'
import { singleDeck } from '../../fleet'

// Verified consecutive calls. Only these corridors have been checked for
// a continuous surface alignment. Never bridge gaps by drawing straight lines.
const onward: Record<string, string[]> = {
  '33/10141': ['10151', '10161', '10171'],
  '33/10149': ['06049', '06029'],
  '123/10141': ['10151', '10161', '10379', '10369'],
}
export function following(route: string, code: string) {
  return onward[route + '/' + code]
}

export function through(city: Traffic, m: Motion, route: string, dest: string) {
  const [start, , origin] = m.bays!.at(-1)!
  const codes = following(route, origin)
  const atlas = city.turns,
    match = atlas?.matches[origin]?.[route]
  if (!codes || !atlas || !match) return
  const [relation, initial] = atlas.runs[match[0]]
  const edges = initial.slice()
  const stops = []
  let at = start - match[1] / 10,
    cursor = 0
  for (const code of codes) {
    const next = atlas.matches[code]?.[route]
    const berth = city.stopServices.get(code)?.[0]
    if (!next || !berth || !city.directions(code).some(([n, to]) => n === route && to === dest)) return
    const [id, segment] = atlas.runs[next[0]]
    const join = edges.indexOf(segment[0], cursor)
    const shared = edges.length - join
    if (id !== relation || join < 0 || shared > segment.length) return
    for (let i = 0; i < shared; i++) if (edges[join + i] !== segment[i]) return
    while (cursor < join) {
      const [, , dx, dz] = atlas.edges[edges[cursor++]]
      at += Math.hypot(dx, dz) / 10
    }
    edges.push(...segment.slice(shared))
    // Use the stop's measured lane, not the OSM road axis or the pole.
    const line = city.data.roads[berth.street][3]
    const path = pathFor(
      Array.from({ length: line.length / 2 }, (_, i) => ({ x: line[2 * i], z: line[2 * i + 1] })),
    )
    const bay = city.data.bays?.[code]
    if (bay === undefined) return
    const stop = { code, at: at + next[1] / 10, x: 0, z: 0, yaw: 0 }
    position(path, berth.station[0], stop, bay)
    stops.push(stop)
  }
  // A short urban crawl within reach of a boosted 1.15 m fruit. Anchor
  // the existing departure, including any earlier dwells on this street.
  const arrival = (start - m.offset) / m.speed
  m.speed = m.velocity = 3.65
  m.dwell = m.speed * 3.6
  m.offset = start - arrival * m.speed
  for (const stop of stops) m.halts!.push(stop.at)
  return { edges, stops, rear: singleDeck(route) ? 2.872 : 2.861 }
}

// Integrate the trailing axle once in path space. Over one chord the
// rear contact travels along the mean heading (zero lateral displacement).
// Store unwrapped angles so a seek or a skipped frame needs no history.
export function headings(pts: { x: number; z: number }[], stops: number[], dirs: Float64Array, rear: number) {
  let yaw = dirs[0]
  for (let i = 1; i < pts.length; i++) {
    const dx = pts[i].x - pts[i - 1].x,
      dz = pts[i].z - pts[i - 1].z
    const c = Math.cos(yaw),
      s = Math.sin(yaw)
    yaw += 2 * Math.atan2(-dx * s - dz * c, 2 * rear + dx * c - dz * s)
    if (stops.includes(i)) yaw += Math.atan2(Math.sin(dirs[i] - yaw), Math.cos(dirs[i] - yaw))
    dirs[i] = yaw
  }
  return dirs
}
