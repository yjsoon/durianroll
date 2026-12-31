import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { Expressways, type Carriageway, type Junction } from '../../../src/expressways'
import { boardsFor } from '../../../src/board-layout'
import { MRT } from '../../../src/mrt-data'
import type { Network } from '../../../src/traffic'
import { overpasses } from '../../../src/wayfinding'
import { exitDestinations } from '../../../src/swarm/sign-audit'

const readMap = (file: string) =>
  JSON.parse(gunzipSync(readFileSync(new URL(`../../../public/map/${file}.bin`, import.meta.url))).toString())
const network = new Expressways(readMap('expressways'))
const life: Network = readMap('life')
// The full scene's fitted footbridges and ERP frames are checked by wayfinding-test.ts.
const scene = { mrt: new MRT([]), footbridges: overpasses, gantries: [] }
const origin = new Map(network.roads.flatMap((road) => road.exits.map((exit) => [exit.node, { road, exit }] as const)))
const changed = new Map([
  [139700093, ['Toh Guan Road', 'Boon Lay Way']],
  [1541260508, ['Onraet Road']],
  [566641934, ['Penjuru Road', 'Teban Gardens']],
  [259758008, ['Marine Vista']],
  [135079181, ['Punggol Road', 'Sengkang East Road']],
])

// Endpoints face the signed corridor in both directions. East and south
// are positive in this grid. These anchors use the destination-facing axis.
const corridors = [
  ['PIE', 'Tuas', 'Changi', 'x', 0],
  ['AYE', 'Tuas', 'MCE', 'x', -10000],
  ['CTE', 'Seletar', 'AYE', 'z', -5000],
  ['ECP', 'City', 'Changi', 'x', 5000],
  ['KPE', 'TPE', 'MCE', 'z', -5000],
  ['MCE', 'AYE', 'KPE', 'x', 0],
  ['BKE', 'Woodlands', 'PIE', 'z', -12000],
  ['KJE', 'PIE', 'BKE', 'x', -13500],
  ['SLE', 'BKE', 'CTE', 'x', -4500],
  ['TPE', 'SLE', 'PIE', 'x', 6000],
] as const
for (const [code, low, high, axis, split] of corridors) {
  const pair = network.roads.filter((road) => road.code === code)
  assert.deepEqual(pair.map((r) => r.to).sort(), [low, high].sort(), code)
  for (const r of pair) {
    const direction = r.to === low ? -1 : 1
    assert(direction * (r.point(0)[axis] - split) < 0 && direction * (r.point(r.length)[axis] - split) > 0, `${code} (${r.to})`)
  }
}

const vertex = (r: Carriageway, at: number) => {
  const { x, z } = r.point(at)
  return [Math.round(x * 10), Math.round(z * 10)]
}
const branch = (exit: Junction) => {
  assert(exit.choice, `no directed branch at ${exit.node}`)
  return exit.choice
}
const oldLines = (exit: Junction) => [...new Set([exit.choice?.name, ...exit.towards, exit.name].filter(Boolean))].slice(0, 2)
const marked = new Set<number>(), seams = [], changesSeen = [], sides = { left: 0, right: 0 }
let total = 0
for (const r of network.all) {
  for (const { at, exit } of boardsFor(r, network, scene)) {
    total++
    if (!exit) {
      assert(network.roads.includes(r), 'through-only sign must be on a mainline')
      if (process.argv.includes('--inventory')) console.log(`${r.code} (${r.to})\t${Math.round(at)} m\tthrough`)
      continue
    }
    const source = origin.get(exit.node)
    assert(source && !marked.has(exit.node), `wrong or duplicate junction ${exit.node}`)
    marked.add(exit.node)
    const { road, exit: mapped } = source
    if (road !== r) {
      assert.equal(r.next, road)
      assert.equal(exit.at, r.length)
      assert.equal(mapped.at, 0)
      assert.deepEqual(vertex(r, r.length), vertex(road, 0))
      seams.push(exit.node)
    } else {
      assert.equal(exit.at, mapped.at)
    }
    const lead = Math.round(exit.at - at)
    assert(lead >= 65 && lead <= 500, `board must be upstream of ${exit.node}`)
    assert.equal(exit.ref, mapped.ref)
    const ramp = branch(exit)
    assert.equal(ramp.node, exit.node)
    assert.deepEqual(vertex(road, mapped.at), vertex(ramp.road, ramp.at))
    if (ramp.road.merge) {
      const { road: target, at: join } = ramp.road.merge
      assert.deepEqual(vertex(ramp.road, ramp.road.length), vertex(target, join))
    }
    // Separate test from connect's 55 m/yaw dot product: a local forward
    // chord at +40 m, crossed with the branch separation in the x/z plane.
    const a = road.point(mapped.at + 37), b = road.point(mapped.at + 43)
    const centre = road.point(mapped.at + 40), off = ramp.road.point(ramp.at + 40)
    const dx = b.x - a.x, dz = b.z - a.z
    const right = (dx * (off.z - centre.z) - dz * (off.x - centre.x)) / Math.hypot(dx, dz)
    assert(Math.abs(right) > 0.25, `indeterminate ramp side at ${exit.node}`)
    assert.equal(ramp.side, Math.sign(right), `wrong ramp side at ${exit.node}`)
    sides[right > 0 ? 'right' : 'left']++

    const before = oldLines(exit), after = exitDestinations(road, exit)
    assert(after[0], `blank exit ${exit.node}`)
    if (changed.has(exit.node)) {
      changesSeen.push(exit.node)
      if (exit.node !== 135079181) {
        assert.equal(ramp.road.merge?.road, road, 'collector must rejoin the same directed road')
        assert(ramp.road.merge.at > mapped.at)
        assert.equal(before[0], road.code)
      }
    }
    assert.deepEqual(after, changed.get(exit.node) ?? before, `text at ${exit.node}`)
    if (process.argv.includes('--inventory'))
      console.log(`${road.code} (${road.to})\t${Math.round(at)} m\t${exit.node}\t${exit.ref || 'unnumbered'}\t${right > 0 ? 'right' : 'left'}\t${lead} m\t${before.join(' / ')}\t${after.join(' / ')}`)
  }
}
assert.equal(total, 595)
assert.deepEqual(marked, new Set(origin.keys()))
assert.equal(marked.size, 210)
assert.deepEqual(sides, { left: 209, right: 1 })
assert.deepEqual(new Set(seams), new Set([1363487255, 139743964, 148997038, 6309963192]))
assert.deepEqual(new Set(changesSeen), new Set(changed.keys()))

