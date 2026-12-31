/** Fit, clearance, LOD and real-control checks. Apply integrate.patch first.
 * An optional directory argument receives before/after frames. */
import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import * as T from 'three'
import { play, type Controls, type Entry, type World } from '../../play-route/route'
import { polygon } from '../../../src/contact'
import { segDist } from '../../../src/geo'
import { rowVisit } from '../../../src/row-visits'
import { streetWall } from '../../../src/rows'
import { awningReach, headroom, wallLine } from '../../../src/swarm/shop-life/fittings'
import { awningLimit, lod, ShopLife, streets } from '../../../src/swarm/shop-life'

const out = process.argv[2]
if (out) mkdirSync(out, { recursive: true })
const life = (w: World) => {
  const found = (w.map as unknown as { shopLife?: ShopLife }).shopLife
  assert(found instanceof ShopLife, 'Run git apply tools/swarm/shop-life/integrate.patch first')
  return found
}
const mute = (w: World) => void (life(w).update = () => {})
const visit = (name: string): Entry => rowVisit(name)!
const all = Object.values(streets).flat()
assert.equal(all.length, 24)
assert.equal(new Set(all.map(([id]) => id)).size, 24)
for (const fits of Object.values(streets))
  for (let i = 1; i < fits.length; i++) assert.notEqual(fits[i][1], fits[i - 1][1], 'neighbours repeat')

type Built = ReturnType<ShopLife['built']['get']> & {}
/** Local wall coordinates of one vertex: along the front, up, towards the street. */
function local(street: Built, shop: Built['shops'][number], i: number) {
  const p = street.mesh.geometry.attributes.position,
    f = shop.front
  const dx = p.getX(i) - f.x,
    dz = p.getZ(i) - f.z
  return { u: dx * f.c - dz * f.s, y: p.getY(i), q: dx * f.s + dz * f.c }
}
function* vertices(street: Built, shop: Built['shops'][number]) {
  // The mesh stores a packed index, so take the ranges from the full copy.
  const full = (street as unknown as { full: Uint16Array }).full
  for (const [a, b] of [shop.base, shop.fine]) yield* new Set(full.subarray(a, b))
}

