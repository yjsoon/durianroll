import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import * as T from 'three'
import { play, type Frame } from '../../play-route/route'
import { aisle, hallFloor, hallLocal, heading } from '../../../src/market'
import { box } from '../../../src/contact'
import { soffit } from '../../../src/void-deck'
import { maxCargo } from '../../../src/cargo'

const out = process.argv[2]
if (out) mkdirSync(out, { recursive: true })
const compare = process.argv.includes('--base')
const probe = new T.Vector3()
const deck = { x: 9228, z: -8520.3, yaw: -3.1416, d: 0.85 } // 521619 postal arrival
const ramp = { ...aisle(21, 1), yaw: heading, d: 2.5, hall: true }

for (const hz of [30, 20, 60] as const) {
  for (const name of ['deck', 'wall', 'large', 'ramp']) {
    const reverse = name === 'ramp', wall = name === 'wall'
    let floor = 0, side = 0, top = 0, low = Infinity, high = 0, angle = 0
    let marked = '', seen = 0, frames = 0, pressed = 0, escaped = false
    let firstTwo = 0, twoLow = Infinity, twoHigh = 0, twoSeen = 0, twoWorst = 0, flight = 0
    const last = new T.Quaternion()
    const result = await play({
      start: reverse ? ramp : name === 'large' ? { ...deck, d: 2.15 } : deck,
      hz, seconds: reverse ? 10 : wall ? 40 : name === 'large' ? 6 : 9,
      size: wall && hz === 20 ? [360, 640] : [640, 360],
      controls({ time, game }) {
        if (reverse) return { forward: time < 5 ? 1 : -1, boost: true }
        if (wall && game.z > -8506.75) {
          if (time < 35.5) return { side: -1, boost: true }
          if (time < 36) return { side: 1 }
        }
        return { forward: 1, boost: true }
      },
      capture: ({ time }) => hz === 30 && (wall ? [5, 35.5, 37] : [2, 4, 5, 6, 8]).includes(time)
        || wall && hz === 20 && time === 6,
      png({ time }, image) {
        if (out) writeFileSync(`${out}/${name}-${hz}-${time}.png`, image)
      },
      done({ view, game: g, frame }: Frame) {
        const { shell, stickers, grounding: ground, d } = view
        assert(stickers.length <= maxCargo)
        const pier = g.underBlock?.piers[0]
        if (wall && pier && box(g.x, g.z, pier.x, pier.z, pier.a, pier.w, pier.d, soffit).distance < g.d * 0.5)
          pressed++
        if (wall && pressed && g.z > -8498) escaped = true
        // Include all frames in persistence; rescan static pressure every second.
        if (!marked) marked = stickers.find(o => o.userData.item.k === (reverse ? 8 : 2) && !o.userData.flying)?.userData.item.id
        const present = marked && stickers.some(o => o.visible && o.userData.item.id === marked)
        if (marked) {
          if (frames++) angle += last.angleTo(shell.quaternion)
          last.copy(shell.quaternion)
          if (present) seen++
        }
        const height = (shell.position.y - ground.floor) / d
        low = Math.min(low, height)
        high = Math.max(high, height)
        if (marked && angle <= 4 * Math.PI) {
          firstTwo++
          if (present) twoSeen++
          twoLow = Math.min(twoLow, height)
          twoHigh = Math.max(twoHigh, height)
        }
        if (wall && frame > 7 * hz && frame < 35 * hz && frame % hz) return false
        // Independent check against the rendered triangles, not solver proxies.
        let bottom = 0, lintel = 0, arc = 0, edge = 0
        for (const o of stickers) o.traverseVisible(m => {
          if (!(m instanceof T.Mesh)) return
          const a = m.geometry.attributes.position
          for (let j = 0; j < a.count; j++) {
            probe.fromBufferAttribute(a, j).applyMatrix4(m.matrixWorld)
            const { x, y, z } = probe
            const u = reverse ? hallLocal(x, z).u : 0
            const level = reverse ? hallFloor(u) + 0.063 + (u > 35 && u < 46 ? 0.031 : 0) : ground.floor
            bottom = Math.max(bottom, level - y)
            if (pier) {
              if (o.userData.flying) arc = Math.max(arc, y - soffit)
              else lintel = Math.max(lintel, y - soffit)
              edge = Math.max(edge, -box(x, z, pier.x, pier.z, pier.a, pier.w, pier.d, soffit).distance)
            }
            if (reverse && u >= 35 && u <= 45) edge = Math.max(edge, Math.abs(hallLocal(x, z).v) - 2.381)
          }
        })
        floor = Math.max(floor, bottom)
        side = Math.max(side, edge)
        top = Math.max(top, lintel)
        flight = Math.max(flight, arc)
        if (marked && angle <= 4 * Math.PI) twoWorst = Math.max(twoWorst, bottom, edge, lintel, arc)
        return false
      },
    })
    const { updateMs, viewMs, captures, rasterMs, mapBytes, loadMs, trace } = result
    console.log(JSON.stringify({ name, hz, low, high, floor, side, top, marked, seen, frames,
      firstTwo, twoLow, twoHigh, twoSeen, twoWorst, flight,
      turns: angle / (2 * Math.PI), pressed, escaped, updateMs, viewMs, captures, rasterMs, mapBytes, loadMs,
      before: trace[0].scene, after: trace.at(-1)!.scene }))
    assert(marked && seen > 0 && floor < 1e-5)
    if (reverse) assert(hallLocal(trace[5].x, trace[5].z).u > 40 && hallLocal(trace[10].x, trace[10].z).u < 30)
    else if (wall) assert(pressed >= hz * 30 && escaped)
    else assert(trace.at(-1)!.z > -8490 && angle > 4 * Math.PI)
    if (!compare) {
      assert(flight < 1e-5, `${name}: pickup arc through ceiling by ${flight}`)
      assert(side < 1e-5 && top < 1e-5, `${name}: side ${side}, ceiling ${top}`)
      assert.equal(seen, frames)
    }
  }
}
