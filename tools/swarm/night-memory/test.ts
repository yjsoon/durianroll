// node --import tsx tools/swarm/night-memory/test.ts
// No browser, server or canvas library. Reads the real atlas headers and, once
// integrate.patch is applied, drives the real Relief and MarketBoards.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync, readdirSync } from 'node:fs'
import * as T from 'three'
import squares from '../../../src/atlas-files.json'
import { drawnBy, picture, sheet } from '../../../src/swarm/night-memory'

// Count every canvas the code under test allocates and every copy into one.
type Draw = { args: unknown[] }
class Canvas {
  width = 300
  height = 150
  draws: Draw[] = []
  style = {}
  getContext() {
    const draws = this.draws
    return new Proxy({} as Record<string, unknown>, {
      get: (state, key: string) =>
        key === 'drawImage' ? (...args: unknown[]) => void draws.push({ args }) : (state[key] ??= () => {}),
      set: (state, key: string, value) => ((state[key] = value), true),
    })
  }
}
const canvases: Canvas[] = []
class HTMLImageElement {
  constructor(
    readonly id: string,
    readonly width: number,
    readonly height: number,
  ) {}
}
Object.assign(globalThis, {
  HTMLImageElement,
  document: {
    createElement(tag: string) {
      assert.equal(tag, 'canvas')
      canvases.push(new Canvas())
      return canvases.at(-1)
    },
  },
})
const pinned = (from = 0) => canvases.slice(from).reduce((n, c) => n + c.width * c.height * 4, 0)
// A renderer of each kind without a GL context. Only its class matters.
const webgl = Object.create(T.WebGLRenderer.prototype) as T.WebGLRenderer,
  lite = { domElement: new Canvas() }

// 1. The atlas. A canvas copy and a direct upload hold the same texels only
// for an opaque picture in sRGB with no stored orientation. Three uploads
// with UNPACK_COLORSPACE_CONVERSION_WEBGL off, so only the canvas would
// convert another profile.
const dir = 'public/map/atlas/'
const srgb = {
  rXYZ: [0.4361, 0.2225, 0.0139],
  gXYZ: [0.3851, 0.7169, 0.0971],
  bXYZ: [0.1431, 0.0606, 0.7141],
  // IEC 61966-2-1 as a parametric curve: exponent, a, b, c, d.
  TRC: [2.4, 1 / 1.055, 0.055 / 1.055, 1 / 12.92, 0.04045],
}
function profiled(icc: Buffer, id: string) {
  const fixed = (at: number, n: number) =>
    Array.from({ length: n }, (_, i) => icc.readInt32BE(at + i * 4) / 65536)
  const close = (got: number[], want: number[]) =>
    got.forEach((v, i) => assert(Math.abs(v - want[i]) < 0.0005, `${id} is not sRGB`))
  let found = 0
  for (let i = 0; i < icc.readUInt32BE(128); i++) {
    const tag = icc.toString('latin1', 132 + i * 12, 136 + i * 12),
      at = icc.readUInt32BE(136 + i * 12)
    if (tag in srgb) close(fixed(at + 8, 3), srgb[tag as 'rXYZ'])
    else if (tag.endsWith('TRC')) {
      assert.equal(icc.toString('latin1', at, at + 4) + icc.readUInt16BE(at + 8), 'para4', id)
      close(fixed(at + 12, 5), srgb.TRC)
    } else continue
    found++
  }
  assert.equal(found, 6, id)
}
function header(id: string) {
  const f = readFileSync(dir + id + '.webp')
  assert.equal(f.toString('latin1', 0, 4) + f.toString('latin1', 8, 12), 'RIFFWEBP', id)
  const chunk = f.toString('latin1', 12, 16),
    d = f.subarray(20)
  if (chunk === 'VP8 ') {
    assert.deepEqual([...d.subarray(3, 6)], [0x9d, 0x01, 0x2a], id)
    return { w: d.readUInt16LE(6) & 0x3fff, h: d.readUInt16LE(8) & 0x3fff, flags: 0 }
  }
  if (chunk === 'VP8L') {
    const bits = d.readUInt32LE(1)
    return { w: (bits & 0x3fff) + 1, h: ((bits >> 14) & 0x3fff) + 1, flags: (bits >> 28) & 1 ? 0x10 : 0 }
  }
  assert.equal(chunk, 'VP8X', id)
  // An extended file names its profile first.
  if (d[0] & 0x20) {
    assert.equal(f.toString('latin1', 30, 34), 'ICCP', id)
    profiled(f.subarray(38, 38 + f.readUInt32LE(34)), id)
  }
  return { w: d.readUIntLE(4, 3) + 1, h: d.readUIntLE(7, 3) + 1, flags: d[0] & ~0x20 }
}
const files = readdirSync(dir).map((f) => f.replace('.webp', ''))
const sizes = new Map(files.map((id) => [id, header(id)]))
assert.deepEqual(files.filter((id) => !squares.includes(id)).sort(), ['hawker', 'island', 'rows'])
assert.equal(files.length, squares.length + 3)
for (const [id, { w, h, flags }] of sizes) {
  // Alpha 0x10, EXIF 0x08, animation 0x02. A profile was checked above.
  assert.equal(flags & 0x1a, 0, id + ' needs a canvas round trip to match')
  assert(w <= 4096 && h <= 4096, id)
}
// WebGL 2 only promises 2048. Three shrinks a larger image of either kind
// through its own canvas, so the direct path cannot make this worse.
const beyond = files.filter((id) => Math.max(sizes.get(id)!.w, sizes.get(id)!.h) > 2048)
assert.deepEqual(beyond, ['island'])
const image = (id: string) => {
  const { w, h } = sizes.get(id)!
  return new HTMLImageElement(id, w, h) as unknown as CanvasImageSource
}
const rgba = (id: string) => sizes.get(id)!.w * sizes.get(id)!.h * 4
function mipped(id: string) {
  let { w, h } = sizes.get(id)!,
    bytes = 0
  for (;;) {
    bytes += w * h * 4
    if (w === 1 && h === 1) return bytes
    w = Math.max(1, w >> 1)
    h = Math.max(1, h >> 1)
  }
}

