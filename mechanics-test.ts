/** Run the two complete routes without rendering. Inspect every street step,
 * including the gap below elevated objects. Flag persistent penetrations,
 * jumps, missing pickups, size violations or a collection that stalls play. */
import assert from 'node:assert/strict'
import { Matrix4, Vector3 } from 'three'
import { makeProp } from './src/items'
import { Bending } from './src/bend'
import { Game, marketSites, ring, canTake, type Chunk, type Item } from './src/game'
import { cityItems } from './src/districts'
import { Traffic } from './src/traffic'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { Driver } from './src/drive'
import { aisle } from './src/market'
import { inventory, readRoll, saves } from './src/saves'
import { SizeRally } from './src/size-rally'
import { Directions, expired } from './src/directions'
import { turns } from './src/drive'
import { islandGain, landingRadius, span } from './src/islands'
import { box, polygon, surfaces, yields, pressedHeight, type Contact } from './src/contact'
import { cbd, cbdWings, cbdTower } from './src/cbd'
import { overpasses } from './src/wayfinding'
import { Corners } from './src/corners'
const read = (key: string) => JSON.parse(gunzipSync(readFileSync('public/map/' + key + '.bin')).toString())
const data = read('overview'),
  sky = read('sky').sky
const keys = ['-2_0', '-2_-1', '-1_0', '-1_-1', '0_0', '0_-1']
const chunks: Chunk[] = keys.map(read)
const roads = keys.map((k) => read('streets/' + k))
const traffic = read('life')
function setup() {
  const g = new Game()
  g.configure(data, sky, [...marketSites(), ...cityItems()])
  const junctions = read('junctions')
  g.pavements.loadHeads(junctions.poles)
  g.loadOpenings(read('passages'))
  for (const c of chunks) {
    g.passages.add(c.r)
    for (const [, , name, p, i] of c.b) {
      g.footprints.set(i, ring(p))
      if (name) g.names.set(i, name)
    }
  }
  for (let i = 0; i < keys.length; i++) g.pavements.add(keys[i], roads[i])
  g.corners = new Corners(read('corners'), junctions.corners)
  g.traffic = new Traffic(traffic)
  return g
}
function audit(g: Game) {
  const { x, z, visual: d, roof } = g
  const r = d * 0.49
  function checkSurface(t: Item, h: Contact) {
    const top = yields(t, d) ? pressedHeight(d, h.top) : h.top
    if (top <= roof + 0.04 || (h.bottom ?? 0) > roof + d) return
    const rise = Math.min(r, top - roof, roof + d - (h.bottom ?? 0))
    const depth = Math.sqrt(rise * (2 * r - rise)) - h.distance
    // Leave room for one frame of growth, wall separation and rounded kerbs.
    if (depth > d * 0.027 + 0.04)
      assert.fail(
        t.name +
          ' ' +
          t.id +
          ' embedded ' +
          depth.toFixed(2) +
          ' m at ' +
          g.elapsed.toFixed(2) +
          ' s, diameter ' +
          d.toFixed(2) +
          ' m',
      )
  }
  const check = (t: Item) => {
    if (t.k === -4 || g.taken.has(t.id) || t.table || (t.motion && t.motion.fade < 0.3)) return
    if (t.k >= 0 && g.eligible(t)) return
    if (Math.hypot(x - t.x, z - t.z) > t.r * 1.63 + d * 0.64 + 1) return
    for (const h of surfaces(t, x, z, d + roof)) checkSurface(t, h)
  }
  if (d < 150) for (const t of g.items) if (!!t.indoor === g.indoors) check(t)
  if (g.indoors) return
  for (const t of g.special) check(t)
  for (const t of overpasses) check(t)
  for (const it of g.mrt!.near(x, z, d * 0.8 + 90)) if (it.active) check(it)
  g.nearby(x, z, d * 0.8 + 240, (i) => {
    if (g.taken.buildings[i]) return
    const [px, pz, w, b, top, l, depth] = g.sky[i]
    if (Math.abs(x - px) > Math.max(w, b) + d * 0.5 || Math.abs(z - pz) > Math.max(w, b) + d * 0.5) return
    const it = g.building(i)
    if (Math.hypot(x - px, z - pz) > it.r + d * 0.5) return
    const tower = cbd.get(i)
    const body =
      it.points && (d <= 58 || tower)
        ? polygon(x, z, it.points, tower?.podiumHeight || top)
        : box(x, z, px, pz, it.yaw, l || w, depth || b, top)
    checkSurface(it, body)
    if (tower?.podiumHeight) {
      checkSurface(it, polygon(x, z, cbdTower(i)!, top))
      for (const wing of cbdWings(i) ?? []) checkSurface(it, polygon(x, z, wing.points, wing.height))
    }
  })
}

