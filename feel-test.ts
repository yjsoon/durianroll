import assert from 'node:assert/strict'
import * as T from 'three'
import { Game, canTake, makeProp, marketSites } from './src/game'
import { Driver } from './src/drive'
import { notice, pickupTone } from './src/guide'
import { hallLocal, aisle, heading, hallFloor, outsideGate } from './src/market'
import { returnBonus } from './src/second-helping'
import { Grounding } from './src/grounding'
import { Ride } from './src/roll-feel'
import { Gleam } from './src/gleam'
import { surfaces } from './src/contact'

const rates = [20, 30, 60, 90, 120]
for (const rate of rates) {
  for (const quick of [true, false]) {
    const g = new Game()
    const driver = new Driver(g, true, quick)
    const loose = g.stock.find((t) => t.id === 'kopistool')!
    const saw = new Set<string>()
    const gleam = new Gleam(),
      cam = new T.PerspectiveCamera()
    let stool = 0,
      tables = 0,
      exit = 0
    let points = 0
    g.pickup = (t) => {
      assert(g.eligible(t) === false && canTake(g.d, t.s))
      if (t.id === loose.id) {
        assert(g.second.scored(g, t))
        assert(g.points >= points + returnBonus)
        assert.equal(pickupTone(t, g), 1560)
        assert(g.elapsed > g.lastHit)
        stool = g.elapsed
      }
      if (t.k === 12) tables++
    }
    for (let j = 0; j < rate * 42 && g.indoors; j++) {
      points = g.points
      driver.tick(1 / rate)
      const result = notice(g)
      if (result) {
        if (result.kind === 'hit' && g.lastImpact?.id === loose.id) {
          assert(result.text.includes('1.84 m') && !g.eligible(loose))
          saw.add('hit')
        }
        if (result.kind === 'ready') {
          assert(g.eligible(loose) && result.turn !== undefined)
          if (!saw.has('ready')) {
            gleam.update(g, cam, g.elapsed)
            assert(gleam.mesh.visible && gleam.mesh.count >= 5)
          }
          saw.add('ready')
        }
        if (result.kind === 'bonus') {
          assert(g.taken.has(loose.id))
          assert(result.text.includes('250'))
          saw.add('bonus')
        }
      }
      const { u, v } = hallLocal(g.x, g.z)
      if (u >= 35 && u <= 45) assert(Math.abs(v) + g.d * 0.49 <= 2.382)
      if (!g.indoors) {
        assert(outsideGate(g.x, g.z, g.yaw, g.d))
        for (const van of g.items.filter((t) => !t.indoor && t.k === 21)) {
          for (const surface of surfaces(van, g.x, g.z, g.d)) assert(surface.distance >= g.d * 0.49 - 0.03)
        }
        exit = g.elapsed
      }
    }
    console.log(
      rate,
      quick ? 'countdown' : 'free',
      [...saw],
      g.count,
      tables,
      stool.toFixed(2),
      exit.toFixed(2),
      g.d,
    )
    assert.deepEqual([...saw], ['hit', 'ready', 'bonus'])
    assert(stool && exit > stool && g.second.count === 1)
    assert(tables >= 1)
    assert(!g.indoors && g.d >= 4.296 && !driver.stuck)
  }
}
const g = new Game(),
  s = g.stock.find((t) => t.id === 'kopistool')!,
  a = { ...s, id: 'other' }
const hit = () => {
  g.d = 0.7
  g.hitX = 1
  g.hitZ = 0
  g.hitPower = 1
  g.second.bump(g, s)
  assert.equal(g.second.target, s)
}
hit()
g.elapsed += 0.75
g.d = s.s * 4 - 0.0001
g.take(s)
assert(!g.taken.has(s.id) && !g.second.loot)
g.d += 0.0001
g.second.update(g)
assert.equal(g.second.ready, g.elapsed)
g.take(a)
assert(!g.second.loot && g.second.count === 0)
g.elapsed += 12.1
g.second.update(g)
assert(!g.second.target)
g.take(s)
assert(!g.second.loot && g.second.count === 0)
g.taken.clear()
hit()
g.onDeck = false
g.second.update(g)
assert(!g.second.target)
g.onDeck = true
hit()
g.second.clear()
assert(!g.second.target && !g.second.loot)
const person = makeProp('person', 8, g.x, g.z)
g.second.bump(g, { ...person, k: -4 })
assert(!g.second.target)
const [market] = marketSites()
g.second.bump(g, market)
assert(!g.second.target)
g.lastImpact = s
g.lastHit = g.elapsed
g.elapsed += 0.064
const ride = new Ride(),
  cam = new T.PerspectiveCamera(),
  shell = new T.Group()
