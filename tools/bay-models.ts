/**
 * Rebuild with node --import tsx tools/bay-models.ts /path/to/fly-around-sg
 * at c8254746c3e579b1c9bb9a5f6f60780d47d1383d. Map measurements from
 * © OpenStreetMap contributors, ODbL. Procedural sculpture adapted from
 * Fly Around SG, MIT © 2026 garfield-oo7 and Fly Around SG contributors.
 * See public/notices.txt and public/map/MARINA.txt.
 */
import { readFileSync, writeFileSync, mkdtempSync, unlinkSync, rmdirSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { join, resolve } from 'node:path'
import { gunzipSync, gzipSync } from 'node:zlib'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'
import * as T from 'three'
import { MeshoptSimplifier } from 'meshoptimizer'

const base = resolve(process.argv[2])
const west = join(base, 'src/areas/marinabay/west')
const pinned = (file: string, sum: string) => {
  const source = readFileSync(join(west, file), 'utf8')
  assert.equal(createHash('sha256').update(source).digest('hex'), sum, 'Use c825474 for ' + file)
  return source.split('\n')
}

// Extract the pure modelling functions at build time, without importing
// the source project's browser, sky, textures or renderer.
const merlion = pinned('merlion.ts', 'a4f63acd6a1e1244f362f04ba4923dd197289dedc7d3c980f7c15b3b8615217c')
const helpers = pinned('util.ts', '9e7201eda8bfaef7eab928d78e8b47063db5920a0edc174db194d1058eacbf16')
const moduleText = [
  "import * as T from 'three'",
  "import {clamp,lerp,smooth} from '../../src/geo.ts'",
  'type V3=[number,number,number]',
  'const shared=(g:T.BufferGeometry)=>g, lit=()=>{}',
  ...helpers.slice(72, 75),
  ...helpers.slice(90, 101),
  ...merlion.slice(4, 125),
].join('\n')
const dir = mkdtempSync('tools/.bake-')
const modulePath = join(dir, 'shape.ts')
let sculpture: T.BufferGeometry
try {
  writeFileSync(modulePath, moduleText)
  const { figure } = await import(pathToFileURL(modulePath).href)
  sculpture = figure(0.057)
} finally {
  unlinkSync(modulePath)
  rmdirSync(dir)
}

// Work in the game's +x direction. Remove duplicated triangle corners
// before simplifying, retaining the mouth recess and the mane's folds.
sculpture.rotateY(-Math.PI / 2)
const p = sculpture.attributes.position,
  palette = sculpture.attributes.color
const ids = new Map<string, number>(),
  points: number[] = [],
  cols: number[] = []
const idx = new Uint32Array(p.count)
for (let i = 0; i < p.count; i++) {
  const pt = [p.getX(i), p.getY(i), p.getZ(i)]
  const key = pt.map((v) => Math.round(v * 100000)).join('/')
  let n = ids.get(key)
  if (n === undefined) {
    n = ids.size
    ids.set(key, n)
    points.push(...pt)
    cols.push(palette.getX(i), palette.getY(i), palette.getZ(i))
  }
  idx[i] = n
}
await MeshoptSimplifier.ready
const [triangles, error] = MeshoptSimplifier.simplify(idx, new Float32Array(points), 3, 9600 * 3, 0.016)
console.log(
  'Merlion',
  p.count / 3,
  'source triangles,',
  triangles.length / 3,
  'triangles, surface error',
  error,
)
const [remap, n] = MeshoptSimplifier.compactMesh(triangles)
const pos = new Array<number>(3 * n)
const col = new Array<number>(3 * n)
for (let i = 0; i < remap.length; i++) {
  const j = remap[i]
  if (j === 0xffffffff) continue
  for (let k = 0; k < 3; k++) {
    pos[j * 3 + k] = Math.round(points[i * 3 + k] * 1000)
    col[j * 3 + k] = Math.round(cols[i * 3 + k] * 255)
  }
}
assert(n < 65535 && pos.every(Number.isFinite) && col.every(Number.isFinite))
const data = JSON.stringify({ p: pos, c: col, i: [...triangles] })
const compressed = gzipSync(data, { level: 9 })
writeFileSync('public/map/merlion.bin', compressed)
console.log(n, 'vertices,', compressed.length, 'bytes')

// OSM surveyed floors with a common open courtyard. Input coordinates
// are in decimetres from the north-west corner of tile (1, -1).
const tile = JSON.parse(gunzipSync(readFileSync(join(base, 'public/island/t/1_-1.gz'))).toString())
const local = (a: number[]) =>
  Array.from({ length: a.length / 2 }, (_, i) => [(a[2 * i] - 2810) / 10, (a[2 * i + 1] - 240) / 10])
const levels = ['r7227094', 'r7227093', 'r7227092'].map((id) =>
  tile.b.find((b: { id: string }) => b.id === id),
)
const inner = local(levels[0].H[0])
const decks = levels.map(({ p, H, h }) => {
  assert.deepEqual(local(H[0]), inner)
  return { points: local(p), h }
})
writeFileSync('src/flyer-decks.json', JSON.stringify({ decks, inner }) + '\n')
