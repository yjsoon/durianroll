// Run on a tree with integrate.patch applied. Optional argument: an output
// folder for frames from the player's own camera.
import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import * as T from 'three'
import type { Game } from '../../../src/game'
import { jetWidth, jetX, jetY, lion, streamEnd } from '../../../src/merlion-jet'
import { flight, links, Spout } from '../../../src/swarm/merlion-water'
import { play, type World } from '../../play-route/route'

const out = process.argv[2]
if (out) mkdirSync(out, { recursive: true })
const near = (a: number, b: number, e: number, what: string) =>
  assert(Math.abs(a - b) <= e, `${what}: ${a} is not within ${e} of ${b}`)
const viewer = (visual: number, streetTime = 100) =>
  ({ visual, streetTime, waterContact: true }) as Game & { streetTime: number }

// --- The arc ---------------------------------------------------------------
// Distance from every drawn vertex to the parabola the hit test uses.
const curve = Array.from({ length: 1601 }, (_, i) => [jetX(i / 1600), jetY(i / 1600), i / 1600])
function surface(spout: Spout) {
  const p = spout.arc.geometry.attributes.position
  const count = (spout.arc.geometry.drawRange.count / 6) * 4
  let worst = 0,
    top = 0,
    end = 0
  for (let i = 0; i < count; i++) {
    let best = Infinity,
      at = 0
    for (const [x, y, f] of curve) {
      const d = Math.hypot(p.getX(i) - x, p.getY(i) - y, p.getZ(i))
      if (d < best) [best, at] = [d, f]
    }
    worst = Math.max(worst, best / jetWidth(at))
    top = Math.max(top, p.getY(i))
    end = Math.max(end, at)
  }
  return { count, worst, top, end }
}
{
  const spout = new Spout(),
    g = viewer(2.85)
  for (let i = 0; i < 90; i++) {
    g.streetTime += 1 / 30
    spout.update(g, 1)
    if (i % 9) continue
    const s = surface(spout)
    assert(s.count >= links * 32, 'the attached arc has every link')
    assert(s.worst < 1.9, 'drawn water strays from the hit test: ' + s.worst)
    assert(s.top < 8.2 && s.end > 0.99)
  }
  // Links carry their shape along with them. Follow one widest joint.
  const p = spout.arc.geometry.attributes.position
  const before = p.array.slice(),
    colours = spout.arc.geometry.attributes.color.array.slice()
  spout.update(g, 1)
  assert.deepEqual(p.array, before, 'a paused jet holds still')
  g.streetTime += flight / links
  spout.update(g, 1)
  const moved = spout.arc.geometry.attributes.color.array
  // After exactly one link of travel the pattern is one cell further on.
  const cell = 8 * 16,
    k = 10 * cell
  assert.deepEqual(moved.slice(k + cell, k + 6 * cell), colours.slice(k, k + 5 * cell), 'links keep their paint')
}

// Cut the jet with a 4 m fruit, then let go. Same answer at every frame rate.
for (const hz of [12, 20, 30, 60]) {
  const spout = new Spout(),
    g = viewer(4)
  const run = (seconds: number, hit: number) => {
    const from = g.streetTime
    for (let i = 1; i <= Math.round(seconds * hz); i++) {
      g.streetTime = from + i / hz
      spout.update(g, hit)
    }
  }
  run(1, 1)
  assert.equal(spout.front, 1)
  const born = () => Math.max(...spout.ripples.map((w) => w.at))
  run(0.25, 0.4)
  assert.equal(spout.front, 0.4)
  assert.equal(spout.falling.length, 1, 'the lower arc keeps falling')
  const [cut] = spout.falling
  assert(cut.from > 0.4 && cut.to === 1)
  assert(surface(spout).end > 0.99)
  run(1.5, 0.4)
  assert.equal(spout.falling.length, 0)
  near(surface(spout).end, 0.4, 0.05, 'nothing drawn beyond the fruit')
  const last = born()
  assert(g.streetTime - last > 0.5, 'no new ripples while the jet is blocked')
  run(0.5, 1)
  near(spout.front, 0.4 + 0.5 / flight, 1e-9, hz + ' Hz regrowth')
  assert(born() === last, 'no ripple before the water lands')
  run(0.75, 1)
  assert(spout.front === 1 && born() > last)
}

// --- Ripples ---------------------------------------------------------------
function rings(spout: Spout) {
  const mesh = spout.root.getObjectByName('Merlion ripples') as T.Mesh
  const p = mesh.geometry.attributes.position
  const n = (mesh.geometry.drawRange.count / 6) * 4
  const radius: number[] = [],
    height: number[] = []
  for (let i = 0; i < n; i++) {
    radius.push(Math.hypot(p.getX(i) - jetX(1), p.getZ(i)))
    height.push(p.getY(i))
  }
  return { max: Math.max(...radius), y: Math.max(...height), n }
}
let widest = 0
const drop: number[] = []
for (const d of [0.6, 2.85, 10, 30]) {
  const spout = new Spout(),
    g = viewer(d)
  let reach = 0
  for (let i = 0; i < 120; i++) {
    g.streetTime += 1 / 30
    spout.update(g, 1)
    const r = rings(spout)
    assert(r.n > 40)
    reach = Math.max(reach, r.max)
    // Above the shallow sheet, which rises with the fruit.
    assert(r.y > Math.max(0.018, 0.0033 * d) && r.y < 0.2)
  }
  assert(reach > 2.8 && reach < 3.4, 'a ripple is about 3 m for every viewer: ' + reach)
  widest = Math.max(widest, reach)
  const m = new T.Matrix4(),
    s = new T.Vector3()
  let big = 0
  for (let i = 0; i < spout.stream.count; i++) {
    spout.stream.getMatrixAt(i, m)
    s.setFromMatrixScale(m)
    big = Math.max(big, s.y * 2)
  }
  drop.push(big)
}
assert(drop.every((v, i) => !i || v > drop[i - 1]), 'drops grow with the viewer')
assert(drop[0] < 0.6 * 0.35, 'no drop dwarfs the smallest fruit: ' + drop[0])

