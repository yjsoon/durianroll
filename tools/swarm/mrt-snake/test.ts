import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import type { Canvas } from '@napi-rs/canvas'
import * as T from 'three'
import { MRT, MRTView } from '../../../src/mrt'
import { Game } from '../../../src/game'
import { LiteRenderer } from '../../../src/lite'
import { readLocation } from '../../../src/location'
import { inventory, readRoll, saves } from '../../../src/saves'
import { destination } from '../../../src/swarm/mrt-snake/coach'
import { touchesCar } from '../../../src/swarm/mrt-snake/rail'
import { play, type Frame } from '../../play-route/route'

const out = process.argv[2]
function proof(name: string, frames: number[]) {
  return {
    capture: ({ frame }: Frame) => !!out && frames.includes(frame),
    png: ({ frame }: Frame, bytes: Buffer) => writeFileSync(`${out}/${name}-${frame}.png`, bytes),
  }
}

// A legal-sized fruit going over the carriage on a high roof is not a catch.
const g = new Game()
g.mrt = new MRT([])
g.onDeck = false
const tail = g.mrt.byId.get('mC:EW12:12:5')!
g.x = tail.x
g.z = tail.z
g.roof = 35
g.d = 96
g.step(1 / 90, 0, 1)
assert(!g.taken.has(tail.id), 'caught the train through the air from 35 m')

// Both endpoints miss. The middle of the sweep just clears the roof
// of a level carriage at 14.21 m and brushes it at 14.19 m.
const level = { ...tail, x: 0, z: 0, lift: 10.5, yaw: 0, tilt: 0 }
g.x = 14
g.z = 0
g.roof = 14.19
assert(!touchesCar(level, g) && touchesCar(level, g, -14, 0))
g.roof = 14.21
assert(!touchesCar(level, g, -14, 0))

const ids = [5, 4, 3, 2, 1, 0].map(n => `mC:EW12:12:${n}`)
const start = readLocation(new URLSearchParams('at=1.2982038,103.8031658&heading=133&d=96'))!
const timetable = new MRT([])
for (const hz of [20, 30, 60] as const) {
  const chase = await play({
    hz, seconds: 7, start, fixedStart: true, size: hz === 20 ? [360, 640] : [960, 540],
    controls({ game, view, frame }) {
      if (frame === 4.5 * hz || frame === 6.8 * hz) {
        timetable.update(game.streetTime)
        const a = timetable.byId.get(ids[5])!, b = game.mrt!.byId.get(ids[5])!
        const lag = Math.hypot(a.x - b.x, a.z - b.z)
        assert(frame === 4.5 * hz ? lag > 8 : lag < 0.01, `braking lag ${lag} m`)
      }
      if (frame === 5 * hz) {
        const cars = view.stickers.filter(o => o.userData.item.k === -8 && o.parent === view.shell)
        assert.deepEqual(cars.slice(0, 2).map(o => o.userData.item.id), ids.slice(0, 2))
        if (hz === 30) {
          if (out) {
            // Inspection camera on the live pile. No moving, hiding or adding cargo.
            const r = new LiteRenderer(), camera = new T.PerspectiveCamera(35, 16 / 9, 0.1, 2000)
            r.setSize(960, 540)
            const aim = cars[0].getWorldPosition(new T.Vector3()).lerp(cars[1].getWorldPosition(new T.Vector3()), 0.5)
            camera.position.copy(aim).sub(view.shell.position).normalize().multiplyScalar(game.d * 1.95).add(view.shell.position)
            camera.lookAt(aim)
            r.render(view.scene, camera)
            writeFileSync(`${out}/pile.png`, (r.domElement as unknown as Canvas).toBuffer('image/png'))
          }
          const { x, z, d, yaw, count, elapsed, streetTime } = game
          const sticky = cars.map(({ position, quaternion, userData: u }) => ({
            p: position.toArray(), q: quaternion.toArray(), item: u.item, d: u.d, s: u.original,
          }))
          for (const slot of ['sgSave', 'sgMarketSave']) {
            saves.setItem(slot, JSON.stringify({ x, z, d, yaw, count, elapsed, streetTime, sticky, ...inventory(game) }))
            const fresh = new Game()
            fresh.mrt = new MRT([])
            const saved = readRoll(slot, fresh)!
            assert.deepEqual(saved.sticky.slice(0, 2).map(o => o.item.id), ids.slice(0, 2))
            fresh.mrt.update(saved.streetTime, new Set(saved.taken))
            assert(ids.every(id => !fresh.mrt!.byId.get(id)!.active))
          }
        }
      }
      return { forward: 1 }
    },
    ...proof(`chase${hz}`, [2 * hz, Math.round(3.4 * hz), 4 * hz, 5 * hz, 5.5 * hz, 6 * hz]),
  })
  const hits = chase.pickups.filter(p => p.kind === -8)
  console.log(hz, hits.map(p => `${p.id}@${p.elapsed.toFixed(2)}`))
  assert.deepEqual(hits.map(p => p.id), ids)
  assert(hits[0].elapsed > 3 && hits.slice(1).every((p, i) => p.elapsed - hits[i].elapsed >= 0.239))
}