// The same ref on another directed approach is not the same interchange node.
const west9 = origin.get(135079181)!, east9 = origin.get(369177623)!, west10 = origin.get(135079149)!
assert.deepEqual([west9.road.to, east9.road.to, west10.road.to], ['SLE', 'PIE', 'SLE'])
assert.deepEqual([west9.exit.ref, east9.exit.ref, west10.exit.ref], ['9', '9', '10'])
const west9Ramp = branch(west9.exit).road, west10Ramp = branch(west10.exit).road
const punggolEnds = life.roads.filter(([name]) => name === 'Punggol Road')
  .flatMap(([, , , p]) => [p.slice(0, 2), p.slice(-2)])
const touchesPunggol = (r: Carriageway) => r.distance.filter((at) => {
  const p = r.point(at)
  return r.span(at).grade === 0 && punggolEnds.some(([x, z]) => Math.hypot(p.x - x, p.z - z) < 0.15)
})
assert.equal(touchesPunggol(west9Ramp).filter((at) => at > 400 && at < 430).length, 2, 'Exit 9 must reach both Punggol Rd street endpoints')
assert.equal(touchesPunggol(west10Ramp).length, 0, 'Exit 10 joins the collector after Punggol Rd')
assert.deepEqual(vertex(west9Ramp, west9Ramp.length), vertex(west10Ramp, west10Ramp.length))
assert.equal(west9Ramp.merge?.road.code, 'Punggol West Flyover')

// LTA closure and motorway guide spot checks: distinct directed branches
// across the ECP / MCE / KPE / PIE group, including opposite ECP approaches.
for (const [id, from, ref, to] of [
  [2521023071, 'ECP (City)', '14B', 'MCE (AYE)'],
  [6064305393, 'ECP (City)', '14', 'KPE (TPE)'],
  [243494149, 'ECP (Changi)', '14', 'KPE (TPE)'],
  [626489000, 'KPE (TPE)', '2B', 'PIE (Tuas)'],
  [626325192, 'KPE (MCE)', '3', 'PIE (Tuas)'],
  [139642419, 'PIE (Tuas)', '12', 'KPE (MCE)'],
  [1446072794, 'MCE (KPE)', '5', 'ECP (Changi)'],
] as const) {
  const { road, exit } = origin.get(id)!
  const pick = branch(exit).road
  const receiving = pick.merge?.road ?? pick
  assert.deepEqual([`${road.code} (${road.to})`, exit.ref, `${receiving.code} (${receiving.to})`], [from, ref, to])
}
console.log(`${total} sign panels; ${marked.size} unique exits (${sides.left} left, ${sides.right} right), ${seams.length} seam approaches, ${changesSeen.length} copy corrections`)
