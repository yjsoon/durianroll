// node --import tsx tools/swarm/lamp-posts/render.ts [output directory]
// The top two rows are WebGL 2 in Chromium, the bottom two are LiteRenderer.
import { execFileSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { createCanvas, loadImage, type Canvas } from '@napi-rs/canvas'
import { buildSync } from 'esbuild'
import { LiteRenderer } from '../../../src/lite'
import { night, shots, sky } from './scene'

const out = resolve(process.argv[2] ?? 'tools/swarm/lamp-posts')
const work = resolve('.amp/in/orb-backup/lamp-posts')
mkdirSync(out, { recursive: true })
mkdirSync(work, { recursive: true })
Object.assign(globalThis, {
  document: { createElement: () => Object.assign(createCanvas(1, 1), { style: {} }) },
  innerWidth: 960,
  innerHeight: 540,
})
const code = buildSync({
  entryPoints: ['tools/swarm/lamp-posts/webgl.ts'],
  bundle: true,
  format: 'iife',
  write: false,
}).outputFiles[0].text
writeFileSync(`${work}/index.html`, `<!doctype html><script>${code.replaceAll('</script', '<\\/script')}</script>`)
const browser = (...args: string[]) =>
  execFileSync('agent-browser', ['--session', 'lamp-posts', ...args], { encoding: 'utf8', maxBuffer: 1e8 })
let gl
try {
  browser('open', `file://${work}/index.html`)
  browser('wait', '--fn', 'Boolean(window.result)')
  gl = JSON.parse(JSON.parse(browser('eval', 'JSON.stringify(window.result)')))
} finally {
  browser('close')
}
if (gl.error) throw new Error(`WebGL error ${gl.error}`)
console.log(gl.calls)

const sheet = createCanvas(1920, 2160)
const ctx = sheet.getContext('2d')
const lite = new LiteRenderer()
lite.backdrop = 0xff000000 | ((sky & 255) << 16) | (sky & 0xff00) | (sky >> 16)
lite.setSize(960, 540)
for (const [i, shot] of shots.entries()) {
  const x = (i % 2) * 960,
    y = Math.floor(i / 2) * 540
  const image = await loadImage(Buffer.from(gl.images[shot].split(',')[1], 'base64'))
  ctx.drawImage(image, x, y)
  const { scene, camera } = night(shot)
  lite.render(scene, camera)
  ctx.drawImage(lite.domElement as unknown as Canvas, x, y + 1080)
}
writeFileSync(`${out}/night.webp`, sheet.toBuffer('image/webp', 90))
