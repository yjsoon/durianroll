// node --import tsx tools/swarm/street-stalls/test.ts [evidence dir]
//
// Runs on this branch as it is and again after `git apply integrate.patch`.
// Unpatched, the two surveyed tower pockets must still lock the durian, which
// keeps the reproduction honest. Patched, the same play must roll free and
// ordinary street play must not change. With a directory, each run leaves
// base.json or patched.json there and the second run compares the two.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { play } from '../../play-route/route'
import { Game } from '../../../src/game'
import {
  Squeeze,
  easeSpans,
  holdSeconds,
  releaseSeconds,
  wadePace,
} from '../../../src/swarm/street-stalls/squeeze'
import { enter, pockets, type Pocket } from './pocket'
import { escapes, freed, roadStarts, wanderer, wading, type Stall } from './survey'
import { start } from '../../../src/market'

const dir = process.argv[2]
if (dir) mkdirSync(dir, { recursive: true })
const patched = 'squeeze' in new Game()
console.log(patched ? 'integrate.patch is applied' : 'Unpatched base: expecting the locks')

// 1. The rule alone, against the same one-wall-at-a-time pushes as Game.resolve.
type Disc = { x: number; z: number; r: number }
class Body {
  x = 0
  z = 0
  vx = 0
  vz = 0
  elapsed = 0
  squeeze?: Squeeze
  constructor(
    public visual: number,
    readonly walls: Disc[],
  ) {}
  get speed() {
    return Math.pow(this.visual, 0.77) * 2.1 * 0.75
  }
  touching() {
    return this.walls.filter((w) => Math.hypot(this.x - w.x, this.z - w.z) - w.r < this.visual * 0.49).length
  }
  step(dt: number, aimX: number, aimZ: number) {
    const oldX = this.x,
      oldZ = this.z,
      r = this.visual * 0.49,
      sp = this.speed
    this.elapsed += dt
    const f = 1 - Math.exp(-dt * 8)
    this.vx += (aimX * sp - this.vx) * f
    this.vz += (aimZ * sp - this.vz) * f
    this.x += this.vx * dt
    this.z += this.vz * dt
    for (const w of this.walls) {
      const far = Math.hypot(this.x - w.x, this.z - w.z) || 1e-9
      const nx = (this.x - w.x) / far,
        nz = (this.z - w.z) / far
      const distance = far - w.r
      if (distance >= r) continue
      this.squeeze?.push(this.elapsed, nx, nz)
      this.x += nx * (r - distance)
      this.z += nz * (r - distance)
      const force = Math.max(0, -(nx * this.vx + nz * this.vz))
      this.vx += nx * force
      this.vz += nz * force
    }
    this.squeeze?.settle(this as unknown as Game, oldX, oldZ, dt, aimX * sp, aimZ * sp)
  }
}
// Three 30 m towers around the origin leave room for a 20 m durian.
const towers: Disc[] = [0, 1, 2].map((i) => ({
  x: 40 * Math.cos((i * 2 * Math.PI) / 3 + 0.3),
  z: 40 * Math.sin((i * 2 * Math.PI) / 3 + 0.3),
  r: 30,
}))
const dt = 1 / 90
const directions = Array.from({ length: 16 }, (_, i) => (i * Math.PI) / 8)
let slowest = 0
for (const angle of directions) {
  const aimX = Math.cos(angle),
    aimZ = Math.sin(angle)
  // Without the rule a 24.5 m durian in that 20 m space goes nowhere.
  const stuck = new Body(24.5, towers)
  for (let i = 0; i < 90 * 4; i++) stuck.step(dt, aimX, aimZ)
  assert(Math.hypot(stuck.x, stuck.z) < 3, 'the fixture no longer locks at ' + angle)
  const before = { x: stuck.x, z: stuck.z }
  for (let i = 0; i < 90 * 4; i++) stuck.step(dt, aimX, aimZ)
  assert(Math.hypot(stuck.x - before.x, stuck.z - before.z) < 0.05, 'the fixture drifts at ' + angle)

  // With it, every direction leads out, and nothing snaps on the way.
  const free = new Body(24.5, towers)
  free.squeeze = new Squeeze()
  let steps = 0,
    jump = 0
  for (; steps < 90 * 30 && (steps < 90 || free.touching() || free.squeeze.wading); steps++) {
    const { x, z } = free
    free.step(dt, aimX, aimZ)
    // The walls place the durian freely until the first wade begins.
    if (free.squeeze.waded) jump = Math.max(jump, Math.hypot(free.x - x, free.z - z))
  }
  assert(steps < 90 * 30, 'still pinned heading ' + angle)
  assert(Math.hypot(free.x, free.z) > 40, 'not clear of the towers heading ' + angle)
  assert(free.squeeze.waded >= holdSeconds && free.squeeze.waded < 20)
  assert(
    jump <= Math.max(3 * free.speed, easeSpans * free.visual) * dt * 1.001,
    'snapped ' + jump.toFixed(2) + ' m heading ' + angle,
  )
  slowest = Math.max(slowest, steps / 90)
}
{
  // A pinned durian with a centred stick stays exactly where it is.
  const idle = new Body(24.5, towers)
  idle.squeeze = new Squeeze()
  for (let i = 0; i < 90 * 3; i++) idle.step(dt, 1, 0)
  assert(idle.squeeze.wading)
  const { x, z } = idle
  for (let i = 0; i < 90 * 3; i++) idle.step(dt, 0, 0)
  assert(idle.squeeze.wading && idle.x === x && idle.z === z)
  // The stick then moves it at the wading pace, in the direction held.
  idle.step(dt, 0, -1)
  assert(Math.abs(idle.z - z + idle.speed * wadePace * dt) < 1e-9 && idle.x === x)

  // A durian that fits is never touched, however hard it is pushed about.
  const loose = new Body(19.5, towers)
  loose.squeeze = new Squeeze()
  const plain = new Body(19.5, towers)
  for (let i = 0; i < 90 * 40; i++) {
    const a = Math.floor(i / 45) * 2.4
    loose.step(dt, Math.cos(a), Math.sin(a))
    plain.step(dt, Math.cos(a), Math.sin(a))
  }
  assert.equal(loose.squeeze.waded, 0)
  assert(loose.x === plain.x && loose.z === plain.z)

  // Two facing walls are a street. Wider than the gap, it still slides along.
  const street: Disc[] = [
    { x: -1010, z: 0, r: 1000 },
    { x: 1010, z: 0, r: 1000 },
  ]
  const wide = new Body(24.5, street)
  wide.squeeze = new Squeeze()
  for (let i = 0; i < 90 * 5; i++) wide.step(dt, 0.3, 1)
  assert.equal(wide.squeeze.waded, 0)
  assert(wide.z > 60)

  // A brief surround does not start a wade, and one that starts ends as
  // soon as the walls agree with the stick.
  const s = new Squeeze()
  const g = { x: 0, z: 0, vx: 0, vz: 0, elapsed: 0, visual: 10 }
  const surround = (candidate: number) => {
    g.elapsed += dt
    const old = g.x
    for (const a of [0, 2.2, 4.4]) s.push(g.elapsed, Math.cos(a), Math.sin(a))
    g.x = old + candidate
    return s.settle(g as unknown as Game, old, 0, dt, 5, 0)
  }
  for (let i = 0; i < Math.floor(holdSeconds / dt) - 1; i++) assert(!surround(0))
  g.elapsed += dt
  s.settle(g as unknown as Game, g.x, 0, dt, 5, 0)
  for (let i = 0; i < Math.ceil(holdSeconds / dt) - 1; i++) assert(!surround(0))
  assert(!s.wading)
  while (!s.wading) surround(0)
  // Not surrounded now, but pushed back against the stick: keep wading.
  for (let i = 0; i < 90; i++) {
    g.elapsed += dt
    const old = g.x
    s.push(g.elapsed, -1, 0)
    g.x = old - 2
    assert(s.settle(g as unknown as Game, old, 0, dt, 5, 0))
    assert(Math.abs(g.x - old - 5 * wadePace * dt) < 1e-12)
  }
  // Pushed the way it is going: handed back after the release time.
  let owned = 0
  for (let i = 0; i < 90 && s.wading; i++) {
    g.elapsed += dt
    const old = g.x
    s.push(g.elapsed, 1, 0)
    g.x = old + 0.01
    if (s.settle(g as unknown as Game, old, 0, dt, 5, 0)) owned++
  }
  assert(!s.wading && Math.abs(owned * dt - releaseSeconds) < 2 * dt)
}
console.log('Rule: 16 headings leave a three-tower pocket, slowest ' + slowest.toFixed(1) + ' s')

