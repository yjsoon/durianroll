/** node --import tsx tools/swarm/turnout/test.ts
 * Places every train on the network at 30 Hz for the longest timetable
 * cycle, on the base and with integrate.patch, in throwaway copies of the
 * four files involved. No game, browser, network or server. */
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import type { RailItem } from '../../../src/mrt-data'

const files = ['package.json', 'src/mrt.json', 'src/mrt-data.ts', 'src/swarm/mrt-snake/rail.ts', 'src/swarm/turnout/index.ts']
const integrated = readFileSync('src/mrt-data.ts', 'utf8').includes('swarm/turnout')
async function load(fixed: boolean) {
  const dir = mkdtempSync(join(tmpdir(), 'turnout-'))
  process.on('exit', () => rmSync(dir, { recursive: true, force: true }))
  for (const f of files) {
    mkdirSync(dirname(join(dir, f)), { recursive: true })
    cpSync(f, join(dir, f))
  }
  if (fixed !== integrated)
    execFileSync('git', ['apply', ...(fixed ? [] : ['-R']), resolve('tools/swarm/turnout/integrate.patch')], {
      stdio: 'inherit',
      cwd: dir,
      env: { ...process.env, GIT_CEILING_DIRECTORIES: tmpdir() },
    })
  const from = (f: string) => import(pathToFileURL(join(dir, f)).href)
  return {
    ...((await from(files[2])) as typeof import('../../../src/mrt-data')),
    ...((await from(files[3])) as typeof import('../../../src/swarm/mrt-snake/rail')),
    ...((await from(files[4])) as typeof import('../../../src/swarm/turnout')),
  }
}
const base = await load(false), fix = await load(true)
// A second copy of the module, to time building each route from nothing.
const cold = (await import(pathToFileURL(resolve(files[4])).href + '?cold')) as typeof fix
type Net = InstanceType<typeof fix.MRT>
type Train = Net['trains'][number]
type Track = Train['path']

const hz = 30, dt = 1 / hz
const old = new base.MRT([]), now = new fix.MRT([])
const trains = now.trains, cars = trains.flatMap((t) => t.cars), was = old.trains.flatMap((t) => t.cars)
const keys = [...new Set(trains.map((t) => t.path.key))]
const line = (t: Train) => t.path.key.slice(0, 2) + t.path.key[3]
const m = (v: number, n = 2) => v.toFixed(n)
const report: string[] = []

