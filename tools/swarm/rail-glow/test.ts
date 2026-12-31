/** node --import tsx tools/swarm/rail-glow/test.ts [folder for frames] */
import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { createCanvas } from '@napi-rs/canvas'
import * as T from 'three'
import type { RailItem } from '../../../src/mrt-data'
import type { World } from '../../play-route/route'
import { patched } from './patched'

Object.assign(globalThis, {
  document: { createElement: () => Object.assign(createCanvas(8, 8), { style: {} }) },
  innerWidth: 640,
  innerHeight: 360,
})
const out = process.argv[2]
if (out) mkdirSync(out, { recursive: true })
const copy = patched()
process.on('exit', copy.close)
const from = (path: string) => import(pathToFileURL(join(copy.dir, path)).href)
const { MRT, MRTView, mrtModel, mrtColours } = (await from('src/mrt.ts')) as typeof import('../../../src/mrt')
const { trainGeo } = (await from('src/mrt-art.ts')) as typeof import('../../../src/mrt-art')
const { display } = (await from('src/swarm/mrt-snake/coach.ts')) as typeof import('../../../src/swarm/mrt-snake/coach')
const { RailGlow, glowHaul, reach } = (await from(
  'src/swarm/rail-glow/index.ts',
)) as typeof import('../../../src/swarm/rail-glow')
const { LiteRenderer } = (await from('src/lite.ts')) as typeof import('../../../src/lite')

const network = new MRT([])
network.update(0)
const ray = new T.Raycaster()
const solid = new T.MeshBasicMaterial({ side: T.DoubleSide })
const quads = (glow: InstanceType<typeof RailGlow>) => glow.mesh.geometry.drawRange.count / 6
const isRed = (r: number, g: number) => r > g * 3

// Each pane must be the first thing a viewer outside meets, with the body
// close behind it. The colour of the lamp under each lens names its end.
for (const lod of ['detail', 'far', 'sticker'] as const)
  for (const n of [0, 2, 5])
    for (const reversed of [false, true]) {
      const a = { ...network.byId.get('mC:EW02:0:' + n)!, reversed }
      const body = new T.Mesh(trainGeo(a, lod), solid)
      const glow = new RailGlow(64)
      const tail = (n === 5) !== reversed
      glow.begin()
      glow.car(a, new T.Matrix4(), tail, lod === 'far')
      glow.end()
      const p = glow.mesh.geometry.attributes.position,
        c = glow.mesh.geometry.attributes.color
      assert.equal(quads(glow), lod === 'far' ? (n === 2 ? 4 : 6) : n === 2 ? 20 : 25)
      for (let q = 0; q < quads(glow); q++) {
        const [u, v, w] = [0, 1, 2].map((i) => new T.Vector3().fromBufferAttribute(p, q * 4 + i))
        const middle = u.clone().add(w).multiplyScalar(0.5)
        const normal = v.clone().sub(u).cross(w.clone().sub(u)).normalize()
        assert((Math.abs(normal.z) > 0.99 ? middle.z * normal.z : middle.x * normal.x) > 0, 'faces inwards')
        ray.set(middle.clone().addScaledVector(normal, 3), normal.clone().negate())
        const hit = ray.intersectObject(body)[0]
        assert(hit && hit.distance > 3.005 && hit.distance < 3.32, `${lod} ${n} quad ${q}: ${hit?.distance}`)
        if (lod !== 'far' && normal.x > 0.9 && q >= quads(glow) - 4) {
          const shade = (body.geometry as T.BufferGeometry).attributes.color
          const lamp = hit.face!.a
          assert.equal(isRed(c.getX(q * 4), c.getY(q * 4)), isRed(shade.getX(lamp), shade.getY(lamp)), 'lamp end')
        }
      }
      if (n !== 2 && lod === 'detail') {
        // No pane may cross the destination text on the nose or the sides.
        const board = display('Pasir Ris').geometry.attributes.position
        for (let q = 0; q < board.count; q += 4)
          for (let i = 0; i <= 8; i++)
            for (let j = 0; j <= 4; j++) {
              const at = new T.Vector3().fromBufferAttribute(board, q)
              const right = new T.Vector3().fromBufferAttribute(board, q + 1).sub(at)
              const down = new T.Vector3().fromBufferAttribute(board, q + 2).sub(at)
              at.addScaledVector(right, i / 8).addScaledVector(down, j / 4)
              const normal = q ? new T.Vector3(0, 0, Math.sign(at.z)) : new T.Vector3(1, 0, 0)
              ray.set(at.addScaledVector(normal, 3), normal.negate())
              assert.equal(ray.intersectObject(glow.mesh).length, 0, 'glow over the destination')
            }
      }
    }

