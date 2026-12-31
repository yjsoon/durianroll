import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { canTake } from '../../../src/game'
import type { Item } from '../../../src/items'
import { model, smallModel } from '../../../src/props'
import { snackTrails } from '../../../src/swarm/snack-trails'
import { clear, gaps, targetGaps } from './survey'

const additions: Item[] = []
const target = targetGaps()
assert.deepEqual(target.map((t) => t.metres), [18, 11, 8, 7, 6, 6, 6])
for (const key of ['-2_-1', '-1_-1', '0_0', '-2_0', '-1_0']) {
  snackTrails(key, (x, z, make) => {
    assert.equal(`${Math.floor(x / 2048)}_${Math.floor(z / 2048)}`, key)
    const it = make().at(0)!
    assert.deepEqual(make(), [it], 'same stable registration on tile reload')
    assert.deepEqual([it.x, it.z], [x, z])
    assert(it.id.startsWith(`snack-trails/${key}/`))
    const [, , line, metre] = it.id.split('/')
    const sample = target.find((g) => g.key === key && g.index === +line && g.samples.some((p) => p.d === +metre))
      ?.samples.find((p) => p.d === +metre)
    assert(sample && Math.hypot(sample.x - x, sample.z - z) < 0.18, `${it.id} is not on the mapped eligible strip`)
    assert(clear(x, z), `${it.id} overlaps asphalt, a route, or a fixture`)
    assert(canTake(0.6, it.s) && !it.motion)
    for (const geometry of [model(it.k), smallModel(it.k)]) {
      const p = geometry.attributes.position
      assert(p.count > 0)
      for (let i = 0; i < p.count; i++) assert(Math.hypot(p.getX(i), p.getZ(i)) * it.s < 0.18)
    }
    assert(additions.every((other) => other.id !== it.id && Math.hypot(x - other.x, z - other.z) > 1))
    additions.push(it)
  })
}
assert.equal(additions.length, 20)
assert(gzipSync(readFileSync('src/swarm/snack-trails/index.ts')).length < 1024, '1 KiB gzip source budget')
const after = gaps(additions)
assert(after[0].metres <= 5, 'a top pickup desert remains')
console.log(`Surveyed empty stretches: ${target[0].metres} → ${after[0].metres} m max; ${target.length} → 0 of at least 6 m; ${additions.length} new pickups`)