// 1. The crossovers themselves, against the mapped rails.
function off(p: Track, x: number, z: number) {
  let best = Infinity
  for (let j = 0; j + 4 < p.data.length; j += 4) {
    const ux = p.data[j + 4] - p.data[j], uz = p.data[j + 5] - p.data[j + 1]
    const f = Math.max(0, Math.min(1, ((x * 10 - p.data[j]) * ux + (z * 10 - p.data[j + 1]) * uz) / (ux * ux + uz * uz)))
    const gap = Math.hypot(p.data[j] + ux * f - x * 10, p.data[j + 1] + uz * f - z * 10) / 10
    if (gap < best) best = gap
  }
  return best
}
function point(p: Track, s: number) {
  let i = 0
  while (i + 2 < p.dist.length && p.dist[i + 1] < s) i++
  const f = (s - p.dist[i]) / (p.dist[i + 1] - p.dist[i]), j = i * 4
  return [0, 1, 2].map((k) => (p.data[j + k] + f * (p.data[j + 4 + k] - p.data[j + k])) / 10)
}
const reach: Record<string, number> = {} // metres of changed route from each set's platform
for (const key of keys) {
  const t = trains.find((a) => a.path.key === key)!
  if (!t.returnPath) continue
  const run = t.returnPath, berth = t.path, end = t.terminal!
  const way = fix.turnout(run, berth, end)
  assert.equal(fix.turnout(run, berth, end), way, 'one route per rail')
  const t0 = performance.now()
  const again = cold.turnout(run, berth, end)
  const built = performance.now() - t0
  assert.deepEqual(again.path.dist, way.path.dist)
  if (key.startsWith('CG')) {
    assert.equal(way.path, run, 'the shuttle keeps its single rail at Tanah Merah')
    reach[key] = 0
    continue
  }
  const p = way.path, stop = p.pauses[end], out = end ? -1 : 1
  assert.notEqual(p, run, key + ' has a crossover')
  assert.equal(p.spans.length, p.dist.length - 1)
  assert.equal(p.data.length, p.dist.length * 4)
  assert(p.dist.every((v, i) => !i || v > p.dist[i - 1] + 0.009), 'distance increases')
  assert(p.pauses.every((v, i) => !i || v > p.pauses[i - 1]), 'stops in order')
  const [bx, bz] = point(berth, berth.pauses[end]), [cx, cz] = point(p, stop)
  assert(Math.hypot(bx - cx, bz - cz) < 1e-6, 'the platform is the set’s own')
  // Leaving in the middle of the terminal dwell needs this much slack.
  const slack = run.pauses[end] + way.lead - stop
  assert(Math.abs(slack) + 14.6 < t.dwell / 2, `${key} dwell covers ${slack} m`)
  let first = 0, last = 0, wide = 0, steep = 0, before = 0
  for (let u = -60; u < Math.abs((p.pauses[end + out] ?? 0) - stop); u++) {
    const [x, z] = point(p, stop + out * u)
    const own = off(berth, x, z), other = off(run, x, z), gap = Math.min(own, other)
    if (gap > 1e-6) {
      first ||= u
      last = u
      wide = Math.max(wide, gap)
    }
    assert(last ? own > 1e-6 || other < 1e-6 : own < 1e-6, `${key} keeps to one rail at ${u} m`)
    if (u > -60) steep = Math.max(steep, Math.abs(own - before))
    before = own
  }
  assert(first >= 110 && last - first <= 91 && wide < 3.5 && steep < 0.125, `${key} crossover ${first}-${last} m`)
  reach[key] = last
  for (let i = 0; i < p.dist.length; i++) {
    const a = point(p, p.dist[i]), far = Math.abs(p.dist[i] - stop) > last + 1
    const j = run.dist.findIndex((v) => Math.abs(v + way.lead - p.dist[i]) < 1e-9)
    if (far) assert(j >= 0 && Math.hypot(a[0] - run.data[j * 4] / 10, a[1] - run.data[j * 4 + 1] / 10) < 1e-9, 'original rail')
    if (far && i < p.spans.length) assert.equal(p.spans[i], run.spans[j], 'original span')
  }
  report.push(
    `${key} set: own platform, crossover ${first}-${last} m out, ${m(wide)} m off a rail at most, ` +
      `steepest 1 in ${m(1 / steep, 1)}, terminal stand ${slack * out > 0 ? '-' : '+'}${m(Math.abs(slack) / t.speed, 1)} s, ` +
      `${p.dist.length} points, built in ${m(built)} ms`,
  )
}

