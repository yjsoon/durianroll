import { gunzipSync } from 'node:zlib'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { Expressways } from './src/expressways'
import { RoadDirectory } from './src/road-directory'
const read = (name: string) => JSON.parse(gunzipSync(readFileSync('public/map/' + name + '.bin')).toString())
const express = new Expressways(read('expressways'))
const directory = new RoadDirectory(read('life'), express)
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
assert.equal(directory.interchanges.length, 211)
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
assert.equal(numbered, 208)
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
