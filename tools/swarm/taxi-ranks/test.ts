import assert from 'node:assert/strict'
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { Vector3 } from 'three'
import { Actors } from '../../../src/actors'
import { Traffic } from '../../../src/traffic'
import { Game } from '../../../src/game'
import { roadVehicle, vehicleDimensions } from '../../../src/fleet'
import type { Item } from '../../../src/items'
import { inventory, readRoll, saves } from '../../../src/saves'
import { play } from '../../play-route/route'

function separated(a: Item, b: Item) {
  const c = Math.cos(a.yaw),
    s = Math.sin(a.yaw)
  const along = Math.abs((b.x - a.x) * c - (b.z - a.z) * s)
  const across = Math.abs((b.x - a.x) * s + (b.z - a.z) * c)
  const u = Math.abs(Math.cos(a.yaw - b.yaw)),
    v = Math.abs(Math.sin(a.yaw - b.yaw))
  const w = vehicleDimensions(b.k, b.route)[0]
  return (
    along * 2 >= a.s + u * b.s + v * w || across * 2 >= vehicleDimensions(a.k, a.route)[0] + u * w + v * b.s
  )
}

const read = (name: string) => JSON.parse(gunzipSync(readFileSync(`public/map/${name}.bin`)).toString())
const network = read('life'),
  turns = read('turns')
const sites = [
  [-705.811, 704.57],
  [-1804.243, -1781.565],
]
const rates = [20, 30, 60] as const
const cabs = (g: Game) => g.actors.filter((t) => t.cabTrim && !g.taken.has(t.id))
for (const [x, z] of sites)
  for (const hz of rates) {
    const g = new Game()
    g.traffic = new Traffic(network, turns)
    g.onDeck = false
    g.x = x + 18
    g.z = z
    g.refresh([])
    const cars = cabs(g)
    assert.equal(cars.filter((t) => Math.hypot(t.x - x, t.z - z) < 15).length, 3, 'three cabs waiting')
    const prev = new Map<string, number[]>()
    let hires = 0
    for (let i = 1; i <= hz * 65; i++) {
      g.streetTime += 1 / hz
      g.moveActors(1 / hz)
      const live = cabs(g)
      assert.equal(live.length, 6)
      assert.equal(new Set(live.map((t) => t.id)).size, 6)
      if (i === 2 * hz) assert.equal(cars[3].motion!.offset, -28, 'full queue')
      if (i === 8 * hz) assert.equal(cars[3].motion!.offset, -13.2, 'replacement')
      for (const a of live) {
        const id = Number(a.id.split('/').at(-1))
        assert.equal((a.cabTrim! - 10) % 6, id, 'livery changed')
        const old = prev.get(a.id)
        if (old) {
          if (old[3] < 16 && a.cabTrim! >= 16) {
            assert(a.motion!.offset === 0)
            hires++
          }
          if (old[2] > 0.01 || a.motion!.fade > 0.01)
            assert(Math.hypot(a.x - old[0], a.z - old[1]) < 12 / hz, `jump ${a.id} at ${g.streetTime}`)
        }
        prev.set(a.id, [a.x, a.z, a.motion!.fade, a.cabTrim!])
        if (a.motion!.fade <= 0.01) continue
        for (const b of g.actors) {
          if (a === b || !roadVehicle(b.k) || b.motion!.fade <= 0.01 || Math.hypot(a.x - b.x, a.z - b.z) > 10)
            continue
          assert(separated(a, b) || separated(b, a), `${a.id} overlaps ${b.id} at ${g.streetTime}`)
        }
      }
    }
    assert(hires >= 10)
    console.log(cars[0].id, hz, hires, 'hires, clear')
  }

