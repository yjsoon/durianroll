// node --import tsx tools/swarm/lofted/test.ts [--full]
// Runs on the branch as committed and after integrate.patch is applied. On
// the bare branch it rolls a temporary copy of src with the patch applied.
// --full adds the frame-rate table and the variants the README quotes.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { cpSync, mkdtempSync, readFileSync, rmSync, symlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { world, type Options } from './play'
import type { Item } from '../../../src/items'

const full = process.argv.includes('--full')
const patch = join(dirname(fileURLToPath(import.meta.url)), 'integrate.patch')
const applied = readFileSync('src/game.ts', 'utf8').includes("from './swarm/lofted'")
let src = resolve('src')
if (!applied) {
  const copy = mkdtempSync(join(tmpdir(), 'lofted-'))
  process.on('exit', () => rmSync(copy, { recursive: true, force: true }))
  cpSync('src', join(copy, 'src'), { recursive: true })
  cpSync('package.json', join(copy, 'package.json'))
  symlinkSync(resolve('node_modules'), join(copy, 'node_modules'))
  execFileSync('git', ['apply', patch], { cwd: copy })
  src = join(copy, 'src')
}
console.log(applied ? 'integrate.patch is applied: testing src.' : 'integrate.patch is not applied: testing a patched copy of src.')

const w = await world(src)
const { Lofted, lofted, beneath, pinned, pressed } = w
const { makeProp } = (await import(src + '/game.ts')) as typeof import('../../../src/game')
type Roll = InstanceType<typeof w.Game>
const original = <T>(run: () => T) => {
  Lofted.enabled = false
  try {
    return run()
  } finally {
    Lofted.enabled = true
  }
}

// 1. The rule. The catch ends half a diameter under the rind.
const fake = (d: number, elapsed = 0) => ({ d, x: 0, z: 0, elapsed }) as Roll
assert.equal(Lofted.skirt, 0.5)
assert(!lofted(fake(80), 40, 0), 'the skirt itself still touches')
assert(lofted(fake(80), 40.01, 0))
assert(!lofted(fake(80), 48, 8), 'measured from the top of the body')
assert(!lofted(fake(100), 400, 0), 'skyline scale is left alone')
assert(!original(() => lofted(fake(80), 500, 0)))
// A durian on the ground, or lower than its skirt, takes exactly what it did.
for (let i = 0; i < 20000; i++) {
  const d = 0.6 + ((i * 7919) % 9900) / 100,
    top = ((i * 104729) % 997) / 40
  assert(!lofted(fake(d), d * Lofted.skirt * ((i % 101) / 100), top))
}
// A prop is measured by its modelled body, not its span: a taxi is 4.5 m
// long and 1.5 m tall, a lamp 8 m tall.
const taxi = makeProp('taxi', 15, 0, 9),
  lamp = makeProp('lamp', 20, 0, 9)
assert(beneath(fake(40), taxi, 24) && !beneath(fake(40), lamp, 24))
assert(!beneath(fake(40), { ...taxi, lift: 5 }, 24), 'a lifted item is measured from where it stands')

// 2. The reported pickup: an 83 m durian, its underside 91.5 m up, and an
// 8 m lamp inside its reach on the street below.
function perched(d: number, base: number, reach = 20) {
  const g = new w.Game()
  g.onDeck = false
  g.x = g.z = 5000
  g.d = d
  ;(g as unknown as { baseHeight: number }).baseHeight = base
  const post = makeProp('post', 20, g.x + reach, g.z)
  g.contact(post)
  return g.taken.has('post')
}
assert(original(() => perched(83, 91.5)), 'the original rule takes the lamp from 91.5 m up')
assert(!perched(83, 91.5), 'the lamp must stay on the street')
assert(perched(83, 0) && perched(83, 8 + 83 * Lofted.skirt), 'on the street and at the skirt it is taken')
assert(!perched(83, 8 + 83 * Lofted.skirt + 0.01))
assert(perched(100, 91.5) && perched(200, 400), 'unchanged from skyline scale up')
assert(!perched(83, 0, 60), 'the plan reach is unchanged')

