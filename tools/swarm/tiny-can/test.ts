import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { performance } from 'node:perf_hooks'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { gunzipSync } from 'node:zlib'
import { createCanvas } from '@napi-rs/canvas'
import * as T from 'three'
import { floorAt } from '../../../src/actors'
import { Game, trials } from '../../../src/game'
import type { Item } from '../../../src/items'
import { LiteRenderer } from '../../../src/lite'
import { IslandMap } from '../../../src/map'
import { Traffic } from '../../../src/traffic'
import { VisibleRows } from '../../../src/visible-rows'

// Exercise the real prop loop without starting the map loader or any services.
Object.assign(globalThis, {
  document: { createElement: () => Object.assign(createCanvas(8, 8), { style: {} }) },
  fetch: () => { throw new Error('Offline test attempted a fetch') },
})
const traffic = new Traffic(JSON.parse(gunzipSync(readFileSync('public/map/life.bin')).toString()))
assert.equal(traffic.data.roads[7022][0], 'Tiong Poh Road')
const group = traffic.street(7022).objects.filter(({ id }) => /^edge7022\/21\/2[0-4]$/.test(id))
const can = group.find(({ id }) => id === 'edge7022/21/21')!
assert.equal(can.s, 0.13)
assert.equal(group.length, 5)

const diameter = 9.6421566961157
const forward = new T.Vector3(-17.87, 0, 13.92).normalize() // review's 64–65 s displacement
const target = new T.Vector3(can.x, floorAt(can), can.z)
const approach = target.clone().addScaledVector(forward, -7)
const eye = new T.PerspectiveCamera(62, 720 / 480, 0.04, 1250)
const game = new Game()
Object.assign(game, { x: approach.x, z: approach.z, d: diameter, onDeck: false, countdown: true, items: group })
game.contact(can)
assert(!game.taken.has(can.id), 'Visible approach must precede pickup')
Object.assign(game, { x: can.x - forward.x * 6.2, z: can.z - forward.z * 6.2 })
game.contact(can)
assert(game.taken.has(can.id), 'Stock contact rules collect the can')
game.taken.delete(can.id)
Object.assign(game, { x: approach.x, z: approach.z, d: diameter })

const noop = () => {}
function probe(updateProps: IslandMap['updateProps']) {
  const scene = new T.Scene()
  scene.fog = new T.Fog(0xc1eef6, 100, 350)
  const rows = new VisibleRows()
  const blobs = new T.InstancedMesh(new T.CircleGeometry(), new T.MeshBasicMaterial(), 1600)
  const props = new Map<number, T.InstancedMesh>()
  const map = {
    scene, game, rows, blobs, props, indoor: false, sample: new T.Object3D(),
    movingProps: [], obstacles: [], hoods: [], openFrames: [],
    plates: { begin: noop, show: noop, finish: noop }, stopSigns: { begin: noop, show: noop, finish: noop },
  }
  return { scene, rows, props, update: () => updateProps.call(map as unknown as IslandMap) }
}

function pose(mesh: T.InstancedMesh, index: number) {
  const m = new T.Matrix4()
  mesh.getMatrixAt(index, m)
  return m
}
const base = probe(IslandMap.prototype.updateProps)
game.d = 6.49
base.update()
assert.equal(base.props.get(3004)?.count, 1)
game.d = 6.51
base.update()
assert.equal(base.props.get(3004)?.count, 0)
game.d = diameter
base.update()
assert.equal([...base.props.values()].reduce((n, m) => n + m.count, 0), 0)
console.log(`Stock: can ${can.id} at (${can.x}, ${can.z}), yaw ${can.yaw}; cutoff ${(diameter * 0.02).toFixed(4)} m, 0/5 instances.`)

