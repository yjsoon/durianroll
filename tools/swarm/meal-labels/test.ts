import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { registerHooks, stripTypeScriptTypes } from 'node:module'

// Load the proposed guide without changing the checkout or starting the game UI.
const guide = new URL('../../../src/guide.ts', import.meta.url)
if (!process.argv.includes('--baseline')) {
  const patch = readFileSync(new URL('integrate.patch', import.meta.url), 'utf8')
    .split(/(?=^diff --git )/m)
    .find((part) => part.startsWith('diff --git a/src/guide.ts b/src/guide.ts\n'))
  assert(patch, 'integration patch must update the guide')
  let source = readFileSync(guide, 'utf8')
  for (const hunk of patch.split(/^@@[^\n]*\n/m).slice(1)) {
    const lines = hunk.trimEnd().split('\n')
    const before = lines.filter((line) => line[0] !== '+').map((line) => line.slice(1)).join('\n')
    const after = lines.filter((line) => line[0] !== '-').map((line) => line.slice(1)).join('\n')
    assert.equal(source.split(before).length, 2, 'patch context must match the guide once')
    source = source.replace(before, () => after)
  }
  registerHooks({
    load(url, context, next) {
      if (url === guide.href) return { format: 'module', shortCircuit: true, source: stripTypeScriptTypes(source) }
      return next(url, context)
    },
  })
}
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
