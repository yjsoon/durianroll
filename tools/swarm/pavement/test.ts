// Compare a historical floor model with the integrated game. Both passes
// use the current traffic and rendering code. No browser, network or server.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { gunzipSync } from 'node:zlib'
import * as T from 'three'
import type { Item } from '../../../src/items'
import { root, source, type Source } from './source'

const before = await source(false),
  after = await source(true)
const { carriageway, onCarriageway } = await import('../../../src/swarm/pavement')
const { local, world } = await import('../../../src/market')
const { makeProp } = await import('../../../src/items')
const { advance, motor, pathFor, patrol } = await import('../../../src/motion')
const { roadModel } = await import('../../../src/vehicles')
const { bus } = await import('../../../src/props')

const read = (name: string) => JSON.parse(gunzipSync(readFileSync(join(root, `public/map/${name}.bin`))).toString())
const life = read('life'),
  turns = read('turns')
const mm = (y: number) => Math.round(y * 1e4) / 10
const paint = 0.036 // src/road-paint.ts
const player = { x: -2643, z: 74, d: 0.5, taken: new Set<string>() }
const limLiak = 7002,
  sengPohLane = 7012

// 1. The live actor floor follows the width of the actual market paving.
// A parked body follows paving, while a moving car stays on the asphalt.
{
  assert.equal(after.actors, await import('../../../src/actors'))
  assert.equal(carriageway, 0.039)
  const path = pathFor([world(0, 0), world(100, 0)])
  for (const [r, parked] of [[-7.64, 0.094], [-7.66, carriageway], [-140, carriageway], [2, 0.221]]) {
    const { x, z } = world(24, r)
    const car = makeProp('test', 54, x, z)
    assert.equal(after.actors.floorAt(car), parked, 'parked car at ' + r)
    car.motion = motor(path, 5, 0)
    assert.equal(after.actors.floorAt(car), carriageway, 'moving car at ' + r)
    assert.equal(car.pavingY, undefined, 'drawing changed the vehicle')
  }
}

// 2. Every road in the market's strip, driven for a minute by the real
// traffic code. Both height rules read the same car on the same step.
{
  const city = new before.traffic.Traffic(life, turns)
  const strip: number[] = []
  city.data.roads.forEach(([, , , line], i) => {
    for (let j = 0; j + 3 < line.length; j += 2) {
      const n = Math.ceil(Math.hypot(line[j + 2] - line[j], line[j + 3] - line[j + 1]) / 5) || 1
      for (let s = 0; s <= n; s++) {
        const { f } = local(line[j] + ((line[j + 2] - line[j]) * s) / n, line[j + 1] + ((line[j + 3] - line[j + 1]) * s) / n)
        if (f > -16 && f < 100) return void strip.push(i)
      }
    }
  })
  const steps = new Map<number, number>()
  let vehicles = 0,
    buses = 0,
    roads = 0,
    furthest = 0,
    moved = 0,
    hidden = 0
  for (const i of strip) {
    const cars = city.street(i).objects.filter(onCarriageway)
    let popped = false
    for (const car of cars) {
      vehicles++
      if (car.k === 19) buses++
      let last: number | undefined
      for (let t = 0; t < 60; t += 0.1) {
        before.lanes.moveTraffic(car, t, 0.1, player)
        const y = before.actors.floorAt(car)
        assert.equal(after.actors.floorAt(car), carriageway, `${car.id} leaves the asphalt`)
        if (last !== undefined && y !== last) {
          // Actors skips a body this faint, at the ends of its road line.
          if (car.motion!.fade <= 0.01) hidden++
          else {
            const size = mm(Math.abs(y - last))
            steps.set(size, (steps.get(size) ?? 0) + 1)
            furthest = Math.max(furthest, Math.hypot(car.x - player.x, car.z - player.z))
            popped = true
          }
        }
        last = y
        moved++
      }
    }
    if (popped) roads++
  }
  const total = [...steps.values()].reduce((a, b) => a + b, 0)
  assert(steps.get(55)! > 100, 'the historical floor must reproduce the step')
  assert(roads > 100 && furthest > 20000)
  console.log(
    `strip: ${strip.length} roads, ${vehicles} vehicles (${buses} buses), ${moved} positions in 60 s`,
    `\n  before: ${total} drawn height steps on ${roads} roads, up to ${(furthest / 1000).toFixed(1)} km from the market:`,
    [...steps].map(([size, n]) => `${n} of ${size} mm`).join(', ') + `; ${hidden} more while faded out`,
    `\n  after: 0 steps, every position at ${mm(carriageway)} mm`,
  )
}

