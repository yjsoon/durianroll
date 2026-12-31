/** node --import tsx tools/swarm/heartland-signs/test.ts [folder for frames] */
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
  innerWidth: 960,
  innerHeight: 540,
})
const out = process.argv[2]
if (out) mkdirSync(out, { recursive: true })
const copy = patched()
process.on('exit', copy.close)
const from = (path: string) => import(pathToFileURL(join(copy.dir, path)).href)
const { MRT, MRTView, colonial, mrtBounds, mrtColours, railCode } = (await from('src/mrt.ts')) as typeof import('../../../src/mrt')
const { stationGeo, wayfinding } = (await from('src/mrt-art.ts')) as typeof import('../../../src/mrt-art')
const { SignGlow } = (await from(
  'src/swarm/heartland-signs/index.ts',
)) as typeof import('../../../src/swarm/heartland-signs')

const network = new MRT([])
const signs = network.items.filter((a) => a.k === -5 || a.k === -6)
const entrances = signs.filter((a) => a.k === -5)
assert(entrances.length > 150 && signs.length - entrances.length > 30, 'mapped signs')
const quads = (mesh: T.Mesh) => (mesh.visible ? mesh.geometry.drawRange.count / 6 : 0)
const at = (g: T.BufferGeometry, name: 'position' | 'color', i: number) =>
  new T.Vector3().fromBufferAttribute(g.attributes[name], i)

// Every lit face, on every mapped sign: the first thing seen from outside,
// centimetres in front of paint of its own colour, and clear of the name.
const ray = new T.Raycaster()
const solid = new T.MeshBasicMaterial()
const kinds = new Map<string, number>()
const toLinear = (hex: number) => new T.Color(hex)
for (const a of signs) {
  const glow = new SignGlow(16)
  glow.begin(0, 0)
  const slot = glow.add(a, new T.Matrix4(), 0, 1)
  glow.end()
  if (colonial(a)) {
    assert.equal(slot, undefined)
    assert(!glow.mesh.visible)
    continue
  }
  const body = new T.Mesh(stationGeo(a, 'detail'), solid)
  const plate = wayfinding(a)!
  const n = quads(glow.mesh)
  kinds.set(`${a.k}:${n}`, (kinds.get(`${a.k}:${n}`) ?? 0) + 1)
  let coloured = 0
  for (let q = 0; q < n; q++) {
    const [u, v, w] = [0, 1, 2].map((i) => at(glow.mesh.geometry, 'position', q * 4 + i))
    const normal = v.clone().sub(u).cross(w.clone().sub(u)).normalize()
    const shade = at(glow.mesh.geometry, 'color', q * 4)
    for (const [f, h] of [[0.5, 0.5], [0.02, 0.05], [0.98, 0.05], [0.02, 0.95], [0.98, 0.95]]) {
      const p = u.clone().lerp(v, f).add(w.clone().sub(v).multiplyScalar(h))
      ray.set(p.clone().addScaledVector(normal, 20), normal.clone().negate())
      const hit = ray.intersectObject(body)[0]
      assert(hit && hit.distance > 20.005 && hit.distance < 20.015, `${a.id} quad ${q}: ${hit?.distance}`)
      const paint = at(body.geometry, 'color', hit.face!.a)
      // Warm strips lie on pale trim, or on the dark frame of a station board.
      if (paint.distanceTo(shade) < 1e-5) coloured += +(f === 0.5)
      else assert(shade.distanceTo(new T.Vector3(...toLinear(0xffe3ab))) < 1e-5, `${a.id} quad ${q} colour`)
    }
  }
  assert(coloured >= 2, `${a.id} shows no line colour`)
  if (a.k === -5) {
    const line = new T.Vector3(...toLinear(mrtColours[railCode(a).slice(0, 2)]))
    assert(at(glow.mesh.geometry, 'color', 0).distanceTo(line) < 1e-5)
  }
  const board = plate.geometry
  for (let q = 0; q < board.attributes.position.count; q += 4)
    for (let i = 0; i <= 24; i++)
      for (let j = 0; j <= 8; j++) {
        const o = at(board, 'position', q)
        const p = o
          .clone()
          .add(at(board, 'position', q + 1).sub(o).multiplyScalar(i / 24))
          // The end band already overlaps the top 4 cm of the plate by day.
          .add(at(board, 'position', q + 2).sub(o).multiplyScalar(0.12 + (0.88 * j) / 8))
        const normal = at(board, 'position', q + 2).sub(o).cross(at(board, 'position', q + 1).sub(o)).normalize()
        ray.set(p.addScaledVector(normal, 20), normal.negate())
        assert.equal(ray.intersectObject(glow.mesh).length, 0, `${a.id} lights cover the name`)
      }
}

