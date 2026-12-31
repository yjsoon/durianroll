import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { Group } from 'three'
import { Game } from '../../../src/game'
import { Expressways } from '../../../src/expressways'
import { cruiseControl, joinRoad, takeExit, upcoming } from '../../../src/road-level'
import { isTrip, stampTrip, tripLink, visited } from '../../../src/day-trips'
import { markers } from '../../../src/swarm/junction-rally/markers'

assert(isTrip('junction-rally'), 'missing untimed day trip')
const { Rally, approach } = await import('../../../src/swarm/junction-rally/rally')
const express = new Expressways(JSON.parse(gunzipSync(readFileSync('public/map/expressways.bin')).toString()))
const start = approach(express)
assert.equal(start.road.code, 'ECP')
assert.equal(start.road.to, 'City')

function run(hz: number, turns: string[], steer = false, highway?: Group) {
  const g = new Game()
  g.outing = true
  g.quick = g.onDeck = g.countdown = false
  g.express = express
  const { x, z, yaw } = start.road.point(start.at)
  Object.assign(g, { x, z, yaw, d: 0.6 })
  assert(joinRoad(g, start.road.id, start.at))
  let stamps = 0
  const rally = g.rally = new Rally(g, () => {
    stamps++
    if (highway) stampTrip('junction-rally')
  })
  const art = highway && markers(highway, rally)
  const ids = new Set<string>()
  g.pickup = (item) => {
    assert(item.id.startsWith('junction-rally/') && !ids.has(item.id))
    assert(item.s * 4 <= g.d)
    ids.add(item.id)
  }
  cruiseControl(g)
  assert.equal(upcoming(g)?.ref, '14B')
  takeExit(g)
  takeExit(g)
  assert(!g.turnOff)
  const n = Math.ceil(90 / hz)
  let braked = false
  for (let i = 0; i < 460 * hz && g.carriage; i++) {
    const next = upcoming(g)
    if (next && next.at - g.carriage.at < 118 && turns.includes(next.ref) && !g.turnOff) takeExit(g)
    if (!braked && i >= 4 * hz) {
      g.step(1 / 90, 0, -1)
      assert(!g.cruise)
      cruiseControl(g)
      braked = true
    }
    const side = steer && i < hz ? 1 : 0
    for (let j = 0; j < n; j++) g.step(1 / hz / n, side, 0, true)
    art?.draw(g)
    if (rally.bonus || rally.over && i > 15 * hz) break
  }
  art?.dispose()
  assert.equal(stamps, Number(rally.won))
  assert.equal(rally.snacks, ids.size)
  assert(ids.size > 5)
  return { turns: rally.turns, stamps, bonus: rally.bonus, snacks: ids.size }
}
for (const hz of [20, 30, 60]) {
  const clean = run(hz, ['14', '2B', '15A'])
  assert.deepEqual(clean.turns, ['14', '2B', '15A'])
  assert(clean.bonus && clean.stamps === 1)
  const early = run(hz, ['14B', '3'])
  assert.deepEqual(early.turns, ['14B', '3'])
  assert(early.stamps === 1 && !early.bonus)
  assert.equal(run(hz, ['14', '5']).stamps, 1)
  assert.equal(run(hz, ['15']).stamps, 1)
  assert.equal(run(hz, []).stamps, 0)
  assert(run(hz, ['14', '2B'], true).snacks < clean.snacks)
  console.log(hz, clean, early)
}
for (const slot of ['', '?save=street']) {
  const link = tripLink('junction-rally', 'https://example.test/' + slot)
  assert.equal(tripLink(undefined, link), 'https://example.test/' + slot)
}
const highway = new Group()
assert(!visited('junction-rally'))
for (let i = 0; i < 20; i++) {
  const rescue = run(30, ['15'], false, highway)
  assert.equal(rescue.stamps, 1)
  assert(visited('junction-rally'))
  assert.equal(highway.children.length, 0)
}
console.log('20 rescues, one persistent stamp, no marker groups left')
