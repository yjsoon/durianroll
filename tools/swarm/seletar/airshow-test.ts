import assert from 'node:assert/strict'
import * as T from 'three'
import { Airshow, flightPosition } from '../../../src/swarm/seletar/airshow'
import { Trail, flights, departure } from '../../../src/swarm/seletar/trail'

const scene = new T.Scene(),
  g = new Trail(),
  air = new Airshow(scene)
const planes = flights.map((f) => scene.getObjectByName(f.name) as T.Group)
const shadows = scene.children.filter((o) => o.name === 'Runway shadow') as T.Mesh<
  T.BufferGeometry,
  T.MeshBasicMaterial
>[]
const trainers = flights.map((f) => scene.getObjectByName('Salute ' + f.gate) as T.Group)
const smoke = scene.getObjectByName('Formation ribbons') as T.Mesh
const frame = (time: number) => {
  g.streetTime = time
  air.update(g)
  scene.updateMatrixWorld(true)
}
const close = (a: number, b: number, tolerance = 1e-6) => assert(Math.abs(a - b) < tolerance, `${a} vs ${b}`)

const hz = 120
const box = new T.Box3(),
  other = new T.Box3()
// Conservative envelopes for field.ts's tower, hangars, trees and windsock.
const scenery = [
  [23, 12, -71, 9, 26, 9],
  [0, 6, -87, 340, 12, 26],
  [0, 2, -62, 160, 4, 13],
  [-26, 2.5, -15, 6, 5.5, 3],
].map(([x, y, z, w, h, d]) =>
  new T.Box3().setFromCenterAndSize(new T.Vector3(x, y, z), new T.Vector3(w, h, d)),
)
function clearOfScenery(plane: T.Group) {
  box.setFromObject(plane, true)
  for (const obstacle of scenery) assert(!box.intersectsBox(obstacle), plane.name + ' vs scenery')
}
let spacing = Infinity,
  error = 0,
  peak = 0
for (let k = 0; k <= 33 * hz; k++) {
  const time = k / hz
  frame(time)
  assert(!smoke.visible)
  for (const [i, f] of flights.entries()) {
    const p = flightPosition(i, time),
      prev = flightPosition(i, time - 1 / hz)
    const obj = planes[i],
      wheels = obj.children.at(-1)!,
      shade = shadows[i]
    assert(p.lift >= 0 && p.gear >= 0 && p.gear <= 1)
    assert(Math.abs(p.bank) < 0.45)
    assert(obj.visible)
    close(obj.position.x, p.x)
    close(obj.position.y, p.y)
    close(obj.position.z, p.z)
    // Adjacent frames including the wrap must be physically continuous.
    peak = Math.max(peak, Math.hypot(p.x - prev.x, p.y - prev.y, p.z - prev.z) * hz)
    assert(Math.acos(Math.cos(p.yaw - prev.yaw)) * hz < 1.1)
    assert(Math.abs(p.pitch - prev.pitch) * hz < 0.3)
    assert(Math.abs(p.bank - prev.bank) * hz < 0.4)
    if (Math.abs(p.t) <= 0.91) {
      const a = departure(i, time)
      close(p.x, a.x)
      close(p.z, -34)
      close(p.pitch, a.pitch)
      close(p.lift, a.y)
      close(p.y, a.y + 0.123 * f.size, 0.025)
    }
    if (p.lift === 0) {
      assert(wheels.visible && p.gear === 1)
      assert(Math.abs(p.z + 34) <= 3.701 && Math.abs(p.x) < 170)
      error = Math.max(error, Math.abs(box.setFromObject(wheels, true).min.y + 0.018))
      assert(shade.visible && shade.material.opacity > 0.3)
      assert(shade.position.x > p.x && shade.position.z < p.z)
    }
    if (p.lift > 30) assert(!shade.visible && wheels.visible === (i === 1))
    if (k % 4 === 0) {
      clearOfScenery(obj)
      for (const part of obj.children)
        if (part !== wheels)
          assert(box.setFromObject(part, true).min.y > 0.25, f.name + ' prop or tail strike')
    }
    if (k % 20 === 0) {
      const q = flightPosition(i, time + 330000)
      close(p.x, q.x)
      close(p.y, q.y)
      close(p.z, q.z)
    }
    for (let j = 0; j < i; j++) spacing = Math.min(spacing, obj.position.distanceTo(planes[j].position))
  }
}
assert(peak < 76)
assert(spacing > 50)
assert(error < 0.0005)

// Seek into an approach after a long pause and check the actual meshes.
frame(330023)
for (const [i, plane] of planes.entries()) {
  const p = flightPosition(i, 23)
  close(plane.position.x, p.x)
  close(plane.position.y, p.y)
  close(plane.position.z, p.z)
}

// Any of the three passes may complete the set. Even after a missed lap,
// trainers and their trails stay clear of traffic and enter beyond the fog.
const vertex = new T.Vector3()
for (const i of [0, 1, 2])
  for (const offset of [-0.85, 0, 0.85]) {
    g.finished = 38.5 + 11 * i + offset
    for (let k = 0; k < 12 * 30; k++) {
      frame(g.finished + k / 30)
      assert.equal(smoke.visible, k < 11.5 * 30)
      for (const trainer of trainers) {
        assert.equal(trainer.visible, smoke.visible)
        if (!trainer.visible) continue
        if (k % 4 === 0) clearOfScenery(trainer)
        if (k === 0 || k === 344) assert(Math.abs(trainer.position.x) > 216)
        for (const plane of planes) {
          if (plane.position.distanceTo(trainer.position) > 25) continue
          assert(!box.setFromObject(plane, true).intersectsBox(other.setFromObject(trainer, true)))
        }
      }
      if (!smoke.visible) continue
      const position = smoke.geometry.getAttribute('position')
      for (let j = 0; j < position.count; j++)
        assert(smoke.geometry.boundingSphere!.containsPoint(vertex.fromBufferAttribute(position, j)))
    }
  }
console.log(
  `Seletar circuit at ${hz} Hz, peak ${peak.toFixed(1)} m/s, spacing ${spacing.toFixed(1)} m, wheel error ${(error * 1000).toFixed(3)} mm. Nine flypasts clear.`,
)
