/** npm run test-breakfast-lane
 * The stool stack and its tape keep a small durian out of the breakfast
 * row from every side, then come away at exactly two metres. */
import assert from 'node:assert/strict'
import { Game, canTake, type Item } from './src/game'
import { gateId, inLane, stoolStack, stack, tape, tapeHit } from './src/breakfast-lane'
import { returnBonus } from './src/second-helping'
import { aisle, hallLocal, heading } from './src/market'
import { inventory, readRoll, saves } from './src/saves'

const [near, counter] = tape[0],
  [far, edge] = tape[2]
const penned = (t: Item) => {
  const { u, v } = hallLocal(t.x, t.z)
  return t.indoor && u > near && u < far && v < edge
}
// Leave only the lane on the floor, so a run can neither grow on the way
// nor climb anything else. Every catch is then a catch from the lane.
function fresh(d: number, u: number, v: number) {
  const g = new Game()
  for (const t of g.stock) if (t.indoor && !penned(t) && t.id !== gateId) g.taken.add(t.id)
  for (const t of [g.service.lime, g.service.dish]) if (t) g.taken.add(t.id)
  const p = aisle(u, v)
  g.x = p.x
  g.z = p.z
  g.d = d
  g.yaw = heading
  const caught: Item[] = []
  g.pickup = (t) => caught.push(t)
  return { g, caught }
}
function roll(g: Game, u: number, v: number, seconds: number, boost = false, each?: () => void) {
  const to = aisle(u, v)
  for (let i = 0; i < seconds * 60; i++) {
    g.yaw = Math.atan2(to.x - g.x, g.z - to.z)
    g.step(1 / 60, 0, 1, boost)
    each?.()
  }
}
const inside = (g: Game) => inLane(g.x, g.z)

const stock = new Game().stock
const gate = stock.find((t) => t.id === gateId)!
assert(gate?.indoor && gate.k === stoolStack && gate.name === 'Stool stack')
assert(canTake(2, gate.s) && !canTake(1.999, gate.s), 'the stack comes away at two metres')
assert.equal(hallLocal(gate.x, gate.z).u.toFixed(3), stack.u.toFixed(3))
const row = stock.filter((t) => t.id.startsWith('breakfast') && t.id !== gateId)
assert.equal(row.length, 9)
assert(row.every(penned), 'the whole row is behind the tape')
assert.equal(new Set(stock.map((t) => t.id)).size, stock.length, 'duplicate stock ID')
// Appended after the opening stock, so earlier numbered IDs keep their places.
assert.deepEqual(
  stock.slice(stock.indexOf(gate), stock.indexOf(gate) + 10).map((t) => t.id),
  [gateId, ...row.map((t) => t.id)],
)
assert(stock.indexOf(gate) > stock.findIndex((t) => t.id === 'marketpot/76'))

// Below two metres the fruit is turned back at the near end, the stack
// itself, the aisle side, both corners and the far end. Hold a boost for
// the whole push, well past the half second that scrambles up a low step.
const mid = (near + far) / 2
const approaches = [
  [near - 2.4, -2.6, mid, -2.6],
  [near - 1.5, edge + 1.5, mid, -2.7],
  [mid, 0.6, mid, -2.9],
  [near + 0.3, 0.3, near + 0.6, -3],
  [far, 0.3, far - 0.6, -3],
  [far + 2.6, -2.6, mid, -2.6],
  [far + 2.2, -1.1, mid, -2.7],
]
for (const d of [0.6, 0.9, 1.3, 1.7, 1.999])
  for (const boost of [false, true])
    for (const [u, v, tu, tv] of approaches) {
      const { g, caught } = fresh(d, u, v)
      const tag = `${d} m from ${u}, ${v}${boost ? ' boosting' : ''}`
      let lift = 0,
        closest = Infinity
      roll(g, tu, tv, 3.5, boost, () => {
        lift = Math.max(lift, g.baseHeight)
        closest = Math.min(closest, tapeHit(g.x, g.z).distance)
        assert(!inside(g), tag + ': entered the lane')
      })
      assert.equal(caught.length, 0, tag + ': caught ' + caught[0]?.id)
      assert.equal(g.d, d, tag + ': grew')
      assert(lift < 0.01, tag + ': climbed ' + lift)
      // The run did press against the cordon rather than stop short of it.
      assert(closest < d * 0.49 + 0.21, tag + ': never arrived')
    }

