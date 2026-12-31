import { bridgeSite } from './bridge-sites'
import { overpasses } from './wayfinding'
import { clamp } from './geo'
import type { Gantry } from './erp'
import type { Destination } from './atlas-view'
import type { Network } from './traffic'
import type { Carriageway, Expressways } from './expressways'

const short: Record<string, string> = {
  rd: 'road',
  st: 'street',
  ave: 'avenue',
  av: 'avenue',
  blk: 'block',
  pkwy: 'parkway',
  blvd: 'boulevard',
  bvd: 'boulevard',
  boul: 'boulevard',
  br: 'bridge',
  flyovr: 'flyover',
  dr: 'drive',
  hwy: 'highway',
  ctrl: 'central',
  ctr: 'centre',
  cres: 'crescent',
  pl: 'place',
  lor: 'lorong',
  bt: 'bukit',
  jln: 'jalan',
  upp: 'upper',
  kg: 'kampong',
  expwy: 'expressway',
  exp: 'expressway',
  cl: 'close',
  nth: 'north',
  sth: 'south',
  tp: 'tanjong',
  tg: 'tanjong',
  sq: 'square',
  e: 'east',
  w: 'west',
}
export const roadWords = (t: string) =>
  t
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .split(/ +/)
    .map((k) => short[k] ?? k)
    .join(' ')
// Only registered directory entries have an unambiguous launch key.
// A tap farther along that same road must still use a location link.
export function roadLink(base: string, place: Destination) {
  const row = place.kind === 'terrace'
  const park = place.kind === 'park'
  if (!place.roadKey && !row && !place.walk && !park) return
  const url = new URL(base)
  url.search = ''
  url.hash = ''
  if (place.walk) url.searchParams.set('walk', place.walk)
  else if (park) url.searchParams.set('park', place.name)
  else if (row) url.searchParams.set('row', place.name)
  else url.searchParams.set('road', place.roadKey!)
  if (place.route !== undefined) url.searchParams.set('cruise', '1')
  if (place.ramp !== undefined) url.searchParams.set('exit', '1')
  return url.href
}
type Entry = Destination & { words: string }
type Stroke = { name: string; width: number; line: number[]; extra: boolean }
const tile = 320
export const safeStreet = (name: string) =>
  !!name && !/checkpoint|Laluan Tambak|Malaysia|underpass|tunnel/i.test(name)