// 3. Falling off the roof, the durian takes the lamp when its skirt arrives.
function fall(rule: boolean) {
  Lofted.enabled = rule
  const g = new w.Game()
  g.onDeck = false
  g.x = g.z = 5000
  g.d = 83
  g.roof = 91.5
  g.yaw = Math.PI / 2
  const post = makeProp('post', 20, g.x + 30, g.z)
  g.items = [post]
  for (let n = 0; n < 120; n++) {
    const base = g.roof
    g.step(1 / 60, 0, 1)
    if (g.taken.has('post')) return { n, base }
  }
  Lofted.enabled = true
  return { n: Infinity, base: 0 }
}
const dropOld = fall(false),
  drop = fall(true)
Lofted.enabled = true
assert.equal(dropOld.n, 0, 'the original rule takes it on the first step')
assert(drop.n > 10 && drop.n < 30, 'about a third of a second of falling: ' + drop.n)
const skirt = 83 * Lofted.skirt
assert(drop.base - 8 <= skirt && drop.base - 8 > skirt - (83 * 1.48) / 60 - 1e-9, 'taken on the step the skirt reaches it')

// 4. Pinned relief. A slab holds the durian 60 m up against a wall it cannot
// climb, with a lamp on the street inside its reach.
function wedge(rule: boolean, relief: boolean, push = 1) {
  Lofted.enabled = rule
  Lofted.relief = relief
  const g = new w.Game()
  g.onDeck = false
  g.x = 100
  g.z = 0
  g.d = 83
  g.roof = 60
  g.yaw = Math.PI / 2
  const body = (id: string, x: number, s: number, height: number): Item => ({ ...makeProp(id, 5, x, 0, 0, s), height })
  const post = makeProp('post', 20, 112, 45)
  g.items = [body('slab', 0, 300, 60), body('wall', 289.5, 400, 400), post]
  let at = Infinity
  for (let n = 0; n < 240 && at === Infinity; n++) {
    g.step(1 / 60, 0, n ? push : 1)
    if (g.taken.has('post')) at = g.elapsed
  }
  Lofted.enabled = Lofted.relief = true
  return { at, roof: g.roof, x: g.x, held: pinned(g) }
}
assert(wedge(false, true).at < 0.1, 'the original rule takes it at once')
const bare = wedge(true, false),
  held = wedge(true, true),
  idle = wedge(true, true, 0)
assert(bare.at === Infinity && bare.roof > 59 && bare.x < 102, 'without relief the wedged durian never reaches it')
assert(held.at > Lofted.patience && held.at < Lofted.patience + 0.3, 'relief after a second of pushing: ' + held.at)
assert(idle.at === Infinity && !idle.held, 'a durian resting on a roof is not pinned')
// Headway, or a pause in the pushing, starts the count again.
const g = fake(80)
for (let t = 0; t <= 1.2; t += 0.1) (g.elapsed = t), pressed(g)
assert(pinned(g))
g.x = 80 * 0.25 + 0.1
pressed(g)
assert(!pinned(g), 'sliding a quarter of a diameter is headway')
for (let t = 1.3; t <= 2.6; t += 0.1) (g.elapsed = t), pressed(g)
assert(pinned(g))
g.elapsed = 3
assert(!pinned(g), 'no wall for 0.3 s')
pressed(g)
assert(!pinned(g))
console.log(
  `Rule, reported lamp, fall (taken after ${drop.n} steps, underside ${drop.base.toFixed(1)} m up) and relief (${held.at.toFixed(2)} s) pass.`,
)

