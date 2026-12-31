import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import * as T from 'three'
import { Aerodrome } from '../../../src/aerodrome'
import { changi } from '../../../src/changi'
import airport from '../../../src/changi.json'
import type { Game } from '../../../src/game'
import { Relief } from '../../../src/relief'
import { edgeLamps, holds, levels, RunwayStars, runwayName, starGeometry } from '../../../src/swarm/runway-stars'

// ---- Placement against the packaged OSM geometry
const toTaxi = (u: number, v: number) => {
  let best = Infinity
  for (const line of airport.taxi)
    for (let i = 1; i < line.length; i++) {
      const [x, y] = line[i - 1],
        [p, q] = line[i]
      const t = Math.max(0, Math.min(1, ((u - x) * (p - x) + (v - y) * (q - y)) / ((p - x) ** 2 + (q - y) ** 2 || 1)))
      best = Math.min(best, Math.hypot(u - x - t * (p - x), v - y - t * (q - y)))
    }
  return best
}
for (const { ref, v0, v1 } of airport.strips) {
  const lamps = [v0, ...edgeLamps(v0, v1), v1].sort((a, b) => a - b)
  for (let i = 1; i < lamps.length; i++) {
    const gap = lamps[i] - lamps[i - 1]
    assert(gap > 20 && gap <= 60, `${ref}: ${gap} m between edge lamps`)
  }
}
assert.equal(new Set(holds.map((h) => h[5]).filter(Boolean)).size, holds.filter((h) => h[5]).length, 'one hold per name')
for (const h of holds) {
  const [i, u, v, yaw, verge, ref] = h,
    r = airport.strips[i],
    name = `${r.ref} ${ref || 'unnamed'} at ${v}`
  assert(toTaxi(u, v) < 0.6, name + ': on a mapped taxiway')
  assert(Math.abs(u - r.u) > 75 && Math.abs(u - r.u) < 170, name + ': clear of the runway strip')
  assert((r.u - u) * Math.cos(yaw) > 0, name + ': faces its runway')
  // Both plates stay on taxiway pavement.
  for (const f of [-7, -18]) assert(toTaxi(u + f * Math.cos(yaw), v + f * Math.sin(yaw)) < 5, name + ': plate on pavement')
  if (verge)
    for (const a of [20, 32, 44])
      assert(toTaxi(u - Math.sin(yaw) * a * verge, v + Math.cos(yaw) * a * verge) > 13, name + ': sign off the taxiway')
}
// Independent readings: 02 thresholds are the southern (+v) ends.
const named = (ref: string) => runwayName(holds.find((h) => h[5] === ref)!)
assert.deepEqual(['W1', 'W5', 'W10', 'T7', 'A9', 'MY5', 'A11'].map(named), ['20R', '02L-20R', '02L', '20C-02C', '20L-02R', '02R-20L', '02R'])