// 2. The module. Until a WebGL renderer claims the island, and always for a
// sheet marked for Lite, the copy is exactly the one the shared code made.
function copied(source: CanvasImageSource, made: unknown, w: number, h: number, args: unknown[]) {
  const c = canvases.at(-1)!
  assert.equal(made, c)
  assert.deepEqual([c.width, c.height, c.draws.length], [w, h, 1])
  assert.deepEqual(c.draws[0].args, [source, ...args])
}
const tile = image('6_4'),
  board = image('hawker')
let before = canvases.length
copied(tile, picture(tile), 1536, 1536, [0, 0])
drawnBy(lite)
copied(tile, picture(tile), 1536, 1536, [0, 0])
copied(board, picture(board, false, 2048, 2048), 2048, 2048, [0, 0, 2048, 2048])
assert.equal(canvases.length - before, 3)

drawnBy(webgl)
before = canvases.length
assert.equal(picture(tile), tile)
assert.equal(picture(board, false, 2048, 2048), board)
assert.equal(canvases.length, before, 'a direct upload allocates no canvas')
copied(tile, picture(tile, true), 1536, 1536, [0, 0])
// The Node harnesses and cable scene pass other sources. Those keep a copy.
const other = { width: 768, height: 768 } as unknown as CanvasImageSource
copied(other, picture(other), 768, 768, [0, 0])

// Same upload state as the CanvasTexture it replaces, and a pending upload.
const direct = sheet(tile),
  old = new T.CanvasTexture(new Canvas() as unknown as HTMLCanvasElement)
assert.equal(direct.image, tile)
assert.equal(direct.version, old.version)
assert(direct.version > 0)
for (const key of [
  'flipY',
  'premultiplyAlpha',
  'unpackAlignment',
  'format',
  'type',
  'generateMipmaps',
  'minFilter',
  'magFilter',
  'wrapS',
  'wrapT',
  'mapping',
  'colorSpace',
  'anisotropy',
] as const)
  assert.equal(direct[key], old[key], key)
assert(sheet(tile, true).image instanceof Canvas)
drawnBy(lite)
assert(sheet(tile).image instanceof Canvas)

// 3. Budget. Relief requests a square's own texture within 6,100 m of the
// fruit and holds it out to 7,550 m. Each used to pin width × height × 4 bytes
// of canvas beside the GPU texture.
const ox = -28170,
  oz = -20940,
  span = 3840
const centre = (id: string) => id.split('_').map((n, k) => (k ? oz : ox) + span * (Number(n) + 0.5))
function near(x: number, z: number, reach = 6100) {
  return squares.filter((id) => Math.hypot(x - centre(id)[0], z - centre(id)[1]) < reach)
}
const sum = (ids: string[], bytes = rgba) => ids.reduce((n, id) => n + bytes(id), 0)
// The corner shared by the four 1,536 px squares: Somerset, in the browser run.
const junction = [ox + 7 * span, oz + 5 * span],
  town = near(junction[0], junction[1])
let worst = 0,
  held = 0
for (let x = ox; x <= ox + 15 * span; x += 120)
  for (let z = oz; z <= oz + 10 * span; z += 120) {
    worst = Math.max(worst, sum(near(x, z)))
    held = Math.max(held, sum(near(x, z, 7550)))
  }
const budget = {
  hawker: rgba('hawker'),
  town: sum(town),
  townGpu: sum(town, mipped),
  worst,
  held,
  stillCanvas: rgba('island') + rgba('rows'),
}
assert.deepEqual(budget, {
  hawker: 16_777_216,
  town: 55_312_384,
  townGpu: 73_749_756,
  worst: 56_623_104,
  held: 61_341_696,
  stillCanvas: 32_137_216,
})
assert.equal(town.length, 12)

