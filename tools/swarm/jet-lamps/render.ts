// node --import tsx tools/swarm/jet-lamps/render.ts [output file]
// Needs integrate.patch applied, a running `npx vite` and agent-browser.
// Left column is WebGL 2 in Chromium, right column is LiteRenderer.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import { createCanvas, loadImage } from '@napi-rs/canvas'
import { planeHunt } from '../../../src/changi'
import { play } from '../../play-route/route'
import { dusk, setNight } from './night'
import { shots, watch } from './shots'

const [W, H] = [900, 540]
const url = process.env.URL ?? 'http://localhost:5173'
const browser = (...args: string[]) =>
  execFileSync('agent-browser', ['--session', 'jet-lamps', ...args], { encoding: 'utf8', maxBuffer: 3e8 })
let gl
try {
  browser('open', 'about:blank')
  browser('set', 'viewport', String(W), String(H), '1')
  browser('open', `${url}/tools/swarm/jet-lamps/night.html`)
  for (let i = 0; i < 90 && !browser('eval', 'Boolean(window.result)').includes('true'); i++)
    await new Promise((r) => setTimeout(r, 1000))
  gl = JSON.parse(JSON.parse(browser('eval', 'JSON.stringify(window.result ?? { failed: "timeout" })')))
} finally {
  browser('close')
}
assert(!gl.failed, gl.failed)
assert.equal(gl.error, 0)
console.log('Draw calls', gl.counts)

const sheet = createCanvas(W * 2, H * shots.length)
const ctx = sheet.getContext('2d')
setNight(true)
const { at: [x, z], yaw } = planeHunt
for (const [i, shot] of shots.entries()) {
  ctx.drawImage(await loadImage(Buffer.from(gl.images[shot.name].split(',')[1], 'base64')), 0, i * H, W, H)
  let png: Buffer | undefined
  await play({
    start: { x, z, yaw, d: shot.d }, hz: 20, seconds: shot.time, size: [W, H],
    enter({ game }) { game.spotting = true },
    controls({ game }) {
      watch(game, shot.view)
      return {}
    },
    capture({ time, view }) {
      if (time < shot.time) return false
      dusk(view, true)
      return true
    },
    png: (_, image) => { png = image },
  })
  ctx.drawImage(await loadImage(png!), W, i * H, W, H)
}
writeFileSync(process.argv[2] ?? 'tools/swarm/jet-lamps/night.webp', sheet.toBuffer('image/webp', 88))
