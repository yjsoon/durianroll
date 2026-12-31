import assert from 'node:assert/strict'

const { notice } = await import('../../../src/guide')
const { Game } = await import('../../../src/game')

const g = new Game()
const stool = g.stock.find((item) => item.id === 'kopistool')!
g.lastImpact = stool
g.hitPower = 0.6
g.lastHit = 0
g.d = 1.839
g.elapsed = 0.25
const tooBig = () => {
  assert.equal(notice(g)?.kind, 'hit')
  assert.match(notice(g)!.text, / · Too big · fits at 1\.84 m$/)
}
tooBig()
g.d = 1.84
assert.match(notice(g)!.text, / · Missed · Change angle$/)
g.d = 1
g.elapsed = 2.19
tooBig()
g.elapsed = 2.2
assert.equal(notice(g), undefined)

g.elapsed = 0.25
g.hitPower = 0.28
assert.equal(notice(g), undefined)
g.hitPower = 0.6
g.taken.add(stool.id)
assert.equal(notice(g), undefined)
g.taken.delete(stool.id)
g.lastImpact = { ...stool, s: 1.3 }
assert.match(notice(g)!.text, / · Go around$/)
g.lastImpact = stool

// Use the real market spill to exercise both time-sensitive directions.
const table = g.stock.find((item) => item.id === 'td3')!
g.elapsed = 0
g.vx = 2
g.delivery.cast(g, table, -1, 0, 0.15)
assert(g.delivery.up)
g.elapsed = 0.1
assert.match(notice(g)!.text, /^Catch the /)
assert(Number.isFinite(notice(g)!.turn))
g.elapsed = g.delivery.landed + 0.01
g.delivery.advance(g)
assert.match(notice(g)!.text, / landed · Roll over it!$/)
g.elapsed = 2.5
tooBig()
g.elapsed = 3.7
assert.equal(notice(g), undefined)

console.log('Pickup labels, exact threshold, expiry, suppression and catch-to-bump handoff passed')
