import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import * as T from 'three'
import { LiteRenderer } from '../../../src/lite'
import { RiverLanterns, dress } from '../../../src/swarm/river-lanterns'
import { LiteRiverLanterns } from '../../../src/swarm/smooth-river'
import { play, type World } from '../../play-route/route'
import { town } from '../void-windows/town'

const integrated = readFileSync('src/view.ts', 'utf8').includes('new LiteRiverLanterns')
if (!integrated) execFileSync('git', ['apply', '--check', 'tools/swarm/smooth-river/integrate.patch'])

const legacy = RiverLanterns.prototype.update
const oldDraw = LiteRenderer.prototype.draw
const oldMesh = LiteRenderer.prototype.mesh
let expected: unknown
const out = process.argv[2]
if (out) mkdirSync(out, { recursive: true })

// Run the real canvas first so the town fixture cannot seed atlas caches
// with its stub canvas.
if (integrated) await route('compact')
else {
  const original = (await route('legacy'))!
  const reduced = (await route('compact'))!
  assert(reduced.calls <= 12 && reduced.calls < original.calls)
  assert(reduced.peak < original.peak / 4, 'At least 75% fewer submitted lantern triangles')
}
if (out) for (const stop of ['row', 'awning', 'river', 'clarke'] as const)
  for (const mode of integrated ? ['compact'] as const : ['legacy', 'compact'] as const) await route(mode, stop)

const median = (numbers: number[]) => +numbers.slice().sort((a, b) => a - b)[Math.floor(numbers.length / 2)].toFixed(3)
const { game: g, scene, map, visit } = await town()
const cam = new T.PerspectiveCamera(62, 16 / 9, 0.16, 1250)
const aim = (x: number, z: number, atX: number, atZ: number) => {
  cam.position.set(x, 3.9, z)
  cam.lookAt(atX, 4, atZ)
  cam.updateMatrixWorld()
}
const lite = new LiteRiverLanterns(scene)
const { mesh } = lite
const update = () => lite.update(g, map, cam)
const triangles = () => mesh.visible ? mesh.geometry.drawRange.count / 3 : 0

await visit(-733, -232)
const id = 70885, block = map.details.get(id)!
const site = dress(g, id)!, [x, z] = g.sky[id]
const shop = site.awnings[0].shop
aim(g.x, g.z, x, z)
const cold: number[][] = [[], []]
for (let i = 0; i < 8; i++) {
  const old = new RiverLanterns(scene), next = new LiteRiverLanterns(scene)
  const runs = [() => old.update(g, map), () => next.update(g, map, cam)]
  for (const j of i % 2 ? [1, 0] : [0, 1]) {
    const start = performance.now()
    runs[j]()
    cold[j].push(performance.now() - start)
  }
  old.dispose(); next.dispose()
}
console.log('first visible update median, legacy → compact:', cold.map(median), 'ms')

// One real host against the real screen and shore data. Preserve its actual
// map group and use the emitted counts to detect a stale range or lamp leak.
const selected = { details: new Map([[id, block]]), shopfronts: map.shopfronts }
const one = () => lite.update(g, selected, cam)
const a = Math.atan2(g.x - x, g.z - z)
const distance = (d: number) => {
  g.x = x + Math.sin(a) * d
  g.z = z + Math.cos(a) * d
  aim(g.x, g.z, x, z)
  one()
  const color = mesh.geometry.attributes.color as T.BufferAttribute
  let max = 0
  if (mesh.visible) for (let i = 0; i < mesh.geometry.userData.positionLength / 3; i++) max = Math.max(max, color.getW(i))
  return max
}
assert.equal(distance(15), 1)
const whole = triangles()
assert(whole > 24 && whole < (site.strings.solid.p.length + site.strings.glow.p.length) / 6)
const geometry = mesh.geometry, position = geometry.attributes.position as T.BufferAttribute
const revision = position.version
const half = distance(62), edge = distance(71)
assert(half > 0.45 && half < 0.55 && edge > 0 && edge < 0.06, `fade ${half}, ${edge}`)
assert.equal(position.version, revision, 'Fade alone does not rewrite positions')
assert.equal(distance(75), 0)
assert.equal(triangles(), 0)
assert.equal(distance(15), 1)
assert.equal(mesh.geometry, geometry)
assert.equal(triangles(), whole, 'Fade is reversible')

aim(g.x, g.z, 2 * g.x - x, 2 * g.z - z)
one()
assert.equal(triangles(), 0, 'Turn away before submitting triangles')
assert.equal(distance(15), 1)
const version = (attr: string) => (geometry.attributes[attr] as T.BufferAttribute).version
const before = [version('position'), version('color')]
for (let i = 0; i < 100; i++) one()
assert.deepEqual([version('position'), version('color')], before, 'No repack when the view is unchanged')

