import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { createCanvas } from '@napi-rs/canvas'
import { Matrix4, Vector3 } from 'three'
import { Actors } from '../../../src/actors'
import { PlatformQueue } from '../../../src/boarding'
import { busBody, distantBus } from '../../../src/bus-body'
import { Game } from '../../../src/game'
import { Traffic } from '../../../src/traffic'
import { directory, stopView } from '../../../src/bus-stops'
import { advance } from '../../../src/motion'

const read = (name: string) => JSON.parse(gunzipSync(readFileSync(`public/map/${name}.bin`)).toString())
const game = new Game()
const city = new Traffic(read('life'), read('turns'))
const stops = new Map(directory(city, game).map((s) => [s.code, s]))
Object.assign(globalThis, { document: { createElement: () => createCanvas(8, 8) } })
for (const route of ['33', '123', '107']) {
  const sizes = [
    busBody(route, 'TEST'),
    busBody(route, 'TEST', true),
    distantBus(route !== '123', route === '107'),
  ].map((g) => {
    g.computeBoundingBox()
    return g.boundingBox!.getSize(new Vector3()).multiplyScalar(12)
  })
  for (const s of sizes) assert(s.distanceTo(sizes[0]) < 0.001, `LOD: ${route} ${s.toArray()}`)
}
for (const [route, dest, origin, ...calls] of [
  ['33', 'KENT RIDGE', '10141', '10151', '10161', '10171'],
  ['33', 'BEDOK', '10149', '06049', '06029'],
  ['123', 'BEACH STN', '10141', '10151', '10161', '10379', '10369'],
]) {
  const stop = stops.get(origin)!
  const { wait } = stopView(city, game, stop, route)
  const bus = city.street(stop.service.id).objects.find((b) => b.route === route && b.dest === dest)!
  const m = bus.motion!,
    course = m.course!
  const start = stop.service.at
  console.log(bus.id, dest, 'metres after departure', course.end - start)
  const halts = m.halts!.slice(m.halts!.indexOf(start))
  assert.equal(halts.length, calls.length + 1, `${route} ${origin} must reach ${calls}`)
  for (const [i, at] of halts.entries()) {
    const code = [origin, ...calls][i]
    const t = wait + 2.35 + (at - start + i * m.dwell!) / m.speed
    advance(bus, t + 1, 0, game)
    assert(m.boarding && m.fade === 1)
    const { x, z } = stops.get(code)!
    assert(Math.hypot(bus.x - x, bus.z - z) < 12, code)
    const scene = city.around(x, z, 1.15, t + 1)
    assert.equal(scene.filter((it) => it.id === bus.id).length, 1)
    const stop = scene.find((it) => it.id === 'stop' + code)!
    const q = new PlatformQueue(stop)
    q.tick(game, [bus])
    assert(q.boarding && q.exit.visible, `${route} not boarding at ${code}`)
    if (code === '10151' && route === '123') {
      assert.equal(stop.placard![2], '33')
      const wrong = new PlatformQueue(stop)
      wrong.tick(game, [{ ...bus, route: '12' }])
      assert(!wrong.boarding && !wrong.exit.visible, '12 is not 123')
    }
  }
  const exit = wait + 2.35 + (course.end - start + halts.length * m.dwell!) / m.speed
  // After the final dwell only the last 21 m may dissolve. Don't mistake
  // leaving the player's draw radius for retirement at the course boundary.
  // The atlas ends sooner on 123. Still clear the entire 69 m near-detail
  // zone around the final stop before starting the 21 m fade.
  assert(course.end - halts.at(-1)! > 69 + 21)
  for (let t = exit - (course.end - halts.at(-1)!) / m.speed; t < exit; t += 0.05) {
    advance(bus, t, 0, game)
    if (t < exit - 21 / m.speed) assert.equal(m.fade, 1)
    else assert(m.fade < 1)
  }
  const period = (course.end - course.start + m.halts!.length * m.dwell!) / m.speed
  const scene = new Actors(),
    camera = new Vector3(),
    transform = new Matrix4()
  const viewer = new Game()
  Object.assign(viewer, { x: stop.x, z: stop.z + (origin === '10141' ? 8 : -8), d: 1.15, onDeck: false })
  viewer.items = [bus]
  let retained = 0
  for (let i = 0; i < 20; i++) {
    // Seek back across the stop and skip half a second. Reverse the camera
    // across the road so the subject stays in the instance set on both sides.
    for (const seconds of [4, 9, 9.5, 24, 32, 4]) {
      advance(bus, wait + i * period + seconds, 0, viewer)
      const dx = bus.x - viewer.x,
        dz = bus.z - viewer.z,
        distance = Math.hypot(dx, dz)
      for (const side of [-1, 1]) {
        scene.update(
          viewer,
          camera.set(viewer.x + (4 * side * dz) / distance, 3, viewer.z - (4 * side * dx) / distance),
        )
        assert.equal(scene.active.size, 1)
        const [mesh] = scene.active
        mesh.getMatrixAt(0, transform)
        assert(new Vector3().setFromMatrixScale(transform).distanceTo(new Vector3(12, 12, 12)) < 1e-5)
        assert.equal(mesh.geometry.index!.count < 900, distance > 69)
      }
    }
    advance(bus, exit + i * period - 0.001, 0, viewer)
    assert(m.fade < 0.01 && !viewer.taken.has(bus.id))
    scene.update(viewer, camera)
    assert.equal(scene.active.size, 0)
    if (!i) retained = scene.root.children.length
    assert.equal(scene.root.children.length, retained)
  }
  console.log(dest, '20 cycles; root children after leaving', retained)
  if (origin === '10141') {
    // Northern tyre track must clear the southern lip of the Blk 18
    // splitter island (src/survey.ts). Check contact points, not the centre.
    for (let f = start; f < start + 32; f += 0.05) {
      const p = { x: 0, z: 0, yaw: 0 }
      course.at(f, p)
      for (const axle of route === '33' ? [-2.872, 3.284] : [-4.107, -2.861, 3.11]) {
        const x = p.x + axle * Math.cos(p.yaw) + 1.27 * Math.sin(p.yaw)
        const z = p.z - axle * Math.sin(p.yaw) + 1.27 * Math.cos(p.yaw)
        if (x > -2642.6 && x < -2620) assert(z > -97.7, `median ${x},${z}`)
      }
    }
  }
  if (route === '123') {
    const track = []
    for (let f = halts[2] + 90; f < halts[2] + 240; f += 0.1) {
      const p = { x: 0, z: 0, yaw: 0 }
      course.at(f, p)
      const point = (along: number, right = 0) =>
        new Vector3(
          p.x + along * Math.cos(p.yaw) + right * Math.sin(p.yaw),
          0,
          p.z - along * Math.sin(p.yaw) + right * Math.cos(p.yaw),
        )
      track.push({ front: point(3.11), rear: point(-2.861), outside: point(6, 1.27), yaw: p.yaw })
    }
    // Nearest distance between the two axle traces at Lower Delta.
    let cut = 0,
      sweep = 0
    for (const p of track.slice(120, -120)) {
      cut = Math.max(cut, Math.min(...track.map((q) => q.front.distanceTo(p.rear))))
      sweep = Math.max(sweep, Math.min(...track.map((q) => q.rear.distanceTo(p.outside))))
    }
    const angle = track.at(-1)!.yaw - track[0].yaw
    console.log('Lower Delta: radians, rear cut-in, outer nose from rear track (m)', angle, cut, sweep)
    assert(angle > 1 && cut > 0.4 && cut < 2 && sweep > cut + 1.27 && sweep < 5)
  }
  if (dest === 'KENT RIDGE') {
    // Isolated boundary fixture: steer from outside reach at a dwelling 33.
    for (const d of [47.99, 48]) {
      const roll = new Game()
      Object.assign(roll, { d, streetTime: wait + 3, onDeck: false, x: stop.x, z: stop.z + 45, yaw: 0 })
      roll.items = [bus]
      assert(Math.hypot(roll.x - bus.x, roll.z - bus.z) > roll.reach(bus))
      for (let i = 0; i < 90; i++) roll.step(1 / 60, 0, 1, true)
      assert.equal(roll.taken.has(bus.id), d === 48)
      console.log(d, bus.id, roll.taken.has(bus.id) ? 'collected' : 'undersize')
    }
  }
}

// Full map, steering, boost, collisions, cargo and renderer.
await import('./follow')
