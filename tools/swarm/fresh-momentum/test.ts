// node --import tsx tools/swarm/fresh-momentum/test.ts
// Passes on the bare branch and again with integrate.patch applied. Without
// the patch the surge is attached from outside through the same three
// places; with it, the test also proves the two routes give identical laps.
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { Game, growth, trials, type Item } from '../../../src/game'
import { fillFraction } from '../../../src/estate'
import { Traction } from '../../../src/traction'
import { firstRider } from '../../../src/neighbours'
import { Fresh, band, fade, floor, good, peak } from '../../../src/swarm/fresh-momentum/surge'
import { envelope, gauge, lap, ledger, patched, type Lap } from './street'

// 1. The rules, on a bare Game.
const thing = (g: Game, share = 1, k = -1) => ({ k, s: (g.d / 4) * share, id: 'x', name: 'x' }) as Item
const offer = (g: Game, t: Item) => growth(g.d, t.s) * fillFraction(t.k)
const street = (d = 40) => {
  const g = new Game()
  g.d = d
  g.traction.momentum = 0.3
  return g
}
assert.equal(fillFraction(-1), 1)
{
  // Indoors is impossible at the size where the surge opens.
  const g = new Game()
  assert(g.indoors)
  g.d = band
  assert(!g.indoors && band > 9)

  // A solid object of the largest takeable span, wholly discarded: full kick.
  const f = new Fresh()
  const a = street()
  const whole = thing(a)
  f.spill(a, whole, offer(a, whole), offer(a, whole))
  assert.equal(f.surge, peak)
  assert.equal(f.count, 1)
  // No stacking: a second bite waits until the first has faded.
  f.spill(a, whole, offer(a, whole), offer(a, whole))
  assert.equal(f.surge, peak)
  assert.equal(f.count, 1)

  // Closed below 22 m, at sea, in a time trial, and for growth the bank kept.
  const closed: [string, (g: Game) => void, number][] = [
    ['below the band', (g) => (g.d = band - 0.01), 1],
    ['at sea', (g) => (g.sea = true), 1],
    ['time trial', (g) => (g.trial = trials[2]), 1],
    ['nothing discarded', () => {}, 0],
    ['growth kept', () => {}, -3],
  ]
  for (const [name, close, lost] of closed) {
    const g = street(),
      idle = new Fresh()
    close(g)
    const t = thing(g)
    idle.spill(g, t, offer(g, t), lost * offer(g, t))
    assert.equal(idle.surge, 0, name)
  }
  // Only good bites count: small spans, hollow riders and part-used growth
  // fall under the line, and the kick is in proportion above it.
  for (const [share, k, kept, kick] of [
    [0.5, -1, 0, 0], // half the largest span offers 27% of the best bite
    [0.69, -1, 0, 0],
    [0.7, -1, 0, 0.7 ** 1.91],
    [1, 122, 0, 0.58], // a pavement find at 58% fill
    [1, firstRider, 0, 0], // a rider is 10% fill
    [1, -1, 0.3, 0.7], // the bank used 30% of it
    [1, -1, 0.6, 0],
  ] as const) {
    const g = street(),
      some = new Fresh(),
      t = thing(g, share, k)
    const add = offer(g, t)
    some.spill(g, t, add, add * (1 - kept))
    assert(Math.abs(some.surge - peak * kick) < 1e-12, `span ${share} kind ${k} kept ${kept}: ${some.surge}`)
    assert(kick === 0 || kick >= good)
  }

  // Pace: exactly stock with no surge, stock at the lent meter with one,
  // and never beyond a full meter. The real meter is put back untouched.
  const full = new Traction()
  for (const boost of [false, true])
    for (const m of [1e-9, 0.1, 0.45, 0.8, 0.97, 1])
      for (const force of [0.05, 0.3, 0.6, 1, 1.4]) {
        const g = street(),
          none = new Fresh(),
          lent = new Fresh()
        g.traction.momentum = m
        assert.equal(none.pace(g, 1 / 60, boost, force), g.traction.pace(false, false, boost, force))
        lent.surge = peak
        const pace = lent.pace(g, 1 / 60, boost, force)
        assert.equal(g.traction.momentum, m)
        full.momentum = Math.min(1, m + peak)
        assert.equal(pace, full.pace(false, false, boost, force))
        full.momentum = 1
        assert(pace <= full.pace(false, false, boost, force) && pace <= envelope(boost))
        assert(pace >= g.traction.pace(false, false, boost, force))
      }
  assert.equal(envelope(false), 1.49)
  assert.equal(envelope(true), 1 + 0.49 * 0.48)

  // Half is gone in 0.46 s and the next bite is accepted after 1.68 s,
  // at any frame rate. The fade is the surge's own; no game clock is read.
  for (const hz of [20, 30, 60, 120]) {
    const g = street(),
      one = new Fresh()
    let half = 0,
      ready = 0,
      over = 0
    one.surge = peak
    for (let n = 1; n <= 6 * hz; n++) {
      one.pace(g, 1 / hz, false, 1)
      if (!half && one.surge <= peak / 2) half = n / hz
      if (!ready && one.surge < floor) ready = n / hz
      if (!over && one.surge === 0) over = n / hz
    }
    assert(Math.abs(half - Math.LN2 / fade) <= 1 / hz, `half-life at ${hz} Hz`)
    assert(Math.abs(ready - Math.log(peak / floor) / fade) <= 1 / hz, `re-arm at ${hz} Hz`)
    assert(over > 4 && over < 4.2 && g.elapsed === 0 && g.streetTime === 0)
  }

  // Whatever zeroes the meter ends the surge: reversing, a Flick, Cruise
  // control and map jumps all write exactly 0. Leaving the band does too.
  for (const end of [(g: Game) => (g.traction.momentum = 0), (g: Game) => g.traction.reset(), (g: Game) => (g.sea = true)]) {
    const g = street(),
      one = new Fresh()
    one.surge = peak
    end(g)
    assert.equal(one.pace(g, 1 / 60, false, 1), g.traction.pace(false, g.sea, false, 1))
    assert.equal(one.surge, 0)
  }
  // A solid hit takes the same share from the surge as from the meter.
  for (const power of [0, 0.2, 0.3, 0.5, 0.8, 1, 2]) {
    const meter = new Traction(),
      one = new Fresh()
    meter.momentum = one.surge = peak
    meter.impact(power)
    one.impact(power)
    assert.equal(one.surge, meter.momentum)
  }
}