// 2. Phone budget. The rule runs once per physics step: 90 to 144 a second,
// since main.ts takes ceil(90 × frame time) steps a frame.
{
  const s = new Squeeze()
  const g = { x: 0, z: 0, vx: 0, vz: 0, elapsed: 0, visual: 1 } as unknown as Game
  const steps = 2e6
  let begin = performance.now()
  for (let i = 0; i < steps; i++) {
    g.elapsed = i
    s.push(i, 1, 0)
    s.push(i, 0, 1)
    s.settle(g, 0, 0, dt, 1, 0)
  }
  const usual = ((performance.now() - begin) / steps) * 1e3
  begin = performance.now()
  for (let i = 0; i < steps; i++) {
    g.elapsed = i
    for (let j = 0; j < 6; j++) s.push(i, Math.cos(j), Math.sin(j))
    s.settle(g, 0, 0, dt, 1, 0)
  }
  const worst = ((performance.now() - begin) / steps) * 1e3
  console.log(
    'Budget: ' + usual.toFixed(3) + ' µs a step against two walls, ' + worst.toFixed(3) + ' µs pinned by six',
  )
  // 2 µs a step is 0.29 ms in every second at 144 steps, 0.03% of the time.
  assert(usual < 2 && worst < 4)
}

// 3. Real play in the two surveyed pockets.
const record: Record<string, unknown> = { patched }
for (const name of Object.keys(pockets) as Pocket[]) {
  const run = await enter(name)
  const line =
    name +
    ': after ' +
    pockets[name].settle +
    ' s forward it is at ' +
    run.stop.x.toFixed(1) +
    ', ' +
    run.stop.z.toFixed(1) +
    ' at ' +
    run.stop.d.toFixed(2) +
    ' m, eight escapes moved it ' +
    run.escaped.toFixed(2) +
    ' m, ends at ' +
    run.end.d.toFixed(2) +
    ' m after ' +
    run.travelled.toFixed(0) +
    ' m'
  record[name] = { ...run, path: undefined }
  if (patched) {
    console.log('Free   ' + line + ', waded ' + run.waded.toFixed(2) + ' s')
    assert.equal(run.stalls.length, 0)
    assert(run.escaped > 5 && run.travelled > 60)
    assert(run.waded > holdSeconds && run.waded < 10)
    assert(run.end.d > run.stop.d)
  } else {
    console.log('Locked ' + line)
    assert(run.escaped < freed, 'the pocket no longer locks on the base')
    assert(run.stalls.length > 0 && run.waded === 0)
    assert.equal(run.end.d, run.stop.d)
  }
  assert(run.updateMs.p50! < 8, 'physics and pickups took ' + run.updateMs.p50 + ' ms at the median')
}

