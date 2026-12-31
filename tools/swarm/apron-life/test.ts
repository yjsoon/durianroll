import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import * as T from 'three'
import { AirTraffic, frequency } from '../../../src/aviation'
import { planeHunt } from '../../../src/changi'
import { departure } from '../../../src/swarm/jewel-interior/trip'
import { play } from '../../play-route/route'

const fleet = new AirTraffic()
const jet = fleet.byId.get('air/apron-life/0')
assert(jet, 'A-pier arrival stays on the timetable through pushback')
const empty = new Set<string>()
fleet.update(10, empty)
assert(jet.active && !jet.lift && !jet.speed)
fleet.update(44, empty)
assert(jet.active && !jet.lift && jet.speed > 0)
const frozen = { ...jet }
fleet.update(44, empty)
assert.deepEqual(jet, frozen)
const reload = new AirTraffic()
reload.update(44, empty)
assert.deepEqual(reload.byId.get(jet.id), frozen)
reload.update(44, new Set([jet.id]))
reload.update(48, new Set([jet.id]))
assert(!reload.apron.gate.active && reload.apron.train.active && !reload.apron.attendance)

// One full schedule at 20 Hz. Bound both planes by discs slightly larger
// than half the longest dimension, including the existing parked fleet.
let clearance = Infinity, rotation = Infinity
const climbs = new Set<string>()
const jets = [...fleet.byId.values()].filter(a => a.k === -9)
for (let frame = 0; frame < 36 * frequency * 20; frame++) {
  fleet.update(frame / 20, empty)
  for (const a of fleet.apron.flights) {
    if (a.active && a.age >= 58 && a.age < 59 && a.lift > 4) climbs.add(a.id)
    if (!a.active || a.lift) continue
    assert(a.gear)
    if (a.pitch && a.age > 53) rotation = Math.min(rotation, a.speed)
    for (const b of jets) if (b !== a && b.active && b.lift < 25) {
      const gap = Math.hypot(a.x - b.x, a.z - b.z) - 0.54 * (a.s + b.s)
      clearance = Math.min(clearance, gap)
    }
  }
}
console.log('Minimum gap (m), rotation (m/s), lift-offs:', clearance, rotation, climbs.size)
assert(clearance > 15 && rotation > 75 && rotation < 95 && climbs.size === 6)

const out = process.argv[2]
if (out) mkdirSync(out, { recursive: true })
function save(name: string, data: Buffer) {
  if (out) writeFileSync(`${out}/${name}.png`, data)
}
const { at: [x, z], diameter: d, yaw } = planeHunt
const start = { x, z, d, yaw }
for (const hz of [20, 30, 60] as const) {
  const run = await play({
    start, hz, seconds: 5,
    enter({ game }) { game.spotting = true },
    controls: ({ time }) => time < 1.8 ? { forward: 1, side: 0.65 } :
      time < 3.1 ? { forward: 1, side: -0.1 } : time < 4 ? { side: -1 } : {},
    capture: ({ frame }) => !!out && hz === 30 && [1, 91, 112, 149].includes(frame),
    png: ({ frame }, data) => save('roll-' + frame, data),
  })
  const catches = run.pickups.filter(p => p.id.startsWith('air/'))
  console.log(hz, catches.map(p => [p.id, p.elapsed.toFixed(2)]))
  assert.deepEqual(catches.filter(p => p.id.startsWith('air/apron-life/')).map(p => p.id), [fleet.apron.train.id, jet.id])
  assert.equal(run.stalls.length, 0)
}

// Deliberately pass west of the jet. Steer back from the far side.
const recovery = await play({
  start, hz: 20, seconds: 8,
  controls({ time, game }) {
    if (time < 4) return { forward: 1, side: -0.52 }
    const a = game.air!.apron.gate
    if (!a.active) return {}
    const dx = a.x - game.x, dz = a.z - game.z, r = Math.max(1, Math.hypot(dx, dz))
    return { side: (dx * Math.cos(yaw) + dz * Math.sin(yaw)) / r,
      forward: (dx * Math.sin(yaw) - dz * Math.cos(yaw)) / r }
  },
  capture: ({ time }) => !!out && (time === 4 || time === 7),
  png: ({ time }, image) => save('recover-' + time, image),
})
const back = recovery.pickups.find(p => p.id === jet.id)
console.log('Miss then recover:', back?.elapsed)
assert(back && back.elapsed > 4)

