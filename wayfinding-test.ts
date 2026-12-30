import assert from 'node:assert/strict'
import { Expressways } from './src/expressways'
import { Traffic } from './src/traffic'
import { level } from './src/road-level'
import { fitFootbridges } from './src/wayfinding'
import { Game } from './src/game'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { kerbStroke, paving, type SurveyData, type Walkway } from './src/survey'
import { inRing, type Pt } from './src/geo'
import shifts from './src/kerb-shifts.json'
import { bridgeModel, poleModel } from './src/crossings'
import { ways, overpasses, signal, crossing, lampState, lightLimit, poles } from './src/wayfinding'
import { surfaces } from './src/contact'
import { model, specs } from './src/props'
const g = new Game()
const lamps = Object.keys(ways.lights).flatMap(poles)
assert.equal(new Set(lamps.map((i) => i.id)).size, lamps.length)
assert(lamps.length >= 5000 && overpasses.length >= 150)
assert(Object.values(ways.words).flat().length >= 740)
for (const p of lamps) {
  assert.equal(specs[p.k][0], p.name)
  assert.equal(specs[p.k][1], p.s)
  assert.equal(surfaces(p, p.x, p.z, 0.6).length, 1)
  assert(lampState(p.yaw, 0) !== lampState(p.yaw, 14))
}
let halted = 0
for (const p of lamps.filter((p) => p.k === signal)) {
  const dx = -Math.sin(p.yaw),
    dz = -Math.cos(p.yaw)
  const t = lampState(p.yaw, 0) === 2 ? 14 : 0
  const check = (t: number) => lightLimit(p.x - 4 * dx, p.z - 4 * dz, Math.atan2(-dz, dx), t, 4, g.taken)
  if (check(t) < 0.01 && check(t + 14) === 1) halted++
}
assert(halted > 2000)
for (const k of [signal, crossing]) {
  const mesh = poleModel(k, false)
  assert(mesh.attributes.position.count > 500)
  assert(model(k).attributes.position.count > 500)
}
g.onDeck = false
const shenton = overpasses.find((b) => b.id === 'overpass/29801_28965')!
assert(Math.abs(shenton.clearance - 4.5) < 0.1)
assert(Math.hypot(shenton.x + 705.6, shenton.z - 718.7) < 34)
const network = new Expressways(JSON.parse(gunzipSync(readFileSync('public/map/expressways.bin')).toString()))
const traffic = new Traffic(JSON.parse(gunzipSync(readFileSync('public/map/life.bin')).toString()))
const fitted = fitFootbridges(network, traffic)
assert(fitted.some((o) => o.clearance > o.posted + 3))
for (const o of fitted) {
  for (const [x, z] of o.piers)
    network.around(
      x,
      z,
      17,
      ({ road }, at, _, gap) => {
        if (road.span(at).grade < 0 || level(road, at) > o.clearance + 1.5) return
        assert(gap >= road.width(at) + 1.08, o.id + ' pier on ' + road.id)
      },
      true,
    )
  for (const [i, [x, z]] of o.points.entries()) {
    const [u, v] = o.points[(i + 1) % o.points.length]
    const n = Math.ceil(Math.hypot(u - x, v - z) * 1.5)
    for (let j = 0; j < n; j++)
      network.around(
        x + ((u - x) * j) / n,
        z + ((v - z) * j) / n,
        17,
        ({ road }, at, _, gap) => {
          if (road.span(at).grade < 0 || gap > road.width(at) + 0.5) return
          const h = level(road, at)
          assert(
            o.clearance - h >= o.posted - 0.25 || h > o.height + 1.2,
            o.id + ' blocked by ' + road.id + ' at ' + at,
          )
        },
        true,
      )
  }
}
for (const o of fitted) {
  const geo = bridgeModel(o)
  assert(geo.attributes.position.count >= 90 && geo.attributes.position.array.every(Number.isFinite))
  assert.equal(specs[o.k][0], o.name)
  for (const [x, z] of o.piers) {
    assert(surfaces(o, x, z, 1).some((b) => b.distance < 0))
    assert(surfaces(o, x, z, 1).every((b) => !b.bottom))
  }
  const a = o.points[0]
  const x = (a[0] + o.points[1][0]) * 0.5,
    z = (a[1] + o.points[1][1]) * 0.5
  const deck = surfaces(o, x, z, o.clearance + 0.1).at(-1)!
  assert.equal(deck.bottom, o.clearance)
  assert(Math.abs(deck.distance) < 0.001)
  g.x = x
  g.z = z
  g.d = o.s * 4 - 0.01
  g.contact(o)
  assert(!g.taken.has(o.id))
  g.d = o.s * 4
  g.contact(o)
  assert(g.taken.has(o.id))
}
console.log(
  overpasses.length,
  'bridge clearances, supports and size gates,',
  lamps.length,
  'signal poles,',
  halted,
  'red to green approaches passed.',
)