// Boundary fixture only: occupy the entry, clear it, then unload a
// dispatch and rescan the same street from a cold neighbourhood.
for (const [x, z] of sites) {
  const g = new Game(),
    actors = new Actors()
  g.traffic = new Traffic(network, turns)
  g.onDeck = false
  const setScene = (u: number, v: number) => {
    g.x = u
    g.z = v
    g.refresh([])
    actors.update(g, new Vector3(u + 5, 4, v + 5))
  }
  const tick = (n: number) => {
    while (n--) {
      g.streetTime += 0.05
      g.moveActors(0.05)
    }
  }
  setScene(x + 18, z)
  const [head, middle, tail, entry] = cabs(g)
  for (const car of [head, middle, tail]) {
    g.d = car.s * 4 - 0.001
    assert(!g.eligible(car))
    g.d = car.s * 4
    assert(g.eligible(car))
  }
  g.d = 1.2
  setScene(entry.x + 9 * Math.cos(entry.yaw), entry.z - 9 * Math.sin(entry.yaw))
  tick(200)
  assert(entry.motion!.offset < -24 && entry.motion!.velocity < 1e-5, 'blocked entrance')
  setScene(x + 18, z)
  tick(80)
  assert(entry.motion!.offset > -20, 'released')
  const groups = () => [...actors.groups].filter(([k]) => /^(v|far)15\/(1\d|2[01])$/.test(k))
  // Prime both LODs and watch the very same instance buffers through
  // multiple complete rotations, not just the original six arrivals.
  for (let i = 0; i < 100; i++) {
    tick(10)
    actors.update(g, new Vector3(x + 23, 4, z + 5))
  }
  const retained = new Map(groups())
  assert(retained.size >= 12 && retained.size <= 24)
  for (let i = 0; i < 20; i++) {
    tick(137)
    setScene(x + 18, z)
    const poses = () =>
      cabs(g)
        .map((t) => [t.id, t.x, t.z, t.cabTrim, t.motion!.wait])
        .sort()
    const before = poses()
    setScene(500, 500)
    assert.equal(cabs(g).length, 0)
    assert(groups().every(([, m]) => !m.visible && m.count === 0))
    tick(15)
    setScene(x + 18, z)
    assert.deepEqual(poses(), before)
    for (const [k, m] of groups()) assert.equal(m === retained.get(k), true, k)
  }
  assert.equal(groups().length, retained.size)
  console.log(head.id, '20 exits; retained meshes', retained.size, 'active away 0')
}

// These are independent starts, not teleports. Hold forward, then
// reverse after the failed small approach. No direct take() calls.
const out = process.argv[2]
if (out) mkdirSync(out, { recursive: true })
const h = -2.12287
for (const [role, f, d, across, angle, hz] of [
  ['head', 21, 18, 9, 1.2, 20],
  ['middle', -18, 19.2, 10.5, -1.5, 30],
  ['accessible', -18.5, 19.85, 11.5, -1.5, 30],
  ['arrival', -21, 18, 14, -0.5, 60],
  ['blocked', -6.6, 1.4, 7, 0, 30],
] as const) {
  const x = -705.811 + f * Math.cos(h) - across * Math.sin(h),
    z = 704.57 - f * Math.sin(h) - across * Math.cos(h)
  const small = role === 'blocked'
  const id = 'taxi-ranks/8183/' + { head: 0, middle: 1, accessible: 2, arrival: 3, blocked: 1 }[role]
  const route = await play({
    start: { x, z, d, yaw: Math.PI - h + angle },
    hz,
    seconds: small ? 6 : 1.5,
    size: small ? [390, 844] : [640, 360],
    controls: ({ time }) => ({ forward: time < 3.5 ? 1 : -1 }),
    capture: ({ frame, game }) => !!out && (frame === 1 || frame % (hz / 2) === 0 || game.taken.has(id)),
    png: ({ frame }, image) => writeFileSync(`${out}/${role}-${frame}.png`, image),
    done: ({ game, view }) => {
      if (small || !game.taken.has(id)) return false
      const sticker = view.stickers.find((o) => o.userData.item.id === id)!
      const item = sticker.userData.item
      assert(!item.motion && item.cabTrim === 10 + Number(id.at(-1)))
      const slot = role === 'middle' ? 'sgMarketSave' : 'sgSave'
      const { x, z, d, count, yaw, elapsed } = game
      saves.setItem(
        slot,
        JSON.stringify({
          version: 4,
          x,
          z,
          d,
          count,
          yaw,
          elapsed,
          ...inventory(game),
          sticky: [{ item, p: sticker.position.toArray(), q: sticker.quaternion.toArray(), s: item.s, d }],
        }),
      )
      const next = new Game(),
        restored = readRoll(slot, next)!
      assert.equal(restored.sticky![0].item.cabTrim, item.cabTrim)
      assert.equal(restored.taken.filter((k) => k === id).length, 1)
      for (const k of restored.taken) next.taken.add(k)
      next.traffic = new Traffic(network, turns)
      next.onDeck = false
      next.x = x
      next.z = z
      next.d = d
      next.refresh([])
      assert(!next.actors.some((t) => t.id === id))
      let moved = false
      for (let i = 0; i < 180; i++) {
        next.streetTime += 0.05
        next.moveActors(0.05)
        moved ||= cabs(next).some((t) => t.motion!.offset > 0)
      }
      assert(moved, 'survivors still dispatch')
      return true
    },
  })
  const caught = route.pickups.filter((t) => t.id.startsWith('taxi-ranks/') && t.kind === 15)
  if (small) {
    assert.equal(caught.length, 0)
    assert(route.stalls.length && Math.hypot(route.trace.at(-1)!.x - x, route.trace.at(-1)!.z - z) < 1)
  } else {
    assert.deepEqual(
      caught.map((t) => t.id),
      [id],
    )
    assert(caught[0].elapsed > 0.05 && caught[0].d >= 4 * caught[0].span)
  }
  console.log(
    role,
    hz,
    route.seconds,
    caught.map((t) => t.id),
    route.stalls,
  )
}