// The same timetable with the lights off and on. Every body, board and
// joint must match, and each carriage must wear exactly one set of lights.
const build = () => {
  const scene = new T.Scene(),
    m = new MRT([])
  return { scene, m, view: new MRTView(scene, m) }
}
const day = build(),
  dark = build()
const lights = (s: typeof day) => s.scene.getObjectByName('Rail glow') as T.Mesh | undefined
const drawn = (s: T.Object3D) => {
  let n = 0
  s.traverseVisible((o) => void (o instanceof T.Mesh && o.name !== 'Heartland signs' && n++))
  return n
}
const state = (s: typeof day) => {
  const all: unknown[] = []
  s.view.root.traverse((o) => {
    if (o.name === 'Rail glow' || o.name === 'Heartland signs' || !o.visible) return
    if (o instanceof T.InstancedMesh) all.push(Array.from(o.instanceMatrix.array.slice(0, o.count * 16)))
    else if (o instanceof T.Mesh) all.push([o.name, o.matrix.compose(o.position, o.quaternion, o.scale).toArray()])
  })
  return all
}
let most = 0,
  turned = 0,
  redLamps = 0
const taken = new Set<string>()
for (let i = 0; i < 260; i++) {
  const time = i * 5.3,
    d = [1.2, 30, 90, 96, 320, 1300][i % 6]
  dark.m.update(time, taken)
  const cars = dark.m.trains[(i * 7) % dark.m.trains.length].cars.filter((a) => a.active)
  if (!cars.length) continue
  const at = cars[i % cars.length]
  if (i % 9 === 0) taken.add(at.id)
  const [x, z] = [at.x + 14, at.z - 9]
  day.view.update(x, z, d, time, taken)
  dark.view.update(x, z, d, time, taken, undefined, true)
  assert.deepEqual(state(dark), state(day))
  const mesh = lights(dark)!
  assert(drawn(dark.scene) - drawn(day.scene) <= 1)
  const near = dark.m
    .near(x, z, reach(d))
    .filter((a) => a.k === -8 && !taken.has(a.id) && !taken.has(a.span!)) as RailItem[]
  let expected = 0
  const p = mesh.geometry.attributes.position,
    c = mesh.geometry.attributes.color
  for (const a of near) {
    const radius = Math.hypot(a.x - x, a.z - z)
    const far = !(d < 95 && radius < 225)
    const cab = /:[05]$/.test(a.id)
    const size = far ? (cab ? 6 : 4) : cab ? 25 : 20
    if (cab && radius < 100 && !far) {
      // Find the lens in world space from the pose, then read its colour.
      const pose = new T.Matrix4().makeRotationFromEuler(new T.Euler(0, a.yaw, a.tilt, 'YXZ'))
      const lens = new T.Vector3(11.94 * a.visibleLength!, 1.729, 0.924).applyMatrix4(pose)
      lens.add(new T.Vector3(a.x - x, a.lift, a.z - z))
      let best = Infinity,
        shade = 0
      for (let q = 0; q < p.count / 4 && q * 6 < mesh.geometry.drawRange.count; q++) {
        const mid = new T.Vector3().fromBufferAttribute(p, q * 4).add(new T.Vector3().fromBufferAttribute(p, q * 4 + 2))
        const gap = mid.multiplyScalar(0.5).distanceTo(lens)
        if (gap < best) [best, shade] = [gap, q * 4]
      }
      assert(best < 0.005, a.id + ' lamp has left its carriage by ' + best)
      const tail = a.id.endsWith('5') !== a.reversed
      assert.equal(isRed(c.getX(shade), c.getY(shade)), tail, a.id + ' lamp colour')
      redLamps += +tail
      turned += +a.reversed!
    }
    expected += size
  }
  assert.equal(mesh.visible ? mesh.geometry.drawRange.count / 6 : 0, expected)
  most = Math.max(most, expected)
}
assert(turned > 3 && redLamps > 3, 'sampled both directions')
assert(!lights(day), 'day never builds the night mesh')
dark.view.update(0, 0, 30, 9, taken)
assert(!lights(dark)!.visible, 'lights go off in the same frame')