/** Every piece, against the walls, posts and roads the game itself uses. */
function inspect(name: string, w: World) {
  const { game: g, map } = w
  const street = life(w).built.get(name)
  assert(street, name + ' was not built')
  assert.equal(street.shops.length, streets[name].length)
  const { mesh, shops } = street
  assert(mesh.geometry.attributes.position.array.every(Number.isFinite))
  let low = Infinity,
    proud = 0,
    kerb = Infinity
  for (const shop of shops) {
    const home = g.rows!.byIndex.get(shop.id)!,
      plan = g.opening(shop.id)!
    assert(home.arcade && home.street === name, 'wrong street for ' + shop.id)
    const real = streetWall(g.footprints.get(shop.id)!, home.elevations[0][0])
    assert(Math.hypot(real.x - shop.front.x - mesh.position.x, real.z - shop.front.z - mesh.position.z) < 1e-6)
    const gap = (x: number, z: number, k: number) => polygon(x, z, plan.parts[k].wall, 0).distance
    let onWall = 0,
      reach = 0
    for (const i of vertices(street, shop)) {
      const { u, y, q } = local(street, shop, i)
      const p = mesh.geometry.attributes.position
      const x = p.getX(i) + mesh.position.x,
        z = p.getZ(i) + mesh.position.z
      const at = `${shop.id} at ${u.toFixed(2)}, ${y.toFixed(2)}, ${q.toFixed(2)}`
      assert(Math.abs(u) < shop.front.w / 2 + 0.01, 'crosses a party wall: ' + at)
      reach = Math.max(reach, q)
      if (y < 0.09) continue // flush floor tiles
      if (q < wallLine + 0.4) {
        // Test the surveyed wall, not the constant the art was drawn from.
        const away = gap(x, z, 0)
        assert(away > -0.04 && away < 0.13, `loose from the wall by ${away.toFixed(3)}: ` + at)
        // Roll every size that fits along the wall. The gap is what a
        // round fruit leaves at this height. Allow 5 cm of trim.
        for (let r = 0.3; r <= plan.limit / 2 + 1e-6; r += 0.05) {
          if (y >= 2 * r) continue
          const free = r - Math.sqrt(r * r - (y - r) ** 2)
          proud = Math.max(proud, away - free)
          assert(away - free < 0.05, `in the way of a ${(2 * r).toFixed(1)} m durian: ` + at)
        }
        onWall++
      } else {
        low = Math.min(low, y)
        assert(y >= headroom, 'hangs into the walk: ' + at)
        if (q > 0.4) assert(y > awningLimit + 0.2, 'low awning: ' + at)
      }
    }
    assert(onWall > 40, 'bare wall at ' + shop.id)
    // Keep cloth off the carriageway and clear of trees, lamps and stops.
    const f = real
    if (reach > 0.5) {
      assert(reach <= awningReach + 0.03)
      for (const [, tile] of map.chunks)
        for (const [width, , line] of tile.r)
          for (let i = 2; i < line.length; i += 2)
            for (const t of [-0.5, 0, 0.5])
              kerb = Math.min(
                kerb,
                segDist(
                  f.x + f.c * f.w * t + f.s * reach,
                  f.z - f.s * f.w * t + f.c * reach,
                  [line[i - 2], line[i - 1]],
                  [line[i], line[i + 1]],
                ) -
                  width / 2,
              )
      for (const t of g.items) {
        if (t.motion || t.s < awningLimit) continue
        const u = (t.x - f.x) * f.c - (t.z - f.z) * f.s,
          q = (t.x - f.x) * f.s + (t.z - f.z) * f.c
        assert(!(Math.abs(u) < f.w / 2 && q > 0 && q < reach + 0.1), `${t.name} through awning ${shop.id}`)
      }
    }
  }
  assert(kerb > 0.6, 'awning over the road')
  // Hanging pieces must actually reach the ceiling, beam or wall. Join
  // vertices into parts, then parts whose boxes touch, and look for strays.
  strays(street, (shop, x, z) =>
    g.opening(shop)!.parts.slice(1).some((post) => Math.abs(polygon(x, z, post.wall, 0).distance) < 0.03),
  )
  const tris = shops.reduce((n, s) => n + s.base[1] - s.base[0] + s.fine[1] - s.fine[0], 0) / 3
  console.log(
    `${name}: ${shops.length} shops, ${tris} triangles, lowest hanging ${low.toFixed(2)} m, ` +
      `trim overlap ${(proud * 100).toFixed(1)} cm, awning to kerb ${kerb.toFixed(2)} m`,
  )
}

function strays(street: Built, onPost: (id: number, x: number, z: number) => boolean) {
  const full = (street as unknown as { full: Uint16Array }).full
  for (const shop of street.shops) {
    const boxes: { a: number[]; b: number[]; held: boolean }[] = []
    for (const [from, to] of [shop.base, shop.fine]) {
      const root = new Map<number, number>()
      const find = (i: number): number => {
        const r = root.get(i) ?? i
        return r === i ? i : find(r)
      }
      for (let i = from; i < to; i += 3)
        for (const j of [full[i + 1], full[i + 2]]) root.set(find(j), find(full[i]))
      const parts = new Map<number, (typeof boxes)[number]>()
      for (const i of new Set(full.subarray(from, to))) {
        const k = find(i)
        if (!parts.has(k)) parts.set(k, { a: [9, 9, 9], b: [-9, -9, -9], held: false })
        const v = local(street, shop, i),
          box = parts.get(k)!,
          p = street.mesh.geometry.attributes.position
        box.held ||= onPost(shop.id, p.getX(i) + street.mesh.position.x, p.getZ(i) + street.mesh.position.z)
        for (const [n, value] of [v.u, v.y, v.q].entries()) {
          box.a[n] = Math.min(box.a[n], value)
          box.b[n] = Math.max(box.b[n], value)
        }
      }
      boxes.push(...parts.values())
    }
    // Supports: shop wall, floor, front beam underside, lintel face, columns.
    for (const b of boxes)
      b.held ||= b.a[2] < wallLine + 0.05 || b.b[1] < 0.09 || (b.b[1] > 3.05 && b.a[2] < 0.16)
    for (let changed = true; changed; ) {
      changed = false
      for (const b of boxes)
        if (
          !b.held &&
          boxes.some((o) => o.held && [0, 1, 2].every((n) => b.a[n] < o.b[n] + 0.03 && b.b[n] > o.a[n] - 0.03))
        )
          b.held = changed = true
    }
    const loose = boxes.filter((b) => !b.held)
    assert(!loose.length, `${shop.id} has floating parts: ${JSON.stringify(loose[0])}`)
  }
}

