import { strict as assert } from 'node:assert'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { Vector3 } from 'three'
import { Beaches, sandFloor } from './src/beaches'
import { beachItems, shell, umbrella, ball, ring, castle } from './src/beach-finds'
import { beachProps } from './src/strand'
import { Shore } from './src/water'
import { Grounding } from './src/grounding'
import { type Item } from './src/items'
import { advance } from './src/motion'
import { surfaces } from './src/contact'
import { specs, model, smallModel } from './src/props'
import { isLiving } from './src/neighbours'
import { sandCrab } from './src/sand-crab'
import { Game } from './src/game'
import { place } from './src/guide'

const read = (name: string) => JSON.parse(gunzipSync(readFileSync('public/map/' + name + '.bin')).toString())
const b = new Beaches(read('beaches')),
  coast = new Shore(read('overview'))
const items: Item[] = []
for (const key of ['-3_1', '3_-2', '0_-1', '-2_2']) {
  beachProps(key, (x, z, make) => {
    assert.equal(Math.floor(x / 2048) + '_' + Math.floor(z / 2048), key)
    const first = make(),
      second = make()
    assert.deepEqual(first, second, 'stable reentry')
    items.push(...first)
  })
}
assert(items.length >= 180)
assert.equal(new Set(items.map((i) => i.id)).size, items.length)
const p = new Vector3(),
  q = new Vector3(),
  r = new Vector3()
for (const [i, spec] of beachItems.entries()) {
  const k = i + shell
  assert.deepEqual(specs[k], spec)
  for (const build of [model, smallModel]) {
    const geo = build(k)
    assert.equal(geo, build(k))
    geo.computeBoundingBox()
    const box = geo.boundingBox!
    assert(Math.abs(box.min.y) < 1e-5)
    assert(Math.abs(Math.max(...box.getSize(p).toArray()) - 1) < 1e-5)
    const index = geo.index!,
      pts = geo.attributes.position
    assert(index.count / 3 <= (build === model ? 950 : 210), spec[0] + ' triangle count ' + index.count / 3)
    for (const a of [pts, geo.attributes.normal, geo.attributes.color]) assert(a.array.every(Number.isFinite))
    for (let j = 0; j < index.count; j += 3) {
      p.fromBufferAttribute(pts, index.getX(j))
      q.fromBufferAttribute(pts, index.getX(j + 1))
      r.fromBufferAttribute(pts, index.getX(j + 2))
      assert(q.sub(p).cross(r.sub(p)).lengthSq() > 1e-15, spec[0] + ' flat triangle ' + j)
    }
  }
}
assert(smallModel(17).index!.count <= 3 * 64, 'palm LOD')
assert.equal(specs[sandCrab][0], 'Ghost crab')
assert(isLiving(sandCrab))
const ground = new Grounding(),
  g = new Game(),
  seen = new Set<number>()
let crabs = 0,
  floats = 0
for (const it of items) {
  const { id, k, s, x, z } = it
  assert(id.startsWith('siloso/') || id.startsWith('east-coast/'))
  seen.add(k)
  b.update(x, z, 1, 0)
  const wet = it.afloat !== undefined
  assert.equal(coast.wet(x, z, g.taken), wet, id)
  assert.equal(b.onSand(x, z), !wet, id)
  assert.equal(it.pavingY, wet ? 0 : sandFloor)
  if (wet) {
    floats++
    assert([135, ball, ring].includes(k))
    assert(it.lift && it.lift < 0 && it.lift > -s * 0.5)
  }
  if (k === sandCrab) {
    crabs++
    assert(it.motion)
    let lo = x,
      hi = x
    for (let j = 0; j < 900; j++) {
      advance(it, j / 60, 1 / 60, g)
      assert(Math.abs(it.yaw) < 0.09, 'crab turns around')
      assert(b.onSand(it.x, it.z))
      lo = Math.min(lo, it.x)
      hi = Math.max(hi, it.x)
    }
    assert(hi - lo > 1)
  }
  g.x = it.x
  g.z = it.z
  g.d = 4 * s - 0.001
  assert(!g.eligible(it), id)
  const hit = surfaces(it, it.x, it.z, g.d)
  assert(
    hit.some((h) => h.distance < 0 && h.top > 0),
    id,
  )
  if (k === umbrella) {
    assert(surfaces(it, x + 0.5, z, 0.7).every((h) => h.distance > 0.35))
    assert(hit.some((h) => h.bottom && h.bottom > 1.3 && h.bottom < 1.41))
  }
  if (k === castle) assert(!wet)
  if (!wet && g.d < 10) {
    const offset = ground.update(g, g.d, 0, false, b.onSand(it.x, it.z))
    assert.equal(offset, sandFloor)
    assert(ground.shadow.position.y > sandFloor && ground.shadow.position.y < sandFloor + 0.024)
    assert(['Siloso Beach', 'East Coast Park'].includes(place(g)))
  }
  g.d = 4 * s
  assert(g.eligible(it), id)
  g.contact(it)
  assert(g.taken.has(id), id)
}
for (let i = shell; i <= sandCrab; i++) assert(seen.has(i))
assert.equal(floats, 21)
assert(crabs >= 10)
console.log(
  'Survey, pickup thresholds and ground support checked for',
  items.length,
  'placements,',
  crabs,
  'moving crabs and',
  floats,
  'floats',
)
