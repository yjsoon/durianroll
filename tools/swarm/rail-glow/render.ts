// node --import tsx tools/swarm/rail-glow/render.ts, needs agent-browser.
// Columns: WebGL 2 with night off, WebGL 2 with night on, LiteRenderer on.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { createCanvas, loadImage, type Canvas } from '@napi-rs/canvas'
import { buildSync } from 'esbuild'
import { patched } from './patched'

const work = resolve('.amp/in/orb-backup/rail-glow')
mkdirSync(work, { recursive: true })
Object.assign(globalThis, {
  document: { createElement: () => Object.assign(createCanvas(8, 8), { style: {} }) },
  innerWidth: 960,
  innerHeight: 540,
})
const copy = patched()
process.on('exit', copy.close)
const { outputFiles } = buildSync({
  entryPoints: [join(copy.dir, 'tools/swarm/rail-glow/webgl.ts')],
  bundle: true,
  format: 'iife',
  write: false,
})
const code = outputFiles[0].text.replaceAll('</script', '<\\/script')
writeFileSync(`${work}/index.html`, `<!doctype html><meta charset="utf-8"><body><script>${code}</script>`)
const browser = (...args: string[]) =>
  execFileSync('agent-browser', ['--session', 'rail-glow', ...args], { encoding: 'utf8', maxBuffer: 1e8 })
let gl
try {
  browser('open', `file://${work}/index.html`)
  browser('wait', '--fn', 'Boolean(window.result)')
  gl = JSON.parse(JSON.parse(browser('eval', 'JSON.stringify(window.result)')))
} finally {
  browser('close')
}
assert.equal(gl.error, 0)
const { night, shots, haze } = (await import(
  pathToFileURL(join(copy.dir, 'tools/swarm/rail-glow/scene.ts')).href
)) as typeof import('./scene')
const { LiteRenderer } = (await import(
  pathToFileURL(join(copy.dir, 'src/lite.ts')).href
)) as typeof import('../../../src/lite')
const lite = new LiteRenderer()
lite.backdrop = 0xff000000 | ((haze & 255) << 16) | (haze & 0xff00) | (haze >> 16)
lite.setSize(960, 540)
const sheet = createCanvas(2880, 540 * shots.length)
const ctx = sheet.getContext('2d')
for (const [i, shot] of shots.entries()) {
  assert.equal(gl.calls[shot + true] - gl.calls[shot + false], 1, shot)
  for (const on of [false, true]) {
    const image = await loadImage(Buffer.from(gl.images[shot + on].split(',')[1], 'base64'))
    ctx.drawImage(image, on ? 960 : 0, i * 540)
  }
  const { scene, camera } = night(shot, true, true)
  lite.render(scene, camera)
  ctx.drawImage(lite.domElement as unknown as Canvas, 1920, i * 540)
}
writeFileSync('tools/swarm/rail-glow/night.webp', sheet.toBuffer('image/webp', 88))
console.log(gl.calls)