// The same views with the lights off and on. Nothing else may differ.
const build = () => {
  const scene = new T.Scene()
  return { scene, view: new MRTView(scene, new MRT([])) }
}
const day = build(),
  dark = build()
const lights = (s: typeof day) => s.scene.getObjectByName('Heartland signs') as T.Mesh
const state = (s: typeof day) => {
  const all: unknown[] = []
  s.view.root.traverse((o) => {
    if (o.name === 'Rail glow' || o.name === 'Heartland signs' || !o.visible) return
    if (o instanceof T.InstancedMesh) all.push(Array.from(o.instanceMatrix.array.slice(0, o.count * 16)))
    else if (o instanceof T.Mesh) all.push(o.matrix.compose(o.position, o.quaternion, o.scale).toArray())
  })
  return all
}
const size = (a: RailItem) => +[...kinds.keys()].find((k) => k.startsWith(a.k + ':'))!.split(':')[1]
const hill = (x: number, z: number) => 20 + Math.sin(x / 300) * 9 + Math.cos(z / 400) * 9
const taken = new Set<string>()
let most = 0,
  lit = 0,
  dearest = 0
for (const [i, a] of signs.entries()) {
  const d = [1.2, 8, 40, 60, 90, 94.9, 95, 300][i % 8]
  const x = a.x + (i % 5) * 9,
    z = a.z - (i % 7) * 12
  if (i % 11 === 0) taken.add(a.id)
  day.view.update(x, z, d, i, taken, hill)
  dark.view.update(x, z, d, i, taken, hill, true)
  assert.deepEqual(state(dark), state(day))
  const near = signs.filter(
    (b) => d < 95 && !taken.has(b.id) && !colonial(b) && Math.hypot(b.x - x, b.z - z) < (b.k === -6 ? 330 : 115),
  )
  const n = quads(lights(dark))
  if (!near.length) assert.equal(n, 0, 'lights with no sign in reach')
  else lit++
  // Three pavilion styles light fewer faces, so compare a range there.
  assert(n <= near.reduce((sum, b) => sum + Math.max(10, size(b)), 0) && n >= near.length * 4)
  if (near.length) {
    // The lowest and highest lit corner follow the relief under the signs.
    const p = lights(dark).geometry.attributes.position
    for (let k = 0; k < n * 4; k++) {
      const [px, py, pz] = [p.getX(k) + x, p.getY(k), p.getZ(k) + z]
      // Pioneer's ticket hall is 40 m along from the middle of its platforms.
      const within = (kind: number, r: number) =>
        near.find((b) => b.k === kind && Math.hypot(b.x - px, b.z - pz) < r)
      const owner = within(-5, 6) ?? within(-6, 52)
      assert(owner, 'light away from its sign')
      const y = py - (d > 56 ? hill(owner.x, owner.z) : 0)
      assert(y > 3.3 && y < 4.7, `${owner.id} light at ${y}`)
    }
  }
  most = Math.max(most, n)
}
// Look for the densest spot, stepping between every close pair of signs.
for (const a of signs)
  for (const b of signs) {
    if (Math.hypot(a.x - b.x, a.z - b.z) > 440) continue
    dark.view.update((a.x + b.x) / 2, (a.z + b.z) / 2, 8, 0, new Set(), undefined, true)
    most = Math.max(most, quads(lights(dark)))
  }
assert(lit > 100 && most < 128 * 0.75, `near capacity: ${most}`)
assert(!lights(day), 'day never builds the lights')

// Cut away with the building, gone once collected, off when night ends.
for (const id of ['mE:TE6:4', 'mS:NS16']) {
  const a = network.byId.get(id)!
  const show = (night = true, gone: string[] = []) => dark.view.update(a.x, a.z, 8, 0, new Set(gone), undefined, night)
  const area = () => {
    const p = lights(dark).geometry
    let sum = 0
    for (let q = 0; q < quads(lights(dark)); q++) {
      const [u, v, w] = [0, 1, 2].map((i) => at(p, 'position', q * 4 + i))
      if (Math.hypot(u.x, u.z) < 45) sum += u.distanceTo(v) * v.distanceTo(w)
    }
    return sum
  }
  show()
  const all = area()
  assert(all > 5, `${id} area ${all}`)
  const across = new T.Vector3(Math.sin(a.yaw), 0, Math.cos(a.yaw))
  const eye = new T.Vector3(a.x, 2, a.z).addScaledVector(across, 40)
  const target = new T.Vector3(a.x, 2, a.z).addScaledVector(across, -mrtBounds(a).width - 12)
  dark.view.cover(eye, target, 8)
  assert(area() < all / 2 && (a.k === -6 || area() === 0), 'light left on a hidden building')
  show(true, [id])
  assert(area() < all / 2)
  show(false)
  assert(!lights(dark).visible, 'lights go off in the same frame')
}

