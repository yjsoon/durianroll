/** Test aircraft scale and altitude, then steer by the actual Changi prompts. */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import * as T from 'three'
import { AirTraffic, airSize, types } from './src/aviation'
import { trimCargo } from './src/cargo'
import { airGeo } from './src/jets'
import { Game } from './src/game'
import { objective } from './src/guide'
import { cityItems } from './src/districts'
import { planeHunt, terminalName, airfield } from './src/changi'
import { clamp } from './src/geo'

const read = (s: string) => JSON.parse(gunzipSync(readFileSync('public/map/' + s + '.bin')).toString())
const data = read('overview'),
  sky = read('sky').sky
const fleet = new AirTraffic()
assert(fleet.parked.length >= 65)
assert.equal(fleet.byId.size, fleet.parked.length + fleet.moving.length)
for (const [i, { length, span, height }] of types.entries()) {
  const a = airGeo(i, 0, true, false)
  a.computeBoundingBox()
  const bounds = a.boundingBox!,
    dim = bounds.getSize(new T.Vector3())
  assert(bounds.min.y >= -0.001 && bounds.min.y < 0.01)
  assert(dim.distanceTo(new T.Vector3(length, height, span)) < 0.04, types[i].name)
  const t = Array.from(fleet.byId.values()).find((t) => t.idx === i)!
  const g = new Game()
  Object.assign(g, { x: t.x, z: t.z, onDeck: false, d: airSize(i) * 4 - 0.01 })
  g.contact(t)
  assert(!g.taken.has(t.id))
  g.d = airSize(i) * 4
  if (i < 3) {
    g.contact({ ...t, lift: g.d + 0.5 })
    assert(!g.taken.has(t.id), 'jet above the spikes')
  }
  g.contact(t)
  assert(g.taken.has(t.id), t.name)
}
// Neighbouring stands can supply a whole row of identical airliners in
// seconds. Suppress duplicate planes but always show a new class.
const onPeel: T.Group[] = []
for (const i of [0, 1, 2]) {
  const parked = fleet.parked.filter((t) => t.idx === i)
  assert(parked.length >= 4)
  for (const item of parked.slice(0, 3)) {
    assert.equal(trimCargo(onPeel, item, 1), -1)
    const obj = new T.Group()
    obj.userData = { item, at: 1 }
    onPeel.push(obj)
  }
  assert.equal(trimCargo(onPeel, parked[3], 3), -2)
  assert.equal(trimCargo(onPeel, parked[3], 13), 3 * i)
}
const empty = new Set<string>()
for (const a of fleet.parked) {
  for (const b of fleet.parked) if (a !== b) assert(Math.hypot(a.x - b.x, a.z - b.z) >= (a.s + b.s) * 0.54)
}
const outgoing = fleet.byId.get('air/depart/0')!
const incoming = fleet.byId.get('air/arrive/0')!
for (let frame = 0; frame < 200 * 10; frame++) {
  const last = [outgoing.lift, incoming.lift]
  fleet.update(frame / 10, empty)
  assert(outgoing.lift >= last[0] && incoming.lift <= last[1])
  assert(incoming.lift >= 0 && incoming.lift < 1090)
  if (frame === 1600) assert(Math.hypot(outgoing.x + 245, outgoing.z - 730) < 50 && outgoing.lift > 1000)
  if (frame === 380) assert(Math.abs(airfield(outgoing.x, outgoing.z)[0] + 782) < 1)
  if (frame === 1300) assert(Math.abs(airfield(incoming.x, incoming.z)[0] - 860) < 1)
}
assert.equal(incoming.lift, 0)
const taken = new Set(['L' + terminalName(1)])
fleet.update(95, taken)
assert(outgoing.active && fleet.open)
taken.add(outgoing.id)
fleet.update(96, taken)
assert(!outgoing.active && incoming.active)
for (let i = 2; i <= 4; i++) taken.add('L' + terminalName(i))
fleet.update(97, taken)
assert(!fleet.open && [...fleet.byId.values()].every((a) => !a.active))

// No teleports, item injection or diameter overrides after the hunt starts.
// Re-read the same arrow a player sees ten times a second, at several clocks.
for (const [fps, phase] of [
  [60, 0],
  [30, 85],
  [20, 222],
]) {
  const g = new Game()
  g.configure(data, sky, cityItems())
  const [x, z] = planeHunt.at
  Object.assign(g, {
    x,
    z,
    d: planeHunt.diameter,
    yaw: planeHunt.yaw,
    onDeck: false,
    spotting: true,
    items: [],
    streetTime: phase,
  })
  g.air!.update(phase, g.taken)
  const goal = objective(g, -90)
  assert.equal(goal?.name, 'Passenger jet')
  let h = g.yaw,
    complete = 0
  const jewel = 'LJewel Changi Airport'
  for (let f = 0; f < fps * 160 && !g.taken.has(jewel); f++) {
    if (f % (fps / 10) === 0) {
      const t = objective(g, -90)
      assert(t, 'guidance until Jewel')
      if (t.id?.startsWith('air/')) assert(g.eligible(g.air!.byId.get(t.id)!))
      h = Math.atan2(t.x - g.x, g.z - t.z)
    }
    const turn = Math.atan2(Math.sin(h - g.yaw), Math.cos(h - g.yaw))
    g.yaw += clamp(turn, -1.44 / fps, 1.44 / fps)
    g.step(1 / fps, Math.sin(h - g.yaw), Math.cos(h - g.yaw))
    if (!complete && g.jetCount === 3) complete = g.elapsed
  }
  assert(complete > 15 && complete < 95, 'three distinct types in a meaningful hunt')
  assert(g.taken.has('LChangi Control Tower') && g.taken.has(jewel))
  assert(!g.won && !g.showcase && !g.countdown)
  console.log(
    fps +
      ' Hz, three types in ' +
      complete.toFixed(1) +
      ' s, tower and Jewel in ' +
      g.elapsed.toFixed(1) +
      ' s',
  )
}
