import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { gunzipSync } from 'node:zlib'
import { Raycaster, Vector3 } from 'three'
import { floorAt } from '../../../src/actors'
import { makeProp, type Item } from '../../../src/items'
import { aisle, road, world } from '../../../src/market'
import { advance, motor, pathFor, patrol } from '../../../src/motion'
import { tileLevel } from '../../../src/rows'
import { opening } from '../../../src/stock'
import { Traffic, type Network } from '../../../src/traffic'

// Apply (or reverse) the actual delivery patch in an isolated source copy.
const root = join(import.meta.dirname, '../../..')
const backup = join(root, '.amp/in/orb-backup')
const patch = join(import.meta.dirname, 'integrate.patch')
const integrated = readFileSync(join(root, 'src/actors.ts'), 'utf8').includes('r >= -7.65')
mkdirSync(backup, { recursive: true })
const copy = mkdtempSync(join(backup, 'market-edge-'))
let other: typeof floorAt
try {
  for (const name of ['src', 'package.json', 'tsconfig.json']) cpSync(join(root, name), join(copy, name), { recursive: true })
  symlinkSync(join(root, 'node_modules'), join(copy, 'node_modules'))
  execFileSync('git', ['apply', ...(integrated ? ['-R'] : []), '--include=src/actors.ts', patch], {
    cwd: copy, env: { ...process.env, GIT_CEILING_DIRECTORIES: backup },
  })
  other = (await import(pathToFileURL(join(copy, 'src/actors.ts')).href)).floorAt
} finally {
  rmSync(copy, { recursive: true, force: true })
}
const [before, after] = integrated ? [other, floorAt] : [floorAt, other]

const check = (item: Item, old: number, next = old) => {
  assert.equal(before(item), old, `${item.id}: before`)
  assert.equal(after(item), next, `${item.id}: after`)
}
const prop = (f: number, r: number, k = 30, id = `${f},${r}`) => {
  const { x, z } = world(f, r)
  return makeProp(id, k, x, z)
}
const pavement = road(true)
pavement.updateMatrixWorld(true)
const hits = (f: number, r: number) => {
  const { x, z } = world(f, r)
  return new Raycaster(new Vector3(x, 1, z), new Vector3(0, -1, 0)).intersectObject(pavement).length > 0
}
// Away from tile seams, check both sides of the back edge against mesh triangles.
for (const f of [-15.5, 20.5, 49.5, 99.5]) {
  assert(hits(f, -7.64))
  assert(!hits(f, -7.66))
  check(prop(f, -7.64), 0.094)
  check(prop(f, -7.66), 0.094, 0.039)
}
for (const [f, r, y] of [
  [20.5, -3.7, 0.094], [20.5, -3.5, 0.039], // street-side curb
  [49.5, -5, 0.039], [49.5, -6.4, 0.094], // bay cut and strip behind it
  [30.5, 10, 0.094], [30.5, 2.3, 0.221], [47, 2.3, 0.039], // opposite walk and planter gap
  [-16.01, -7.5, 0.039], [100.01, -7.5, 0.039], // along-street ends
]) check(prop(f, r), y)

const a = world(20, -80), b = world(24, -80)
check(prop(20, -80, 54, 'parked car'), 0.094, 0.039)
check(patrol('walker', a, b, 0, 1, 0, false), 0.094, 0.086)
check(prop(20, -80, 17, 'decoration'), 0.094, 0.039)
check(prop(20, -80, 30, 'prop'), 0.094, 0.039)
const path = pathFor([a, b])
const moving = { ...prop(20, -6.9, 54), motion: motor(path, 5, 0) }
check(moving, 0.039)
check({ ...moving, pavingY: 0 }, 0)
check({ ...moving, motion: { ...moving.motion, highway: { y: 7 } as NonNullable<Item['motion']>['highway'] } }, 7.022)
check(prop(20, -80, 3, 'vd1'), 0.082)
check(prop(20, -80, 3, 'kueh/1'), tileLevel + 0.001)
check({ ...prop(20, -80), ...aisle(0, 0), indoor: true }, 4.292)

// Check every authored opening item; only the estate props off the frontage drop.
const stock = opening()
let lowered = 0
for (const item of stock) {
  if (/^estate(?:[3-9]|1[0-7])$/.test(item.id)) {
    check(item, 0.094, 0.039)
    lowered++
  } else assert.equal(after(item), before(item), item.id)
}
assert.equal(lowered, 15)

// Reproduce the actual animal crossing on the checked-in road at 10 Hz.
const network: Network = JSON.parse(gunzipSync(readFileSync(join(root, 'public/map/life.bin'))).toString())
assert.equal(network.roads[1311][0], 'Lim Chu Kang Lane 8')
const cat = new Traffic(network).street(1311).objects.find(({ id }) => id === 'edge1311/334/10')
assert(cat?.motion)
const oldHeights = new Set<number>()
for (let frame = 0; frame <= 600; frame++) {
  advance(cat, frame / 10, 0.1, { x: 0, z: 0, d: 1 })
  oldHeights.add(before(cat))
  assert.equal(after(cat), 0.039)
}
assert.deepEqual(oldHeights, new Set([0.094, 0.039]))
console.log(`Market stock: ${stock.length - lowered} unchanged, ${lowered} estate props 94 → 39 mm.`)
console.log('Lim Chu Kang Lane 8 cat (601 poses): 55 mm max floor step → 0 mm.')
