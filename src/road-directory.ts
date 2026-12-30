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
type Entry = Destination & { words: string }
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
  private exact = new Map<string, Entry>()
  private big = new Set<string>()
  constructor(network: Network, express?: Expressways, gates: Gantry[] = []) {
    const chosen = new Map<string, { score: number; entry: Entry }>()
    if (express) {
      for (const code of Object.keys(express.data.names)) {
        const start = express.start(code),
          pin = expressPin(start.road, start.at)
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
        this.elevated.push(pin)
        const keys = [pin.name, road.name + ' ' + road.to, road.name + ' ' + road.to + 'bound']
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
          const crossing = { ...pin, name, words: roadWords(name + ' ' + road.to + ' ' + road.name) }
          this.crossings.push(crossing)
          register(crossing, [run.name, name, run.name + ' ' + road.to, name + ' ' + road.to])
        }
        for (const exit of road.exits) {
          const pin = exitPin(road, exit)
          this.interchanges.push(pin)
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
        if (!tunnel && !/checkpoint|Laluan Tambak|Malaysia|underpass|tunnel/i.test(name))
          select(name, 6, line, true)
      }
    for (const { entry } of chosen.values()) {
      this.streets.push(entry)
      if (!this.exact.has(entry.words)) this.exact.set(entry.words, entry)
    }
    this.streets.sort(
      (a, b) => Number(this.big.has(b.name)) - Number(this.big.has(a.name)) || a.name.localeCompare(b.name),
    )
  }
  find(q: string) {
    return this.exact.get(roadWords(q))
  }
  search(q: string) {
    const text = roadWords(q)
    if (!text) return [...this.main, ...this.streets, ...this.crossings, ...this.elevated, ...this.gantries]
    const primary = this.exact.get(text)
    const parts = text.split(' ')
    const code = parts[0].toUpperCase()
    const main = this.main.find((t) => t.name.startsWith(code + ' ·'))
    if (main && parts.length === 1) {
      const exits = this.interchanges.filter((t) => t.name.startsWith(code + ' ') && t !== primary)
      exits.sort((a, b) => a.name.localeCompare(b.name, 'en', { numeric: true }))
      const sameCode = (p: Entry) => p.name.startsWith(code + ' ')
      return [main, ...this.directions.filter(sameCode), ...exits, ...this.crossings.filter(sameCode)]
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
    )
    if (primary?.route !== undefined || /\bexit\b|\b(?:pie|aye|cte|kpe|mce|bke|kje|sle|ecp|tpe)\b/.test(text))
      results.push(...this.interchanges.filter(matches))
    results.push(...this.gantries.filter(matches), ...this.streets.filter(matches))
    return results
  }
}
