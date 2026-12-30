import { gunzipSync } from 'node:zlib'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { Expressways } from './src/expressways'
import { Game } from './src/game'
import { Traffic } from './src/traffic'
import { placeGantries } from './src/erp'
import { cruiseControl, joinRoad, takeExit } from './src/road-level'
import { RoadDirectory, roadLink, safeStreet } from './src/road-directory'
const read = (name: string) => JSON.parse(gunzipSync(readFileSync('public/map/' + name + '.bin')).toString())
const express = new Expressways(read('expressways'))
const traffic = new Traffic(read('life'))
const directory = new RoadDirectory(traffic.data, express, placeGantries(traffic, express))
const chunks = new Set(read('overview').chunks)
const total = (q: number[]) => q.reduce((a, b) => a + b, 0)
assert.equal(express.roads.length, 20)
assert.equal(directory.main.length, 10)
assert.equal(directory.directions.length, 20)
assert.equal(directory.crossings.length, 87)
assert.equal(new Set(directory.crossings.map((t) => t.name)).size, 44)
for (const road of express.roads) {
  const pin = directory.find(road.code + ' ' + road.to)
  assert.equal(pin?.route, road.id)
  assert(Math.abs(pin!.yaw! - road.point(pin!.metres!).yaw) < 0.01)
}
assert.equal(directory.interchanges.length, 210)
// Every published route must open on the correct carriageway. Duplicate
// numbers and starts on connecting ramps are the awkward cases.
const player = new Game()
player.onDeck = false
player.express = express
player.d = 2
const exported = new Set<string>()
for (const entry of [
  ...directory.main,
  ...directory.directions,
  ...directory.interchanges,
  ...directory.crossings,
  ...directory.elevated,
  ...directory.footbridges,
  ...directory.gantries,
  ...directory.streets,
]) {
  const url = new URL(roadLink('https://game.invalid/sg?trial=1&at=1,2&watch=full#token', entry)!)
  assert(url.pathname === '/sg' && !url.hash)
  assert(!url.searchParams.has('trial') && !url.searchParams.has('at') && !url.searchParams.has('watch'))
  assert(!exported.has(url.href))
  exported.add(url.href)
  const pin = directory.find(url.searchParams.get('road')!)!
  assert.strictEqual(pin, entry, entry.name)
  assert.equal(url.searchParams.has('exit'), pin.ramp !== undefined)
  assert.equal(url.searchParams.has('cruise'), pin.route !== undefined)
  if (pin.route === undefined) continue
  ;[player.x, player.z] = pin.landing!
  player.yaw = pin.yaw!
  assert(joinRoad(player, pin.route, pin.metres), url.href)
  cruiseControl(player)
  assert(player.cruise)
  if (pin.ramp !== undefined) {
    takeExit(player)
    assert.equal(player.turnOff?.road.id, pin.ramp, url.href)
    assert.equal('https://www.openstreetmap.org/node/' + player.turnOff?.node, pin.source)
  }
}
console.log(exported.size, 'route links, including all 210 ramps')
for (const q of [
  'TPE Exit 2 Upper Changi Rd East SLE',
  'TPE Exit 2 Tampines Ave 7 SLE',
  'TPE Exit 2 Loyang PIE',
  'TPE Punggol Road SLE',
]) {
  assert(directory.find(q)?.ramp !== undefined, q)
  assert.equal(directory.search(q)[0], directory.find(q))
}
assert.equal(directory.streets.length, 3917)
assert.equal(directory.elevated.length, 143)
assert.equal(new Set(express.elevated.map((r) => r.name)).size, 73)
assert.equal(new Set(express.elevated.map((r) => r.data.crossing).filter(Boolean)).size, 52)
for (const p of directory.elevated) {
  const r = express.all[p.route!]
  const spot = express.nearest(p.x, p.z, 5, (t) => t === r)
  assert(spot && spot.road.arterial && Math.abs(spot.at - p.metres!) < 0.03, p.name)
  assert.equal(r.segment.length, r.data.divider.length)
  assert(r.data.ways!.includes(r.data.source))
}
const trips = express.roads.flatMap((r) => r.data.buses)
assert.equal(trips.length, 488)
assert.equal(new Set(trips.map((b) => b[2])).size, 142)
assert.equal(new Set(trips.map((b) => b[4])).size, 227)
const counts = new Set<number>()
let bridges = 0,
  tunnels = 0,
  points = 0,
  numbered = 0
