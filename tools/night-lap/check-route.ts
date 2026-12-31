/** Run with node --import tsx tools/night-lap/check-route.ts */
import assert from 'node:assert/strict'
import { at, finish, length, pit, pitEntry, pitExit, startFinish, turns } from '../../src/night-lap/course'

const signed = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))
function anchor(s: number, x: number, z: number, tolerance: number) {
  const q = at(s)
  assert(Math.hypot(q.x - x, q.z - z) < tolerance, `Missed mapped anchor at ${s} m`)
}

// Start and finish are different painted lines. A circuit wraps at the grid.
assert.equal(startFinish, 0)
assert(Math.abs(length - 4927) < 5)
anchor(startFinish, 913.8932, -740.0647, 0.01)
anchor(finish, 929.7634, -604.069, 0.01)
assert(Math.abs(length - finish - 136.92) < 0.02)
assert(Math.abs(at(0).yaw + 0.133) < 0.005)
assert.equal(pit.length, 27)
assert(pitEntry > turns[16] && pitEntry < turns[17] && Math.abs(pitExit - turns[1]) < 1)
anchor(pitEntry, pit[0][0], pit[0][1], 0.1)
anchor(pitExit, pit[pit.length - 1][0], pit[pit.length - 1][1], 1.5)
for (const s of [-12345.6, -0.01, 0, 0.01, ...turns, finish, length - 0.001]) {
  const p = at(s)
  for (const n of [-100, -1, 1, 120]) {
    const q = at(s + n * length)
    assert(Math.hypot(q.x - p.x, q.z - p.z) < 1e-7)
    assert(Math.abs(signed(q.yaw - p.yaw)) < 1e-7)
  }
}

// Test the turns by their signed heading changes across a 48 m window.
const expected = 'LRLLRRLRLLRLLRLRLLL'
assert.equal(turns.length, expected.length)
for (const [i, s] of turns.entries()) {
  assert(s > (turns[i - 1] ?? 0) + 45 && s < finish)
  const angle = signed(at(s + 24).yaw - at(s - 24).yaw)
  assert((expected[i] === 'L' ? -angle : angle) > 0.18, `Check T${i + 1}`)
}
anchor(2773.5, -358.8, -276.4, 1) // Anderson Bridge
anchor(2843.5, -304.1, -232.6, 1)
anchor(2941.7, -247, -188.1, 2) // Esplanade Bridge
anchor(3230, -193, -471.2, 1)
assert(turns[15] - turns[14] > 500)
for (let s = 3800; s < 4200; s += 2) {
  const p = at(s)
  assert(Math.abs(p.yaw - Math.PI / 2) < 0.18, 'Expected direct Raffles Avenue run')
  assert(p.z > -531 && p.z < -500)
}

// Check the seam, tangent, arc-length speed and both 3 m offsets at 5 cm
// intervals. An offset that reverses at a hairpin will fail the forward
// projection test even when the centreline itself is smooth.
const n = 100000
const ds = length / n
let p = at(0), before = at(-ds)
let winding = 0, distance = 0, minRadius = Infinity, speedError = 0, maxSteerRate = 0
let previousSteer = Math.atan(2.7 * signed(p.yaw - before.yaw) / ds)
for (let i = 1; i <= n; i++) {
  const q = at(i * ds)
  const dx = q.x - p.x, dz = q.z - p.z
  const chord = Math.hypot(dx, dz)
  const dy = signed(q.yaw - p.yaw)
  const tangent = Math.atan2(q.x - before.x, before.z - q.z)
  assert(Math.abs(signed(tangent - p.yaw)) < 0.00002)
  distance += chord
  winding += dy
  speedError = Math.max(speedError, Math.abs(chord / ds - 1))
  minRadius = Math.min(minRadius, chord / Math.abs(dy))
  // Steering proxy for a 2.7 m wheelbase, radians of steering change per metre.
  const steer = Math.atan(2.7 * dy / chord)
  maxSteerRate = Math.max(maxSteerRate, Math.abs(steer - previousSteer) / ds)
  previousSteer = steer
  const c = Math.cos(p.yaw), s = Math.sin(p.yaw)
  for (const side of [-3, 3]) {
    const x = dx + side * (Math.cos(q.yaw) - c)
    const z = dz + side * (Math.sin(q.yaw) - s)
    const advance = (x * s - z * c) / ds
    assert(advance > 0.63 && advance < 1.37, `Fold or jump near ${i * ds} m`)
  }
  before = p
  p = q
}
assert(Math.abs(winding + 2 * Math.PI) < 1e-8, 'Expected one anticlockwise lap')
assert(Math.abs(distance - length) < 0.05)
assert(speedError < 0.0015)
assert(minRadius > 8.5)
assert(maxSteerRate < 0.05)

// T8 and T14 revisit the same junction on different carriageways. Check
// separation of non-neighbouring road sections around the whole course.
const samples = Array.from({ length: Math.ceil(length / 2) }, (_, i) => at(i * 2))
let separation2 = Infinity
for (let i = 0; i < samples.length; i++) {
  const a = samples[i]
  for (let j = i + 25; j < Math.min(samples.length, i + samples.length - 25); j++) {
    const b = samples[j]
    separation2 = Math.min(separation2, (a.x - b.x) ** 2 + (a.z - b.z) ** 2)
  }
}
assert(separation2 > 26 ** 2)
console.log(
  `Night lap · ${length} m · ${turns.length} bends · minimum radius ${minRadius.toFixed(2)} m` +
  ` · peak speed error ${(speedError * 100).toFixed(3)}% · separation ${Math.sqrt(separation2).toFixed(2)} m`
)