// Load the actual shared-file patch against a disposable source mirror.
const scratch = '.amp/in/orb-backup'
mkdirSync(scratch, { recursive: true })
const mirror = mkdtempSync(join(scratch, 'tiny-can-'))
try {
  cpSync('src', join(mirror, 'src'), { recursive: true })
  if (!process.argv.includes('--baseline')) {
    execFileSync('git', ['apply', new URL('integrate.patch', import.meta.url).pathname], {
      cwd: mirror, env: { ...process.env, GIT_CEILING_DIRECTORIES: join(process.cwd(), scratch) },
    })
  }
  const integrated = await import(pathToFileURL(join(process.cwd(), mirror, 'src/map.ts')).href) as typeof import('../../../src/map')
  const fix = probe(integrated.IslandMap.prototype.updateProps)
  fix.update()
  const mesh = fix.props.get(3004)!
  assert.equal(mesh?.count, 1, 'The real reported can should be in the coarse instance batch')
  assert.equal(fix.props.get(3000)?.count, 2, 'Both wrappers share the existing coarse batch')
  const m = pose(mesh, 0)
  const position = new T.Vector3(), rotation = new T.Quaternion(), scale = new T.Vector3()
  m.decompose(position, rotation, scale)
  assert(position.distanceTo(target) < 0.0002)
  assert(rotation.angleTo(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), can.yaw)) < 0.0002)
  assert(scale.x > can.s && Math.abs(scale.x - scale.y) < 1e-6 && Math.abs(scale.y - scale.z) < 1e-6)
  assert.equal(can.s, 0.13, 'Display scale must not leak into pickup rules')

  const renderer = new LiteRenderer()
  renderer.setSize(720, 480)
  const pavement = new T.Mesh(new T.PlaneGeometry(180, 180), new T.MeshBasicMaterial({ color: 0x8b8982 }))
  pavement.position.copy(target).y -= 0.001
  pavement.rotation.x = -Math.PI / 2
  base.scene.add(pavement.clone())
  fix.scene.add(pavement)
  const captures = process.argv[2]?.startsWith('--') ? undefined : process.argv[2]
  function save(name: string) {
    if (!captures) return
    mkdirSync(captures, { recursive: true })
    const crop = createCanvas(384, 256), ctx = crop.getContext('2d')
    ctx.imageSmoothingEnabled = false
    ctx.drawImage(renderer.domElement as unknown as ReturnType<typeof createCanvas>, 336, 224, 48, 32, 0, 0, 384, 256)
    writeFileSync(join(captures, `${name}.png`), crop.toBuffer('image/png'))
  }
  const pixelCounts: number[] = []
  for (const direction of [1, -1]) {
    eye.position.copy(target).addScaledVector(forward, -38 * direction).y += 16
    eye.lookAt(target)
    renderer.render(base.scene, eye)
    save(`before-${direction}`)
    fix.rows.select(eye, false)
    assert.equal(mesh.count, 1)
    assert.deepEqual(pose(mesh, 0).elements, m.elements)
    // Measure can pixels against the same frame without that batch.
    mesh.visible = false
    renderer.render(fix.scene, eye)
    const before = renderer.buf.slice()
    mesh.visible = true
    renderer.render(fix.scene, eye)
    const pixels = renderer.buf.reduce((n, color, i) => n + Number(color !== before[i]), 0)
    assert(pixels >= 6, `Expected a rasterized can from approach ${direction}, got ${pixels} pixels`)
    pixelCounts.push(pixels)
    save(`after-${direction}`)
  }
  eye.lookAt(eye.position.clone().sub(target).add(eye.position))
  fix.rows.select(eye, false)
  assert.equal(mesh.count, 0, 'Back-facing camera still culls the instance')
  eye.lookAt(target)
  fix.rows.select(eye, false)
  assert.deepEqual(pose(mesh, 0).elements, m.elements, 'Frustum re-entry preserves the authored pose')
  const counts = (p: typeof fix) => [...p.props.values()].reduce(([instances, batches, tris], b) =>
    [instances + b.count, batches + Number(b.count > 0), tris + b.count * b.geometry.index!.count / 3], [0, 0, 0])
  assert.equal(counts(fix)[0], 5)
  console.log(`Patched cluster: ${counts(fix).join('/')} instances/batches/triangles; scale ${scale.x.toFixed(3)} m, can pixels ${pixelCounts.join('/')}.`)

  for (const control of [
    { x: can.x + 25 }, { d: 14 }, { d: 64 }, { outing: true }, { spotting: true }, { trial: trials[0] },
    { x: approach.x + 500, items: [{ ...can, x: can.x + 500 }] as Item[] },
  ]) {
    const saved = Object.fromEntries(Object.keys(control).map((key) => [key, game[key as keyof Game]]))
    Object.assign(game, control)
    fix.update()
    assert.equal(mesh.count, 0, `Keep stock cutoff: ${Object.keys(control).join('/')}`)
    Object.assign(game, saved)
  }
  game.taken.add(can.id)
  fix.update()
  assert.equal(mesh.count, 0, 'Taken can stays out of the instance batch')

  game.taken.delete(can.id)
  game.items = traffic.around(game.x, game.z, game.d, 64.39675)
  assert(game.items.includes(can), 'The real street stream supplies the reported can')
  for (const [label, p] of [['stock', base], ['patched', fix]] as const) {
    for (let i = 0; i < 30; i++) p.update()
    const times = Array.from({ length: 101 }, () => {
      const t = performance.now()
      p.update()
      return performance.now() - t
    }).sort((a, b) => a - b)
    console.log(`Street sample (${game.items.length} items), ${label}: ${counts(p).join('/')} instances/batches/triangles before frustum; CPU rebuild median ${times[50].toFixed(3)} ms, p95 ${times[95].toFixed(3)} ms.`)
  }
} finally {
  rmSync(mirror, { recursive: true, force: true })
}
