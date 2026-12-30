/** Bake transparent thumbnails of the actual meshes, never screenshots
 * from the network. Run npm run badges after a change to models or names. */
import './tiles-test'
import * as T from 'three'
import { createCanvas, type Canvas } from '@napi-rs/canvas'
import { Harbour } from './src/harbour'
import { Game } from './src/game'
import { gunzipSync } from 'node:zlib'
import { readFileSync, writeFileSync } from 'node:fs'
const read = (key: string) => JSON.parse(gunzipSync(readFileSync('public/map/' + key + '.bin')).toString())
Object.assign(globalThis, {
  Worker: class {
    postMessage() {}
  },
  window: {},
  innerWidth: 932,
  innerHeight: 822,
  document: { createElement: () => Object.assign(createCanvas(1, 1), { style: {}, setAttribute() {} }) },
})
const { IslandMap } = await import('./src/map')
const { collection, Turntable } = await import('./src/collection')
const game = new Game()
const map = new IslandMap(new T.Scene(), game, read('overview'), read('sky').sky)
game.port = new Harbour(read('harbour'))
const { first, all } = collection(game, map, {})
const entries = [first, ...all.map((e) => e.exhibit)]
const size = 96,
  cols = 20
const output = createCanvas(cols * size, Math.ceil(entries.length / cols) * size)
const ctx = output.getContext('2d')
const viewer = new Turntable()
const manifest: Record<string, number> = {}
for (const [n, item] of entries.entries()) {
  if (item.name in manifest) throw new Error('Duplicate thumbnail for ' + item.name)
  viewer.select(item)
  const original = viewer.canvas as unknown as Canvas,
    source = original.getContext('2d')
  const w = original.width,
    h = original.height
  const pixels = source.getImageData(0, 0, w, h),
    raw = new Uint32Array(pixels.data.buffer)
  let l = w,
    r = 0,
    t = h,
    b = 0
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x
      if (raw[i] === 0xffe4f1ca) raw[i] = 0
      else {
        l = Math.min(l, x)
        r = Math.max(r, x)
        t = Math.min(t, y)
        b = Math.max(b, y)
      }
    }
  source.putImageData(pixels, 0, 0)
  const rw = r - l + 1,
    rh = b - t + 1
  const k = (size - 8) / Math.max(rw, rh)
  const x = (n % cols) * size + (size - k * rw) * 0.5,
    y = Math.floor(n / cols) * size + (size - k * rh) * 0.5
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(original, l, t, rw, rh, x, y, rw * k, rh * k)
  manifest[item.name] = n
}
writeFileSync('public/finds.webp', output.toBuffer('image/webp', 88))
writeFileSync('src/finds.json', JSON.stringify(manifest) + '\n')
console.log('Verified', entries.length, 'model thumbnails')