// 4. The shared files. Before integration the patch must apply as written.
// After it, run the real terrain and food-centre boards on both renderers.
const patch = 'tools/swarm/night-memory/integrate.patch'
const integrated = readFileSync('src/relief.ts', 'utf8').includes('swarm/night-memory')
if (!integrated) execFileSync('git', ['apply', '--check', patch])
else {
  const { Relief, tileReader } = await import('../../../src/relief')
  const { MarketBoards, boardSize } = await import('../../../src/market-boards')
  const reads: string[] = [],
    served = new Map<string, CanvasImageSource>()
  tileReader.read = async (id) => {
    reads.push(id)
    served.set(id, image(id))
    return served.get(id)!
  }
  const settle = () => new Promise<void>((done) => setImmediate(done))
  async function roll(renderer: object) {
    drawnBy(renderer)
    const from = canvases.length
    reads.length = 0
    const terrain = new Relief([])
    terrain.setScale(120, false, junction[0], junction[1])
    await settle()
    const live = terrain.patches.filter((p) => p.detail)
    assert.deepEqual(live.map((p) => p.id).sort(), [...town].sort())
    assert.deepEqual([...reads].sort(), ['island', ...town].sort())
    for (const p of live) {
      const map = p.detail!
      assert.equal(p.mesh.material.map, map)
      assert.deepEqual(
        [map.colorSpace, map.anisotropy, map.flipY, map.generateMipmaps],
        [T.SRGBColorSpace, 2, true, true],
      )
      assert(map.version > 0)
      assert.deepEqual([map.image.width, map.image.height], [sizes.get(p.id)!.w, sizes.get(p.id)!.h])
      // The patch samples its own square edge to edge.
      const uv = p.mesh.geometry.attributes.uv
      assert.deepEqual([uv.getX(0), uv.getY(0), uv.getX(uv.count - 1), uv.getY(uv.count - 1)], [0, 1, 1, 0])
    }
    return { terrain, live, bytes: pinned(from), made: canvases.length - from }
  }

  const fast = await roll(webgl)
  // Only the island overview keeps a canvas: the mainland keepsake shows it
  // through LiteRenderer in the Collection.
  assert.deepEqual([fast.made, fast.bytes], [1, rgba('island')])
  assert(fast.terrain.overview!.image instanceof Canvas)
  assert(fast.live.every((p) => p.detail!.image instanceof HTMLImageElement && p.detail!.image.id === p.id))
  // Leaving still releases each texture once and returns to the overview.
  let released = 0
  for (const p of fast.live) p.detail!.addEventListener('dispose', () => released++)
  fast.terrain.setScale(1600, true, 0, 0)
  assert.equal(released, town.length)
  assert(fast.terrain.patches.every((p) => !p.detail && p.mesh.material.map === fast.terrain.overview))

  const soft = await roll(lite)
  assert.deepEqual([soft.made, soft.bytes], [13, rgba('island') + budget.town])
  assert(soft.live.every((p) => p.detail!.image instanceof Canvas))
  assert.equal(soft.bytes - fast.bytes, budget.town)

  for (const renderer of [webgl, lite]) {
    drawnBy(renderer)
    const boards = new MarketBoards()
    const { map } = boards.inner.material as T.MeshBasicMaterial
    assert(map && boards.outer.material === boards.inner.material)
    const placeholder = map.image as Canvas,
      version = map.version,
      from = canvases.length
    assert.deepEqual([placeholder.width, placeholder.height], [512, 512])
    let disposed = 0
    map.addEventListener('dispose', () => disposed++)
    reads.length = 0
    boards.prepare()
    boards.prepare()
    await settle()
    assert.deepEqual(reads, ['hawker'])
    // Same texture object, so the meshes keep their material and settings.
    assert.equal((boards.inner.material as T.MeshBasicMaterial).map, map)
    assert.deepEqual(
      [disposed, map.version > version, map.colorSpace, map.anisotropy],
      [1, true, T.SRGBColorSpace, 4],
    )
    if (renderer === webgl) {
      assert.equal(map.image, served.get('hawker'))
      assert.equal(canvases.length, from)
    } else {
      copied(served.get('hawker')!, map.image, boardSize, boardSize, [0, 0, boardSize, boardSize])
      assert.equal(pinned(from), budget.hawker)
    }
  }
}
console.log(
  `night-memory ok (${integrated ? 'integrated' : 'patch applies'}): ${files.length} opaque sRGB sheets; ` +
    `canvas bytes no longer pinned on WebGL: hawker ${budget.hawker}, 12 downtown squares ${budget.town} ` +
    `(worst in range ${budget.worst}, with hysteresis ${budget.held}); still canvas for Lite ${budget.stillCanvas}`,
)
