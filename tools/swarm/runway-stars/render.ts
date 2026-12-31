// node --import tsx tools/swarm/runway-stars/render.ts   (needs agent-browser)
// Writes webgl.webp (Chromium) and lite.webp (LiteRenderer), same six shots.
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { createCanvas, loadImage, type Canvas } from '@napi-rs/canvas'
import { buildSync } from 'esbuild'
import { haze, shots, stage } from './scene'

const out = 'tools/swarm/runway-stars'
const work = resolve('.amp/in/orb-backup/runway-stars')
mkdirSync(work, { recursive: true })
Object.assign(globalThis, {
  document: { createElement: () => Object.assign(createCanvas(1, 1), { style: {} }) },
  innerWidth: 960,
  innerHeight: 540,
})
const code = buildSync({ entryPoints: [out + '/webgl.ts'], bundle: true, format: 'iife', write: false }).outputFiles[0].text
writeFileSync(`${work}/index.html`, `<!doctype html><meta charset="utf-8"><script>onerror = (m) => { window.result = { error: m } }</script><script>${code.replaceAll('</script', '<\\/script')}</script>`)
const browser = (...args: string[]) =>
  execFileSync('agent-browser', ['--session', 'runway-stars', ...args], { encoding: 'utf8', maxBuffer: 1e8 })
let gl
try {
  browser('open', `file://${work}/index.html`)
  browser('wait', '--fn', 'Boolean(window.result)')
  gl = JSON.parse(JSON.parse(browser('eval', 'JSON.stringify(window.result)')))
} finally {
  browser('close')
}
if (gl.error) throw new Error('WebGL error ' + gl.error)
console.log(gl.cost)
// Base Lite fades to a fixed day haze. Swap in the night colour for this proof.
const source = readFileSync('src/lite.ts', 'utf8')
  .replaceAll(/\b193\b/g, String(haze >> 16))
  .replaceAll(/\b238\b/g, String((haze >> 8) & 255))
  .replaceAll(/\b246\b/g, String(haze & 255))
  .replaceAll("from './", `from '${resolve('src')}/`)
writeFileSync(work + '/lite.ts', source)
const { LiteRenderer } = (await import(work + '/lite.ts')) as typeof import('../../../src/lite')
const lite = new LiteRenderer()
lite.backdrop = 0xff000000 | ((haze & 255) << 16) | (haze & 0xff00) | (haze >> 16)
lite.setSize(960, 540)
const sheets = [createCanvas(1920, 1620), createCanvas(1920, 1620)]
for (const [i, shot] of Object.keys(shots).entries()) {
  const at = [(i % 2) * 960, Math.floor(i / 2) * 540] as const
  sheets[0].getContext('2d').drawImage(await loadImage(Buffer.from(gl.images[shot].split(',')[1], 'base64')), ...at)
  const { scene, camera } = stage(shot)
  lite.render(scene, camera)
  sheets[1].getContext('2d').drawImage(lite.domElement as unknown as Canvas, ...at)
}
for (const [i, name] of ['webgl', 'lite'].entries()) writeFileSync(`${out}/${name}.webp`, sheets[i].toBuffer('image/webp', 88))
