import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import { lap, profiles, rates } from './laps'

const laps = rates.flatMap((hz) => profiles.map((p) => lap(p, hz)))
for (const l of laps) {
  const tag = `${l.id}/${l.hz}`
  assert(l.end.exited && l.end.u >= 49.48 && l.ramp !== null && l.ramp < l.end.time, `${tag}: no ramp departure`)
  assert(l.firstMove !== null && l.pickups[0]?.announced && l.pickups[0].time - l.firstMove < 1.7, `${tag}: no prompt first pickup`)
  const ids = l.pickups.map((p) => p.id)
  assert.equal(ids.length, new Set(ids).size, `${tag}: duplicate pickup`)
  if (l.id === 'second-helping') {
    assert.deepEqual(l.pickups.filter((p) => p.bonus).map((p) => p.id), ['kopistool'], tag)
    const stool = l.hud.filter((h) => /Kopitiam stool/.test(h.text))
    assert.deepEqual(stool.map((h) => h.kind), ['hit', 'ready', 'bonus'], tag)
    assert.match(stool[2].text, /\+250/, tag)
  }
  if (l.id === 'wrong-way') {
    assert(l.stalls.some((s) => s.u < -5), tag)
    const nudges = l.hud.filter((h) => /Back wall/.test(h.text))
    assert.equal(nudges.length, 1, tag)
    assert(nudges[0].time > 3 && nudges[0].time < 5, tag)
  } else assert(!l.hud.some((h) => /Back wall/.test(h.text)), tag)
  if (l.id === 'counter-overshoot') {
    // The taped-off breakfast row now stands between the start and the counters.
    assert(l.openingV[0] < -1.8, `${tag}: did not approach the counters`)
    assert(l.hits.some((h) => h.id === 'breakfastgate'), `${tag}: did not meet the stool stack`)
    assert.deepEqual(l.hud.filter((h) => /Stool stack/.test(h.text)).map((h) => h.kind), ['hit', 'ready'], tag)
    assert(!l.pickups.some((p) => /^breakfast/.test(p.id)), `${tag}: took breakfast through the tape`)
  } else assert(!l.hits.some((h) => h.id === 'breakfastgate'), `${tag}: the cordon is in the way`)
  if (l.id === 'seats-overshoot') {
    assert(l.openingV[1] > 2 && l.tosses.length, `${tag}: did not reach a table and trigger a toss`)
    assert(l.hud.some((h) => /landed/.test(h.text)), tag)
    assert(l.tosses.every((t) => ids.includes(t.id)), `${tag}: tossed cup was not recoverable`)
  }
  if (l.id === 'late-ramp-turn') {
    const straight = laps.find((s) => s.hz === l.hz && s.id === 'straight')!
    assert(l.end.time > straight.end.time + 0.5, `${tag}: no distinct late approach`)
  }
}
if (process.argv[2]) {
  // The source archive works without Git. Do not record an enclosing repo as the game revision.
  const head = spawnSync('git', ['--git-dir=.git', 'rev-parse', 'HEAD'], { encoding: 'utf8' })
  const revision = head.status === 0 ? head.stdout.trim() : null
  writeFileSync(process.argv[2], JSON.stringify({ revision, laps }, null, 2) + '\n')
}
console.table(laps.map((l) => ({
  lap: l.id, hz: l.hz, first: +(l.pickups[0].time - l.firstMove!).toFixed(3), ramp: l.ramp, exit: l.end.time,
  pickups: l.pickups.length, named: l.pickups.filter((p) => p.announced).length,
  hits: l.hits.length, stalls: l.stalls.length, missedTosses: l.tosses.filter((t) => !t.caught).length,
  second: l.pickups.filter((p) => p.bonus).length,
})))