// One unbroken observation. Switch lenses, not player poses.
const shots = new Map([[1,'arrival'],[17,'bags'],[30,'hitch'],[47,'push'],[68,'clear'],[98,'taxi'],[144,'wide']])
let contact = 0
await play({
  start, hz: 20, seconds: 145, size: [900, 540],
  enter({ game }) { game.spotting = true },
  controls({ game }) {
    const apron = game.air!.apron
    apron.watching = apron.gate
    return {}
  },
  capture({ time, game, map, view }) {
    if (time === 10 || time === 17) {
      // The arriving train used to run underneath the camera controls.
      const carts = map.airport.root.getObjectsByProperty('name', 'Bag cart').filter(o => o instanceof T.Group)
      assert.equal(carts.length, 3)
      for (const cart of carts) {
        const p = cart.getWorldPosition(new T.Vector3()).project(view.camera)
        assert(Math.abs(p.x) < 1 && (1 - p.y) * 270 < 540 - 92, 'cart behind the desk')
      }
    }
    if (shots.has(time)) {
      const a = game.air!.apron.watching!
      const mesh = map.airport.root.getObjectByName(a.name + ' · ' + a.id) as T.Mesh
      assert(mesh.visible && a.gear && !a.lift)
      const y = new T.Box3().setFromObject(mesh, true).min.y
      contact = Math.max(contact, Math.abs(y - map.floor(a.x, a.z) - 0.08))
    }
    return !!out && shots.has(time)
  },
  png: ({ time }, data) => save(shots.get(time)!, data),
  done({ frame, game, map }) {
    if (frame !== 2900) return false
    // Separate renderer fixture. Check the tyre vertices at touchdown
    // and just before lift-off, when pitching about the centre would sink them.
    const root = map.airport.root
    const traffic = game.air!
    const wide = traffic.apron.flights[1]
    for (const time of [2 * frequency, 18 * frequency + 54.95]) {
      traffic.update(time, empty)
      traffic.apron.watching = wide
      map.airport.update(game, map.floor)
      const body = root.getObjectByName(wide.name + ' · ' + wide.id)!
      assert(body.visible && wide.gear && !wide.lift && wide.pitch > 0.03)
      const low = new T.Box3().setFromObject(body, true).min.y
      contact = Math.max(contact, Math.abs(low - map.floor(wide.x, wide.z) - 0.078))
    }
    traffic.update(game.streetTime, game.taken)
    traffic.apron.watching = undefined
    map.airport.update(game, map.floor)
    // Hide the airport as on island pickup, then re-enter at the same
    // clock. Count even invisible allocations.
    function retained() {
      const meshes = new Set(), geometry = new Set(), materials = new Set()
      root.traverse(o => {
        if (o instanceof T.Mesh) {
          meshes.add(o); geometry.add(o.geometry); materials.add(o.material)
        }
      })
      return [meshes.size, geometry.size, materials.size, game.air!.byId.size, game.streetTime]
    }
    const before = retained()
    for (let i = 0; i < 20; i++) {
      game.taken.add('i0')
      map.airport.update(game, map.floor)
      assert(!root.visible)
      game.taken.delete('i0')
      map.airport.update(game, map.floor)
      assert(root.visible)
      assert.deepEqual(retained(), before)
    }
    console.log('Wheel error (m); retained meshes, geometries, materials, actors, clock:', contact, before)
    assert(contact < 0.06)
    return true
  },
})
if (out) for (const terminal of [false, true]) await play({
  start: { ...departure(terminal), d: 3.2 }, hz: 20, seconds: 1,
  controls: () => ({ forward: 1 }), capture: ({ frame }) => frame === 20,
  png: (_, data) => save(terminal ? 'public' : 'jewel', data),
})
