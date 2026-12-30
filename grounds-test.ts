import assert from 'node:assert/strict'
import { readFileSync, statSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import * as T from 'three'
import { Game, canTake, type Item } from './src/game'
import { specs, model, smallModel } from './src/props'
import { outside, parkingSouvenir } from './src/playground'
import { fillFraction } from './src/estate'
import { surfaces } from './src/contact'
import { fixture, addFixtures, groundsPaint, type Grounds } from './src/grounds'
import { Art } from './src/art'
import { passengerCar } from './src/fleet'
import { mood } from './src/durian'
import { label } from './src/guide'
import { sets } from './src/sets'
import streets from './src/street-files.json'
import grounds from './src/grounds.json'
import { Pavements } from './src/pavements'

const read = (k: string) => JSON.parse(gunzipSync(readFileSync('public/map/' + k + '.bin')).toString())
const codes = new Set<string>(),
  ids = new Set<string>()
const totals = Array(87).fill(0),
  paths = Array(6).fill(0)
let sport = 0,
  hoops = 0,
  goals = 0,
  trees = 0,
  parked = 0,
  people = 0,
  bytes = 0,
  augmented = 0,
  hdb = 0,
  ura = 0
const courts: number[][] = []
const targets: Item[] = []
for (const key of grounds) {
  assert(streets.includes(key))
  const file = 'public/map/grounds/' + key + '.bin'
  bytes += statSync(file).size
  assert(statSync(file).size <= 180000)
  const t: Grounds = read('grounds/' + key)
  const [a, b] = key.split('_').map((s) => +s * 2048)
  for (const [x, z, k, h, l, w] of t.m ?? []) {
    assert(k >= 0 && k <= 9 && l > 0 && w > 0 && Math.abs(h) <= 3142)
    if (k <= 7) sport++
    if (k === 0 || k === 3) courts.push([a + 0.1 * x, b + 0.1 * z, k, h * 0.001, l * 0.1, w * 0.1])
  }
  for (const [k, w, ...line] of t.w ?? []) {
    assert(k >= 0 && k <= 5 && w > 0 && line.length >= 4 && line.length % 2 === 0)
    paths[k]++
  }
  for (const [k, ...rings] of t.p ?? []) {
    assert(k >= 1 && k <= 6 && rings.length)
    assert(rings.every((r) => r.length >= 6 && r.length % 2 === 0))
  }
  for (const [x, z, h, l, w, k] of t.l ?? []) {
    assert(Math.abs(h) <= 3142 && l >= 20 && w >= 8 && x >= 0 && x <= 20480 && z >= 0 && z <= 20480)
    if (k === 0) ura++
    else hdb++
  }
  for (const [x, z, u, v, style] of t.r ?? []) {
    const run = Math.hypot(x - u, z - v) * 0.1
    assert(run > 5.8 && run < 21.5 && style >= 0 && style < 6)
  }
  addFixtures(key, t, (x, z, make) => {
    const [it] = make()
    assert(!ids.has(it.id), it.id)
    ids.add(it.id)
    if (it.motion) {
      people++
      return
    }
    assert(it.x === x && it.z === z && Number.isFinite(it.yaw))
    if (it.crown) {
      trees++
      assert(it.s >= 4 && it.crown[0] > 1)
      return
    }
    totals[it.k]++
    if (passengerCar(it.k)) parked++
    if (it.k === 75 || it.k === 84) targets.push(it)
    if (it.k !== 76) return
    assert(it.stop && /^[A-Z\d]+$/.test(it.stop))
    assert(label(it).includes(it.stop))
    assert(!codes.has(it.stop))
    codes.add(it.stop)
  })
  // Assemble every cell of the flat paint, including narrow or curved
  // perimeter paths. No baked mesh may contain a non-finite coordinate.
  if (process.argv.includes('--all') || (augmented < 4 && t.m?.length)) {
    augmented++
    const a = new Art()
    groundsPaint(
      key,
      t,
      (_x, _z, bake) => bake(a),
      (_line, bake) => bake(a),
      () => {},
    )
    assert(a.p.every(Number.isFinite) && a.i.every((i) => i >= 0 && i * 3 < a.p.length))
  }
}
for (const t of targets) {
  const sport = t.k === 75 ? 0 : 3
  let best = Infinity,
    facing = 0
  for (const [x, z, k, h, l] of courts) {
    if (k !== sport) continue
    const dx = x - t.x,
      dz = z - t.z,
      c = Math.cos(h),
      s = Math.sin(h)
    const off =
      Math.abs(Math.abs(dx * c - dz * s) - (l * 0.5 - (sport ? 0.47 : 0.61))) + Math.abs(dx * s + dz * c)
    if (off < best) {
      best = off
      facing = (Math.sin(t.yaw) * dx + Math.cos(t.yaw) * dz) / Math.hypot(dx, dz)
    }
  }
  assert(best < 0.22 && facing > 0.99, t.id + ' faces away from the playing area')
  if (t.k === 75) hoops++
  else goals++
}
console.log('Estate inventory', {
  tiles: grounds.length,
  bytes,
  codes: codes.size,
  sport,
  hoops,
  goals,
  hdb,
  ura,
  trees,
  parked,
  people,
  paths,
  augmented,
})
assert(bytes < 6e6 && codes.size === 2054 && sport === 2003 && hoops === 951 && goals === 269)
assert(ura === 20114 && hdb === 102416 && parked === 32256 && trees === 129476 && people === 12705)
assert(paths[3] === read('housing').reduce((n: number, h: number[]) => n + (h[11] ? 2 : 1), 0))

const pavement = new Pavements()
const kk = grounds.find((k) => read('grounds/' + k).g?.some((v: number[]) => v[2] === 76))!
const data: Grounds = read('grounds/' + kk)
const [u, v] = data.g!.find((t) => t[2] === 76)!
const [a, b] = kk.split('_').map((x) => +x * 2048)
const local = () => pavement.around(a + u * 0.1, b + v * 0.1, 0.85).map((t) => t.id)
const add = () => pavement.add(kk, { bollard: [], rail: [], foot: [], grounds: data })
add()
const inventory = local()
assert(inventory.some((s) => s.startsWith('yard/76/')))
pavement.remove(kk)
assert(!local().length)
add()
assert.deepEqual(inventory, local())

const g = new Game()
g.onDeck = false
for (const k of [32, ...outside.map((_, i) => 70 + i)]) {
  assert(totals[k] > 0)
  if (k >= 70) assert(fillFraction(k) < 1 && fillFraction(k) > 0)
  for (const geo of [model(k), smallModel(k)]) {
    geo.computeBoundingBox()
    const size = geo.boundingBox!.getSize(new T.Vector3())
    assert(Math.max(...size.toArray()) > 0.76 && Math.max(...size.toArray()) < 1.09)
    assert(Math.abs(geo.boundingBox!.min.y) < 0.05)
    assert(geo.attributes.position.count === geo.attributes.color.count)
    assert(geo.index!.count / 3 < 1500)
  }
  const item = fixture(700, 820, [0, 0, k, -30, k === 76 ? 'BE24' : undefined])
  g.d = item.s * 4 - 0.0005
  assert(!canTake(g.d, item.s))
  g.take(item)
  assert(!g.taken.has(item.id))
  g.d = item.s * 4
  g.take(item)
  assert(g.taken.has(item.id))
}
for (const key of ['After school', 'Down at the park', 'One more turn']) {
  const set = sets.find((r) => r.title === key)!
  assert(set.items.every((v) => g.book.has(v)))
}
assert(g.sets.count >= 3)
const one = parkingSouvenir('A45'),
  two = parkingSouvenir('BE24')
assert.notDeepEqual(one.attributes.position.array, two.attributes.position.array)
one.dispose()
two.dispose()

const obstacle = (k: number, d: number, h = 0) => {
  const a = new Game()
  a.d = d
  a.onDeck = false
  const t = fixture(7000, -1500, [0, 0, k, h])
  a.items = [t]
  a.x = t.x
  a.z = t.z
  a.yaw = -t.yaw
  return { a, t }
}
for (const k of [75, 81, 84, 85, 86]) {
  const { t } = obstacle(k, 0.85, 652)
  const query = (x: number, z: number, d: number) => {
    const c = Math.cos(t.yaw),
      s = Math.sin(t.yaw)
    return surfaces(t, t.x + x * c + z * s, t.z - x * s + z * c, d).filter(
      (hit) => hit.distance < 0 && (hit.bottom ?? 0) < d && hit.top > 0.2,
    )
  }
  if (k === 75) {
    assert(!query(0, 0.55, 0.7).length)
    assert(query(0, 0.55, 3.15).length)
    assert(query(0, -0.6, 0.7).length)
  }
  if (k === 81) {
    assert(!query(0, 0, 2).length)
    assert(query(0, 0, 2.25).length)
    assert(query(1.32, -1.32, 0.6).length)
  }
  if (k === 84) {
    assert(query(0, -0.66, 0.6).length)
    assert(!query(0, 0.65, 0.6).length)
    assert(query(0, 0.65, 2.58).length)
  }
  if (k === 85) assert(query(0, 0, 0.6).length)
  if (k === 86) {
    assert(!query(0, 0, 0.6).length)
    assert(query(0, 0, 1).length)
  }
}
for (const hz of [20, 30, 60, 90, 120]) {
  for (const [k, d, through] of [
    [81, 0.85, true],
    [81, 2.4, false],
    [84, 0.77, false],
    [85, 0.61, false],
    [86, 0.61, true],
    [86, 1, false],
  ] as const) {
    const { a, t } = obstacle(k, d, 713)
    const c = Math.cos(t.yaw),
      s = Math.sin(t.yaw)
    a.x += s * 3.2
    a.z += c * 3.2
    for (let j = 0; j < hz * 5; j++) a.step(1 / hz, 0, 1)
    const delta = (a.x - t.x) * s + (a.z - t.z) * c
    assert(through ? delta < -1.8 : delta > 0, 'k' + k + ' ' + hz + ' ' + d + ' ' + delta)
  }
  for (const h of [-2141, 0, 785, 3016])
    for (const boost of [false, true]) {
      const { a, t } = obstacle(72, 0.6, h)
      const c = Math.cos(t.yaw),
        s = Math.sin(t.yaw)
      a.x += -c * 2.75 + s * 0.056
      a.z += s * 2.75 + c * 0.056
      a.yaw += Math.PI * 0.5
      let up = 0,
        top = 0,
        laughed = false
      for (let j = 0; j < hz * 4.25; j++) {
        const old = a.roof
        a.step(1 / hz, 0, 1, boost)
        assert(Math.abs(old - a.roof) < 0.26, 'steep discontinuity on slide')
        up = Math.max(up, a.roof)
        top = Math.max(top, Math.hypot(a.vx, a.vz))
        if (mood(a, a.elapsed) === 'laugh') laughed = true
      }
      assert(Math.abs(up - 1.225) < 0.005 && a.roof === 0)
      assert(laughed && top > 3.24 && a.slide.thrill > 0)
      assert((a.x - t.x) * c - (a.z - t.z) * s > 2.6)
      assert(!a.taken.has(t.id) && !a.lastImpact)
      a.slide.clear()
      assert(!a.slide.supported && !a.slide.riding)
    }
}
console.log(
  'Collection thresholds, oncoming hoops, bar clearance, sloping net, six court rolls and eight slide runs per rate passed',
)
