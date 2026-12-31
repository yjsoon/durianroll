import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import * as T from 'three'
import { Game } from '../../../src/game'
import { sandCrab } from '../../../src/sand-crab'
import { firstRider, corgi, mynah, macaque, isRider, pigeon, hen, rooster } from '../../../src/neighbours'
import { animateRiders, joinRide } from '../../../src/riders'
import { play } from '../../play-route/route'

const g = new Game(), shell = new T.Group()
const kinds = [firstRider, 9, corgi, mynah, macaque]
const pieces = [...kinds, 10, pigeon, hen, rooster, sandCrab].map((k, i) => {
  const p = new T.Group()
  p.add(new T.Mesh())
  joinRide(p, 'walk/seat/' + i, k)
  shell.add(p)
  return p
})
function sample(time: number) {
  g.streetTime = g.elapsed = time
  animateRiders(pieces, time, g)
  return pieces.map(p => (p.children[0] as T.Mesh).geometry)
}
const upright = sample(2)
shell.rotation.z = Math.PI
const inverted = sample(2)
assert(inverted.every((pose, i) => pose !== upright[i]), 'gravity should change every pose')
for (const [i, pose] of inverted.entries()) {
  assert.notDeepEqual(pose.attributes.position.array, upright[i].attributes.position.array, 'frozen limbs')
  assert.deepEqual(pose.attributes.color.array, upright[i].attributes.color.array, 'colour flash')
  assert.deepEqual(pose.index!.array, upright[i].index!.array, 'lost faces')
}
assert(sample(2).every((pose, i) => pose === inverted[i]), 'paused upside down')
shell.rotation.z = 0
assert(sample(2).every((pose, i) => pose === upright[i]), 'reuse poses after a turn')
g.lastHit = 1.9
g.hitPower = 1
assert(sample(2).every((pose, i) => pose !== upright[i]), 'react to a bump')
g.lastHit = 1.4
assert(sample(2).every((pose, i) => pose === upright[i]), 'settle after the bump')
g.steady = true
const steady = sample(3)
shell.rotation.z = Math.PI
g.traction.speed = 3
g.lastHit = 4.9
assert(sample(5).every((pose, i) => pose === steady[i]), 'steady camera suppresses gestures')
g.steady = false
for (const p of pieces) p.visible = false
assert(sample(6).every((pose, i) => pose === steady[i]), 'skip hidden riders')
for (const p of pieces) p.visible = true
shell.rotation.z = 0
g.traction.speed = 0
const resting = sample(6)
g.waterContact = true
assert(sample(6).some((pose, i) => resting[i] !== pose), 'paddle in water')
g.waterContact = false
g.traction.speed = 2
assert(sample(6).some((pose, i) => resting[i] !== pose), 'spin affects amplitude')

// Separate stress fixture: rebuild a crowded shell, replay identical times,
// and require the very same geometry buffers on every return.
shell.clear()
const geometry = new T.BufferGeometry(), material = new T.MeshBasicMaterial()
const poses = new Set<T.BufferGeometry>()
let spread = false
for (let cycle = 0; cycle < 20; cycle++) {
  for (let i = 0; i < 50; ++i) {
    const p = new T.Group()
    p.add(new T.Mesh(geometry, material))
    joinRide(p, 'local/seat/' + i, kinds[i % kinds.length])
    shell.add(p)
  }
  for (let j = 0; j < 120; ++j) {
    g.elapsed = g.streetTime = 10 + j / 30
    shell.rotation.x = j * Math.PI / 30
    animateRiders(shell.children, g.elapsed, g)
    const phases = new Set<T.BufferAttribute | T.InterleavedBufferAttribute>()
    for (const p of shell.children) {
      const mesh = p.children[0] as T.Mesh
      if (cycle) assert(poses.has(mesh.geometry), 'allocated another pose on re-entry')
      else poses.add(mesh.geometry)
      if (p.userData.rider.k === firstRider) phases.add(mesh.geometry.attributes.position)
      if (p.userData.rider.k === mynah) {
        const box = mesh.geometry.boundingBox!
        if (box.max.z > 0.55 && box.min.z < -0.55) spread = true
      }
    }
    if (j === 0) assert(phases.size >= 3, 'same outfit in lockstep')
  }
  shell.clear()
  assert.equal(shell.children.length, 0)
}
assert(spread, 'no broad wing silhouette')
console.log('20 re-entries × 50 riders;', poses.size, 'shared dressed poses, no new buffers after first pass')