// 3. The draw loop at night, frame by frame at 60 Hz. Read the instance
// matrices that Actors uploads for the body, its shadow and its lamps.
type Trace = { body: number[]; shade: number[]; lamp: number[]; pool: number[]; tyre: number[] }
function follow(src: Source, car: Item, seconds: number, drive: (t: number) => void) {
  const g = new src.game.Game()
  g.onDeck = false
  g.night = true
  g.actors = [car]
  const actors = new src.actors.Actors()
  const eye = new T.Vector3(),
    m = new T.Matrix4()
  const out: Trace = { body: [], shade: [], lamp: [], pool: [], tyre: [] }
  let state = ''
  for (let t = 0; t < seconds; t += 1 / 60) {
    drive(t)
    // Stand 20 m to one side, with the camera further out still.
    g.x = car.x + 20
    g.z = car.z + 20
    eye.set(g.x + 4, 2, g.z + 4)
    const pose = JSON.stringify([car.x, car.z, car.yaw, car.motion!.offset, car.motion!.velocity, car.motion!.fade])
    actors.update(g, eye, 0)
    assert.equal(JSON.stringify([car.x, car.z, car.yaw, car.motion!.offset, car.motion!.velocity, car.motion!.fade]), pose, 'drawing moved a car')
    state += pose
    // A car fades out at the end of its road line and back in at the start.
    if (!actors.active.size) {
      for (const key of ['body', 'shade', 'lamp', 'pool', 'tyre'] as const) out[key].push(NaN)
      continue
    }
    const [mesh] = actors.active
    assert.equal(mesh.count, 1)
    mesh.getMatrixAt(0, m)
    out.body.push(m.elements[13])
    mesh.geometry.computeBoundingBox()
    out.tyre.push(m.elements[13] + mesh.geometry.boundingBox!.min.y * m.elements[5])
    // A body under 0.56 opacity casts no blob.
    actors.shades.getMatrixAt(0, m)
    out.shade.push(actors.shades.count ? m.elements[13] : NaN)
    const heads = actors.headlamps!.heads
    assert.equal(heads.count, 1, 'a moving street vehicle is lit')
    heads.getMatrixAt(0, m)
    heads.geometry.computeBoundingBox()
    const { min, max } = heads.geometry.boundingBox!
    out.pool.push(m.elements[13] + min.y * m.elements[5])
    out.lamp.push(m.elements[13] + max.y * m.elements[5])
  }
  return { ...out, state }
}
const jump = (ys: number[]) => ys.reduce((worst, y, i) => Math.max(worst, Math.abs(y - ys[i - 1]) || 0), 0)
const drawn = (ys: number[]) => ys.filter((y) => !Number.isNaN(y))
const range = (ys: number[]) => [Math.min(...drawn(ys)), Math.max(...drawn(ys))]
const rows: string[] = []
function compare(name: string, seconds: number, pick: (city: InstanceType<Source['traffic']['Traffic']>) => Item, expected: number, synthetic = false) {
  const run = (src: Source) => {
    const city = new src.traffic.Traffic(life, turns)
    const car = pick(city)
    return follow(src, car, seconds, (t) => (synthetic ? advanceSynthetic(car, t) : src.lanes.moveTraffic(car, t, 1 / 60, player)))
  }
  const a = run(before),
    b = run(after)
  // Rendering only: both sources drive the vehicle through the same poses.
  assert.equal(a.state, b.state, name + ': traffic changed')
  assert.equal(mm(jump(a.body)), expected, name + ' before')
  const keys = ['body', 'shade', 'lamp', 'pool', 'tyre'] as const
  const top = (ys: number[]) => range(ys)[1]
  assert(drawn(b.body).length > seconds * 50, name + ': rarely drawn')
  for (const key of keys) assert.equal(range(b[key])[0], top(b[key]), `${name}: ${key} moves`)
  assert.equal(mm(top(b.body)), mm(carriageway))
  assert.equal(mm(top(b.tyre) - paint), 3, name + ': tyres')
  // Shadow, lamps and pool keep their own offsets from the body.
  a.body.forEach((y, i) => {
    if (!Number.isNaN(y)) for (const key of keys) assert(!(Math.abs(a[key][i] - y - (b[key][i] - b.body[i])) >= 1e-6), `${name}: ${key} offset`)
  })
  const pair = (key: (typeof keys)[number], base = paint) => `${mm(top(a[key]) - base)} → ${mm(top(b[key]) - base)}`
  rows.push(
    `  ${name.padEnd(31)} body ${range(a.body).map(mm).join('–')} → ${mm(top(b.body))} mm, worst step ${mm(jump(a.body))} → ${mm(jump(b.body))}; ` +
      `over the paint: tyre ${pair('tyre')}, shadow ${pair('shade')}, lamp pool ${pair('pool')}; lamp top ${pair('lamp', 0)}`,
  )
}
const advanceSynthetic = (car: Item, t: number) => advance(car, t, 1 / 60, player)
const real = (road: number, k: (it: Item) => boolean) => (city: InstanceType<Source['traffic']['Traffic']>) => {
  const car = city.street(road).objects.find((it) => onCarriageway(it) && k(it))
  if (!car) throw Error(`road ${road} has no such vehicle`)
  return car
}
compare('Lim Liak St van', 40, real(limLiak, (it) => it.k === 21), 55)
compare('Lim Liak St car', 40, real(limLiak, (it) => it.k !== 21 && it.k !== 15), 55)
// Its 182 mm hop over the median falls where the taxi is still faded out.
compare('Seng Poh Lane taxi', 40, real(sengPohLane, (it) => it.k === 15), 55)
// Buses on a mapped course were already held down. One without a course
// (no bay data) took the same step as a car. None runs in the strip
// today, so drive one along the real Lim Liak line.
for (const route of ['33', '80'])
  compare(
    `bus ${route} without a course`,
    40,
    (city) => {
      const it = makeProp('pavement/bus' + route, 19, 0, 0)
      Object.assign(it, { route, dest: 'TEST' })
      it.motion = motor(city.street(limLiak).path, 5.88, 150)
      return it
    },
    55,
    true,
  )