// 5. The stock winning routes, original rule and new, to the last island.
const seconds = (n: number) => n.toFixed(1).padStart(6)
function pair(label: string, o: Options) {
  const before = w.roll({ ...o, rule: false }),
    after = w.roll(o)
  for (const [name, r] of [['before', before], ['after ', after]] as const)
    console.log(
      label, name, 'win', seconds(r.time), 's  Sands', seconds(r.sands), 's  150 m', seconds(r.at[1]), 's  pickups', r.picks,
      ' deep', String(r.deep).padStart(3), ' relieved', r.relieved, ' worst', r.worst.toFixed(2), ' drought', r.drought.toFixed(1), 's at', r.droughtAt.toFixed(0), 'm  jams', r.jams,
    )
  assert(before.won && before.islands === 22 && !before.jams, label + ': the original route must win')
  assert(after.won && after.islands === 22 && !after.jams, label + ': the route must still win without a jam')
  assert(before.deep > 0 && before.worst > Lofted.skirt, label + ': the original rule takes from the air on this route')
  assert.equal(after.deep - after.relieved, 0, label + ': ' + after.what)
  assert(after.time < before.time * 1.03 && after.sands < before.sands * 1.03, label + ': no more than 3% slower')
  assert(after.drought < 10, label + ': longest wait for a pickup on land')
  // Nothing differs until the original rule first takes from the air.
  let same = 0
  while (same < before.order.length && before.order[same] === after.order[same]) same++
  assert(same >= before.firstDeep, label + ': diverged before the first lofted pickup')
  return { before, after, same }
}
const quick = pair('Countdown 60 Hz', { quick: true, hz: 60 })
const relaxed = pair('Relaxed   30 Hz', { quick: false, hz: 30 })
console.log(
  `Identical pickups until the first lofted one: ${quick.same} on Countdown, ${relaxed.same} on Relaxed.`,
  `From the air before: ${quick.before.what}.`,
)

// 6. Cost of the rule itself.
{
  const g = fake(83, 5)
  let hits = 0
  const start = performance.now()
  for (let i = 0; i < 2e6; i++) hits += +lofted(g, i % 90, 8)
  const each = ((performance.now() - start) / 2e6) * 1e6
  console.log(`lofted(): ${each.toFixed(0)} ns a call (${hits} of 2,000,000 lofted).`)
  assert(each < 400)
}

if (full) {
  console.log('\nFrame rates')
  for (const quick of [true, false])
    for (const hz of [20, 30, 60, 120]) pair(`${quick ? 'Countdown' : 'Relaxed  '} ${String(hz).padStart(3)} Hz`, { quick, hz })
  console.log('\nVariants, Countdown, 60 Hz unless given')
  const row = (label: string, o: Options) => {
    const r = w.roll({ hz: 60, ...o })
    console.log(
      label.padEnd(34), r.won ? 'won ' : 'LOST', seconds(r.time), 's  Sands', seconds(r.sands), 's  deep', String(r.deep).padStart(3),
      ' relieved', String(r.relieved).padStart(3), ' city', String(r.city).padStart(4), ' drought', r.drought.toFixed(1), 's  jams', r.jams,
    )
    return r
  }
  row('original', { rule: false })
  row('shipped', {})
  row('skirt without relief', { relief: false })
  row('skirt of 0.25 d', { skirt: 0.25 })
  row('skirt up to 150 m', { skyline: 150 })
  row('skirt at every size', { skyline: Infinity })
  row('skirt at every size, no relief', { skyline: Infinity, relief: false })
  row('0.25 d at every size, no relief', { skirt: 0.25, skyline: Infinity, relief: false })
  // Not a shipped route: the stock Driver with Shift held on every street.
  for (const hz of [20, 30, 60, 120]) {
    assert(row(`Shift held, ${hz} Hz, original`, { boost: true, hz, rule: false }).won)
    assert(row(`Shift held, ${hz} Hz, shipped`, { boost: true, hz }).won, 'the Shift-held replay must still win')
    row(`Shift held, ${hz} Hz, skirt to 150 m`, { boost: true, hz, skyline: 150 })
  }
}
console.log('lofted: all checks pass.')