// A carriage cut away from the camera takes its lights with it.
{
  dark.m.update(0)
  const a = dark.m.byId.get('mC:EW02:0:2')!
  dark.view.update(a.x, a.z, 8, 0, new Set(), undefined, true)
  const p = lights(dark)!.geometry.attributes.position
  const count = () => {
    let n = 0
    for (let i = 0; i < lights(dark)!.geometry.drawRange.count / 1.5; i++)
      if (Math.hypot(p.getX(i), p.getZ(i)) < 11.2 && p.getY(i) > a.lift!) n++
    return n
  }
  assert(count() >= 80)
  const across = new T.Vector3(Math.sin(a.yaw), 0, Math.cos(a.yaw))
  const target = new T.Vector3(a.x, a.lift! + 2, a.z)
  dark.view.cover(target.clone().addScaledVector(across, 30), target.addScaledVector(across, -12), 8)
  assert.equal(count(), 0, 'glow left on a hidden carriage')
}

// Pickups: both cabs in both directions keep the end they were caught
// with, after a save drops `reversed`, through rolling and squash.
{
  const { keepsake } = (await from('src/districts.ts')) as typeof import('../../../src/districts')
  const shell = new T.Group(),
    glow = new RailGlow(160, 3)
  shell.add(glow.mesh)
  shell.position.set(-4000, 5, 700)
  shell.scale.setScalar(90)
  const stickers = [0, 5, 2].flatMap((n) =>
    [false, true].map((reversed) => {
      const a = { ...network.byId.get('mC:NS00:0:' + n)!, reversed }
      const o = new T.Group()
      o.add(mrtModel(a, 'sticker'))
      o.userData = { item: keepsake(a), tail: n !== 2 && (n === 5) !== reversed, cab: n !== 2 }
      o.position.set(n * 0.1 - 0.3, 0.5, reversed ? 0.2 : -0.2)
      o.scale.setScalar(0.36)
      shell.add(o)
      return o
    }),
  )
  for (const turn of [0, 1.1, 2.7]) {
    shell.rotation.set(turn, turn * 2, 0.3)
    stickers.forEach((o, i) => o.rotation.set(turn * i, 1, i))
    stickers[1].visible = turn !== 2.7
    glowHaul(glow, stickers)
    shell.updateMatrixWorld(true)
    const p = glow.mesh.geometry.attributes.position,
      c = glow.mesh.geometry.attributes.color
    let q = 0
    for (const o of stickers) {
      if (!o.visible) continue
      const body = o.children[0].children[0]
      const at = q * 4
      const first = new T.Vector3().fromBufferAttribute(p, at).applyMatrix4(glow.mesh.matrixWorld)
      const local = body.worldToLocal(first)
      assert(Math.abs(Math.abs(local.z) - 1.65) < 0.002 && Math.abs(local.x) < 11.9, `pickup lights drift ${local.toArray()} ${q} ${turn}`)
      q += o.userData.cab ? 25 : 20
      const last = q * 4 - 1
      if (o.userData.cab) assert.equal(isRed(c.getX(last), c.getY(last)), o.userData.tail, 'kept end')
      assert(new T.Color(mrtColours.NS).r > 0.6)
    }
    assert.equal(quads(glow), q)
  }
}

