import assert from 'node:assert/strict'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { Housing } from '../../../src/housing'
import { play, type Frame } from '../../play-route/route'

const [, , variant, output, ...flags] = process.argv
assert(variant === 'before' || variant === 'after', 'Pass before or after, then an output directory')
assert(output, 'Pass an output directory')
mkdirSync(output, { recursive: true })
const homes = new Housing(JSON.parse(gunzipSync(readFileSync('public/map/housing.bin')).toString()))
const hz = flags.includes('--60') ? 60 : 30
const postal = flags.includes('--mirror') ? '521620' : '521619'
const portrait = flags.includes('--portrait')
const home = homes.byPostal.get(postal)!
const [id, , , , , , x, z, , , yaw] = home
const side = id % 2 ? 1 : -1
const c = Math.cos(yaw), s = Math.sin(yaw)
const u = side * 0.45, v = -10
const states: { frame: number; visible: boolean; built: boolean }[] = []
const sample = ({ frame, map }: Frame) => {
  const lobby = map.details.get(id)?.getObjectByName('Void-deck lift details')
  states.push({ frame, visible: !!lobby?.visible, built: !!lobby })
}
const result = await play({
  start: { x: x + c * u - s * v, z: z - s * u - c * v, yaw: -yaw, d: 0.85, pitch: -0.24 },
  hz,
  size: portrait ? [480, 854] : [880, 496],
  seconds: 20,
  controls: ({ time }) =>
    time < 6.05 ? { forward: 1 } :
    time < 6.45 ? { turn: side } :
    time < 8 ? {} :
    time < 8.4 ? { turn: -side } :
    { forward: 1 },
  capture: ({ frame }) => frame === 1 || frame % (hz / 2) === 0,
  png: ({ frame }, png) => writeFileSync(`${output}/${variant}-${frame}.png`, png),
  done: (frame) => { sample(frame); return false },
})
assert.equal(result.stalls.length, 0, 'The route must keep moving under sustained input')
assert(result.pickups.some(({ id: name }) => name.startsWith(`vd${id}/`)), 'The roll must collect a deck pickup')
assert.equal(states[0].built, false, 'The distant approach must not allocate a lobby mesh')
assert.equal(states.some(({ visible }) => visible), variant === 'after')
assert.equal(states.at(-1)!.visible, false, 'The lobby must hide after leaving')
const baseline = `${output}/before.json`
if (variant === 'after' && existsSync(baseline)) {
  const before = JSON.parse(readFileSync(baseline, 'utf8')) as typeof result
  const poses = ({ trace }: typeof result) => trace.map(({ scene: _scene, ...pose }) => pose)
  assert.deepEqual(result.inputs, before.inputs)
  assert.deepEqual(poses(result), poses(before), 'Artwork does not change the roll trajectory')
  assert.deepEqual(result.pickups, before.pickups, 'Artwork does not change pickups')
  assert.equal(result.mapBytes, before.mapBytes)
  const budget = result.captures.map(({ calls, triangles, frame }, i) => {
    const previous = before.captures[i]
    assert.equal(frame, previous.frame)
    return { draws: calls - previous.calls, triangles: triangles - previous.triangles }
  })
  assert(budget.some(({ draws, triangles }) => draws === 1 && triangles === 8), 'Near frames submit the detail')
  assert(budget.every(({ draws, triangles }) => draws <= 1 && triangles <= 8), 'Stay within the route draw budget')
  assert.deepEqual(budget[0], { draws: 0, triangles: 0 })
  assert.deepEqual(budget.at(-1), { draws: 0, triangles: 0 })
}
writeFileSync(`${output}/${variant}.json`, JSON.stringify({ ...result, states }, null, 2) + '\n')
console.log(`${postal}, ${hz} Hz: ${result.pickups.length} pickups, no stalls; ${variant} lobby visible in ${states.filter(({ visible }) => visible).length} frames`)