const bearing = ['North', 'North-east', 'East', 'South-east', 'South', 'South-west', 'West', 'North-west']
/** Match the minor-road cutoff used when painting the atlas. */
export const minimumRoadWidth = (zoom: number) => (zoom < 1.6 ? 9.9 : zoom < 4 ? 7 : 0)
export function expressPin(road: Carriageway, at: number): Entry {
  const { x, z, yaw } = road.point(at)
  if (road.arterial) {
    const title = road.data.crossing
    const lead = title && title !== road.name ? title + ' · ' + road.name : road.name
    const name = lead + ' (' + road.to + ')'
    const side = road.to + 'bound'
    const length =
      road.length >= 1000 ? (road.length / 1000).toFixed(1) + ' km' : Math.round(road.length) + ' m'
    const tag = road.segment[0].grade < 0 ? 'Tunnel' : road.length > 750 ? 'Viaduct' : 'Bridge'
    return {
      name,
      kind: 'road',
      x,
      z,
      yaw,
      landing: [x, z],
      route: road.id,
      metres: at,
      source: 'https://www.openstreetmap.org/way/' + road.data.source,
      words: roadWords(name + ' ' + tag + ' ' + side),
      note: [side, length, road.span(at).speed + ' km/h'].join(' · '),
    }
  }
  const upcoming = road.exits.find((e) => e.at >= at && e.ref)
  const section = road.span(at)
  const note = [
    'Towards ' + road.to,
    section.name || (section.grade < 0 ? 'Tunnel' : ''),
    upcoming ? 'Exit ' + upcoming.ref : '',
    section.speed ? section.speed + ' km/h' : '',
  ]
    .filter(Boolean)
    .join(' · ')
  return {
    name: road.code + (road.link?.ref ? ' Exit ' + road.link.ref : '') + ' · ' + road.name,
    kind: 'road',
    x,
    z,
    yaw,
    landing: [x, z],
    note,
    words: roadWords(road.code + ' ' + road.name),
    route: road.id,
    metres: at,
    source: 'https://www.openstreetmap.org/way/' + road.data.source,
  }
}
export function exitPin(road: Carriageway, exit: Carriageway['exits'][number]): Entry {
  // Land before the junction so the player can see the advance board.
  const before = road.exits[road.exits.indexOf(exit) - 1]
  const at = Math.max(before ? before.at + 1 : 0, exit.at - 230)
  const pin =
    exit.at === 0 && road.prev ? expressPin(road.prev, road.prev.length - 230) : expressPin(road, at)
  const { x, z } = road.point(exit.at)
  const label = exit.name || exit.choice?.name
  const name = road.code + (exit.ref ? ' Exit ' + exit.ref : '') + (label ? ' · ' + label : '')
  const destinations = [...new Set([exit.choice?.name, ...exit.towards])]
    .filter((t) => t && t !== label && t !== road.to)
    .join(' · ')
  return {
    ...pin,
    name,
    x,
    z,
    ramp: exit.choice?.road.id,
    note:
      'Towards ' +
      road.to +
      (destinations ? ' · ' + destinations : '') +
      (!exit.choice ? ' · Sign only' : ''),
    source: 'https://www.openstreetmap.org/node/' + exit.node,
    words: roadWords(name + ' ' + road.name + ' ' + destinations + ' ' + road.to),
  }
}
// A bridge often spans several OSM ways when its lane count or speed
// changes. Choose the middle of the longest continuous run in each direction.
function namedCrossings(road: Carriageway) {
  const runs: { start: number; end: number; name: string }[] = []
  for (const section of road.sections) {
    const name =
      section.name || (section.grade < 0 && ['KPE', 'MCE'].includes(road.code) ? road.code + ' Tunnel' : '')
    if (!name) continue
    const last = runs[runs.length - 1]
    if (last && last.name === name && last.end === section.start) last.end = section.end
    else runs.push({ name, start: section.start, end: section.end })
  }
  const best = new Map<string, (typeof runs)[number]>()
  for (const run of runs) {
    const prior = best.get(run.name)
    if (!prior || run.end - run.start > prior.end - prior.start) best.set(run.name, run)
  }
  return best.values()
}
export class RoadDirectory {
  main: Entry[] = []
  directions: Entry[] = []
  crossings: Entry[] = []
  elevated: Entry[] = []
  interchanges: Entry[] = []
  streets: Entry[] = []
  gantries: Entry[] = []
  footbridges: Entry[] = []
  private exact = new Map<string, Entry>()
  private big = new Set<string>()
  private streetGrid?: Map<number, Stroke[]>
  constructor(
    private network: Network,
    private express?: Expressways,
    gates: Gantry[] = [],
  ) {
    const chosen = new Map<string, { score: number; entry: Entry }>()
    if (express) {
      for (const code of Object.keys(express.data.names)) {
        const start = express.start(code),
          pin = expressPin(start.road, start.at)
        pin.roadKey = code
        this.main.push(pin)
        for (const key of [code, start.road.name]) this.exact.set(roadWords(key), pin)
      }
      const register = (pin: Entry, keys: string[]) => {
        for (const key of keys) {
          const text = roadWords(key)
          if (!this.exact.has(text)) this.exact.set(text, pin)
        }
      }
      // Prefer a complete crossing to a short feeder with the same name.
      // Keep the surface result for an ordinary street request.
      for (const road of [...express.elevated].sort((a, b) => b.length - a.length)) {
        const at = Math.min(210, road.length * 0.24)
        const pin = expressPin(road, at)
        const title = road.data.crossing
        // Several sections of Jalan Buroh have the same heading. Add the
        // mapped way ID to the short section instead of changing the usual
        // destination of the existing eastbound and westbound shortcuts.
        pin.roadKey = this.exact.has(roadWords(pin.name)) ? pin.name + ' way ' + road.data.source : pin.name
        this.elevated.push(pin)
        const keys = [pin.roadKey, pin.name, road.name + ' ' + road.to, road.name + ' ' + road.to + 'bound']
        if (title) keys.push(title, title + ' ' + road.to, title + ' ' + road.to + 'bound')
        if (road.name === 'West Coast Highway' && road.length > 1000)
          keys.push('West Coast Viaduct', 'West Coast Viaduct ' + road.to, road.name)
        if (road.name === 'Nicoll Highway') keys.push(road.name)
        if (road.name === 'Fort Canning Link') keys.push('Fort Canning Tunnel')
        register(pin, keys)
      }
      for (const road of express.roads) {
        const start = express.start(road.code)
        const p = start.road.point(start.at)
        const at =
          start.road === road
            ? start.at
            : (express.nearest(p.x, p.z, 480, (r) => r === road)?.at ?? road.length / 2)
        const base = expressPin(road, at)
        const facing = {
          ...base,
          roadKey: road.code + ' ' + road.to,
          name: base.name + ' (' + road.to + ')',
          words: roadWords(base.name + ' ' + road.to),
        }
        this.directions.push(facing)
        register(facing, [
          road.code + ' ' + road.to,
          road.name + ' ' + road.to,
          road.code + ' towards ' + road.to,
          facing.name,
        ])
        for (const run of namedCrossings(road)) {
          const pin = expressPin(road, (run.start + run.end) / 2)
          const name = run.name.startsWith(road.code + ' ') ? run.name : road.code + ' · ' + run.name
          const crossing = {
            ...pin,
            name,
            roadKey: name + ' ' + road.to,
            words: roadWords(name + ' ' + road.to + ' ' + road.name),
          }
          this.crossings.push(crossing)
          register(crossing, [run.name, name, run.name + ' ' + road.to, name + ' ' + road.to])
        }
        for (const exit of road.exits) {
          const pin = exitPin(road, exit)
          // Use the signed road and its heading, even if the approach
          // starts on a different expressway. The number by itself can
          // repeat in one direction (TPE 2), or be absent altogether.
          const label = exit.name || exit.choice?.name || exit.towards[0] || 'Junction ' + exit.node
          const prefix = road.code + (exit.ref ? ' Exit ' + exit.ref : '')
          const full = prefix + ' ' + label
          pin.roadKey = full + ' ' + road.to
          this.interchanges.push(pin)
          register(pin, [
            pin.roadKey,
            full,
            prefix + ' ' + road.to + ' ' + label,
            road.code + ' to ' + label + ' ' + road.to,
          ])
          if (!exit.ref) continue
          for (const key of [road.code + ' ' + exit.ref, road.code + ' Exit ' + exit.ref]) {
            register(pin, [key, key + ' ' + road.to])
          }
        }
      }
      for (const [name] of express.data.arteries) this.big.add(name)
    }
    // Paired frames share their approach. Lead with the long, unobstructed
    // ECP, BKE and KPE straights instead of putting players on a slip road.
    const routes = new Set<string>()
    for (const g of [...gates].sort((a, b) => Number(b.idx === 52) - Number(a.idx === 52))) {
      const road = g.routeId !== undefined ? express?.all[g.routeId] : undefined
      const at = g.metres ?? 0
      if (
        g.stop === 'Singapore' ||
        g.stop.endsWith('approach') ||
        (road && (at < 36 || road.link?.mode === 'exit'))
      )
        continue
      if (routes.has(g.stop)) continue
      routes.add(g.stop)
      const approach = road ? expressPin(road, Math.max(2, at - 125)) : undefined
      const label = road && !road.arterial && !road.link ? road.code : g.stop
      const pin: Entry = {
        ...approach,
        roadKey: 'ERP ' + g.stop,
        name: 'ERP · ' + label,
        kind: 'road',
        x: g.x,
        z: g.z,
        landing: approach?.landing ?? [g.x + Math.sin(g.yaw) * 10, g.z + Math.cos(g.yaw) * 10],
        yaw: approach?.yaw ?? -g.yaw,
        note: (road ? 'Cruise under' : 'Roll under') + ' · Collect at ' + Math.ceil(4 * g.s) + ' m',
        words: roadWords('ERP gantry ' + label + ' ' + g.stop),
        source: '/map/CREDITS.txt',
      }
      this.gantries.push(pin)
      for (const key of [
        'ERP',
        'ERP gantry',
        'ERP ' + label,
        'ERP ' + g.stop,
        label + ' ERP',
        g.stop + ' ERP',
      ]) {
        const words = roadWords(key)
        if (!this.exact.has(words)) this.exact.set(words, pin)
      }
    }
    // Target a straight section of the widest through road instead of
    // the shortened slip lane which often shares its name.
    const select = (name: string, width: number, line: number[], extra = false) => {
      if (!name) return
      for (let i = 2; i < line.length; i += 2) {
        const x = line[i - 2],
          z = line[i - 1],
          dx = line[i] - x,
          dz = line[i + 1] - z
        const length = Math.hypot(dx, dz)
        if (length < 1) continue
        const score = Math.min(22, width) * 3 + Math.min(145, length) + (extra ? 0 : 200)
        if ((chosen.get(name)?.score ?? -1) >= score) continue
        const u = x + dx * 0.5,
          v = z + dz * 0.5
        chosen.set(name, {
          score,
          entry: {
            kind: 'road',
            name,
            x: u,
            z: v,
            yaw: Math.atan2(dx, -dz),
            landing: [u, v],
            words: roadWords(name),
            note: this.big.has(name) ? 'Major road' : 'Street',
          },
        })
      }
    }
    for (const [name, width, , line] of network.roads) select(name, width, line)
    // Never place a surface player over a tunnel or a checkpoint queue.
    if (express)
      for (const [name, tunnel, line] of express.data.arteries) {
        if (!tunnel && safeStreet(name)) select(name, 6, line, true)
      }
    for (const { entry } of chosen.values()) {
      this.streets.push(entry)
      if (!this.exact.has(entry.words)) this.exact.set(entry.words, entry)
    }
    for (const span of overpasses) {
      const site = bridgeSite(span)
      if (!site) continue
      const { name, x, z, s } = span
      const [u, v] = site.landing
      const via = site.cruise
      const approach = via
        ? express?.nearest(u, v, 22, (r) => r.code === via[0] && r.to === via[1] && !r.link)
        : undefined
      const at = approach ? expressPin(approach.road, approach.at) : undefined
      const category = span.design?.style === 'reserve' ? 'Wildlife crossing' : 'Footbridge'
      const aliases = [name, ...site.aliases]
      const entry: Entry = {
        ...at,
        name,
        x,
        z,
        kind: 'road',
        id: span.id,
        landing: at?.landing ?? site.landing,
        pitch: site.pitch,
        yaw: at?.yaw ?? Math.atan2(x - u, v - z),
        words: roadWords([...aliases, category, 'bridge', ...(span.design?.roads ?? [])].join(' ')),
        source: 'https://www.openstreetmap.org/way/' + span.design!.way,
        note: category + ' · Collect at ' + Math.ceil(s * 4) + ' m',
      }
      for (const alias of aliases)
        if (!this.exact.has(roadWords(alias))) this.exact.set(roadWords(alias), entry)
      if (this.find(name) === entry) entry.roadKey = name
      this.footbridges.push(entry)
    }
    // Preserve familiar flyover aliases for the elevated level. A surface
    // route with that same name can still be shared without changing decks.
    for (const entry of this.streets) {
      const key = this.find(entry.name) === entry ? entry.name : entry.name + ' surface'
      if (!this.find(key)) this.exact.set(roadWords(key), entry)
      if (this.find(key) === entry) entry.roadKey = key
    }
    for (const gate of this.gantries) if (this.find(gate.roadKey!) !== gate) delete gate.roadKey
    this.streets.sort(
      (a, b) => Number(this.big.has(b.name)) - Number(this.big.has(a.name)) || a.name.localeCompare(b.name),
    )
  }
  // Only taps require a spatial index. Store a reference per intersected
  // cell, not a second copy of the 158k points used by local traffic.
  private grid() {
    if (this.streetGrid) return this.streetGrid
    const grid = new Map<number, Stroke[]>()
    const add = (name: string, width: number, line: number[], extra = false) => {
      if (!safeStreet(name)) return
      const stroke = { name, width, line, extra }
      let last = NaN
      for (let i = 2; i < line.length; i += 2) {
        const x = Math.floor(line[i - 2] / tile),
          z = Math.floor(line[i - 1] / tile),
          u = Math.floor(line[i] / tile),
          v = Math.floor(line[i + 1] / tile)
        for (let a = Math.min(x, u); a <= Math.max(x, u); a++)
          for (let b = Math.min(z, v); b <= Math.max(z, v); b++) {
            const key = a * 1000 + b
            if (key === last) continue
            last = key
            let bin = grid.get(key)
            if (!bin) grid.set(key, (bin = []))
            if (bin.at(-1) !== stroke) bin.push(stroke)
          }
      }
    }
    for (const [name, width, , line] of this.network.roads) add(name, width, line)
    for (const [name, tunnel, line] of this.express?.data.arteries ?? [])
      if (!tunnel) add(name, 6, line, true)
    return (this.streetGrid = grid)
  }
  streetPin(name: string, x: number, z: number, yaw: number): Entry {
    const direction = bearing[(Math.round((yaw * 4) / Math.PI) + 8) % 8]
    return {
      kind: 'road',
      name,
      x,
      z,
      yaw,
      landing: [x, z],
      words: roadWords(name),
      note: (this.big.has(name) ? 'Major road' : 'Street') + ' · Heading ' + direction.toLowerCase(),
    }
  }
  /** Project onto the actual section under the cursor. Text search has a
   * different job, picking a single scenic starting point for a whole road. */
  pick(x: number, z: number, k: number, zoom: number, focus = false) {
    const route = this.express?.nearest(
      x,
      z,
      Math.min(180, 10 + 11 / k),
      (road) => !road.arterial || k >= 0.057,
      k >= 0.3,
    )
    const main = route ? expressPin(route.road, route.at) : undefined
    if (!focus && zoom <= 9) return main
    if (zoom < 1.9) return main
    // At a crossing the visible top deck wins. When a named road crosses a
    // dashed tunnel, the surface is selectable at the same world position.
    let tolerance = Math.min(68, 3 + 12 / k)
    if (main && route) {
      const gap = Math.hypot(x - main.x, z - main.z)
      const tunnel = route.road.span(route.at).grade < 0
      if (!tunnel && gap < Math.max(route.road.width(route.at), 2.5 / k)) return main
      tolerance = Math.min(tolerance, gap + (tunnel ? Math.max(3, 3 / k) : 0))
    }
    const grid = this.grid(),
      seen = new Set<Stroke>()
    const cutoff = minimumRoadWidth(zoom),
      radius = tolerance
    let best = tolerance ** 2,
      hit: Entry | undefined
    for (let a = Math.floor((x - radius) / tile); a <= Math.floor((x + radius) / tile); a++)
      for (let b = Math.floor((z - radius) / tile); b <= Math.floor((z + radius) / tile); b++) {
        for (const stroke of grid.get(a * 1000 + b) ?? []) {
          if (seen.has(stroke)) continue
          seen.add(stroke)
          const { name, width, line, extra } = stroke
          if (!extra && width < cutoff) continue
          for (let i = 2; i < line.length; i += 2) {
            const u = line[i - 2],
              v = line[i - 1],
              dx = line[i] - u,
              dz = line[i + 1] - v
            const l2 = dx * dx + dz * dz
            if (l2 < 0.01) continue
            const t = clamp(((x - u) * dx + (z - v) * dz) / l2, 0, 1)
            const px = u + t * dx,
              pz = v + t * dz
            // Prefer the travelled alignment on a near tie with the
            // overview layer. It shares its heading with the vehicle paths.
            const d2 = (px - x) ** 2 + (pz - z) ** 2 + (extra ? 0.36 : 0)
            if (d2 >= best) continue
            best = d2
            hit = this.streetPin(name, px, pz, Math.atan2(dx, -dz))
          }
        }
      }
    return hit ?? main
  }
  find(q: string) {
    return this.exact.get(roadWords(q))
  }
  search(q: string) {
    const text = roadWords(q)
    if (!text)
      return [
        ...this.main,
        ...this.streets,
        ...this.crossings,
        ...this.elevated,
        ...this.gantries,
        ...this.footbridges,
      ]
    const primary = this.exact.get(text)
    const parts = text.split(' ')
    const code = parts[0].toUpperCase()
    const main = this.main.find((t) => t.name.startsWith(code + ' ·'))
    if (main && parts.length === 1) {
      const exits = this.interchanges.filter((t) => t.name.startsWith(code + ' ') && t !== primary)
      exits.sort((a, b) => a.name.localeCompare(b.name, 'en', { numeric: true }))
      const sameCode = (p: Entry) => p.name.startsWith(code + ' ')
      return [
        main,
        ...this.directions.filter(sameCode),
        ...exits,
        ...this.crossings.filter(sameCode),
        ...this.footbridges.filter((t) => t.route !== undefined && this.express?.all[t.route].code === code),
      ]
    }
    const matches = (p: Entry) =>
      p !== primary &&
      parts.every((w) => (/^[0-9]/.test(w) ? p.words.split(' ').includes(w) : p.words.includes(w)))
    const results: Entry[] = primary ? [primary] : []
    results.push(
      ...this.main.filter(matches),
      ...this.directions.filter(matches),
      ...this.crossings.filter(matches),
      ...this.elevated.filter(matches),
      ...this.footbridges.filter(matches),
    )
    if (primary?.route !== undefined || /\bexit\b|\b(?:pie|aye|cte|kpe|mce|bke|kje|sle|ecp|tpe)\b/.test(text))
      results.push(...this.interchanges.filter(matches))
    results.push(...this.gantries.filter(matches), ...this.streets.filter(matches))
    return results
  }
}
