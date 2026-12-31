import assert from 'node:assert/strict'
import * as T from 'three'
import { mat } from '../../../src/art'
import { clearSeat, initialSize, landing, positionCargo, trimCargo } from '../../../src/cargo'
import { durian } from '../../../src/durian'
import { Grounding } from '../../../src/grounding'
import { LoadContact } from '../../../src/load-contact'
import { model } from '../../../src/props'
import { Pins } from '../../../src/swarm/seletar/pins'
import { flights, Trail } from '../../../src/swarm/seletar/trail'
import { steer } from './test'

// Reuse the same real steering inputs and run an undecorated control
// beside each trial. No fake awards, extra score or forced diameters.
for (const mode of ['direct', 'late', 'giant', 'steady']) {
  const giant = mode === 'giant'
  const g = new Trail(giant), control = new Trail(giant)
  g.steady = control.steady = mode === 'steady'
  const shell = durian(), camera = new T.PerspectiveCamera()
  shell.rotation.set(-0.243, 0, 0.039, 'YXZ')
  const support = new LoadContact(shell), ground = new Grounding()
  const cargo: T.Object3D[] = [], pins = new Pins(shell)
  const seats = new Map<T.Mesh, { anchor: T.Vector3, q: T.Quaternion, peak: number }>()
  const seen = new Set<number>()
  let vertices = 0, closest = Infinity
  g.pickup = t => {
    const index = trimCargo(cargo, t, g.elapsed)
    if (index === -2) return
    if (index >= 0) cargo.splice(index, 1)[0].removeFromParent()
    const piece = new T.Group()
    piece.add(new T.Mesh(model(t.k), mat))
    piece.userData = { item: t, original: initialSize(t, g.d), at: g.elapsed, d: g.d }
    landing(piece, shell, pins.pack(cargo), t, g.yaw, g.vx, g.vz, g.d, 0.32)
    shell.add(piece)
    cargo.push(piece)
  }
  const hz = 30
  for (let frame = 0; frame < 43 * hz; frame++) {
    const t = frame / hz, x = t < 6 ? 0 : t < 17 ? 15 : t < 28 ? -15 : 0
    const stick = mode === 'late' && t < 7 ? [0, 0, false] as const : steer(g, x, giant ? 3.8 : 0)
    for (let i = 0; i < 3; i++) {
      const { x, z } = g
      control.step(1 / 90, ...stick)
      g.step(1 / 90, ...stick)
      support.turn(g.x - x, g.z - z, g.d)
    }
    const { d, z } = g
    ground.update(g, d, 0, false)
    shell.position.set(g.x, d * 0.515 + 0.034, z)
    shell.scale.setScalar(d)
    // Simulate a phone rotating mid-flight at B, then returning to landscape.
    camera.aspect = t > 13 && t < 22 ? 0.48 : 1.78
    camera.updateProjectionMatrix()
    camera.position.set(g.x, d * (giant ? 2.7 : 1.7), z + d * (giant ? 2.32 : 3.14))
    camera.lookAt(shell.position)
    positionCargo(cargo, d, false, g)
    pins.update(g, cargo, camera)
    const load = pins.pack(cargo)
    assert.equal(load.length, cargo.length + g.spots.size)
    support.place(ground, load, d, 1 / hz, false)
    shell.updateMatrixWorld()
    for (const pin of load.slice(cargo.length)) {
      assert(pin instanceof T.Mesh && pin.parent === shell && pin.visible)
      const i = pin.userData.index
      assert(g.spots.has(i) && pin.name === flights[i].name + ' pin')
      if (!seats.has(pin)) {
        assert(!seen.has(i), 'a repeat pass must not award a second pin')
        seen.add(i)
        assert(clearSeat(pin.userData.direction, pin.userData.original))
        assert(pin.position.length() < 0.45, 'post seated in the peel')
        const eye = camera.position.clone().sub(shell.position).normalize()
        assert(eye.dot(pin.position.clone().applyQuaternion(shell.quaternion)) > 0, 'visible on award')
        seats.set(pin, { anchor: pin.position.clone(), q: pin.quaternion.clone(), peak: 0 })
      }
      const seat = seats.get(pin)!
      assert(pin.position.equals(seat.anchor) && pin.quaternion.equals(seat.q))
      seat.peak = Math.max(seat.peak, pin.scale.x)
      const m = pin.matrixWorld.elements, p = pin.geometry.attributes.position.array
      for (let k = 0; k < p.length; k += 3) {
        closest = Math.min(closest, m[1] * p[k] + m[5] * p[k + 1] + m[9] * p[k + 2] + m[13] - ground.floor)
        vertices++
      }
    }
  }
  assert(closest > -1e-5, 'no fin, strut, wing or propeller enters the ground')
  assert.equal(seats.size, 3)
  assert.equal(g.d, control.d)
  assert.equal(g.points, control.points)
  assert.equal(g.count, control.count)
  assert.deepEqual([...g.taken], [...control.taken])
  assert(cargo.length > 3)
  let triangles = 0, bytes = 0
  for (const [pin, seat] of seats) {
    assert.equal(seat.peak > pin.scale.x, !g.steady)
    const geom = pin.geometry
    assert.equal(pin.material, mat)
    assert.equal(pin.children.length, 0)
    triangles += geom.index!.count / 3
    bytes += geom.index!.array.byteLength
    for (const attribute of Object.values(geom.attributes)) bytes += attribute.array.byteLength
  }
  assert(triangles < 750 && bytes < 56 * 1024, 'keep all three souvenirs inexpensive')
  console.log(mode, { order: [...seen], cargo: cargo.length, triangles, bytes, vertices, closest })
}
