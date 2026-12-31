import assert from 'node:assert/strict'
import { markDemoReturn } from '../../../src/swarm/return-ticket'

const street = new Map([['sgSave', 'street roll']])
const market = new Map([['sgMarketSave', 'market roll']])
const both = new Map([...street, ...market])
const none = new Map<string, string>()

const cases = [
  ['Shenton with a lone street roll', 'watch=shenton&at=old&trial=2', true, street, 'street', true],
  ['full demo with a lone street roll', 'trial=1&watch=full&pace=free', true, street, 'street', true],
  ['explicit street with two rolls', 'watch=shenton&save=street&d=9', true, both, 'street', false],
  ['explicit market with a lone street roll', 'watch=full&save=market', true, street, 'market', false],
  ['ambiguous demo keeps market default', 'watch=shenton', true, both, null, false],
  ['market-only demo keeps market default', 'watch=full', true, market, null, false],
  ['first visit has no return ticket', 'watch=full', true, none, null, false],
  ['normal load keeps market default', '', false, street, null, false],
  ['MBS replay keeps market default', 'watch=mbs', false, street, null, false],
  ['trip wins over stale watch', 'trip=orchard-underground&watch=full&trial=2', false, street, null, false],
] as const

for (const [name, query, demo, saves, slot, marked] of cases) {
  const params = new URLSearchParams(query)
  const expected = new URLSearchParams(query)
  if (marked) expected.set('save', 'street')
  assert.equal(markDemoReturn(params, demo, (key) => saves.get(key) ?? null), marked, name)
  assert.deepEqual([...params], [...expected], name + ': only the return ticket can change')
  assert.equal(params.get('save'), slot, name)
}

console.log(`${cases.length} demo return-ticket cases passed`)