// Golden kopi draws loose food to the fruit, but never through the tape.
{
  const pull = (open: boolean) => {
    const { g, caught } = fresh(1.7, near + 0.2, -0.9)
    if (open) g.taken.add(gateId)
    g.kopiEnd = g.elapsed + 6
    roll(g, far + 1.6, -0.9, 1.5)
    assert(g.kopiLeft > 0 && hallLocal(g.x, g.z).u > mid)
    return caught.length
  }
  assert.equal(pull(false), 0, 'kopi pulled breakfast through the tape')
  assert(pull(true) > 0, 'the control pull found nothing to draw')
}

// At two metres a brush with the far tape takes the stack from 3 m away,
// and the fruit then sweeps the row without turning.
{
  const { g, caught } = fresh(2, far + 3, -2.6)
  let touched = -1
  roll(g, near - 1.5, -2.6, 4.5, false, () => {
    if (caught.length && touched < 0) touched = hallLocal(g.x, g.z).u
  })
  assert.equal(caught[0]?.id, gateId, 'the tape did not take the stack')
  assert(touched > far + 0.9, 'taken before touching the tape')
  assert.equal(caught.length, 11, 'stack, nine dishes and the parked bag')
  assert(g.d > 2.5 && hallLocal(g.x, g.z).u < near)
}

// A hard bump while small arms the usual rematch. Coming back at size
// through the stack itself pays the return bonus, like the loose stool.
{
  const { g, caught } = fresh(0.9, stack.u - 2.5, stack.v)
  roll(g, stack.u, stack.v, 2.5)
  assert.equal(g.second.target?.id, gateId, 'no rematch after the bump')
  assert.equal(caught.length, 0)
  roll(g, stack.u - 2.5, stack.v, 1.2)
  g.d = 2
  const before = g.points
  let bonus = false
  g.pickup = (t) => {
    caught.push(t)
    if (t.id === gateId) bonus = g.second.scored(g, t)
  }
  roll(g, far + 2, -2.6, 3.2)
  assert(bonus && g.points >= before + returnBonus, 'no return bonus')
  assert.deepEqual(caught[0]?.id, gateId)
  assert.equal(caught.length, 11)

  // The cleared lane stays clear after a save and resume.
  saves.setItem(
    'lane',
    JSON.stringify({ version: 4, x: g.x, z: g.z, d: g.d, count: g.count, yaw: g.yaw, elapsed: g.elapsed, ...inventory(g) }),
  )
  const copy = new Game()
  const state = readRoll('lane', copy)!
  for (const id of state.taken) copy.taken.add(id)
  assert(copy.taken.has(gateId))
  const p = aisle(near - 2, -2.6)
  Object.assign(copy, { x: p.x, z: p.z, d: 0.6 })
  roll(copy, far + 2, -2.6, 6)
  assert(hallLocal(copy.x, copy.z).u > far - 0.5, 'a resumed roll met the old cordon')
}

// An older save made inside the hall has no stack in its list. The lane is
// simply still closed, and a fruit already at size opens it in passing.
{
  const g = new Game()
  const p = aisle(12, -0.2)
  saves.setItem('old', JSON.stringify({ version: 4, x: p.x, z: p.z, d: 2.4, count: 40, yaw: heading, elapsed: 9, taken: ['kopistool', 'h3'] }))
  const state = readRoll('old', g)!
  assert(state && !state.taken.includes(gateId))
  for (const id of state.taken) g.taken.add(id)
  Object.assign(g, { x: state.x, z: state.z, d: state.d })
  roll(g, mid, -2.6, 3.5)
  assert(g.taken.has(gateId) && g.taken.has('breakfast2'))
}

// A small roll saved at the counters before the row was taped off resumes
// behind the tape. It rolls straight out and cannot come back in.
{
  const { g, caught } = fresh(0.6, mid, -2.9)
  assert(inLane(g.x, g.z))
  roll(g, mid, 1, 2.5)
  assert(!inLane(g.x, g.z) && hallLocal(g.x, g.z).v > edge + 1, 'trapped behind the tape')
  roll(g, mid, -2.9, 3, true, () => assert(!inLane(g.x, g.z), 'came back in'))
  assert.equal(caught.length, 0)
}

// Holding forward from the start leaves the cordon alone in both paces.
for (const quick of [true, false]) {
  const g = new Game()
  g.countdown = g.quick = quick
  let t = 0
  for (; t < 40 && g.indoors; t += 1 / 60) {
    g.yaw = heading
    g.step(1 / 60, 0, 1)
  }
  assert(!g.indoors && t < 22, 'the straight line to the travelator is blocked')
  assert(!g.taken.has(gateId) && !row.some((r) => g.taken.has(r.id)))
}
console.log('breakfast lane: ok')
