// node --import tsx tools/swarm/paw-steps/test.ts
// Check the integrated gait against the previous one. No browser or network.
import assert from 'node:assert/strict'
import type { BufferGeometry } from 'three'
import { isDog, paw, pawFrames, pawTravel, stride } from '../../../src/swarm/paw-steps/gait'
import { breeds, measure, sources } from './slip'

const tau = 2 * Math.PI
const { before, after } = await sources()
const xyz = (g: BufferGeometry) => g.attributes.position.array
const bytes = (g: BufferGeometry) =>
  Object.values(g.attributes).reduce((n, a) => n + a.array.byteLength, 0) + g.index!.array.byteLength

// The curve itself. A planted paw must lose exactly the ground the body gains,
// and leave and meet the ground without a jump in position or speed.
for (const short of [false, true]) {
  const k = short ? breeds.corgi : breeds.Special
  const world = (u: number) => paw(short, u * tau)[0] + stride(k) * u
  let planted = 0
  const n = 4800
  for (let i = 0; i < n; i++) {
    const [u, v] = [i / n, (i + 1) / n]
    const [a, b] = [paw(short, u * tau), paw(short, v * tau)]
    assert(a[1] >= 0 && a[1] <= (short ? 0.052 : 0.076) + 1e-9, 'paw under the ground or over its old lift')
    assert(Math.abs(b[0] - a[0]) < 0.001 && Math.abs(b[1] - a[1]) < 0.0002, 'paw jumps')
    if (a[1] === 0 && b[1] === 0) {
      planted++
      assert(Math.abs(world(v) - world(u)) < 1e-12, 'planted paw moves over the ground')
    } else if (a[1] < 1e-5) assert(Math.abs(world(v) - world(u)) < 3e-5, 'paw scuffs as it lands or lifts')
  }
  assert(Math.abs(planted / n - 0.42) < 0.002, 'time on the ground')
  assert.deepEqual(paw(short, Math.PI), [0, 0], 'mid-stance under the hip')
  assert(Math.abs(paw(short, 0)[1] - (short ? 0.052 : 0.076)) < 1e-9, 'highest mid-swing')
}
assert.deepEqual([10, 105, 111, 115, 108, 109].map(pawFrames), [12, 12, 12, 12, 16, 16], 'only dogs get more poses')
assert(isDog(108) && isDog(109) && !isDog(105))

// The meshes. Same vertices in every pose, nothing through the pavement,
// fore and rear paws on one flank never trade places.
for (const [name, k] of Object.entries(breeds)) {
  const still = after.pet(k)
  const poses = Array.from({ length: 16 }, (_, i) => after.pet(k, (i * tau) / 16))
  for (const g of poses) {
    assert.deepEqual(g.index!.array, still.index!.array)
    assert(xyz(g).every(Number.isFinite))
    g.computeBoundingBox()
    assert(g.boundingBox!.min.y > -0.002, name + ' paw through the pavement')
  }
  for (let i = 0; i < 640; i++) {
    const t = (i * tau) / 640
    assert(0.152 + paw(k === breeds.corgi, t)[0] - (-0.249 + paw(k === breeds.corgi, t + Math.PI)[0]) > 0.115, name + ' rear paw lands on the front paw')
  }
  // Riding the durian and standing in the collection are not this change.
  assert.deepEqual(xyz(still), xyz(before.pet(k)), name + ' standing pose changed')
  for (let i = 0; i < 24; i++)
    assert.deepEqual(xyz(after.pet(k, i * 0.37, true)), xyz(before.pet(k, i * 0.37, true)), name + ' paddling changed')
  assert.equal(bytes(still), bytes(before.pet(k, 1)))
  console.log(`${name}: ${still.index!.count / 3} triangles, ${(bytes(still) / 1024).toFixed(0)} KB a pose, 16 poses`)
}

// Only the legs change. Every dog, cat, otter and bird is where it was, and
// every other animal keeps its phase.
for (const pack of [1, 2, 3, 4, 5, 6, 7]) {
  const c = [0, 0, 240, 30, 2 | (pack << 3) | (2 << 6)]
  const [was, now] = [before, after].map((s) => s.corridor(c, 0, 4096, 2048))
  assert.equal(now.length, was.length)
  assert(now.length > 2, 'the corridor needs animals as well as walkers')
  for (const [i, item] of now.entries()) {
    const old = was[i]
    assert.deepEqual([item.id, item.k, item.s, item.r], [old.id, old.k, old.s, old.r])
    if (isDog(item.k)) {
      assert.equal(old.motion!.pace, item.s * 0.87)
      assert.equal(item.motion!.pace, item.s * (item.k === breeds.corgi ? 0.58 : 0.6))
    } else assert.equal(item.motion!.pace, old.motion!.pace)
  }
  for (let tick = 0; tick < 2400; tick += 7)
    was.forEach((a, i) => {
      const b = now[i]
      before.advance(a, tick / 30, 1 / 30, { x: 1e6, z: 1e6, d: 0.6 })
      after.advance(b, tick / 30, 1 / 30, { x: 1e6, z: 1e6, d: 0.6 })
      assert.deepEqual([b.k, b.x, b.z, b.yaw, b.motion!.velocity], [a.k, a.x, a.z, a.yaw, a.motion!.velocity])
      if (!isDog(a.k)) assert.equal(b.motion!.phase, a.motion!.phase)
      assert.equal(b.motion!.peck, a.motion!.peck)
    })
}