for (const y of [0, 1, 2, 3]) {
  shell.rotation.set(0.45, y, 0.251)
  shell.position.set(11, 0, -9)
  ride.shape(g, shell, 1, 0, cam)
  const { elements: m } = shell.matrix
  const x = Math.hypot(m[0], m[4], m[8]),
    z = Math.hypot(m[2], m[6], m[10])
  assert(x < 0.9 && z > 1)
  assert.equal(m[12], 11)
  assert.equal(m[14], -9)
  assert(ride.burst.visible)
}
g.elapsed += 1
ride.shape(g, shell, 1, 0, cam)
assert(!ride.burst.visible && shell.matrixAutoUpdate)
const pos = aisle(50, 0)
assert(outsideGate(pos.x, pos.z, heading, 3.5))
assert(!outsideGate(pos.x, pos.z, heading + Math.PI, 3.5))
console.log('Checked exact object, expiry, indoor exit, size, directional squash and impact timing.')

// A slow sustained push climbs a low roof without giving away a boost,
// taking the building or tunnelling into a taller one.
function wall(top: number) {
  const a = new Game()
  a.onDeck = false
  a.d = 13
  a.x = 1410
  a.z = 30
  a.yaw = 0
  a.items = []
  a.special = [
    {
      id: 'low',
      name: 'Low block',
      k: -2,
      s: 45,
      height: top,
      x: 1410,
      z: -22.5,
      r: 33,
      yaw: 0,
      points: [
        [1387.5, -45],
        [1432.5, -45],
        [1432.5, 0],
        [1387.5, 0],
      ],
    },
  ]
  return a
}
for (const hz of rates) {
  for (const height of [13.5, 15]) {
    const possible = height === 13.5
    for (const rush of [false, true]) {
      const a = wall(height)
      let climbHint = false
      let ascent = 0
      let since = -1
      for (let i = 0; i < 12 * hz; i++) {
        const y = a.roof
        a.step(1 / hz, 0, rush ? 1 : 0.51, rush)
        if (a.z <= 6.371 && since < 0) since = a.elapsed
        if (a.roof > 0 && !ascent) ascent = a.elapsed
        if (notice(a)?.kind === 'climb') climbHint = true
        assert(a.roof - y <= (a.d * (rush ? 3.85 : 2.16)) / hz + 0.0001)
        if (a.roof >= height) break
      }
      assert.equal(a.taken.has('low'), false)
      if (possible) {
        assert.equal(a.roof, height)
        assert(ascent > 0)
        if (!rush) assert(climbHint && since > 0 && ascent - since > 0.51)
      } else assert(a.roof === 0 && a.z >= 6.37 - 0.00001 && !climbHint)
    }
  }
}
// Keep the low-roof grace while winding up. A tall wall rejects
// the same charge. Repeated keydown and sub-frame taps can't recharge it.
for (const hz of rates) {
  for (const height of [9, 17]) {
    const a = wall(height)
    a.quick = true
    a.z = 10
    a.flick.held = true
    for (let n = 0; n < hz; n++) a.step(1 / hz, 0, 1, true)
    assert(a.flick.fill === 1 && a.z === 10)
    a.flick.held = false
    let bounced = false,
      ascent = 0
    for (let n = 0; n < hz; n++) {
      a.step(1 / hz, 0, 0)
      if (height === 17) {
        assert(a.z >= 6.37 - 0.00001 && !a.roof)
        if (a.vz > 0 && a.flick.struck > 0) bounced = true
      }
      ascent = Math.max(ascent, a.roof)
    }
    if (height === 17) assert(bounced && !a.flick.running)
    else assert(ascent > 8.9)
    assert(!a.taken.has('low'))
    a.flick.held = true
    for (let n = 0; n < hz; n++) a.step(1 / hz, 0, 0)
    assert(!a.flick.drawing && !a.flick.running)
    a.flick.held = false
    a.step(1 / hz, 0, 0)
    a.flick.held = true
    a.step(1 / hz, 0, 0)
    assert(a.flick.drawing)
    a.flick.held = false
    a.step(1 / hz, 0, 0)
    assert(!a.flick.running)
  }
}
console.log(
  'Flick launch, wall rebound, measured roof climb, held inputs and cooldown at ' + rates.join(', ') + ' Hz',
)
// A stalled corner case beside the first cart. Starting against the
// stalls and then rolling straight must get the player to the street.
for (const hz of rates) {
  const a = new Game()
  a.quick = true
  for (let j = 0; j < 40 * hz && a.indoors; j++) a.step(1 / hz, j < 2.2 * hz ? -1 : 0, 1)
  assert(!a.indoors, 'counter at ' + hz + ' Hz')
}
console.log('Checked slow approach, boost, upper reach and stall-side exit at five rates.')