const s = Math.sin(shop[3]), c = Math.cos(shop[3])
const eye = new T.Vector3(shop[1] + s * 2.4, 3.4, shop[2] + c * 2.4)
const fruit = new T.Vector3(shop[1] + s * 1.3, 0.4, shop[2] + c * 1.3)
const fronts = map.shopfronts!
fronts.screen(eye, fruit, 0.8)
one()
const strings = triangles()
assert(strings > 0 && strings < whole, 'Folding the cloth removes the complete awning light')
fronts.screen(new T.Vector3(g.x, 3, g.z), new T.Vector3(g.x, 0.4, g.z), 0.8)
one()
assert.equal(triangles(), whole)
fronts.root.visible = false
one()
assert.equal(triangles(), strings)
fronts.root.visible = true
block.visible = false
one()
assert.equal(triangles(), 0, 'Camera-hidden host')
block.visible = true
g.taken.add('b' + id)
one()
assert.equal(triangles(), 0, 'Collected host')
g.taken.delete('b' + id)
selected.details.delete(id)
one()
assert.equal(triangles(), 0, 'Evicted host')
selected.details.set(id, block)
one()
assert.equal(triangles(), whole, 'Host returning to detail restores the lights')
g.sea = true
one()
assert.equal(triangles(), 0)
g.sea = false

for (const [u, v, tx, tz, dia, visible] of [
  [-722, -190, -745, -233, 0.85, true], [-735, -300, -745, -250, 0.85, true],
  [-1140, -520, -1144, -536, 0.85, true], [-733, -232, -740, -215, 60, false],
  [-850, -345, -740, -215, 0.85, false], [5171, -2786, 5200, -2780, 0.85, false],
] as const) {
  await visit(u, v, dia)
  aim(u, v, tx, tz)
  update()
  assert.equal(triangles() > 0, visible, `visit ${u}, ${v}: ${triangles()}`)
}
let disposed = 0
mesh.geometry.addEventListener('dispose', () => disposed++)
mesh.material.addEventListener('dispose', () => disposed++)
lite.dispose()
assert.equal(disposed, 2)
assert(!scene.getObjectByName(mesh.name))

// Same render path, motion and night settings as #93, using its real 12 s
// roll. Before integration, replace the update at the original hook; after
// integration, exercise the actual branch in View.draw instead.
type Mode = 'legacy' | 'compact'
async function route(mode: Mode, still?: 'row' | 'awning' | 'clarke' | 'river') {
  const entry = {
    row: { wall: [-737.8, -232.1, 1.83], back: 9, turn: 0.95, d: 0.85 },
    awning: { wall: [-741.14, -246.94, 1.715], back: 6, turn: 0.25, d: 0.6 },
    river: { wall: [-722.5, -191, 1.93], back: 44, turn: 0.1, d: 1.6 },
    clarke: { wall: [-1138.92, -537.17, 0.522], back: 11, turn: -0.7, d: 0.85 },
  }
  let world!: World
  let compact: LiteRiverLanterns | undefined
  let time = 0, calls = 0, peak = 0, frameTris = 0, lanternDraw = false
  if (!(integrated && mode === 'compact')) RiverLanterns.prototype.update = mode === 'legacy' ? legacy : () => {
    (compact ??= new LiteRiverLanterns(world.view.scene)).update(world.game, world.map, world.view.camera)
  }
  LiteRenderer.prototype.draw = function (m) {
    lanternDraw = m.name.startsWith('River lanterns ·')
    oldDraw.call(this, m)
  }
  LiteRenderer.prototype.mesh = function (...args) {
    if (!lanternDraw) return oldMesh.apply(this, args)
    const start = performance.now()
    oldMesh.apply(this, args)
    time += performance.now() - start
    calls++
    frameTris += args[0].drawRange.count / 3
  }
  const start = { x: -722.7, z: -196, yaw: -0.43, d: 0.85, pitch: -0.14 }
  if (still) {
    const { wall: [u, v, yaw], back, turn, d } = entry[still]
    Object.assign(start, { x: u + Math.sin(yaw) * back, z: v + Math.cos(yaw) * back, yaw: -yaw + turn, d })
  }
  try {
    const result = await play({
      start, hz: 30, seconds: still ? 0.1 : 12, size: [960, 540],
      controls: () => still ? {} : { forward: 1 },
      enter: ({ game, map, view }) => { world = { game, map, view }; game.night = true },
      capture: ({ frame }) => {
        peak = Math.max(peak, frameTris)
        frameTris = 0
        return still ? frame === 2 : frame % 30 === 0
      },
      png: still && out ? (_, png) => writeFileSync(`${out}/${still}-${mode}.png`, png) : undefined,
    })
    if (still) {
      assert(calls > 0, `${still} ${mode} has lanterns in the frame`)
      return
    }
    assert(calls > 0, `${mode} reached a lit section`)
    if (integrated) {
      const name = 'River lanterns · Lite'
      assert(world.view.scene.getObjectByName(name), 'Night uses the Lite layer')
      world.game.night = false
      world.view.draw(0, result.seconds)
      assert(!world.view.scene.getObjectByName(name), 'Day removes the Lite layer')
    }
    const trajectory = { poses: result.trace.map(({ scene, ...pose }) => pose), pickups: result.pickups }
    if (expected) assert.deepEqual(trajectory, expected)
    else expected = trajectory
    console.log(mode, 'Lite raster p50/p95', result.rasterMs.p50, result.rasterMs.p95,
      'ms; summed lantern mesh time', +time.toFixed(2),
      'ms;', calls, 'lantern draws; peak', Math.max(peak, frameTris), 'lantern triangles per capture')
    return { calls, peak: Math.max(peak, frameTris) }
  } finally {
    RiverLanterns.prototype.update = legacy
    LiteRenderer.prototype.draw = oldDraw
    LiteRenderer.prototype.mesh = oldMesh
  }
}