const read = (id: string) => JSON.parse(gunzipSync(readFileSync('public/map/' + id + '.bin')).toString())
const sg: SurveyData = read('streets/-1_0')
const plan = (p: number[], origin = -2048, unit = 1) => {
  const a: Pt[] = []
  for (let k = 0; k < p.length; k += 2) a.push([p[k] * unit + origin, p[k + 1] * unit])
  return a
}
const roads = sg.rd.map(([r, ...holes]) => ({ poly: plan(r, 0), holes: holes.map((p) => plan(p, 0)) }))
const patches = (read('footways/-1_0') as Walkway[]).map(([kind, r, ...holes]) => ({
  kind,
  poly: plan(r, -2048, 0.1),
  holes: holes.map((p) => plan(p, -2048, 0.1)),
}))
const localPaving = (x: number, z: number) => patches.filter((p) => inRing(x, z, p)).map((p) => p.kind)
assert(roads.some((r) => inRing(-705.59, 718.73, r)))
assert.equal(localPaving(-705.59, 718.73).length, 0)
assert(localPaving(-713.47, 711.73).includes(3))
assert(localPaving(-717.6, 707).includes(5))
assert(Object.values(paving).every(([_, y]) => y < -0.0305 && y > -0.072))
let changed = 0
for (const [key, rows] of Object.entries(shifts)) {
  const data: SurveyData = read('streets/' + key)
  const indices = new Set()
  for (const [i, cm] of rows) {
    assert(!indices.has(i))
    indices.add(i)
    const [kind, ...path] = data.lane[i]
    assert(['I', 'O', 'P'].includes(kind))
    assert(Number.isInteger(cm) && Math.abs(cm) <= 104 && Math.abs(cm) >= 8)
    const corrected = kerbStroke(path, cm)
    assert(corrected.length === path.length && corrected.every(Number.isFinite))
    changed++
  }
}
assert(changed > 11000)
// At the café entrance both edges of the double zigzag must be on the
// asphalt. Test all four crests of the pair along the long straight.
const segment = sg.lane.findIndex(([type, x, z]) => type === 'P' && x === -722.3 && z === 722.7)
const delta = shifts['-1_0'].find(([i]) => i === segment)?.[1]
assert(delta && delta > 0)
const points = kerbStroke(sg.lane[segment].slice(1) as number[], delta)
const [x, z, u, v] = points.slice(-4)
const len = Math.hypot(u - x, v - z)
for (let j = 1; j < len - 1; j += 0.5) {
  for (const offset of [-0.35, -0.05, 0.05, 0.35]) {
    const px = x + ((u - x) * j - (v - z) * offset) / len
    const pz = z + ((v - z) * j + (u - x) * offset) / len
    assert(
      roads.some((r) => inRing(px, pz, r)),
      [px, pz].join(','),
    )
  }
}
console.log(changed, 'kerbside corrections, Shenton Way road, plaza, footpath and both zigzags passed')