// ---- Geometry: grounded, on the airfield, within budget
const relief = new Relief(JSON.parse(gunzipSync(readFileSync('public/map/relief.bin')).toString()).h)
const budget = [
  { triangles: 26000, bytes: 1.1e6 },
  { triangles: 26000, bytes: 1.1e6 },
  { triangles: 8000, bytes: 4e5 },
]
levels.forEach((l, i) => {
  const { lamps, pools } = starGeometry(i)
  let triangles = 0,
    bytes = 0
  for (const g of [lamps, pools]) {
    const p = g.attributes.position
    triangles += (g.index?.count ?? p.count) / 3
    for (const a of [...Object.values(g.attributes), ...(g.index ? [g.index] : [])]) bytes += a.array.byteLength
    assert(!g.attributes.normal && Array.from(p.array).every(Number.isFinite))
    for (let k = 0; k < p.count; k++) {
      const [x, z] = changi(p.getX(k), p.getZ(k))
      assert(p.getY(k) >= 0 && p.getY(k) < 7, 'close to the ground')
      assert.equal(relief.height(x, z), 0, 'level ground below')
    }
  }
  // Nothing hovers: flat paint hugs the pavement, and any raised vertex has a
  // solid's foot at y = 0 beside it, within half the widest sign panel.
  const p = lamps.attributes.position,
    reach = Math.max(l.lens, 4.3 * l.sign),
    key = (u: number, v: number) => Math.floor(u / reach) + ',' + Math.floor(v / reach)
  const feet = new Map<string, [number, number][]>()
  for (let k = 0; k < p.count; k++)
    if (p.getY(k) === 0) {
      const at = key(p.getX(k), p.getZ(k))
      feet.set(at, [...(feet.get(at) ?? []), [p.getX(k), p.getZ(k)]])
    }
  for (let k = 0; k < p.count; k++) {
    if (p.getY(k) <= l.low * 1.31) continue
    const u = p.getX(k),
      v = p.getZ(k)
    const near = [-1, 0, 1].flatMap((a) => [-1, 0, 1].flatMap((b) => feet.get(key(u + a * reach, v + b * reach)) ?? []))
    assert(near.some(([x, z]) => Math.hypot(x - u, z - v) <= reach), `floating at ${u}, ${v}`)
  }
  assert(triangles <= budget[i].triangles && bytes <= budget[i].bytes, `level ${i}: ${triangles} triangles, ${bytes} B`)
  console.log(`d >= ${l.from} m: ${triangles} triangles, ${(bytes / 1024).toFixed(0)} KiB`)
})
// Colour by direction at the south end of 02L: green on approach, red behind.
{
  const { lamps } = starGeometry(1),
    p = lamps.attributes.position,
    c = lamps.attributes.color,
    r = airport.strips[0]
  const seen = { green: 0, red: 0, yellow: 0 }
  for (let k = 0; k < p.count; k += 3) {
    const [a, b, t] = [0, 1, 2].map((n) => new T.Vector3().fromBufferAttribute(p, k + n))
    if (Math.abs(a.x - r.u) > 34 || a.y || b.y || !t.y) continue
    const n = b.sub(a).cross(t.sub(a))
    if (Math.abs(n.z) < Math.abs(n.x)) continue
    assert(n.y > 0, 'lens faces outward')
    const [R, G, B] = [c.getX(k), c.getY(k), c.getZ(k)]
    if (Math.abs(a.z - (r.v1 - 7)) < 2) {
      if (n.z > 0) assert(G > R, 'approach sees green'), seen.green++
      else assert(R > G * 3, 'runway sees red'), seen.red++
    } else if (a.z < r.v1 - 60 && a.z > r.v1 - 590) {
      // Traffic running south has its last 600 m in yellow.
      assert.equal(B < 0.2, n.z < 0, 'yellow only towards departing traffic')
      seen.yellow++
    }
  }
  assert(seen.green === 9 && seen.red === 9 && seen.yellow > 30, JSON.stringify(seen))
}

// ---- Lifecycle inside the real Aerodrome
type Night = Game & { night?: boolean }
const make = () =>
  ({
    x: changi(-782, 900)[0], z: changi(-782, 900)[1], visual: 175, streetTime: 0, indoors: false, won: false,
    taken: new Set<string>(), trail: { paint() {} }, air: { open: true, near() {}, apron: { nearby: () => false } },
  }) as unknown as Night
const scene = new T.Scene(),
  field = new Aerodrome(scene),
  g = make(),
  land = field.root.children[0]
// With integrate.patch applied the Aerodrome owns the lights already.
const wired = readFileSync('src/aerodrome.ts', 'utf8').includes('runway-stars')
const own = wired ? undefined : new RunwayStars(land)
const update = () => {
  field.update(g, () => 0)
  own?.update(g)
}
const draws = () => {
  let n = 0
  scene.traverseVisible((o) => {
    if (!(o instanceof T.Mesh)) return
    let p: T.Object3D | null = o
    while (p && p.name !== 'Changi · runway stars') p = p.parent
    if (p) n += o.material.transparent && o.material.side === T.DoubleSide && !o.material.forceSinglePass ? 2 : 1
  })
  return n
}
const stars = () => land.getObjectByName('Changi · runway stars')
update()
assert(!stars(), 'night off: nothing built or attached')
const before = JSON.stringify([g.x, g.z, g.visual, [...g.taken]])
g.night = true
for (const d of [2, 39, 40, 175, 499, 500, 1500]) {
  g.visual = d
  update()
  assert.equal(draws(), 2, `two draws at ${d} m`)
}
assert.equal(stars()!.children.length, 3, 'each level is built once')
g.visual = 175
update()
assert.equal(before, JSON.stringify([g.x, g.z, g.visual, [...g.taken]]), 'game state untouched')
const still = () => JSON.stringify(stars()!.children.map((o) => [o.visible, o.matrix.elements, o.position]))
const pose = still()
g.streetTime = 99
update()
assert.equal(still(), pose, 'steady: no motion or flashing')
const check = (why: string, off: () => void, on: () => void) => {
  off()
  update()
  assert.equal(draws(), 0, why)
  on()
  update()
  assert.equal(draws(), 2, why + ', restored')
}
check('all terminals collected', () => (g.air!.open = false), () => (g.air!.open = true))
check('island collected', () => g.taken.add('i0'), () => g.taken.delete('i0'))
check('indoors', () => (g.indoors = true), () => (g.indoors = false))
check('finale', () => (g.won = true), () => (g.won = false))
check('day', () => (g.night = false), () => (g.night = true))
check('far away', () => (g.x -= 9000), () => (g.x += 9000))
console.log(`runway stars: ${holds.length} holds, 2 draws, ${wired ? 'wired into' : 'attached beside'} Aerodrome`)