// One roll through the real game, day and night: same steps, same pickups.
type Play = typeof import('../../play-route/route').play
const { play } = (await from('tools/play-route/route.ts')) as { play: Play }
const start = network.trains.find((t) => t.path.key === 'EW02')!.cars[5]
assert(start.active)
async function roll(night: boolean) {
  const poses: number[][] = []
  const extra: number[] = []
  const draws: number[] = []
  let world!: World
  const result = await play({
    start: { x: start.x - 60, z: start.z + 90, yaw: 0.6, d: 100, pitch: -0.05 },
    hz: 20,
    seconds: 4,
    size: [640, 360],
    controls: () => ({ forward: 0.2 }),
    enter: (w) => {
      world = w
      w.game.steady = true
      Object.assign(w.game, { night })
      // Isolate the two rail batches. A night scene also draws the sky,
      // the surrounding windows and lights on nearby cars and vessels.
      const renderer = w.view.renderer as InstanceType<typeof LiteRenderer>
      const mesh = renderer.mesh.bind(renderer)
      renderer.mesh = (g, m, material, pane) => {
        if (material.name === 'rail-glow') draws[draws.length-1]++
        mesh(g, m, material, pane)
      }
    },
    capture: ({ frame, game, view, map }) => {
      if (frame === 10) game.take(map.railway.network.trains[start.set!].cars[5])
      poses.push([
        game.x, game.z, game.yaw, game.points, game.count, game.taken.size,
        ...view.camera.matrixWorld.elements,
        ...view.stickers.flatMap((o) => o.matrix.toArray()),
        ...map.railway.network.trains[start.set!].cars.flatMap((a) => [a.x, a.lift!, a.z, a.yaw]),
      ])
      const shot = [9, 20, 80].includes(frame)
      if (shot) draws.push(0)
      return shot
    },
    png: ({ frame }, image) => out && writeFileSync(join(out, `${night ? 'night' : 'day'}-${frame}.png`), image),
  })
  const { view, map } = world
  view.scene.traverse((o) => void (o.name === 'Rail glow' && extra.push(quads({ mesh: o } as never))))
  assert.equal(view.shell.getObjectByName('Rail glow')?.visible ?? false, false, 'shell lights outlive the frame')
  assert(view.stickers.some((o) => o.userData.item.id === start.id), 'caught the carriage')
  // Night can also end mid roll. The next frame has no trace of it.
  Object.assign(world.game, { night: false })
  view.draw(0.05, 4.05)
  assert(!map.railway.root.getObjectByName('Rail glow')?.visible)
  return { result, poses, extra, draws }
}
const a = await roll(false),
  b = await roll(true)
assert.deepEqual(b.poses, a.poses)
assert.deepEqual(b.result.pickups, a.result.pickups)
assert.deepEqual(a.extra, [])
assert.equal(b.extra.length, 2)
assert(b.extra.every((n) => n >= 20), 'both sets lit ' + b.extra)
assert.deepEqual(a.draws, [0,0,0])
const calls = b.draws
assert.deepEqual(calls, [1, 2, 2], 'extra draws ' + calls)

// Lite draws the lit colours unshaded and culls panes on the far side.
{
  const scene = new T.Scene()
  scene.fog = new T.Fog(0x515988, 500, 900)
  const glow = new RailGlow()
  glow.begin()
  glow.car(start, new T.Matrix4(), true)
  glow.end()
  scene.add(glow.mesh)
  const lite = new LiteRenderer()
  lite.setSize(640, 360)
  lite.backdrop = 0xff000000
  const camera = new T.PerspectiveCamera(40, 16 / 9, 0.1, 100)
  for (const [x, z] of [[0, 34], [0, -34], [34, 0]]) {
    camera.position.set(x, 2, z)
    camera.lookAt(0, 2, 0)
    lite.render(scene, camera)
    const seen = new Set(lite.buf)
    seen.delete(0xff000000)
    assert(x ? seen.size === 3 : seen.size > 3 && seen.size < 8, `Lite view ${x},${z}: ${seen.size} colours`)
  }
}
// Cost of the busiest sampled frame, and of a tick with the lights off.
{
  const glow = new RailGlow()
  const m = new T.Matrix4()
  const t = performance.now()
  for (let i = 0; i < 400; i++) {
    glow.begin()
    for (let n = 0; n < 48; n++) glow.car(network.items.at(-1 - (n % 6))!, m, true)
    glow.end()
  }
  const ms = (performance.now() - t) / 400
  assert(most < 1536 * 0.75, 'near capacity: ' + most)
  console.log(`rail glow: ${most} quads at most of 1536, +${Math.max(...calls)} draws, 48 near cars in ${ms.toFixed(3)} ms`)
}
