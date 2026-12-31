import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { Matrix4, Vector3 } from 'three'
import { play } from '../../play-route/route'
import { directory, stopView } from '../../../src/bus-stops'
import { clamp } from '../../../src/geo'

const [route = '33', code = '10141', out, rate = '20'] = process.argv.slice(2)
const east = code === '10149'
const id = east ? 'car5859/0' : 'car5862/0'
const hz = Number(rate) as 20 | 30 | 60
const expected = east ? 3 : route === '123' ? 5 : 4
const matrix = new Matrix4(),
  scale = new Vector3()
const trace = []
if (out) mkdirSync(out, { recursive: true })
let boarding = false,
  visits = 0,
  hidden = 0,
  peak = 0,
  gap = 0,
  last = 0
let low = Infinity,
  high = -Infinity,
  delay = 0,
  queued = 0
const frames = [
  4, 9, 11, 13, 16, 20, 36, 52, 55, 60, 65, 70, 87, 114, 125, 150, 186, 210, 220, 230, 235, 240, 245, 251,
  259, 270, 303,
]
const ride = await play({
  start: east
    ? { x: -2548.78, z: -112.3, yaw: -1.84427, d: 1.15 }
    : { x: -2641.94, z: -92.5, yaw: 1.30191, d: 1.15 },
  hz,
  seconds: route === '123' ? 470 : 350,
  size: [960, 540],
  enter({ game, map }) {
    const city = game.traffic!
    const stop = directory(city, game).find((s) => s.code === code)!
    game.streetTime += stopView(city, game, stop, route).wait
    map.dirty = true
  },
  controls({ time, game, dt }) {
    const bus = game.actors.find((t) => t.id === id)
    if (!bus || time < 5) return {}
    const x = bus.x - game.x,
      z = bus.z - game.z
    const diff = Math.atan2(x, -z) - game.yaw
    const turn = clamp(Math.atan2(Math.sin(diff), Math.cos(diff)) / (2 * dt), -1, 1)
    // Let it pass, then point the stick along the road towards the tail.
    if (time < 12) return { turn }
    // At the opposite platform, back away first and catch up again.
    if (east && time < 13.2) return { turn, forward: -1 }
    const range = Math.hypot(x, z)
    const forward = clamp((range - 10) / 2, 0, 1)
    return { turn, forward, boost: true }
  },
  capture({ time }) {
    return !!out && frames.includes(time)
  },
  png({ time }, data) {
    writeFileSync(`${out}/${time}.png`, data)
  },
  done({ frame, time, game, map }) {
    const bus = game.actors.find((t) => t.id === id)
    assert(bus && bus.route === route, `lost ${id} at ${time}s, ${game.x},${game.z}`)
    const { x, z, yaw } = bus,
      m = bus.motion!
    const range = Math.hypot(x - game.x, z - game.z)
    assert.equal(m.fade, 1)
    delay = Math.max(delay, m.wait / m.speed)
    if (m.crossGap !== undefined && m.velocity < 0.5) queued++
    const parked = m.boarding !== undefined
    if (!boarding && parked) visits++
    boarding = parked
    let visible = false
    search: for (const mesh of map.actors.active) {
      if (!mesh.material || !mesh.instanceColor) continue
      for (let i = 0; i < mesh.count; i++) {
        mesh.getMatrixAt(i, matrix)
        const e = matrix.elements
        if (Math.hypot(e[12] - x, e[14] - z) > 0.001) continue
        visible = mesh.visible
        scale.setFromMatrixScale(matrix)
        assert(scale.toArray().every((n) => Math.abs(n - 12) < 0.00001))
        break search
      }
    }
    if (!visible) hidden++
    if (frame > 1) peak = Math.max(peak, Math.abs(yaw - last))
    last = yaw
    gap = Math.max(gap, range)
    if (!(frame % (hz * 10)) || (parked && m.boarding! < 0.014))
      console.log(
        time,
        game.x.toFixed(1),
        game.z.toFixed(1),
        game.d.toFixed(2),
        x.toFixed(1),
        z.toFixed(1),
        range.toFixed(1),
        visits,
        hidden,
      )
    const tyres = [-1, 1].map((s) => matrix.elements[13] + (s * 1.294 * matrix.elements[9]) / 12)
    low = Math.min(low, ...tyres)
    high = Math.max(high, ...tyres)
    if (out)
      trace.push({
        time,
        id,
        x,
        z,
        yaw,
        visible,
        fade: m.fade,
        scale: visible ? scale.toArray() : null,
        tyres,
        speed: m.velocity,
        crossGap: m.crossGap,
        pickup: game.taken.has(id) ? 'taken' : game.eligible(bus) ? 'eligible' : 'undersize',
        range,
        boarding: m.boarding,
      })
    return visits === expected && !boarding
  },
})
if (out) writeFileSync(`${out}/trace.json`, JSON.stringify(trace))
console.log({
  visits,
  hidden,
  peak,
  gap,
  low,
  high,
  delay,
  queued,
  time: ride.seconds,
  stalls: ride.stalls,
  count: ride.pickups.length,
})
assert.equal(visits, expected)
assert.equal(hidden, 0)
if (!east) assert(queued > 0, 'expected to brake for a queue before Central Green')
assert(low > 0.01 && high < 0.065)
assert(peak * hz < 0.5 && gap < 35)