// The legs follow ground covered, through the eased stop and pivot at each end.
for (const hz of [20, 30, 60]) {
  const dogs = after.corridor([0, 0, 240, 0, 1 | (7 << 3) | (2 << 6)], 0, 6144, 0).filter((t) => isDog(t.k))
  assert(dogs.length > 1)
  for (const it of dogs) {
    const m = it.motion!
    let last: number | undefined,
      first = 0,
      ground = 0,
      x = 0,
      yaw = 0
    for (let tick = 0; tick <= 120 * hz; tick++) {
      after.advance(it, tick / hz, 1 / hz, { x: 1e6, z: 1e6, d: 0.6 })
      if (last !== undefined) {
        const step = ((m.phase - last) * m.pace) / tau
        assert(step >= 0 && step < (m.speed * 1.9) / hz, 'legs run backwards or skip')
        ground += Math.abs(it.x - x) + it.s * 0.2 * Math.abs(it.yaw - yaw)
      } else first = m.phase
      ;[last, x, yaw] = [m.phase, it.x, it.yaw]
    }
    const paced = ((m.phase - first) * m.pace) / tau
    assert(Math.abs(paced / ground - 1) < 0.01, `legs covered ${paced} m over ${ground} m of ground`)
  }
}
// Clear of both ends the helper is the path distance, less the ground lost in earlier stops.
assert(Math.abs(pawTravel(64, 24, 0.49, 16, true, 1, 0) - (2 * 23.51 + 16 - 0.245)) < 1e-12)
assert(Math.abs(pawTravel(40, 24, 0.49, 8, false, 1, 0.2) - (23.51 + 16 - 0.245 + 1.5 * Math.PI * 0.2)) < 1e-12)

// Slip, from the game's own meshes, packs, patrol and frame choice.
const now = measure(after)
const was = measure(before)
const row = (label: string, r: (typeof now)[string]) =>
  console.log(
    `  ${label}: stance drift fore ${r.stanceDriftCm.fore.cm} rear ${r.stanceDriftCm.rear.cm} cm | straight fore ${r.straightCm.fore.mean}/${r.straightCm.fore.max} rear ${r.straightCm.rear.mean}/${r.straightCm.rear.max} cm | pivot fore ${r.turnCm.fore.mean}/${r.turnCm.fore.max} rear ${r.turnCm.rear.mean}/${r.turnCm.rear.max} cm | ${r.strideCm} cm a cycle, ${r.stepsPerSecond.join(' to ')} cycles a second`,
  )
for (const name of Object.keys(breeds) as (keyof typeof breeds)[]) {
  const a = now[name],
    b = was[name]
  assert.equal(a.frames, 16)
  assert.equal(b.frames, 12)
  assert.equal(a.dogs, name === 'Special' ? 84 : 56)
  assert.equal(a.dogs, b.dogs)
  console.log(`${name}, ${a.dogs} dogs for 90 s at 60 Hz (mean/max per stance):`)
  row('before', b)
  row('after ', a)
  for (const leg of ['fore', 'rear'] as const) {
    // Review #98 measured 21.6 cm (Special) and 21.5 cm (corgi) on a front paw.
    assert(Math.abs(b.stanceDriftCm[leg].cm - (name === 'corgi' ? 21.5 : 21.6)) < 0.06, 'review figure not reproduced')
    assert(Math.abs(a.stanceDriftCm[leg].cm) < 0.01, `${name} ${leg} paw drifts over a stance`)
    // What is left on a straight is one held pose of travel plus the patrol's sideways drift.
    assert(a.straightCm[leg].stances > 20000 && a.straightCm[leg].max < a.strideCm / a.frames + 0.7, `${name} ${leg} paw creeps`)
    assert(a.straightCm[leg].mean < b.straightCm[leg].mean * 0.12 && a.turnCm[leg].mean < b.turnCm[leg].mean)
  }
  assert(a.stepsPerSecond[1] < 5.2, 'legs too fast to read')
}
for (const hz of [20, 30])
  for (const r of Object.values(measure(after, hz, 60)))
    assert(Math.max(r.straightCm.fore.max, r.straightCm.rear.max) < r.strideCm / r.frames + 0.7, `paws creep at ${hz} Hz`)
console.log('paw-steps passed, before and after measured')
