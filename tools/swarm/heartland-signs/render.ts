// node --import tsx tools/swarm/heartland-signs/render.ts <frames from test.ts>
// Needs agent-browser. Writes proof.webp: before on the left, after on the
// right. Top two rows are the game in LiteRenderer, the rest WebGL 2.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { createCanvas, loadImage } from '@napi-rs/canvas'
import { buildSync } from 'esbuild'
import { patched } from './patched'

const frames = process.argv[2]
assert(frames, 'Pass the folder of frames from test.ts')
const work = resolve('.amp/in/orb-backup/heartland-signs')
mkdirSync(work, { recursive: true })
const copy = patched()
process.on('exit', copy.close)
const { outputFiles } = buildSync({
  entryPoints: [join(copy.dir, 'tools/swarm/heartland-signs/webgl.ts')],
  bundle: true,
  format: 'iife',
  write: false,
})
const code = outputFiles[0].text.replaceAll('</script', '<\\/script')
writeFileSync(`${work}/index.html`, `<!doctype html><meta charset="utf-8"><body><script>${code}</script>`)
const browser = (...args: string[]) =>
  execFileSync('agent-browser', ['--session', 'heartland-signs', ...args], { encoding: 'utf8', maxBuffer: 1e8 })
let gl
try {
  browser('open', `file://${work}/index.html`)
  browser('wait', '--fn', 'Boolean(window.result)')
  gl = JSON.parse(JSON.parse(browser('eval', 'JSON.stringify(window.result)')))
} finally {
  browser('close')
}
assert.equal(gl.error, 0)
const shots = ['entrance', 'maxwell', 'station', 'distant']
const sheet = createCanvas(1440, 405 * (shots.length + 2))
const ctx = sheet.getContext('2d')
for (const [row, name] of ['station', 'entrance'].entries())
  for (const [i, when] of ['before', 'after'].entries())
    ctx.drawImage(await loadImage(readFileSync(join(frames, `${name}-${when}-80.png`))), i * 720, row * 405, 720, 405)
for (const [row, shot] of shots.entries()) {
  assert.equal(gl.calls[shot + true] - gl.calls[shot + false], 1, shot)
  for (const [i, on] of [false, true].entries())
    ctx.drawImage(
      await loadImage(Buffer.from(gl.images[shot + on].split(',')[1], 'base64')),
      i * 720, (row + 2) * 405, 720, 405,
    )
}
writeFileSync('tools/swarm/heartland-signs/proof.webp', sheet.toBuffer('image/webp', 82))
console.log(gl.calls)
