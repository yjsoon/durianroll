import { position } from './motion'
import type { Game } from './game'
import type { Traffic } from './traffic'

const curated: Record<string, [number, number, number]> = {
  '10141': [-2639, -99, Math.PI / 2],
  '10149': [-2548.39, -105.18, -1.26],
  '03509': [439.64, 213.69, 0.29],
  '03501': [518.7, -9.4, -2.99],
}

export function directory(traffic: Traffic, game: Game) {
  const services = new Map<string, { id: number; road: string; at: number; route: string; dest: string }>()
  traffic.data.roads.forEach(([road, , , , stops], id) => {
    for (const [at, code, route, dest] of stops) {
      if (!services.has(code)) services.set(code, { id, road, at, route, dest })
    }
  })
  return traffic.data.stops
    .map(([x, z, code, name, routes, road]) => {
      const service = services.get(code) ?? { road, id: -1, at: 0, route: '', dest: '' }
      const distance = Math.hypot(x - game.x, z - game.z)
      const choices = traffic.directions(code)
      const key = [code, name, routes, service.road, service.dest, ...choices.map((pair) => pair[1])]
        .join(' ')
        .toLowerCase()
      return {
        x,
        z,
        code,
        name,
        routes,
        service,
        distance,
        key,
        choices,
        pin: !!curated[code],
        active: service.id >= 0 && (!traffic.data.views || !!traffic.data.views[code]),
      }
    })
    .sort((a, b) => Number(b.pin) - Number(a.pin) || a.distance - b.distance)
}

export type BusStop = ReturnType<typeof directory>[number]
export function stopView(traffic: Traffic, g: Game, stop: BusStop, requested = stop.service.route) {
  const { service, code } = stop
  if (!stop.active) throw Error('No simulated arrival at ' + code)
  traffic.select(service.id, code, requested)
  const displayed = stop.choices.find((pair) => pair[0] === requested)?.[1] ?? service.dest
  const section = traffic.street(service.id)
  const { path, objects } = section
  const car = objects.find(
    (it) =>
      it.k === 19 &&
      it.route === requested &&
      it.dest === displayed &&
      it.motion?.halts?.includes(service.at) &&
      !g.taken.has(it.id),
  )
  // A trip to the stop skips to the approach of the next simulated bus.
  // Only the street clock moves. The player's run, size and score stay put.
  let wait = 0
  if (car && car.motion?.halts?.includes(service.at)) {
    const m = car.motion,
      dwell = m.dwell || 0
    const period = (m.course ? m.course.end - m.course.start : path.length) + m.halts!.length * dwell
    const arrive = service.at + m.halts!.indexOf(service.at) * dwell
    const now = m.offset + m.speed * g.streetTime - m.wait
    const distance = arrive - now - 2.35 * m.speed
    wait = (((distance % period) + period) % period) / m.speed
  }
  const landing = traffic.data.views?.[code]
  if (landing) {
    const [x, z, yaw] = landing
    return { x, z, yaw, wait }
  }
  const marker = curated[code]
  if (marker) {
    const [x, z, yaw] = marker
    return { x, z, yaw, wait }
  }
  const point = { x: 0, z: 0, yaw: 0 }
  const edge = -traffic.data.roads[service.id][1] * 0.5 - 1.53
  const bus = { x: 0, z: 0, yaw: 0 }
  position(path, service.at, bus)
  // Prefer a sightline looking into the front destination panel, with
  // the player standing behind the kerb on the same side as the stop.
  for (const offset of [14, 11, 16, 9, -14, -10]) {
    const at = service.at + offset
    if (at < 0 || at > path.length) continue
    position(path, at, point, edge)
    if (traffic.verge.allows({ x: point.x, z: point.z, s: g.d })) break
  }
  return { x: point.x, z: point.z, yaw: Math.atan2(bus.x - point.x, point.z - bus.z), wait }
}

// Exact service matches come before street names or stop codes that just
// contain the digits. Keep a name like “Blk 33” a name search.
export function searchStops(stops: BusStop[], input: string) {
  const words = input.trim().toLowerCase().split(/\s+/)
  const q = words[0]
  const byService = /^\d{1,3}[a-z]?$/.test(q)
  const found = stops
    .filter((s) => words.every((w) => s.key.includes(w)))
    .map((stop) => {
      const direction = byService ? stop.choices.find((v) => v[0].toLowerCase() === q) : undefined
      const [route, dest] = direction ?? [stop.service.route, stop.service.dest]
      const rank =
        stop.code === q
          ? 0
          : direction && stop.active
            ? 1
            : byService && stop.routes.toLowerCase().split(' ').includes(q)
              ? 2
              : 3
      return { stop, route, dest, rank }
    })
  if (byService || /^\d{5}$/.test(q)) found.sort((a, b) => a.rank - b.rank)
  return found
}

// A share URL describes a scheduled arrival, never a recording of a
// player's location, size or inventory. Keep lower-case route suffixes.
export type Arrival = { stop: BusStop; route: string; dest: string }
export function arrivalLink(page: string, ride: Arrival) {
  const link = new URL(page)
  link.search = ''
  link.hash = ''
  link.searchParams.set('bus', ride.route)
  link.searchParams.set('stop', ride.stop.code)
  return link.href
}
export function findArrival(traffic: Traffic, g: Game, params: URLSearchParams): Arrival | undefined {
  const no = params.get('bus')?.trim().toLowerCase()
  const code = params.get('stop')
  if (!no || !/^[0-9a-z]{1,7}$/.test(no) || (code !== null && !/^\d{5}$/.test(code))) return
  let choice: Arrival | undefined
  for (const stop of directory(traffic, g)) {
    if (!stop.active || (code !== null && stop.code !== code)) continue
    const pair = stop.choices.find(([route]) => route.toLowerCase() === no)
    if (!pair) continue
    if (!choice || stop.distance < choice.stop.distance) choice = { stop, route: pair[0], dest: pair[1] }
    if (code) break
  }
  return choice
}