function fullRoll(quick: boolean) {
  const g = setup(),
    driver = new Driver(g, true, quick)
  g.countdown = quick
  if (!quick) g.rallyClock = new SizeRally(g.d)
  let oldx = Infinity,
    oldz = Infinity,
    prevD = 0,
    ticks = 0,
    crossing = 0,
    carry = 0,
    cityCars = 0,
    atMBS = 0,
    plane = 0
  const items = new Set<string>()
  g.pickup = (t) => {
    assert(!items.has(t.id), 'duplicate ' + t.id)
    assert(canTake(g.d, t.s), t.name + ' cannot be picked at ' + g.d)
    assert.notEqual(t.k, -4)
    items.add(t.id)
    if (t.id === 'LMarina Bay Sands') atMBS = g.elapsed
    if (t.k === -8) {
      carry++
      if (!atMBS) cityCars++
    }
    if (t.k === -9) plane++
    if (t.k === -3) {
      crossing++
      assert(Math.hypot(g.x - t.x, g.z - t.z) <= landingRadius(t, g.visual))
      if (t.idx === 0) assert.equal(crossing, 22)
    }
  }
  for (let n = 1; n < 60 * (quick ? 265 : 485) && !driver.done && !g.result; n++) {
    if (
      !g.sea &&
      (Math.hypot(g.x - oldx, g.z - oldz) > Math.max(5, g.visual * 0.61) ||
        Math.abs(g.visual - prevD) > g.d * 0.14)
    ) {
      oldx = g.x
      oldz = g.z
      prevD = g.visual
      g.refresh(chunks)
    }
    const { x, z, roof } = g
    driver.tick(1 / 60)
    if (g.sea) continue
    assert(Math.hypot(g.x - x, g.z - z) < g.visual * 0.69, 'teleport at ' + g.elapsed)
    assert(Math.abs(roof - g.roof) < g.visual * 0.24, 'abrupt roof change at ' + g.elapsed)
    audit(g)
    ticks++
  }
  assert(driver.done && g.won && !driver.stuck && !g.showcase)
  assert.equal(g.result, 'Win liao lor!')
  assert.equal(g.count, items.size)
  assert.equal(g.collectedIslands, 22)
  assert(carry > 0 && plane > 0)
  assert(cityCars > 0, 'expected a visible MRT pickup before Marina Bay Sands')
  assert(atMBS > 0 && atMBS < g.elapsed - 55)
  if (quick) assert(g.elapsed <= 240)
  else {
    assert(g.elapsed > 360)
    assert.equal(g.rallyClock?.hits, 8, 'the full Free Play route must beat each size timer')
  }
  console.log(
    quick ? 'Countdown' : 'Free Play',
    ticks,
    'street steps checked,',
    carry,
    'MRT cars,',
    plane,
    'jets, MBS',
    atMBS.toFixed(1),
    's, mainland',
    g.elapsed.toFixed(1),
    's',
  )
  return g
}
// A lamp bends away from the collision and returns to its own footprint.
// Crossing its centre should never make the direction flip. The idle
// matrix is also the instance restored when a camera obstruction clears.
{
  const spring = new Bending(),
    g = new Game(),
    pole = makeProp('lamp', 20, 4, 5)
  const rest = new Matrix4().makeScale(8, 8, 8).setPosition(4, 0.04, 5)
  const press = (x: number, dt: number) => {
    g.elapsed += dt
    Object.assign(g, { x, z: 5 })
    spring.begin(g)
    const v = spring.press(pole)
    const matrix = v ? spring.transform(rest, v, pole) : rest
    spring.end()
    assert(new Vector3().setFromMatrixPosition(matrix).distanceTo(new Vector3(4, 0.04, 5)) < 0.001)
    return new Vector3(0, 1, 0).applyMatrix4(matrix)
  }
  assert.equal(press(3, 0).y, 8.04)
  g.d = 11
  assert(!g.eligible(pole))
  const bent = press(1, 0.1)
  assert(bent.x > 7 && bent.y < 2)
  assert(bent.distanceTo(press(6, 0.1)) < 0.001)
  assert(press(15, 0.05).y > bent.y)
  assert.equal(press(18, 0.51).y, 8.04)
  assert(!g.taken.has(pole.id))
}
// An optional detour should be a different direction and worth rolling to.
{
  const g = new Game(),
    route = new Directions()
  Object.assign(g, { onDeck: false, x: 0, z: 0, d: 8 })
  const main = { name: 'Road', x: 0, z: -25 }
  g.items = [
    makeProp('straight', 1, 0, -12, 0, 2),
    makeProp('straight2', 1, 1, -13, 0, 2),
    makeProp('alone', 1, -11, 0, 0, 2),
    makeProp('pair', 1, 14, 0, 0, 2),
    makeProp('pair2', 1, 15, 0, 0, 1.8),
    makeProp('large', 1, -11.5, 0, 0, 2.01),
    // A void deck is still listed, but its walls now keep this durian out.
    makeProp('vd7/1', 1, 0, 14, 0, 2),
    makeProp('vd7/2', 1, 0, 15, 0, 2),
    { ...makeProp('high', 1, -11.5, 0, 0, 2), lift: 12 },
  ]
  assert.equal(route.alternative(g, main)?.id, 'pair')
  assert(!route.goal && !route.next && !g.taken.size)
  g.taken.add('pair')
  g.elapsed += 1
  assert(!route.alternative(g, main))
  g.special = [{ ...makeProp('site', 1, -24, 0, 0, 2), k: -2, name: 'Landmark' }]
  g.elapsed += 1
  assert.equal(route.alternative(g, main)?.name, 'Landmark')
  assert(!route.alternative(g, g.special[0]))
  route.reset()
  assert.equal(route.alternative(g, main)?.id, 'site')
  g.outing = true
  assert(!route.alternative(g, main))
}
// Don't suggest a tree in a courtyard whose blocks this durian can't enter.
{
  const g = new Game(), route = new Directions()
  Object.assign(g, { onDeck: false, x: 0, z: 0, d: 20 })
  const main = { name: 'Road', x: 0, z: -60 }
  type Block = [x: number, z: number, width: number, depth: number, height: number]
  const yard: Block[] = [[60, -25, 60, 10, 40], [85, 0, 10, 60, 40], [60, 25, 60, 10, 40]]
  const gate: Block[] = [[35, -14, 10, 10, 40], [35, 14, 10, 10, 40]]
  g.items = [makeProp('tree', 1, 60, 0, 0, 3), makeProp('tree2', 1, 61, 0, 0, 2)]
  const offer = (...blocks: Block[]) => {
    g.configure({ land: [], islands: [] } as any, blocks as any, [])
    g.elapsed++
    route.reset()
    return route.alternative(g, main)?.id
  }
  assert.equal(offer(...yard), 'tree', 'a yard open on one side')
  assert.equal(offer(...yard, [35, 0, 10, 60, 40]), undefined, 'an enclosed yard')
  assert.equal(offer(...yard, [35, 0, 10, 60, 8]), 'tree', 'a low wing it can roll over')
  g.x = 58, g.z = -12
  g.items.push(makeProp('near', 1, 60, 12, 0, 3), makeProp('near2', 1, 61, 12, 0, 2))
  g.d = 14
  assert.equal(offer(...yard, [35, 0, 10, 60, 40]), 'near', 'a durian already in the yard')
  g.items.length = 2
  // The 18 m gate admits a 14 m durian, until it grows.
  g.x = g.z = 0
  assert.equal(offer(...yard, ...gate), 'tree')
  g.d = 20
  g.elapsed++
  assert.equal(route.alternative(g, main), undefined, 'it has outgrown the gate')
  g.items.push(makeProp('far', 1, -80, 0, 0, 3), makeProp('far2', 1, -81, 0, 0, 2))
  assert.equal(offer(...yard, ...gate), 'far', 'the next best group')
}
// Street contacts stop at 150 m, even before the next list refresh.
{
  const g = new Game(), route = new Directions()
  Object.assign(g, { onDeck: false, x: 0, z: 0, d: 149 })
  g.items = [makeProp('oak', 17, 250, 0, 0, 12), makeProp('palm', 18, 255, 0, 0, 11)]
  assert.equal(route.alternative(g)?.id, 'oak')
  g.d = 150
  assert(!route.alternative(g))
  g.elapsed++
  assert(!route.alternative(g))
  // Heritage trees and linkway roofs can still be collected at this size.
  assert(!expired(g, makeProp('ht-2007-163', 62, 60, 0, 0, 22)))
  g.d = 230
  assert(!expired(g, makeProp('city-gaps/0_0/1.1/0', 38, 330, 0, 0)))
  // Other props leave earlier. A bench loads within 70 m, so a list built
  // 75 m away says nothing about it, even once the durian has rolled closer.
  const bench = makeProp('bench', 40, 75, 0, 0, 1.83)
  Object.assign(g, { d: 80, x: 0 })
  g.refresh([])
  g.x = 36
  assert(!expired(g, bench))
  g.x = 70
  g.refresh([])
  assert(expired(g, bench))
  g.items = [{ ...bench }]
  assert(!expired(g, bench))
}
// A missed turn can be recovered without warping or steering the player.
// Follow a detour onto the route near the stop, then back to open play.
{
  const g = setup(),
    route = new Directions()
  g.countdown = true
  assert.deepEqual(route.read(g), { name: 'Market exit', ...aisle(49.48, 0) })
  Object.assign(g, { onDeck: false, x: -2594, z: 30, d: 5, elapsed: 18 })
  assert.equal(route.read(g)?.name, 'Seng Poh Rd')
  g.elapsed += 5
  assert(!route.read(g), 'no progress should suspend the arrow')
  Object.assign(g, { x: -2631, z: -108, d: 25, elapsed: 54 })
  assert.equal(route.read(g)?.x, turns[11].x)
  g.freePlay()
  assert(!route.read(g) && !route.goal && !route.next)
  Object.assign(g, { x: 490, z: 141, d: 1360, countdown: true })
  assert.equal(route.read(g)?.name, 'Marina Bay Sands')
  assert.equal(g.x, 490)
  assert.equal(g.d, 1360)
  assert.equal(g.count, 0)
  assert(!g.taken.size)
  Object.assign(g, { sea: true, d: 1600 })
  assert(!route.read(g))
  const id = route.strait(g)
  const tip = g.islands.find((t) => t.id === id)!
  assert(g.eligible(tip))
  for (const t of g.islands)
    if (g.eligible(t)) assert(Math.hypot(t.x - g.x, t.z - g.z) >= Math.hypot(tip.x - g.x, tip.z - g.z))
  Object.assign(g, { x: -7712, z: 7701 })
  assert.equal(route.strait(g), id, 'hold the chosen island between pickups')
  g.taken.add(tip.id)
  assert.notEqual(route.strait(g), id)
  assert.equal(route.strait(g), 'i40')
}
const g = setup()
g.sea = true
g.d = 210000
assert(!g.eligible(g.islands.find((t) => !t.idx)!), 'mainland requires all other islands')
assert.equal(
  span([
    [3, 4],
    [1, 2],
    [0, 0],
    [3, 0],
    [3, 4],
  ]),
  5,
)
let d = 1600
for (const t of g.islands) {
  const size = t.s * 4
  if (t.idx === 1) assert.equal(size, 51176)
  if (t.idx === 2) assert.equal(size, 38560)
  if (t.idx === 0) assert.equal(size, 203024)
  g.d = size - 0.01
  Object.assign(g, { x: t.x, z: t.z })
  g.contact(t)
  g.take({ ...t, s: 0 })
  assert(!g.taken.has(t.id), 'too soon for ' + t.name)
  // The gate must be reachable with only previously earned island growth.
  assert(d >= size, t.name + ' requires ' + size + ' from ' + d)
  g.d = size
  assert(g.eligible(t))
  g.x += landingRadius(t, g.visual) + 0.01
  g.contact(t)
  assert(!g.taken.has(t.id))
  g.x = t.x
  g.contact(t)
  assert(g.taken.has(t.id))
  if (t.idx !== 0) d += islandGain(t.area)
}
assert(g.won)
const fast = fullRoll(true)
const slow = fullRoll(false)
assert(slow.elapsed > fast.elapsed + 120)
// Round-trip a large inventory, including ambiguous bus and building IDs.
fast.taken.add('bus10141')
const inv = inventory(fast)
assert(inv.bits.length > 10000 && inv.bits.length < 22000)
const roll = { x: 0, z: 0, d: 1600, sea: true, yaw: 0, elapsed: 190, count: fast.count }
saves.setItem('packed', JSON.stringify({ ...roll, version: 4, ...inv }))
const loaded = readRoll('packed', fast)!
assert.deepEqual(new Set(loaded.taken), new Set(fast.taken))
const first = fast.islands[0]
saves.setItem('legacy', JSON.stringify({ ...roll, version: 3, taken: ['LMarina Bay Sands', first.id] }))
const old = readRoll('legacy', fast)!
assert.equal(old.d, 1600 + islandGain(first.area))
assert(!old.countdown)
assert(!old.rallyClock)
// A mid-leg save must resume with the same fraction, even when switching pace.
const rallyClock = new SizeRally(4)
rallyClock.step(10, 6, false, 10)
saves.setItem('rally', JSON.stringify({ ...roll, sea: false, d: 6, taken: [], quick: true, rallyClock }))
const resumed = readRoll('rally', fast)!
assert(resumed.quick && !resumed.countdown && resumed.rallyClock)
assert.equal(resumed.rallyClock.target, 8)
assert.equal(resumed.rallyClock.left, 0.5)
resumed.rallyClock.step(6.5, 8, true, 196.5)
assert.equal(resumed.rallyClock.hits, 1, 'reaching the size on the deadline counts')
resumed.rallyClock.step(10.01, 16, true, 206.51)
assert.equal(resumed.rallyClock.hits, 1, 'late crossing cannot earn another hit')
assert.equal(resumed.rallyClock.target, 48)
console.log(
  fast.islands.length,
  'coastline gates, packed building save and earlier offshore migration passed',
)