// 2. Every car of all 70 trains, frame to frame.
const n = cars.length
const stat = () => Object.fromEntries(keys.map((k) => [k, 0])) as Record<string, number>
const jump = [stat(), stat()], turn = [stat(), stat()], moved = stat(), far = stat(), astray = stat()
const prev = [new Float64Array(n * 4), new Float64Array(n * 4)]
// Frames at rest, and whether the cab changed with the train in view.
const still = [new Int32Array(trains.length), new Int32Array(trains.length)]
const turned = [new Uint8Array(trains.length), new Uint8Array(trains.length)]
const stand: Record<string, number[]>[] = [{}, {}]
const gap = Object.fromEntries(keys.map((k) => [k, Infinity]))
const cost = [0, 0]
let flags = 0, rolling = 0
// Sets on one path are evenly spaced copies of one timetable, so a single
// headway shows every phase of it. `full` runs the longest whole cycle.
const full = process.argv[2] === 'full'
const headway = (t: Train) => t.cycle / t.speed / (full ? 1 : trains.filter((u) => u.path === t.path).length)
for (const [i, t] of trains.entries()) {
  const u = trains[i + 1]
  const lag = u?.path === t.path ? (((u.offset - t.offset) % t.cycle) + t.cycle) % t.cycle : (headway(t) * t.speed) % t.cycle
  assert(Math.abs(lag - ((headway(t) * t.speed) % t.cycle)) < 1e-6 || full, t.path.key + ' sets are evenly spaced')
}
const frames = Math.ceil(Math.max(...trains.map(headway)) * 1.02 * hz)
const homes = trains.map((t) => (t.returnPath ? point(t.path, t.path.pauses[t.terminal!]) : [0, 0]))
const both = [was, cars], group = trains.map(line)
for (let f = 0; f <= frames; f++) {
  const time = f * dt
  for (let w = 0; w < 2; w++) {
    const t0 = performance.now()
    ;(w ? now : old).update(time)
    cost[w] += performance.now() - t0
  }
  for (let i = 0; i < trains.length; i++) {
    const t = trains[i], key = t.path.key
    for (let w = 0; w < 2; w++) {
      const p = prev[w], list = both[w], cab = list[i * 6]
      const flip = f > 0 && cab.active && p[i * 24 + 3] === (cab.reversed ? 1 : 3)
      let rest = true
      for (let c = 0; c < 6; c++) {
        const a = list[i * 6 + c], q = (i * 6 + c) * 4
        if (f && p[q + 3] && a.active) {
          const d = Math.hypot(a.x - p[q], a.z - p[q + 1])
          if (d > jump[w][key]) jump[w][key] = d
          const yaw = Math.abs(((a.yaw - p[q + 2] + 3 * Math.PI) % (2 * Math.PI)) - Math.PI)
          if (yaw > turn[w][key]) turn[w][key] = yaw
          if (d > 1e-9) rest = false
        }
        p[q] = a.x
        p[q + 1] = a.z
        p[q + 2] = a.yaw
        p[q + 3] = a.active ? (a.reversed ? 3 : 1) : 0
      }
      if (!t.returnPath) continue
      if (flip) turned[w][i] = 1
      if (flip && w && !rest) rolling++
      if (rest) still[w][i]++
      else {
        if (turned[w][i]) (stand[w][key] ??= []).push(still[w][i] * dt)
        still[w][i] = turned[w][i] = 0
      }
    }
    let changed = false
    for (let c = 0; c < 6; c++) {
      const a = was[i * 6 + c], b = cars[i * 6 + c]
      if (a.active !== b.active || a.reversed !== b.reversed || a.tail !== b.tail) flags++
      else if (Math.abs((a.visibleLength ?? 1) - (b.visibleLength ?? 1)) > 1e-9) flags++
      if (!b.active || Math.hypot(a.x - b.x, a.z - b.z) + Math.abs(a.lift! - b.lift!) < 1e-6) continue
      changed = true
      moved[key]++
      far[key] = Math.max(far[key], Math.hypot(b.x - homes[i][0], b.z - homes[i][1]))
      // The car is over the viaduct span it reports, so taking that span takes the car.
      const s = now.byId.get(b.span!)!
      astray[key] = Math.max(astray[key], Math.hypot(b.x - s.x, b.z - s.z) - s.s / 2)
    }
    // Nothing else is near a set while it is off the rail the base gives it.
    if (changed && f % 3 === 0)
      for (let j = 0; j < trains.length; j++)
        if (j !== i && group[j] === group[i])
          for (let c = 0; c < 36; c++) {
            const a = cars[i * 6 + (c % 6)], b = cars[j * 6 + ((c / 6) | 0)]
            if (a.active && b.active) gap[key] = Math.min(gap[key], Math.hypot(a.x - b.x, a.z - b.z))
          }
  }
}
assert.equal(flags, 0, 'active, cab end, tail and clipped length match the base on every frame')
assert.equal(rolling, 0, 'cabs change only on a train at rest')
const deg = (v: number) => m((v * 180) / Math.PI)
for (const key of keys) {
  const t = trains.find((a) => a.path.key === key)!
  const text = `${key}: largest step ${m(jump[0][key])} -> ${m(jump[1][key])} m, turn ${deg(turn[0][key])} -> ${deg(turn[1][key])} deg`
  // Trains run up to a third faster than timetable speed leaving a station.
  assert(jump[1][key] < t.speed * dt * 1.34, text)
  assert(turn[1][key] < 0.035, text)
  if (!t.returnPath || key.startsWith('CG')) {
    assert.equal(moved[key], 0, key + ' is untouched')
    assert.equal(jump[1][key], jump[0][key])
    report.push(text + ', identical')
    continue
  }
  assert(jump[0][key] > 14, 'control: the base moves ' + text)
  assert(far[key] < reach[key] + 60, `${key} differs ${far[key]} m from its platform`)
  // near() allows 32 m from a car to a span centre; the longest half span is 18.15 m.
  assert(astray[key] < 4, `${key} is ${astray[key]} m beyond its span`)
  assert(gap[key] > 100, `${key} comes within ${gap[key]} m of another train`)
  const [a, b] = stand.map((d) => d[key])
  const sets = trains.filter((u) => u.path.key === key).length
  assert(b.length >= (full ? sets : 1) && Math.min(...b) > 5 && Math.max(...b) < 10.5, `${key} stands ${b}`)
  report.push(
    `${text}; stands ${m(Math.min(...a), 1)} s then jumps -> ${m(Math.min(...b), 1)}-${m(Math.max(...b), 1)} s ` +
      `(${b.length} turnbacks), ${m((100 * moved[key]) / (frames * 6 * sets))}% of car frames differ, ` +
      `all within ${m(far[key], 0)} m of the platform and ${m(Math.max(0, astray[key]))} m of the reported span, ` +
      `nearest other train ${m(gap[key], 0)} m`,
  )
}