const forward = ({ time }: { time: number }): Controls => (time < 0.4 ? {} : { forward: 1 })
/** Down the walk, a deliberate turn round, and back the same way. */
const thereAndBack = ({ time }: { time: number }): Controls =>
  time < 0.4 ? {} : time < 8 ? { forward: 1 } : time < 9.571 ? { turn: 1 } : time < 15 ? { forward: 1 } : {}
const rates = [20, 30, 60] as const

for (const name of Object.keys(streets)) {
  // Same inputs with and without the fittings: identical roll and pickups.
  for (const hz of rates) {
    const run = (before: boolean) =>
      play({
        start: visit(name),
        hz,
        seconds: 15.5,
        controls: thereAndBack,
        enter: before ? mute : undefined,
        capture: ({ frame }) => !!out && hz === 30 && [30, 105, 180, 330].includes(frame),
        png: ({ frame }, png) =>
          writeFileSync(`${out}/${name.split(' ')[0]}-${frame}-${before ? 'before' : 'after'}.png`, png),
        done: (w) => {
          if (!before && w.frame === hz) inspect(name, w)
          return false
        },
      })
    const old = await run(true),
      now = await run(false)
    assert.deepEqual(now.pickups, old.pickups)
    assert.deepEqual(
      now.trace.map(({ scene: _, ...pose }) => pose),
      old.trace.map(({ scene: _, ...pose }) => pose),
    )
    assert.deepEqual(now.stalls, [])
    assert(now.pickups.length > 0)
    const [a, b] = [old.trace.at(-1)!.scene, now.trace.at(-1)!.scene]
    assert.equal(b.meshes - a.meshes, 1, 'one draw call per street')
    assert.equal(b.textures, a.textures)
    assert(b.triangles - a.triangles < 8000, 'over the phone triangle budget')
    console.log(`${name} ${hz} Hz: same ${now.pickups.length} pickups, +${b.triangles - a.triangles} triangles`)
  }
}

// The largest fruit that fits rolls the full corridor without a stall.
for (const name of Object.keys(streets)) {
  const r = await play({ start: { ...visit(name), d: 1.45 }, hz: 30, seconds: 7, controls: forward })
  assert.deepEqual(r.stalls, [])
}

// Too tall for the awning: approach Kim Tian from the road, watch it wind
// in, then leave and watch it open. Cloth moves on the simulation clock.
{
  let closest = Infinity,
    wound = false,
    reopened = false
  const site = streets['Kim Tian Road'][3][0]
  await play({
    start: { x: -2955.6, z: 14.2, yaw: -Math.PI / 2, d: 3 },
    hz: 30,
    seconds: 9,
    controls: ({ time }) => (time < 0.5 ? {} : time < 3.4 ? { forward: 1 } : { forward: -1 }),
    capture: ({ frame }) => !!out && [12, 66, 100, 240].includes(frame),
    png: ({ frame }, png) => writeFileSync(`${out}/awning-${frame}.png`, png),
    done: (w) => {
      const street = life(w).built.get('Kim Tian Road')!,
        shop = street.shops.find((s) => s.id === site)!
      const { x, y, z } = w.view.shell.position
      const p = street.mesh.geometry.attributes.position
      for (let i = shop.moving!.from; i < shop.moving!.to; i++)
        closest = Math.min(
          closest,
          Math.hypot(p.getX(i) + street.mesh.position.x - x, p.getY(i) - y, p.getZ(i) + street.mesh.position.z - z) -
            w.game.visual / 2,
        )
      if (shop.open < 0.05) {
        wound = true
        // Behind the sill moulding of the row model, 29 cm off the wall.
        for (let i = shop.moving!.from; i < shop.moving!.to; i++) assert(local(street, shop, i).q < 0.29)
      }
      if (wound && shop.open === 1) reopened = true
      return false
    },
  })
  assert(wound && reopened, 'the awning should wind in and open again')
  assert(closest > -0.05, `awning cuts the durian by ${(-closest).toFixed(2)} m`)
  console.log(`Awning winds in for a 3 m durian and reopens, closest ${closest.toFixed(2)} m`)
}

