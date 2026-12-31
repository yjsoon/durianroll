/** The actual Lite scene with a small burn-in, following capture.ts. */
import { createCanvas, type Canvas } from '@napi-rs/canvas'
import { once } from 'node:events'
import { spawn } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { LiteRenderer } from '../../../src/lite'
import { Run } from '../../../src/swarm/river-run/run'
import { RiverView } from '../../../src/swarm/river-run/view'
import { quayNames } from '../../../src/swarm/river-run/river'
import { river, input } from './play'

const [route = 'trade', out = '.amp/in/artifacts', start = '0', end = '126'] = process.argv.slice(2)
const width = 720,
  height = 404,
  fps = 15
mkdirSync(out, { recursive: true })
Object.assign(globalThis, {
  innerWidth: width,
  innerHeight: height,
  devicePixelRatio: 1,
  // The skyline and river paint their own atlases before the first draw.
  document: { createElement: () => Object.assign(createCanvas(8, 8), { style: {}, remove() {} }) },
})
const zero = performance.now()
const renderer = new LiteRenderer(),
  canvas = renderer.domElement as unknown as Canvas
const game = new Run(river, route === 'giant'),
  view = new RiverView(game, renderer)
const ms = () => Math.round(performance.now() - zero)
const cold = ms()
const ff = spawn(
  'ffmpeg',
  [
    '-y',
    '-loglevel',
    'error',
    '-f',
    'rawvideo',
    '-pix_fmt',
    'rgba',
    '-s',
    `${width}x${height}`,
    '-r',
    String(fps),
    '-i',
    '-',
    '-vcodec',
    'libx264',
    '-threads',
    '2',
    '-preset',
    'fast',
    '-crf',
    '26',
    '-pix_fmt',
    'yuv420p',
    '-movflags',
    '+faststart',
    `${out}/${route}.mp4`,
  ],
  { stdio: ['pipe', 'inherit', 'inherit'] },
)
const ctx = canvas.getContext('2d'),
  times: number[] = [],
  updates: number[] = []
let at = 0
for (let frame = 0; frame < Number(end) * fps; frame++) {
  const now = performance.now()
  for (; at < (frame * 90) / fps; at++) view.step(1 / 90, ...input(game, route))
  if (frame < Number(start) * fps) continue
  const before = performance.now()
  view.draw(1 / fps)
  const after = performance.now()
  updates.push(before - now)
  times.push(after - now)
  assert(Number.isFinite(view.shell.position.y))
  const title = quayNames[river.district(game.s)]
  const score = game.giant
    ? game.fleet.filter((b) => game.taken.has(b.item.id)).length + '/8 boats'
    : game.stamps + '/4 cargo'
  const goal =
    game.until > game.streetTime
      ? game.notice
      : game.under
        ? game.under + ' Bridge'
        : game.giant
          ? 'Giant return'
          : game.waterContact
            ? `Wake rider ${Math.round(game.surf * 50)}%`
            : 'Trade trail'
  ctx.font = 'bold 16px sans-serif'
  const ribbon = (text: string, x: number) => {
    const w = ctx.measureText(text).width + 24
    if (x < 0) x = width - w + x
    ctx.fillStyle = '#143547ef'
    ctx.beginPath()
    ctx.roundRect(x, 14, w, 34, 16)
    ctx.fill()
    ctx.fillStyle = '#fff6ce'
    ctx.fillText(text, x + 12, 36)
  }
  ribbon(`${title}  ·  ${game.d.toFixed(2)} m  ·  ${score}`, 12)
  ribbon(goal, -12)
  ctx.fillStyle = '#143547dd'
  ctx.fillRect(0, height - 19, width, 19)
  ctx.fillStyle = 'white'
  ctx.font = '11px sans-serif'
  ctx.fillText('© OpenStreetMap contributors · LTA · URA', 9, height - 5)
  ctx.fillStyle = '#ffce3e'
  ctx.fillRect(0, height - 22, (width * game.s) / river.course.length, 3)
  if (frame === Number(start) * fps || [2, 16, 22, 60, 62, 96, 121, 123].includes(frame / fps))
    writeFileSync(`${out}/${route}-${frame / fps}.png`, canvas.toBuffer('image/png'))
  if (!ff.stdin.write(canvas.data())) await once(ff.stdin, 'drain')
}
ff.stdin.end()
assert.equal((await once(ff, 'exit'))[0], 0)
function percentile(values: number[]) {
  values.sort((a, b) => a - b)
  return [0.5, 0.95].map((q) => +values[Math.floor(values.length * q)].toFixed(3))
}
console.log({
  route,
  cold,
  frames: times.length,
  stepGroupMs: percentile(updates),
  liteFrameMs: percentile(times),
  stamps: game.stamps,
  surfed: game.surfed,
  arrived: game.arrived,
  returned: game.returned,
  wallMs: ms(),
})
const nodes = view.scene.getObjectsByProperty('isMesh', true).length
view.dispose()
assert.equal(view.scene.children.length, 0)
console.log({
  meshesBeforeExit: nodes,
  meshesAfterExit: view.scene.getObjectsByProperty('isMesh', true).length,
})