// 3. Pickups, the saved street clock and brake pulse, and streamed placement.
const pose = (net: Net, t: Train, time: number, taken?: Set<string>) => {
  net.update(time, taken)
  return net.trains[t.cars[0].set!].cars.map(({ x, z, lift, yaw, tilt, active, tail, reversed, span }) => ({
    x, z, lift, yaw, tilt, active, tail, reversed, span,
  }))
}
const brake = (net: Net, i: number, at: number) => Object.assign(net.trains[i], { braked: at, release: at + 0.24 })
let held = 0, lost = 0, cut = 0, sets = 0
for (const [i, t] of trains.entries()) {
  if (!t.returnPath || t.path.key.startsWith('CG') || (!full && trains[i - 1]?.path === t.path)) continue
  sets++
  // The cab changes ends when the triangle wave passes zero.
  const lap = t.cycle / t.speed, turnsAt = Math.round(((((-t.offset / t.speed) % lap) + lap) % lap + lap) * hz)
  // A 6 m fruit resting against car 2 at the platform keeps touching it.
  const touch = (lib: typeof fix, net: Net) => {
    const car = net.trains[i].cars[2]
    net.update((turnsAt - hz) * dt)
    const side = { x: car.x + Math.sin(car.yaw) * 4.5, z: car.z + Math.cos(car.yaw) * 4.5, visual: 6, roof: car.lift! - 1 }
    let on = 0
    for (let f = turnsAt - hz; f <= turnsAt + hz; f++) {
      net.update(f * dt)
      if (lib.touchesCar(car, side as never)) on++
    }
    return on
  }
  if (touch(fix, new fix.MRT([])) === 2 * hz + 1) held++
  if (touch(base, new base.MRT([])) < 2 * hz + 1) lost++
  // A taken car stays gone and the tail marker moves to the other end.
  const live = new fix.MRT([]), plain = new base.MRT([]), taken = new Set([t.cars[5].id, t.cars[4].id])
  const way = fix.turnout(t.returnPath, t.path, t.terminal!).path
  const out = t.terminal ? -1 : 1, key = t.path.key
  const mid = way.spans[way.dist.findIndex((v) => v > way.pauses[t.terminal!] + out * (reach[key] - 45))].id
  let crossing = 0
  for (let f = turnsAt - 75 * hz; f <= turnsAt + 75 * hz; f += 6) {
    const a = pose(live, t, f * dt, taken), b = pose(plain, t, f * dt, taken)
    assert(!a[4].active && !a[5].active, 'taken cars stay out')
    assert.deepEqual(a.map((c) => [c.active, c.tail, c.reversed]), b.map((c) => [c.active, c.tail, c.reversed]))
    assert.equal(a.findIndex((c) => c.tail), a[0].reversed ? 0 : 3, 'the tail is the last car left in the train')
    // A fresh network at the saved clock: the timetable alone, as a reload restores it.
    if (f % 600 === 0) assert.deepEqual(pose(new fix.MRT([]), t, f * dt, taken), a, 'pose from the clock alone')
    for (const c of pose(live, t, f * dt, new Set([mid]))) {
      assert.equal(c.active, c.span !== mid, 'a car over a taken span is hidden')
      if (!c.active) cut++
    }
    if (!crossing && off(t.path, a[2].x, a[2].z) > 1 && off(t.returnPath, a[2].x, a[2].z) > 1) crossing = f * dt
  }
  assert(crossing, key + ' crosses within 75 s of its turnback')
  // Brake a set as it takes the crossover, reload half way, regain the timetable.
  const when = crossing - 1.2
  const braked = new fix.MRT([]), free = new fix.MRT([])
  let saved: Net | undefined, last = pose(braked, t, when)
  brake(braked, i, when)
  for (let f = 1; f <= 4 * hz; f++) {
    const time = when + f * dt, a = pose(braked, t, time), b = pose(free, t, time)
    // The pulse slows the clock to 0.13 and regains at up to 1.87 times its rate.
    for (let c = 0; c < 6; c++)
      assert(Math.hypot(a[c].x - last[c].x, a[c].z - last[c].z) < t.speed * dt * 1.88 * 1.34, 'braking is smooth')
    last = a
    if (f === 45) {
      brake((saved = new fix.MRT([])), i, when)
      assert(Math.hypot(a[0].x - b[0].x, a[0].z - b[0].z) > 14, 'the pulse holds the train back')
    }
    if (saved) assert.deepEqual(pose(saved, t, time), a, 'a restored brake pulse gives the same pose')
    if (f >= 3 * hz) assert.deepEqual(a, b, 'back on the timetable after three seconds')
    // The view asks only for nearby cars; a set on the crossover is among them.
    if (f % 15 === 0) {
      const view = new fix.MRT([])
      brake(view, i, when)
      view.schedule(time)
      const seen = view.near(a[2].x, a[2].z, 40).filter((c: RailItem) => c.set === i)
      assert(seen.length >= 3 && seen.every((c: RailItem) => c.x === a[+c.id.slice(-1)].x), 'near() finds the set')
    }
  }
}
assert.equal(held, sets, 'a fruit at the platform keeps its train through the cab change')
assert.equal(lost, sets, 'control: on the base the train leaves that fruit')
assert(cut > sets, 'cars cross the taken span')
report.push(
  `${sets} turning sets: a fruit against car 2 keeps contact through the cab change on ${held} (base ${sets - lost}); ` +
    `taken cars, tail marker and cab end match the base; ${cut} car poses hidden over a taken crossover span; ` +
    `brake pulse smooth, restorable and recovered after 3 s on every set`,
)
report.push(
  `placing all 70 trains: ${m((cost[0] * 1000) / frames, 1)} -> ${m((cost[1] * 1000) / frames, 1)} us a frame over ${frames} frames ` +
    `(${m(frames * dt, 0)} s of timetable at ${hz} Hz, ${cars.length} cars)`,
)
console.log(report.join('\n'))
console.log('turnout: ok')