// Camera-independent contact. Test a 30%-diameter drop, coast,
// reversal, stationary state, ramp hinges and wet transitions.
for (const hz of rates) {
  const dt = 1 / hz
  for (const d of [0.6, 6, 60, 600]) {
    const g = new Game(),
      r = g.traction
    let t = 0
    const move = (dx = 0, dz = 0, dy = 0, track = false, air = false) =>
      r.sample((t += dt), dt, d, dx * d * dt, dz * d * dt, dy * d * dt, track, air)
    for (let i = 0; i < hz; i++) move(1)
    assert(r.speed > 0.99 && r.skid < 0.005)
    let corner = 0
    for (let i = 0; i < hz; i++) {
      move(0, 1)
      corner = Math.max(corner, r.lean)
    }
    assert(corner > 0.28)
    let brake = 0
    for (let i = 0; i < hz; i++) {
      move(0, -1)
      brake = Math.max(brake, r.brake)
    }
    assert(brake > 0.35)
    for (let i = 0; i < hz; i++) move()
    assert(r.speed < 0.001 && r.skid < 0.01)
    for (let i = 0; i < hz * 0.3; i++) move(1, 0, -1, true)
    move(1)
    assert(r.landing < 0)
    for (let i = 0; i < hz * 0.3; i++) move(1, 0, -1)
    assert(r.falling > 0.9)
    for (let i = 0; i < Math.ceil(hz * 0.04); i++) move(1)
    const last = r.landing
    assert(last > 0 && r.power > 0.57 && r.compress(last + 0.052) > 0.33)
    for (let i = 0; i < hz; i++) move()
    assert(last === r.landing && r.compress(t) === 0)
    move(0, 0, 0, false, true)
    assert(r.landing < 0 && !r.speed && !r.falling)
  }
}
console.log('Post-contact speed, turn load, brake, different drop scales, slides and water passed.')

const shade = new Grounding()
for (const u of [20, 33, 35, 37, 42, 45, 46, 47, 49, 21]) {
  const g = new Game()
  Object.assign(g, aisle(u, 0), { d: 4.38 })
  shade.update(g, g.d, 0, false)
  const mesh = shade.shadow
  const p = mesh.geometry.getAttribute('position')
  for (let i = 0; i < p.count; i++) {
    const reach = u + mesh.scale.x * (Math.sin(heading) * p.getX(i) - Math.cos(heading) * p.getZ(i))
    assert(Math.abs(hallFloor(reach) - hallFloor(u) - p.getY(i) * mesh.scale.y) < 1e-5, 'slope at ' + u)
  }
}
console.log('Piecewise travelator contact passed at both hinges.')

for (const hz of rates) {
  for (const quick of [true, false])
    for (const rush of [true, false]) {
      const a = wall(24)
      a.quick = quick
      a.z = 400
      const v = () => Math.hypot(a.vx, a.vz)
      const base = Math.pow(a.d, 0.77) * 2.1 * (rush ? 1.8 : 1) * (quick ? 1 : 0.75)
      const run = (n: number, x: number, z: number) => {
        for (let i = 0; i < n; i++) a.step(1 / hz, x, z, rush)
      }
      run(hz, 0, 1)
      const slow = v()
      run(2 * hz, 0, 1)
      assert(v() > slow + base * 0.09)
      run(2 * hz, 0, 1)
      const full = base * (rush ? 1.2352 : 1.49)
      assert(Math.abs(v() - full) < 0.002 * base)
      a.yaw += Math.PI * 0.5
      run(hz, -1, 0)
      assert(Math.abs(v() - full) < 0.002 * base)
      a.yaw -= Math.PI * 0.5
      run(hz, 0.6, 0.8)
      assert(a.traction.momentum > 0.98 && v() >= full * 0.99)
      run(1, -0.6, -0.8)
      assert(a.traction.momentum < 0.02)
      run(hz, 0, 0)
      assert(v() < 0.002 * base)
      run(6 * hz, 0, 0.3)
      assert(v() < 0.31 * base && a.traction.momentum < 0.01)
      a.z = 53
      a.x = 1410
      run(hz * 11, 0, 1)
      assert(a.z >= 6.37 - 1e-5 && a.z < 6.38 && !a.roof)
      assert(a.traction.momentum < 0.01, 'wall charged momentum')
      run(hz, 1, 0)
      assert(v() < base * 1.18)
      a.traction.reset()
      assert(!a.traction.momentum)
    }
}
console.log(
  'Momentum tested at five rates in both modes, with and without boost, through bends, stops, reversals and a wall.',
)