const west = await play({
  start: { x: -4490, z: -575, yaw: 281 * Math.PI / 180, d: 96 }, hz: 30, seconds: 27,
  controls: ({ time }) => time < 21 ? {} : { forward: 1 }, ...proof('west', [660, 720, 780]),
})
const other = west.pickups.filter(p => p.kind === -8)
console.log('Westbound', other.map(p => p.id))
assert.deepEqual(other.map(p => p.id), [5, 4, 3, 2].map(n => `mC:EW02:0:${n}`))
for (const d of [4, 12]) {
  const run = await play({
    start: { x: -4790, z: -601, d, yaw: 0 }, hz: 30, seconds: 7,
    controls: ({ time }) => d === 4 || time < 3 ? { forward: 1 } : time < 4 ? { forward: -1 } : { side: 1 },
    ...proof(`deck${d}`, [60, 90, 120, 150, 180, 210]),
  })
  const z = run.trace.map(p => p.z)
  console.log('Deck', d, z.map(Math.round))
  assert(!run.pickups.some(p => p.kind === -8 || p.kind === -7))
  if (d === 4) assert(z.at(-1)! < -640)
  else assert(Math.min(...z) > -625 && Math.min(...z) < -618 && z[4] > -615 && run.trace.at(-1)!.x > -4765)
}

const m = new MRT([]), none = new Set<string>()
const shuttle = m.trains.find(t => t.path.key === 'CG00')!
const turn = (shuttle.cycle - shuttle.offset) / shuttle.speed
m.update(turn - 2)
assert.equal(destination(shuttle.cars[0]), 'Tanah Merah')
assert(shuttle.cars[0].tail)
m.update(turn + 2)
assert.equal(destination(shuttle.cars[0]), 'Changi Airport')
assert(shuttle.cars[5].tail)

const scene = new T.Scene(), view = new MRTView(scene, m)
const car = m.byId.get(ids[0])!, station = m.byId.get('mS:EW19')!
const watch = (t: number) => {
  view.update(-5510, -1088, 4, t, none)
  return new T.Vector3(car.x, car.lift!, car.z)
}
const arriving = watch(16), parked = watch(21)
assert(arriving.distanceTo(parked) > 30 && parked.distanceTo(watch(26)) === 0)
assert(parked.distanceTo(watch(32)) > 30)
let retained = 0, disposed = 0
for (let i = 0; i < 20; i++) {
  assert.equal(watch(23).distanceTo(parked), 0)
  const panel = view.root.getObjectByName('Pasir Ris') as T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>
  panel.material.map!.addEventListener('dispose', () => disposed++)
  view.update(0, 16000, 4, 23, none)
  if (!i) retained = view.root.children.length
  assert.equal(view.root.children.length, retained)
  assert(!view.root.children.some(o => o.visible))
  assert.equal(watch(24).distanceTo(parked), 0)
}
assert.equal(disposed, 20)
console.log('Away:', retained, 'cached batches, 0 visible;', disposed, 'tracked boards disposed')

// Follow the very same car across map cells through to Redhill.
const redhill = m.byId.get('mS:EW18')!
for (let t = 25; t <= 116; t++) {
  const { x, z } = car
  m.schedule(t, none)
  assert(m.near(x, z, 40).includes(car))
  assert(Math.hypot(car.x - x, car.z - z) < 26)
  if (t === 109) assert(Math.hypot(car.x - redhill.x, car.z - redhill.z) < 60)
}

// Sweep the camera ray across the edge of the elevated platform.
const point = (u: number, v: number) => new T.Vector3(station.x + u * Math.cos(station.yaw) + v * Math.sin(station.yaw),
  13, station.z - u * Math.sin(station.yaw) + v * Math.cos(station.yaw))
for (const gap of [0.1, 0.5]) {
  watch(23)
  const v = station.box.width / 2 + gap
  view.cover(point(-10, v), point(10, v), 1)
  const matrix = new T.Matrix4()
  const visible = view.root.children.some(o => {
    if (!(o instanceof T.InstancedMesh)) return false
    for (let i = 0; i < o.count; i++) {
      o.getMatrixAt(i, matrix)
      if (Math.hypot(matrix.elements[12] - station.x, matrix.elements[14] - station.z) < 0.002) return true
    }
    return false
  })
  assert.equal(visible, gap > 0.29)
}
if (out) {
  scene.fog = new T.Fog(0xbbe6ee, 150, 400)
  const r = new LiteRenderer(), camera = new T.PerspectiveCamera(38, 16 / 9, 0.05, 450)
  r.setSize(1120, 630)
  for (const [name, u, v, y] of [['cab', 18, 14, 6], ['curve', -56, 108, 92]] as const) {
    m.update(58, none)
    view.update(car.x, car.z, 4, 58, none)
    camera.position.set(car.x + u * Math.cos(car.yaw) + v * Math.sin(car.yaw), car.lift! + y,
      car.z - u * Math.sin(car.yaw) + v * Math.cos(car.yaw))
    const offset = name === 'cab' ? 2 : -55
    camera.lookAt(car.x + offset * Math.cos(car.yaw), car.lift! + 2, car.z - offset * Math.sin(car.yaw))
    r.render(scene, camera)
    writeFileSync(`${out}/${name}.png`, (r.domElement as unknown as Canvas).toBuffer('image/png'))
  }
}