console.log('draw loop, 2,400 frames each (before → after):\n' + rows.join('\n'))

// 4. Detailed and distant models of every street body sit on the road.
{
  const out: string[] = []
  for (const k of [15, 16, 21, 54, 55, 56, 57, 19]) {
    const s = makeProp('x', k, 0, 0).s
    for (const far of [false, true]) {
      const geo = k === 19 && !far ? bus('33', 'TEST') : roadModel(k, 0, far)
      geo.computeBoundingBox()
      const gap = mm(carriageway + geo.boundingBox!.min.y * s - paint)
      assert(gap >= 3 && gap <= 48, `kind ${k} ${far ? 'far' : 'near'}: ${gap} mm`)
      if (!far) assert.equal(gap, 3)
      else out.push(gap.toFixed(0))
    }
  }
  console.log(`tyres: 3 mm over the paint on all 8 detailed bodies; distant bodies ${out.join('/')} mm (unchanged, drawn past 10 lengths)`)
}

// 5. The separate market-edge fix ends the strip at r = -7.65. Check
// every old raised sample beyond the edge drops to street level, and
// everything else keeps its original height, including explicit overrides.
{
  const path = pathFor([world(-40, -160), world(120, 20)])
  const kinds: [string, (x: number, z: number) => Item][] = [
    ['parked car', (x, z) => makeProp('p', 54, x, z)],
    ['parked bus', (x, z) => makeProp('b', 19, x, z)],
    ['stall', (x, z) => makeProp('s', 3, x, z)],
    ['walker', (x, z) => Object.assign(patrol('w', world(0, 0), world(9, 0), 0, 1, 0, false), { x, z })],
    ['cat', (x, z) => Object.assign(makeProp('c', 9, x, z), { motion: motor(path, 1, 0, 1, true) })],
    ['kueh', (x, z) => makeProp('kueh/1', 3, x, z)],
    ['void deck', (x, z) => makeProp('vd1', 3, x, z)],
    ['paved van', (x, z) => Object.assign(makeProp('v', 21, x, z), { pavingY: 0.3, motion: motor(path, 5, 0) })],
    [
      'express car',
      (x, z) => {
        const motion = motor(path, 20, 0)
        motion.highway = { y: 7 } as NonNullable<typeof motion.highway>
        return Object.assign(makeProp('e', 54, x, z), { motion })
      },
    ],
  ]
  let samples = 0,
    corrected = 0,
    raised = 0
  for (let f = -30; f <= 115; f += 2.5)
    for (let r = -200; r <= 30; r += 0.5) {
      const { x, z } = world(f, r)
      for (const [name, make] of kinds) {
        const it = make(x, z)
        assert(!onCarriageway(it) || name === 'paved van', name)
        const legacy = before.actors.floorAt(it)
        const clipped = r < -7.65 && legacy === 0.094
        const street = it.k === -4 ? 0.086 : carriageway
        assert.equal(after.actors.floorAt(it), clipped ? street : legacy, `${name} at ${f}, ${r}`)
        if (clipped) corrected++
        samples++
      }
      for (const k of [15, 16, 19, 21, 54, 55, 56, 57]) {
        const it = Object.assign(makeProp('m', k, x, z), { motion: motor(path, 5, 0) })
        if (before.actors.floorAt(it) !== carriageway) raised++
        assert.equal(after.actors.floorAt(it), carriageway)
      }
    }
  assert(raised > 1000 && corrected > 1000)
  console.log(`other items: ${samples} heights checked (${corrected} beyond the paving edge) across ${kinds.length} kinds, including parked vehicles, walkers, animals, paved and express traffic`)
}

// 6. Cost of the height rule for one moving car inside the strip.
{
  const { x, z } = world(40, -140)
  const it = Object.assign(makeProp('t', 54, x, z), { motion: motor(pathFor([world(0, 0), world(1, 0)]), 5, 0) })
  const time = (floorAt: (it: Item) => number) => {
    let best = Infinity
    for (let round = 0; round < 5; round++) {
      const start = performance.now()
      let sum = 0
      for (let i = 0; i < 1e6; i++) sum += floorAt(it)
      assert(sum > 0)
      best = Math.min(best, performance.now() - start)
    }
    return best
  }
  const a = time(before.actors.floorAt),
    b = time(after.actors.floorAt)
  assert(b < a * 2 + 5, 'the rule must not cost more than the bands it skips')
  console.log(`floorAt for a moving car: ${a.toFixed(1)} → ${b.toFixed(1)} ns per call (best of 5 × 1e6)`)
}
console.log('pavement: ok')
