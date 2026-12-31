import assert from 'node:assert/strict'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { gunzipSync } from 'node:zlib'
import { createCanvas, loadImage } from '@napi-rs/canvas'
import { FrontSide, Vector3 } from 'three'
import { type Chunk, ring } from '../../../src/game'
import { inPoly, segDist } from '../../../src/geo'
import { streetWall, type Streetscape } from '../../../src/rows'
import { muralSites, muralWall } from '../../../src/swarm/mural-walls'
import { play } from '../../play-route/route'

const read = <T>(name: string): T => JSON.parse(gunzipSync(readFileSync(`public/map/${name}.bin`)).toString())
const [, rows] = read<Streetscape>('rows')
const tiong = read<Chunk>('-2_0'), chinatown = read<Chunk>('-1_0')
const stops = [
  { id: 57270, chunk: tiong, a: [-2839.3, 307.1], b: [-2849.2, 314.7], x: -2851.9, z: 312.1, look: 81.09, pitch: -0.24 },
  { id: 67674, chunk: chinatown, a: [-1300.7, 281], b: [-1309.5, 296], x: -1311.5, z: 292, look: 77.35, pitch: -0.29 },
  { id: 67691, chunk: chinatown, a: [-1335.7, 324.2], b: [-1341.6, 321.2], x: -1340.5, z: 318.3, look: 157.2, pitch: -0.29 },
] as const

Object.assign(globalThis, { document: { createElement: () => createCanvas(1, 1) } })
let bytes = 0
assert.equal(muralSites.size, stops.length)
for (const { id, chunk, a, b, x, z } of stops) {
  const site = muralSites.get(id)!
  const row = rows.find(([key]) => key === id)!
  const [height, , , path] = chunk.b.find((part) => part[4] === id)!
  const points = ring(path)
  assert.deepEqual(points[site.edge], a, `${id} edge start moved`)
  assert.deepEqual(points[(site.edge + 1) % points.length], b, `${id} edge end moved`)
  assert(!row[5].some(([edge]) => edge === site.edge), `${id} has a furnished facade`)
  assert(!row[6], `${id} no longer has a solid ground floor`)
  const wall = streetWall(points, site.edge)
  const normal = new Vector3(wall.s, 0, wall.c)
  assert(inPoly(wall.x - wall.s * 0.2, wall.z - wall.c * 0.2, points))
  assert(!inPoly(wall.x + wall.s * 0.2, wall.z + wall.c * 0.2, points))
  assert(normal.dot(new Vector3(x - wall.x, 0, z - wall.z)) > 2, `${id} faces away from the approach`)
  for (const [, , , other, key] of chunk.b) {
    if (key === id) continue
    const footprint = ring(other)
    for (const t of [0.22, 0.5, 0.78]) {
      const u = a[0] + (b[0] - a[0]) * t, v = a[1] + (b[1] - a[1]) * t
      assert(!inPoly(u + wall.s * 0.25, v + wall.c * 0.25, footprint), `${id} now shares its painted wall`)
    }
  }
  if (id !== 57270) {
    assert(chunk.r.some(([, name, line]) => !name && ring(line).slice(1).some((q, i) =>
      segDist(wall.x, wall.z, ring(line)[i], q) < 4,
    )), `${id} no longer faces a mapped back lane`)
  }
  const art = muralWall(site, wall, height)!
  const material = art.material
  assert.equal(art.name, `mural/${site.subject}`)
  assert.equal(art.geometry.index!.count / 3, 10)
  assert.equal(material.side, FrontSide)
  assert(!material.transparent && !art.castShadow)
  const direction = new Vector3().fromBufferAttribute(art.geometry.attributes.normal, 0).applyQuaternion(art.quaternion)
  assert(direction.dot(normal) > 0.999, `${id} paint backface points at the lane`)
  assert(segDist(art.position.x, art.position.z, points[site.edge], points[(site.edge + 1) % points.length]) < 0.04)
  assert(muralWall(site, { ...wall, w: site.width }, height) === undefined)
  assert(muralWall(site, wall, site.height) === undefined)
  const rebuilt = muralWall(site, wall, height)!
  assert.equal(rebuilt.material, material)
  assert.notEqual(rebuilt.geometry, art.geometry)
  art.geometry.dispose()
  rebuilt.geometry.dispose()
  const { width, height: h } = material.map!.image
  bytes += width * h * 4 * (4 / 3)
}
assert(bytes <= 2 * 1024 * 1024)
console.log('3 blank lane-facing edges; 10 triangles and 1 draw per mural; 2 MiB RGBA8 with mips.')

const [mode, folder] = process.argv.slice(2)
if (mode === '--before' || mode === '--after') {
  assert(folder, 'Supply an evidence directory')
  mkdirSync(folder, { recursive: true })
  const state = mode.slice(2)
  const results = []
  for (const { id, x, z, look, pitch } of stops) {
    const { subject } = muralSites.get(id)!
    let png: Buffer | undefined
    const run = await play({
      start: { x, z, yaw: look * Math.PI / 180, d: 0.76, pitch },
      hz: 30, seconds: 2,
      controls: () => ({ forward: 0.43 }),
      capture: ({ frame }) => frame === 24,
      png: ({ view }, image) => {
        assert.equal(!!view.scene.getObjectByName(`mural/${subject}`), state === 'after', 'Check integration patch state')
        png = image
      },
    })
    const [first, , last] = run.trace
    assert(Math.hypot(first.x - x, first.z - z) < 0.08, `${subject}: spawn was pushed out of a wall`)
    assert(Math.hypot(last.x - first.x, last.z - first.z) > 1, `${subject}: roll did not advance`)
    assert.deepEqual(run.stalls, [])
    assert(png)
    const canvas = createCanvas(640, 360)
    const context = canvas.getContext('2d')
    context.drawImage(await loadImage(png), 0, 0)
    writeFileSync(join(folder, `${subject}-${state}.jpg`), canvas.toBuffer('image/jpeg', 91))
    results.push({ subject, trace: run.trace, inputs: run.inputs, pickups: run.pickups, stalls: run.stalls,
      captures: run.captures, mapBytes: run.mapBytes, updateMs: run.updateMs, viewMs: run.viewMs })
  }
  if (state === 'after') {
    const before: typeof results = JSON.parse(readFileSync(join(folder, 'before.json'), 'utf8'))
    for (const [i, after] of results.entries()) {
      const base = before[i]
      assert.equal(after.subject, base.subject)
      assert.deepEqual(after.trace.map(({ scene: _, ...pose }) => pose), base.trace.map(({ scene: _, ...pose }) => pose))
      assert.deepEqual(after.inputs, base.inputs)
      assert.deepEqual(after.pickups, base.pickups)
      assert.equal(after.mapBytes, base.mapBytes)
      assert.equal(after.captures[0].calls - base.captures[0].calls, 1)
      assert.equal(after.captures[0].triangles - base.captures[0].triangles, 10)
    }
  }
  writeFileSync(join(folder, `${state}.json`), JSON.stringify(results, undefined, 2) + '\n')
  console.log(`${state}: 3 × 2-second rolls without stalls; wrote ${folder}`)
} else assert(!mode, 'Use --before or --after with an evidence directory, or omit both for the offline checks')