// No jump in brightness on the way to either limit.
{
  const a = entrances.find((e) => e.id === 'mE:TE6:4')!
  const glow = new SignGlow()
  const level = (radius: number, d: number) => {
    glow.begin(0, 0)
    glow.add(a, new T.Matrix4(), radius, d)
    return glow.mesh.geometry.attributes.color.getX(0) / toLinear(mrtColours.TE).r
  }
  assert.equal(+level(0, 1).toFixed(4), 1)
  for (const [r, d] of [[114.9, 1], [0, 94.9]]) assert(Math.abs(level(r, d) - 0.3) < 0.01)
  for (let r = 0; r < 115; r++) assert(Math.abs(level(r, 1) - level(r + 1, 1)) < 0.03)
}

// A roll past Ang Mo Kio in the real game: same steps, one more draw at most.
type Play = typeof import('../../play-route/route').play
const { play } = (await from('tools/play-route/route.ts')) as { play: Play }
const { LiteRenderer } = (await from('src/lite.ts')) as typeof import('../../../src/lite')
async function roll(name: string, night: boolean, trim: boolean) {
  const a = network.byId.get(name === 'station' ? 'mS:NS16' : 'mE:TE6:4')!
  const reach = name === 'station' ? 26 : 13
  const yaw = a.yaw + (name === 'station' ? 0 : -0.75)
  const poses: unknown[] = [],
    draws: number[] = []
  let world!: World
  const result = await play({
    start: { x: a.x + Math.sin(yaw) * reach, z: a.z + Math.cos(yaw) * reach, yaw: -yaw, d: 2, pitch: -0.25 },
    hz: 30,
    seconds: 3,
    size: [960, 540],
    controls: ({ frame }) => ({ forward: frame > 5 ? 0.3 : 0 }),
    enter: (w) => {
      world = w
      Object.assign(w.game, { night, steady: true })
      const lite = w.view.renderer as InstanceType<typeof LiteRenderer>
      const mesh = lite.mesh.bind(lite)
      lite.mesh = (g, m, material, pane) => {
        if (material.name === 'heartland-signs') {
          if (!trim) return
          draws[draws.length - 1]++
        }
        mesh(g, m, material, pane)
      }
    },
    capture: ({ frame, game, view }) => {
      poses.push([game.x, game.z, game.yaw, game.points, game.count, ...view.camera.matrixWorld.elements])
      const shot = frame === 4 || frame === 80
      if (shot) draws.push(0)
      return shot
    },
    png: ({ frame }, image) =>
      out && writeFileSync(join(out, `${name}-${!night ? 'day' : trim ? 'after' : 'before'}-${frame}.png`), image),
  })
  assert.equal(!!world.view.scene.getObjectByName('Heartland signs'), night)
  Object.assign(world.game, { night: false })
  world.view.draw(0.05, 4)
  assert(!world.view.scene.getObjectByName('Heartland signs')?.visible)
  return { pickups: result.pickups, poses, draws }
}
for (const name of ['station', 'entrance']) {
  const off = await roll(name, false, true),
    on = await roll(name, true, true)
  assert.deepEqual(on.poses, off.poses)
  assert.deepEqual(on.pickups, off.pickups)
  assert.deepEqual(off.draws, [0, 0])
  assert.equal(on.draws[0], 1, `${name} draws ${on.draws}`)
  assert(on.draws[1] <= 1)
  dearest = Math.max(dearest, ...on.draws)
  if (out) await roll(name, true, false)
}

const glow = new SignGlow()
const m = new T.Matrix4()
const t = performance.now()
for (let i = 0; i < 2000; i++) {
  glow.begin(0, 0)
  for (let k = 0; k < 6; k++) glow.add(entrances[k * 9], m, 20, 8)
  glow.end()
}
console.log(
  `heartland signs: ${signs.length} checked ${JSON.stringify([...kinds])}, ${most} quads at most of 128, ` +
    `+${dearest} draw at night, 0 by day, six signs in ${((performance.now() - t) / 2000).toFixed(4)} ms`,
)