// 4. Ordinary play is the same play. None of it may wade, and with an
// evidence directory the positions must match the other build exactly.
const digests: Record<string, string> = {}
const hash = (data: unknown) => createHash('sha256').update(JSON.stringify(data)).digest('hex').slice(0, 16)
{
  let waded = 0
  const cats = await play({
    start: 'cats',
    hz: 30,
    seconds: 20,
    controls: ({ game }) => {
      waded = wading(game)
      return { forward: 1 }
    },
    done: ({ game }) => !!game.walk?.done,
  })
  assert.equal(cats.pickups.filter((p) => p.goal).length, 5)
  assert.equal(cats.stalls.length, 0)
  assert.equal(waded, 0)
  digests.cats = hash([cats.trace.map((p) => [p.x, p.z, p.d]), cats.pickups.map((p) => p.id)])
}
const starts = roadStarts(start.x, start.z, 350)
for (const [seed, d] of [
  [2, 0.6],
  [5, 2.5],
  [4, 16],
]) {
  const pick = starts[(seed * 131) % starts.length]
  const stalls: Stall[] = []
  const drive = wanderer(seed, stalls)
  let waded = 0
  const run = await play({
    start: { x: pick.x, z: pick.z, yaw: pick.yaw, d },
    hz: 30,
    seconds: 45,
    controls: (frame) => {
      waded = wading(frame.game)
      return drive(frame)
    },
  })
  const end = run.trace.at(-1)!
  console.log(
    'Street ' +
      d +
      ' m from ' +
      (pick.name || 'a footpath') +
      ': ' +
      stalls.length +
      ' stalls, all left by reversing, ends at ' +
      end.d.toFixed(2) +
      ' m',
  )
  assert.equal(waded, 0)
  assert(stalls.every((s) => !s.lock && (s.freedBy === escapes[0][0] || s.freedBy === undefined)))
  digests['street-' + d] = hash([run.trace.map((p) => [p.x, p.z, p.d]), run.pickups.map((p) => p.id)])
}
record.digests = digests
if (dir) {
  writeFileSync(join(dir, patched ? 'patched.json' : 'base.json'), JSON.stringify(record, null, 1))
  const other = join(dir, patched ? 'base.json' : 'patched.json')
  if (existsSync(other)) {
    assert.deepEqual(JSON.parse(readFileSync(other, 'utf8')).digests, digests)
    console.log(
      'Ordinary play matches the other build position for position: ' + Object.keys(digests).join(', '),
    )
  }
}
console.log('street-stalls passed' + (patched ? '' : ' on the base. Apply integrate.patch and run it again.'))
