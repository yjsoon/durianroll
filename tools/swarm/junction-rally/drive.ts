import assert from 'node:assert/strict'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { Expressways } from '../../../src/expressways'
import { cruiseControl, joinRoad, takeExit, upcoming } from '../../../src/road-level'
import { approach, Rally } from '../../../src/swarm/junction-rally/rally'
import { markers } from '../../../src/swarm/junction-rally/markers'
import { play } from '../../play-route/route'

const dir = process.argv[2]
if (dir) mkdirSync(dir, { recursive: true })
const start = approach(new Expressways(JSON.parse(gunzipSync(readFileSync('public/map/expressways.bin')).toString())))
const pose = { ...start.road.point(start.at), d: 0.6 }
const scenarios = {
  base: [], opening: [], clean: ['14', '2B', '15A'], early: ['14B', '3'], missed: ['15'], giant: [],
} as const
for (const name of Object.keys(scenarios) as (keyof typeof scenarios)[]) {
  if (process.argv.length > 3 && !process.argv.slice(3).includes(name)) continue
  const turns: readonly string[] = scenarios[name]
  const stamps: number[] = []
  let art: ReturnType<typeof markers> | undefined
  let rally: Rally | undefined
  let count = () => 0
  let previous = ''
  let passed = false
  const result = await play({
    start: name === 'giant' ? { ...pose, d: 340 } : pose,
    hz: 30, seconds: turns.length ? 460 : name === 'giant' ? 3 : 20, size: [896, 504],
    enter({ game, view }) {
      count = () => {
        let objects = 0
        view.scene.traverse(() => objects++)
        return objects
      }
      if (name === 'giant') {
        assert(!joinRoad(game, start.road.id, start.at))
        return
      }
      assert(joinRoad(game, start.road.id, start.at))
      if (name !== 'base') {
        rally = game.rally = new Rally(game, () => stamps.push(game.elapsed))
        art = markers(view.map.highway!.root, rally)
      }
      cruiseControl(game)
    },
    controls({ game, time }) {
      if (name === 'giant') return { forward: 1 }
      const next = upcoming(game)
      if (next && next.at - game.carriage!.at <= 120 && turns.includes(next.ref) && !game.turnOff) {
        console.log('Z', next.ref, time)
        takeExit(game)
      }
      return { boost: !!turns.length, side: time >= 2.7 && time < 3.1 ? -1 : 0 }
    },
    capture({ game, time, frame }) {
      art?.draw(game)
      const road = game.carriage?.road
      const tag = `${road?.id}/${rally?.badge}`
      const change = tag !== previous
      previous = tag
      const line = rally?.finishLine && game.carriage!.at > 49 && !passed
      passed = !!line || !!rally?.finishLine && passed
      if (change) console.log(name, time, tag, game.d.toFixed(2), rally?.snacks)
      const gantry = name === 'clean' && [427, 434, 4208, 4218, 7126, 7134].includes(frame)
      return !!dir && !!(change || line || gantry || [30, 55, 90, 300, 450, 600, 645, 660, 690, 750, 950, 1850, 3200, 4380, 4426].includes(frame))
    },
    png({ frame }, data) { writeFileSync(`${dir}/${name}-${frame}.png`, data) },
    done: () => !!rally?.over,
  })
  const before = count()
  art?.dispose()
  console.log('scene before/after removing rally', before, count())
  const { loadMs, mapBytes, updateMs, viewMs, rasterMs, captures, trace } = result
  if (dir) writeFileSync(`${dir}/${name}.json`, JSON.stringify(result))
  console.log(name, { loadMs, mapBytes, updateMs, viewMs, rasterMs, captures, start: trace[0], end: trace.at(-1), stamps })
  if (turns.length) {
    assert.deepEqual(rally?.turns, turns)
    assert.equal(stamps.length, 1)
    assert.equal(rally?.bonus, name === 'clean')
  }
  if (name === 'giant') {
    assert(Math.hypot(trace.at(-1)!.x - pose.x, trace.at(-1)!.z - pose.z) > 10)
    assert(!result.pickups.some(p => p.id.startsWith('junction-rally/')))
  }
}