// Tiers, building pickup, visits and motion on the real streamed map.
await play({
  start: visit('Yong Siak Street'),
  hz: 30,
  seconds: 0.2,
  controls: () => ({}),
  enter: async (w) => {
    const { game: g, map } = w,
      shops = life(w)
    map.update(0)
    shops.update(g, map.details)
    const street = shops.built.get('Yong Siak Street')!
    const count = () => street.mesh.geometry.drawRange.count / 3
    const tiers = () => street.shops.map((s) => s.tier)
    const { x, z } = g
    const near = count()
    assert(tiers().includes(2))
    // Move the viewpoint alone. Step out through both limits and back.
    const shop = street.shops[3],
      f = shop.front
    const away = (r: number) => {
      const q = r - g.visual * 3.8
      g.x = f.x + street.mesh.position.x + f.s * q
      g.z = f.z + street.mesh.position.z + f.c * q
      shops.update(g, map.details)
      return shop.tier
    }
    assert.equal(away(lod.near - 1), 2)
    assert.equal(away(lod.near + 1), 2, 'no flicker at the limit')
    assert.equal(away(lod.near + lod.slack + 1), 1)
    assert.equal(away(lod.near + 1), 1)
    const far = count()
    assert(far > 0 && far < near * 0.65, `coarse tier ${far} of ${near}`)
    assert.equal(away(lod.far + lod.slack + 25), 0)
    assert(!street.mesh.visible)
    g.x = x
    g.z = z
    shops.update(g, map.details)
    // The draw list always matches the tiers.
    const full = (street as unknown as { full: Uint16Array }).full
    const want = street.shops.flatMap((s) => [
      ...(s.tier ? full.subarray(...s.base) : []),
      ...(s.tier === 2 ? full.subarray(...s.fine) : []),
    ])
    assert.deepEqual([...street.mesh.geometry.index!.array.slice(0, want.length)], want)
    assert.equal(count() * 3, want.length)
    // A cut-away or collected building takes its fittings with it.
    const model = map.details.get(shop.id)!
    model.visible = false
    shops.update(g, map.details)
    assert.equal(shop.tier, 0)
    model.visible = true
    g.taken.add('b' + shop.id)
    shops.update(g, map.details)
    assert.equal(shop.tier, 0)
    g.taken.delete('b' + shop.id)
    // Cloth is pegged at the pole and still with reduced motion.
    const cloth = street.shops[4],
      p = street.mesh.geometry.attributes.position
    const pose = () => {
      const m = cloth.moving!
      return Float32Array.from((p.array as Float32Array).subarray(m.from * 3, m.to * 3))
    }
    g.steady = true
    shops.update(g, map.details)
    const rest = pose()
    g.streetTime += 3
    shops.update(g, map.details)
    assert.deepEqual(pose(), rest)
    g.steady = false
    let swing = 0
    for (let i = 0; i < 120; i++) {
      g.streetTime += 0.05
      shops.update(g, map.details)
      const now = pose()
      for (let j = 0; j < now.length; j += 3) {
        const move = Math.hypot(now[j] - rest[j], now[j + 2] - rest[j + 2])
        assert.equal(now[j + 1], rest[j + 1])
        if (rest[j + 1] > cloth.moving!.y - 0.02) assert(move < 0.002)
        swing = Math.max(swing, move)
      }
    }
    assert(swing > 0.02 && swing < 0.05)
    // Twenty trips away and back reuse the same mesh and buffers.
    const uuid = street.mesh.geometry.uuid,
      children = map.scene.children.length
    for (let i = 0; i < 20; i++) {
      g.x = x + 3000
      shops.update(g, map.details)
      assert(!street.mesh.visible)
      g.x = x
      shops.update(g, map.details)
      assert(street.mesh.visible)
    }
    assert.equal(shops.built.get('Yong Siak Street')!.mesh.geometry.uuid, uuid)
    assert.equal(map.scene.children.length, children)
    assert.equal(street.mesh.material instanceof T.MeshToonMaterial, true)
    const bytes = Object.values(street.mesh.geometry.attributes).reduce((n, a) => n + a.array.byteLength, 0)
    const memory = bytes + street.mesh.geometry.index!.array.byteLength
    assert(memory < 1.5e6, 'geometry over budget: ' + memory)
    console.log(`LOD ${near} → ${far} → 0 triangles, hem ${(swing * 100).toFixed(1)} cm, ${memory} bytes on the GPU`)
  },
})
console.log('Shop life · every check passed')