const out = process.argv[2]
if (out) mkdirSync(out, { recursive: true })
// Track signed turns about the starting travel axis. Reversing back and
// forth through the same half turn must never count as a revolution.
for (const [start, hz, seconds, kind, filmFrom] of [
  ['orchard', 30, 14, firstRider, 1],
  ['cats', 20, 9, 9, 2.5],
  ['dogs', 30, 9, corgi, 2],
  ['birds', 30, 13, mynah, 7.5],
  ['macritchie', 60, 9, macaque, 2],
  ['otters', 20, 10, 10, 6],
] as const) {
  const last = new T.Quaternion(), delta = new T.Quaternion()
  const tracked = new Map<string, { min: number; max: number; poses: Set<T.BufferGeometry> }>()
  let spin = 0, wet = false, hit = false, images = 0, lowest = Infinity
  const r = await play({
    start, hz, seconds, size: start === 'otters' ? [360, 640] : [640, 360],
    controls: ({ time }) => {
      if (start === 'orchard' && time >= 8) return { forward: -1, boost: true }
      if (start === 'otters' && time >= 7) return { side: -1, boost: true }
      return { forward: 1, boost: time >= 8, zoom: -1 }
    },
    capture: ({ frame, time }) => !!out && time >= filmFrom && frame % (hz / 10) === 0,
    png: (_, png) => writeFileSync(`${out}/${start}-${String(images++).padStart(3, '0')}.png`, png),
    done: ({ frame, game, view }) => {
      const q = view.shell.quaternion
      if (frame > 1) {
        delta.copy(q).multiply(last.invert())
        const along = -delta.x * Math.cos(game.yaw) - delta.z * Math.sin(game.yaw)
        spin += Math.atan2(along, delta.w) / Math.PI
      }
      last.copy(q)
      if (game.lastHit > 5 && game.hitPower > 0.3) hit = true
      for (const p of view.stickers) {
        const ride = p.userData.rider
        if (!ride || p.userData.flying) continue
        const id = p.userData.item.id, mesh = p.children[0] as T.Mesh
        assert(game.taken.has(id) && p.visible && mesh.visible)
        if (game.waterContact) wet = true
        else {
          const v = mesh.geometry.attributes.position, m = mesh.matrixWorld.elements
          for (let i = 0; i < v.count; i++) {
            const y = m[1] * v.getX(i) + m[5] * v.getY(i) + m[9] * v.getZ(i) + m[13]
            lowest = Math.min(lowest, y - view.grounding.floor)
          }
        }
        if (kind === firstRider ? !isRider(ride.k) : ride.k !== kind) continue
        let run = tracked.get(id)
        if (!run) tracked.set(id, run = { min: spin, max: spin, poses: new Set() })
        run.min = Math.min(run.min, spin)
        run.max = Math.max(run.max, spin)
        run.poses.add(mesh.geometry)
      }
      return false
    },
  })
  const turns = Math.max(...Array.from(tracked.values(), t => t.max - t.min))
  console.log(start, hz, 'Hz', tracked.size, 'riders of target kind, turns', turns.toFixed(2), 'gap', lowest)
  assert(lowest >= -0.0001 && Number.isFinite(lowest), start + ' rider through floor')
  assert([...tracked.keys()].every(id => r.pickups.filter(p => p.id === id && p.d >= 4 * p.span).length === 1))
  if (start === 'otters') assert(wet && r.completed)
  else {
    assert(turns >= 2, start + ' needs two full turns')
    assert([...tracked.values()].some(t => t.max - t.min >= 2 && t.poses.size >= 7))
  }
  if (start === 'orchard') {
    assert(hit && r.completed && r.completed < 5)
    assert(r.trace.at(-1)!.x - r.trace[8].x > 40, 'failed to reverse out')
  }
}