// --- Real rolls ------------------------------------------------------------
const water = (scene: T.Object3D) => {
  const found: string[] = []
  scene.traverse((o) => {
    if (/^Merlion (arc|spray|ripples|fountain)$/.test(o.name)) found.push(o.name)
  })
  return found
}
let world!: World
const swim = { x: -143.2, z: -175, yaw: -0.37, d: 2.85 }
let blocked = 0,
  draws = 0,
  triangles = 0
const cost: number[] = []
const roll = await play({
  start: swim,
  hz: 30,
  seconds: 9,
  controls: () => ({ forward: 1 }),
  enter: (w) => {
    world = w
  },
  capture: ({ frame }) => !!out && [60, 120, 165, 180, 195, 210].includes(frame),
  png: ({ frame }, data) => writeFileSync(join(out, `swim-${frame}.png`), data),
  done: ({ game, map }) => {
    const f = map.merlion!.fountain!
    if (streamEnd(game) < 1) blocked++
    const meshes = f.root.children.filter((o) => o.visible) as T.Mesh[]
    draws = Math.max(draws, meshes.length)
    let n = 0
    for (const m of meshes)
      n += m === f.stream ? f.stream.count * 20 : m.geometry.drawRange.count / 3
    triangles = Math.max(triangles, n)
    return false
  },
})
// Stock end point on base 72a340a. The picture changed, the roll did not.
near(roll.trace.at(-1)!.x, -157.08569171536678, 1e-6, 'x')
near(roll.trace.at(-1)!.z, -210.80049122501626, 1e-6, 'z')
assert(blocked > 12, 'the fruit swam through the jet')
const shore = world.game.buoyancy!.shore
for (let i = 0; i < 64; i++) {
  const a = (i * Math.PI) / 32
  const [x, z] = [lion.x + jetX(1) + widest * Math.cos(a), lion.z + widest * Math.sin(a)]
  assert(shore.contactAt(world.game, x, z), `ripples reach dry land at ${x}, ${z}`)
}

// Leave and come back twenty times. One fountain, never a second.
{
  const { game, map } = world
  const first = map.merlion!.fountain
  for (let i = 0; i < 20; i++) {
    await map.jump(-530, -130, true)
    map.update(i)
    assert(!first!.root.visible)
    await map.jump(swim.x, swim.z, true)
    map.update(i)
    assert(first!.root.visible && map.merlion!.fountain === first)
    assert.equal(water(map.landmark('LMerlion')).length, 4)
  }
  for (let i = 0; i < 1500; i++) {
    game.streetTime += 1 / 60
    const t = performance.now()
    first!.update(game, i % 300 < 60 ? 0.7 : 1)
    if (i > 300) cost.push(performance.now() - t)
  }
  cost.sort((a, b) => a - b)
}

// Collect it by rolling into it, at each frame rate.
for (const hz of [20, 30, 60] as const) {
  let live = 0,
    gone = -1,
    freed = 0,
    tail = 0
  await play({
    start: { x: -90, z: -170, yaw: -1.22, d: 34.6 },
    hz,
    seconds: 4,
    controls: () => ({ forward: 1 }),
    enter: (w) => {
      world = w
    },
    done: ({ game, map, view, frame }) => {
      const f = map.merlion?.fountain
      if (!game.taken.has('LMerlion')) {
        if (!f || live++) return false
        for (const m of [f.arc, f.stream, f.root.getObjectByName('Merlion ripples') as T.Mesh]) {
          m.geometry.addEventListener('dispose', () => freed++)
        }
        f.stream.addEventListener('dispose', () => freed++)
        return false
      }
      if (gone < 0) gone = frame
      // From the very frame it is collected, in the bay and on the pile.
      assert.deepEqual(water(view.scene), [], 'water left at frame ' + frame)
      assert.equal(f, undefined)
      return ++tail > hz / 2
    },
  })
  assert(live > 10 && gone > 0, 'collected during the roll')
  assert.equal(freed, 4, 'GPU buffers released')
  assert.equal(streamEnd(world.game), 1)
}
// A new game puts the statue back, with running water.
{
  const { game, map } = world
  game.taken.delete('LMerlion')
  game.d = 2.85
  await map.jump(swim.x, swim.z, true)
  map.update(0)
  assert(map.merlion!.fountain!.root.visible && map.merlion!.fountain!.stream.count > 20)
}

// --- Phone budget ----------------------------------------------------------
const spout = new Spout()
let bytes = 0
for (const o of spout.root.children as T.Mesh[]) {
  for (const a of Object.values(o.geometry.attributes)) bytes += (a.array as Float32Array).byteLength
  bytes += o.geometry.index?.array.byteLength ?? 0
}
bytes += spout.stream.instanceMatrix.array.byteLength + spout.stream.instanceColor!.array.byteLength
const p = (q: number) => +cost[Math.floor(cost.length * q)].toFixed(3)
const report = { draws, triangles, kB: Math.round(bytes / 1000), p50: p(0.5), p95: p(0.95) }
assert(draws <= 3, 'draws')
assert(triangles <= 4960, 'no more triangles than the fountain it replaces')
assert(bytes < 160_000, 'buffers')
assert(report.p95 < 1, 'Merlion over 1 ms p95 for a 60 Hz update on this host: ' + JSON.stringify(report))
console.log('Merlion water', { ...report, blocked, drop: drop.map((v) => +v.toFixed(2)), ripple: +widest.toFixed(2) })