for (const r of express.roads) {
  assert.equal(r.segment.length, r.distance.length - 1)
  assert.equal(r.data.divider.length, r.segment.length)
  assert.equal(r.line.length, r.distance.length * 2)
  assert.equal(r.length, r.sections.at(-1)!.end)
  assert(r.length > 5000)
  for (const [first, last, service, to, relation] of r.data.buses) {
    assert(first >= 0 && first < last && last < r.distance.length)
    assert(service && to && relation > 0)
  }
  for (const s of r.sections) {
    assert(s.start < s.end)
    if (s.grade > 0) bridges += s.end - s.start
    if (s.grade < 0) tunnels += s.end - s.start
  }
  for (const e of r.exits) {
    assert(!counts.has(e.node))
    assert(e.choice, 'unconnected exit sign ' + r.code + ' ' + e.ref)
    assert.notEqual(e.node, 5726594740)
    counts.add(e.node)
    if (e.ref) numbered++
  }
  for (let at = 0; at < r.length; at += 11) {
    const pos = r.point(at)
    const view = express.nearest(pos.x, pos.z, 0.2, (road) => road === r)
    assert(view && Math.abs(view.at - at) < 0.001)
    assert(Math.abs(view.lateral) < 0.001)
    assert(r.width(at) > 3)
    points++
  }
  if (r.next) {
    const end = r.point(r.length),
      begin = r.next.point(0)
    assert.deepEqual([end.x, end.z], [begin.x, begin.z])
    assert.equal(r.next.prev, r)
  }
}
assert.equal(numbered, 207)
const towardsSeletar = express.roads.find((r) => r.code === 'CTE' && r.to === 'Seletar')!
assert.deepEqual(
  towardsSeletar.exits.slice(1, 3).map((e) => e.ref),
  ['2', '7A'],
)
assert(
  express.roads
    .find((r) => r.code === 'CTE' && r.to === 'AYE')!
    .exits.some((e) => e.ref === '6' && e.towards.includes('Bukit Timah Road')),
)
for (const pin of [
  ...directory.main,
  ...directory.directions,
  ...directory.crossings,
  ...directory.elevated,
  ...directory.interchanges,
  ...directory.streets,
]) {
  const [x, z] = pin.landing!
  assert(chunks.has(Math.floor(x / 2048) + '_' + Math.floor(z / 2048)), pin.name)
  assert(Number.isFinite(pin.yaw))
}
for (const [q, name] of [
  ['KPE', 'Kallang-Paya Lebar'],
  ['pan island expwy', 'Pan-Island Expressway'],
  ['CTE 2', 'Havelock Road'],
  ['MCE Exit 1', 'MCE Exit 1'],
  ['Benjamin Sheares Bridge', 'ECP · Benjamin Sheares Bridge'],
  ['CTE Chin Swee Tunnel', 'Chin Swee Tunnel'],
  ['PIE Tuas', '(Tuas)'],
  ['PIE Changi', '(Changi)'],
  ['CTE Exit 2 Seletar', 'Merchant Road'],
  ['PIE 12 Tuas', 'Kallang'],
  ['KPE Tunnel', 'KPE Tunnel'],
  ['Airport Blvd', 'Airport Boulevard'],
  ['Merdeka Bridge', 'Nicoll Highway'],
  ['Esplanade Bridge South', 'Esplanade Drive (South)'],
  ['Woodsville Tunnel', 'Woodsville Tunnel'],
  ['Fort Canning Tunnel', 'Fort Canning Link'],
  ['West Coast Hwy East', 'West Coast Highway (East)'],
  ['West Coast Viaduct', 'West Coast Highway'],
  ['Bartley Viaduct West', 'Bartley Viaduct (West)'],
  ['East Coast Pkwy', 'East Coast Parkway'],
  ['Orchard Rd', 'Orchard Road'],
  ['Bt Timah Rd', 'Bukit Timah Road'],
  ['West Coast Hwy', 'West Coast Highway'],
  ['Nicoll Hwy', 'Nicoll Highway'],
  ['Upp Thomson Rd', 'Upper Thomson Road'],
  ['Victoria St', 'Victoria Street'],
]) {
  const pin = directory.find(q)
  assert(pin?.name.includes(name), q)
  assert.equal(pin, directory.search(q)[0])
}
// A tap should land on the chosen segment, not at the directory's default
// point half a district away. Only a visible upper carriageway can win a tie.
let streetCount = 0,
  decks = 0
for (const row of directory.streets) {
  if (!safeStreet(row.name)) continue
  const point = directory.pick(row.x, row.z, 0.9, 54, true)
  assert(point?.landing, row.name)
  if (point.route !== undefined) {
    const r = express.all[point.route]
    assert(
      r.span(point.metres!).grade >= 0 &&
        Math.hypot(row.x - point.x, row.z - point.z) < Math.max(r.width(point.metres!), 3),
      row.name,
    )
    decks++
    continue
  }
  assert.equal(point.name, row.name)
  assert(Math.hypot(row.x - point.x, row.z - point.z) < 0.05, row.name)
  streetCount++
}
const tapped = directory.pick(-2115, -1900, 0.9, 54)
assert(tapped?.name === 'Orchard Road' && tapped.yaw! > 2)
assert(Math.hypot(tapped.x + 2115, tapped.z + 1900) < 4 && tapped.x !== directory.find('Orchard Road')!.x)
for (const q of ['Victoria Street', 'Orchard Road']) {
  const p = directory.find(q)!
  assert.equal(directory.pick(p.x, p.z, 0.13, 8, true)?.name, q)
  assert.equal(directory.pick(p.x, p.z, 0.13, 8, false), undefined)
}
assert.equal(directory.pick(-27000, 14000, 0.72, 44, true), undefined)
assert(streetCount > 3800 && decks > 0)
console.log(streetCount, 'street taps and', decks, 'at overlapping decks')
const km = (n: number) => (n / 1000).toFixed(2)
console.log(
  'Mainlines',
  km(total(express.roads.map((r) => r.length))),
  'directional km including',
  km(bridges),
  'on bridges and',
  km(tunnels),
  'in tunnels',
)
console.log(
  points,
  'alignment samples,',
  counts.size,
  'junctions,',
  numbered,
  'numbered and',
  directory.streets.length,
  'surface road names',
)