// 2. One surge on an empty road: twins roll from rest, one takes a perfect bite.
{
  const twin = () => {
    const g = new Game()
    g.onDeck = false
    g.x = 3000
    g.z = 3000
    g.d = 40
    return g
  }
  const a = twin(),
    b = twin(),
    f = new Fresh()
  gauge(b, f, !patched)
  const base = Math.pow(40, 0.77) * 2.1 * 0.75
  const speed = (g: Game) => Math.hypot(g.vx, g.vz) / base
  const roll = (seconds: number) => {
    for (let n = 0; n < seconds * 60; n++) for (const g of [a, b]) g.step(1 / 60, 0, 1)
  }
  roll(1.5)
  assert.equal(speed(a), speed(b))
  const t = thing(b)
  f.spill(b, t, offer(b, t), offer(b, t))
  const trace: string[] = []
  let most = 0
  for (let n = 0; n < 30; n++) {
    roll(0.1)
    most = Math.max(most, speed(b) / speed(a) - 1)
    assert(speed(b) >= speed(a) && speed(b) <= envelope(false) + 1e-9)
    if (n % 2 === 1 && n < 20) trace.push(`${((n + 1) / 10).toFixed(1)} s +${((speed(b) / speed(a) - 1) * 100).toFixed(1)}%`)
  }
  assert(most > 0.1 && most < 0.2, 'peak gain ' + most)
  assert(speed(b) / speed(a) - 1 < 0.005, 'the surge is over within three seconds')
  // Size is the clock's alone, and both twins read the same clocks.
  assert.equal(b.d, 40)
  assert.equal(b.bank, 0)
  assert.equal(a.elapsed, b.elapsed)
  assert.equal(a.traction.momentum, b.traction.momentum)
  const gone = (g: Game) => Math.hypot(g.x - 3000, g.z - 3000)
  assert(gone(b) > gone(a) + 1 && gone(b) < gone(a) + 10)
  console.log(`One perfect bite at 40 m, speed over the same roll without it: ${trace.join(', ')}; peak +${(most * 100).toFixed(1)}%`)
}

// 3. Whole laps, before and after, on the shipping game.
const pct = (n: number) => (n * 100).toFixed(1) + '%'
const show = (name: string, a: Lap, b: Lap) =>
  console.log(
    `${name}: discarded ${pct(ledger(a.picks, 22, 1360).share)} → ${pct(ledger(b.picks, 22, 1360).share)}, ` +
      `22 m at ${a.at22.toFixed(2)} s, 1,360 m at ${a.at1360.toFixed(2)} → ${b.at1360.toFixed(2)} s, ` +
      `Sands ${a.sands.toFixed(1)} → ${b.sands.toFixed(1)} s, distance ${(a.distance / 1000).toFixed(2)} → ${(b.distance / 1000).toFixed(2)} km, ` +
      `points ${a.points} → ${b.points}, ${b.surges} surges, mean pace +${pct(b.pace.extra / b.pace.base)}, ` +
      `largest +${pct(b.pace.kick)}, top pace ${a.pace.top.toFixed(4)} → ${b.pace.top.toFixed(4)}`,
  )
