// node --import tsx tools/swarm/headlamps/render.ts [output directory]
// Real game frames from the patched source. WebGL needs agent-browser.
import { createCanvas, loadImage, type Canvas } from '@napi-rs/canvas'
import { execFile } from 'node:child_process'
import { copyFileSync, mkdirSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { promisify } from 'node:util'
import { gunzipSync } from 'node:zlib'
import { createServer } from 'vite'
import { patchedSource } from './patched'
import { shots, take } from './shots'
import type { World } from './stage'

const [W, H] = [960, 540]
const out = resolve(process.argv[2] ?? 'tools/swarm/headlamps')
mkdirSync(out, { recursive: true })
const { dir } = patchedSource()
for (const name of ['stage.ts', 'shots.ts']) copyFileSync(join(import.meta.dirname, name), join(dir, name))
symlinkSync(resolve('public'), join(dir, 'public'))
writeFileSync(
  join(dir, 'stage.html'),
  `<!doctype html><body style="margin:0"><script type="module">
  import { boot } from './stage.ts'
  import { shots, take } from './shots.ts'
  window.onerror = (m) => (window.failed = String(m))
  window.onunhandledrejection = (e) => (window.failed = String(e.reason?.stack ?? e.reason))
  const world = (window.world = await boot())
  window.shoot = async (i) => {
    const rows = []
    await take(world, shots[i], (night) => {
      rows.push([night, world.view.renderer.domElement.toDataURL('image/png'), { ...world.stats }])
    })
    return JSON.stringify(rows)
  }
  window.ready = true
  </script>`,
)
const server = await createServer({ root: dir, configFile: false, logLevel: 'error', server: { port: 0, fs: { strict: false } } })
await server.listen()
const run = promisify(execFile)
const browser = async (...args: string[]) =>
  (await run('agent-browser', ['--session', 'headlamps', ...args], { maxBuffer: 2e8, timeout: 170000 })).stdout.trim()
type Row = [night: boolean, image: string, stats: { calls: number; triangles: number }]
const webgl: Row[][] = []
try {
  await browser('open', 'about:blank')
  await browser('set', 'viewport', String(W), String(H), '1')
  await browser('open', server.resolvedUrls!.local[0] + 'stage.html')
  await browser('wait', '--fn', 'Boolean(window.ready || window.failed)')
  for (const i of shots.keys()) {
    const result = JSON.parse(await browser('eval', `window.failed ?? window.shoot(${i})`))
    webgl.push(JSON.parse(result))
    const [day, dark, lit] = webgl[i].map((r) => r[2])
    console.log(shots[i].name, 'WebGL draws', day.calls, 'day,', dark.calls, 'night without,', lit.calls, 'with. Triangles +', lit.triangles - dark.triangles)
  }
} finally {
  await browser('close')
  await server.close()
}

class DiskWorker {
  onmessage!: (event: { data: { name: string; data: unknown } }) => void
  postMessage(name: string) {
    this.onmessage({ data: { name, data: JSON.parse(gunzipSync(readFileSync(`public/map/${name}.bin`)).toString()) } })
  }
}
Object.assign(globalThis, {
  Worker: DiskWorker,
  innerWidth: W,
  innerHeight: H,
  devicePixelRatio: 1,
  window: { addEventListener() {} },
  document: { body: { prepend() {} }, createElement: () => Object.assign(createCanvas(8, 8), { style: {} }) },
})
const stage = (await import(join(dir, 'stage.ts'))) as typeof import('./stage')
const lite = new stage.LiteNight()
const world: World = await stage.boot(lite)
for (const [i, shot] of shots.entries()) {
  const sheet = createCanvas(W * 2, H * 2),
    c = sheet.getContext('2d')
  for (const [j, row] of webgl[i].slice(1).entries())
    c.drawImage(await loadImage(Buffer.from(row[1].split(',')[1], 'base64')), j * W, 0)
  let j = -1
  await take(world, shot, () => {
    if (j >= 0) c.drawImage(lite.domElement as unknown as Canvas, j * W, H)
    j++
  }, (on) => (lite.present = on))
  writeFileSync(`${out}/${shot.name}.webp`, sheet.toBuffer('image/webp', 88))
}
process.exit()
