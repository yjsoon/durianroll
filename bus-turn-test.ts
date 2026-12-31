/** Render a route boundary, seek a bend across +/- pi and scan every regular
 * street bus. Measurements are independent of camera zoom or game FPS. */
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { createCanvas } from '@napi-rs/canvas'
import assert from 'node:assert/strict'
import * as T from 'three'
import { Actors } from './src/actors'
import { Traffic } from './src/traffic'
import { Game } from './src/game'
import { pathFor, advance } from './src/motion'
import { axlePosition } from './src/steering'
import { makeProp } from './src/items'
import { motor } from './src/motion'
Object.assign(globalThis, { document: { createElement: () => createCanvas(8, 8) } })
const read = (k: string) => JSON.parse(gunzipSync(readFileSync('public/map/' + k + '.bin')).toString())
const atlas = read('turns')
const traffic = new Traffic(read('life'), atlas)
const p = { x: 0, z: 0, yaw: 0 }
const q = { ...p }
const angle = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)))
const route = pathFor([
  { x: 0, z: 0 },
  { x: 0, z: 0 },
  { x: -16, z: 0 },
  { x: -16, z: 0 },
])
for (let x = -3; x < 20; x += 0.125) {
  axlePosition(route, x, p, -2.12, 5.4)
  assert(Math.hypot(x + p.x, p.z - 2.12) < 1e-5)
}
const test = makeProp('render bus', 19, 0, 0)
test.route = '33'
test.dest = 'BEDOK'
test.motion = motor(
  pathFor([
    { x: -12, z: -18 },
    { x: 12, z: -18 },
  ]),
  8,
  0,
)
const g = new Game(),
  display = new Actors(),
  cam = new T.Vector3(0, 3, 4),
  matrix = new T.Matrix4()
Object.assign(g, { x: 0, z: 0, d: 1, onDeck: false })
g.items = [test]
for (const fade of [0.025, 0.17, 0.23, 0.56, 0.81, 1, 0.37]) {
  test.motion.fade = fade
  display.update(g, cam)
  const actors = [...display.active]
  assert.equal(actors.length, 1)
  actors[0].getMatrixAt(0, matrix)
  const dimensions = new T.Vector3().setFromMatrixScale(matrix)
  for (const size of dimensions.toArray()) assert(Math.abs(size - test.s) < 0.0001, 'shrank to ' + size)
  assert(Math.abs(actors[0].instanceColor!.getX(0) - fade) < 0.00001)
}
console.log('Bus body maintained at', test.s, 'metres through 7 visibility samples')
const matchCount = Object.values(atlas.matches).reduce<number>(
  (n, row) => n + Object.keys(row as object).length,
  0,
)
assert.equal(matchCount, 22921)
const junction = traffic.street(8491).objects.find((t) => t.route === '400')!
const { course, offset, speed, dwell } = junction.motion!
assert(course?.outRoute)
assert(course.end > 1020)
let totalAngle = 0
for (let f = 812; f <= 880; f += 0.125) {
  const time = (f - offset + dwell!) / speed
  advance(junction, time, 0, g)
  assert.equal(junction.motion!.fade, 1)
  if (f > 812) totalAngle += angle(junction.yaw, q.yaw)
  q.yaw = junction.yaw
}
assert(totalAngle > 1.32 && totalAngle < 2.2)
console.log('Service 400 crossed Park Street turning', Math.round((totalAngle * 180) / Math.PI), 'degrees')
const stationary = new Game()
Object.assign(stationary, { x: -710, z: 730, d: 2.64, onDeck: false, traffic })
stationary.items = traffic.around(stationary.x, stationary.z, stationary.d, 0)
const initial = new Set(stationary.actors.map((a) => a.id))
const departed = new Set<string>()
for (let i = 0; i <= 90 * 30; i++) {
  stationary.step(1 / 30, 0, 0)
  if (i % 15 === 0) {
    const ids = new Set<string>()
    for (const it of stationary.actors) {
      assert(!ids.has(it.id), 'duplicate street vehicle ' + it.id)
      ids.add(it.id)
      if (it.route && !initial.has(it.id) && Math.hypot(it.x - stationary.x, it.z - stationary.z) < 144)
        departed.add(it.id)
    }
  }
}
assert(departed.size > 0)
console.log('Additional buses at a stationary camera in 90 seconds', departed.size)
let tested = 0,
  links = 0,
  entries = 0,
  peak = 0,
  angular = 0
for (let i = 0; i < traffic.data.roads.length; i++) {
  const row = traffic.data.roads[i]
  if (!row[4].length) continue
  for (const it of traffic.street(i).objects) {
    const m = it.motion,
      run = m?.course
    if (!m || !run) continue
    entries++
    if (run.start < -20) links++
    if (run.end > m.path.length + 20) links++
    const step = m.speed / 30
    run.at(run.start, q)
    for (let f = run.start + step; f <= run.end; f += step) {
      run.at(f, p)
      const metres = Math.hypot(p.x - q.x, p.z - q.z),
        radians = angle(p.yaw, q.yaw)
      if (!(metres < 0.53 && radians < 0.09))
        assert.fail([it.id, it.route, it.stop, row[0], f, metres, radians].join(' '))
      peak = Math.max(peak, metres)
      angular = Math.max(angular, radians)
      tested++
      q.x = p.x
      q.z = p.z
      q.yaw = p.yaw
    }
  }
  traffic.cached.delete(i)
}
assert(entries > 3300 && links > 3500 && tested > 7_000_000)
console.log(
  'Scanned',
  entries,
  'buses over',
  tested,
  'frames at 30 Hz, max translation',
  peak.toFixed(3),
  'm, max rotation',
  ((angular * 180) / Math.PI).toFixed(2),
  'degrees per frame.',
)