const pairs: Record<string, [Lap, Lap]> = {}
const styles = {
  'Quick replay': { quick: true },
  'Relaxed replay': { quick: false },
  'Quick replay 30 Hz': { quick: true, hz: 30 },
  'Quick wobble': { quick: true, seed: 2 },
  'Quick full stick': { quick: true, full: true },
  'Quick boost': { quick: true, boost: true },
}
for (const [name, o] of Object.entries(styles)) {
  const before = lap(o),
    after = lap({ ...o, fresh: new Fresh() })
  pairs[name] = [before, after]
  show(name, before, after)
  const boost = name.includes('boost')
  for (const a of [before, after]) {
    assert(a.sands > 0 && !a.stuck, name + ' reached Marina Bay Sands without a jam')
    // The surge never runs in the market, below 22 m, or past the stock pace.
    assert.equal(a.pace.inside, 0)
    assert.equal(a.surged, 0)
    assert(a.pace.top <= envelope(boost), name + ' top pace ' + a.pace.top)
  }
  assert.equal(before.pace.extra, 0)
  // Every frame up to 22 m is identical: pose, size, bank, clocks and score.
  assert.equal(after.early, before.early, name + ' changed before 22 m')
  assert.equal(after.at22, before.at22)
  assert(after.surges >= 20 && after.pace.extra > 0, name + ' never surged')
  assert(after.pace.extra / after.pace.base < 0.03, name + ' mean pace')
  assert(after.pace.kick <= peak * (envelope(boost) - 1) + 1e-9, name + ' largest kick')
  // The game clocks tick the same in both laps, up to the Sands cutscene.
  const gate = before.sizes.findIndex((d) => d >= 1360)
  assert(gate > 100 && after.clocks[2 * gate] === before.clocks[2 * gate])
  assert.deepEqual(after.clocks.slice(0, 2 * gate), before.clocks.slice(0, 2 * gate))
  if (boost) {
    // A boosted roll outruns its food now and then, so its bank runs dry
    // either way and the gate can move by a fraction of a second.
    assert(before.dry > 0 && Math.abs(after.at1360 - before.at1360) < 0.5)
    continue
  }
  // The bank never ran dry, so growth is the same clock to the frame.
  assert.equal(before.dry + after.dry, 0)
  assert.equal(after.at1360, before.at1360)
  assert.deepEqual(after.sizes.slice(0, gate + 1), before.sizes.slice(0, gate + 1))
}

// The finding itself: from 22 m most growth is discarded and size is a clock.
for (const [name, rate] of [['Quick replay', 0.048], ['Relaxed replay', 0.025]] as const) {
  const [a] = pairs[name]
  const street = ledger(a.picks, 22, 1360),
    small = ledger(a.picks, 1.65, 22)
  assert(street.share > 0.8 && street.share < 0.9, name + ' discards ' + street.share)
  // Below 22 m the bank still runs empty, so pickups there do change size.
  assert(small.share < 0.6 && a.empty > 3 && a.dry === 0)
  assert(Math.abs(a.at1360 - a.at22 - Math.log(1360 / 22) / rate) < 0.1, name + ' is not on the clock')
}

// 4. Time trials are untouched, frame for frame.
for (const trial of trials.keys()) {
  const before = lap({ trial }),
    after = lap({ trial, fresh: new Fresh() })
  assert.equal(before.result, 'Steady lah!')
  assert.equal(after.digest, before.digest, trials[trial].title)
  assert.equal(after.surges, 0)
}
console.log('Three time trials are identical frame for frame with the surge attached.')

// 5. The patch and the outside attachment are the same game, and the
// option left off is the stock game.
if (patched) {
  const twin = lap({ ...styles['Quick wobble'], fresh: new Fresh(), emulate: true })
  assert.equal(twin.digest, pairs['Quick wobble'][1].digest)
  console.log('integrate.patch is applied: its laps match the outside attachment frame for frame.')
} else console.log('integrate.patch is not applied: the surge was attached from outside.')
// Historical branch measurements include the old bus and rooftop rules.
// Keep the live reference separate and only update it after every check above.
const file = 'tools/swarm/fresh-momentum/evidence/integrated.json'
const routes = Object.fromEntries(Object.entries(pairs).map(([name, [stock, surge]]) =>
  [name, { stock: stock.digest, surge: surge.digest, sands: [stock.sands, surge.sands] }]))
if (process.argv.includes('--record')) {
  assert(patched, 'Only record the integrated rules')
  writeFileSync(file, JSON.stringify({ node: process.version, routes }, null, 2) + '\n')
  console.log('Recorded six input styles including stock and surge on', process.version)
} else {
  const saved = JSON.parse(readFileSync(file, 'utf8'))
  assert.deepEqual(Object.keys(routes).sort(), Object.keys(saved.routes).sort())
  if (saved.node === process.version) {
    assert.deepEqual(routes, saved.routes)
    console.log('All twelve integrated trajectories match the recorded frames.')
  } else {
    // Exact Float64 trajectories can vary with the runtime. Check determinism
    // here as well, including the same surge observed through external hooks.
    const o = styles['Quick replay']
    assert.equal(lap(o).digest, routes['Quick replay'].stock)
    assert.equal(lap({ ...o, fresh: new Fresh(), emulate: true }).digest, routes['Quick replay'].surge)
    console.log('Stock and surge replayed identically on', process.version, 'Recorded on', saved.node)
  }
}
console.log('Fresh momentum: sizes, the 22 m and 1,360 m gates, clocks, the market and trials are unchanged.')
