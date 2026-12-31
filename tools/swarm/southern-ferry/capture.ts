import { createCanvas, type Canvas } from '@napi-rs/canvas'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { LiteRenderer } from '../../../src/lite'
import { Ferry } from '../../../src/swarm/southern-ferry/trip'
import { Crossing } from '../../../src/swarm/southern-ferry/view'

const dir = process.argv[2] || '.amp/in/orb-backup/ferry'
mkdirSync(dir, { recursive: true })
Object.assign(globalThis, {
  innerWidth: 960,
  innerHeight: 540,
  devicePixelRatio: 1,
  document: { createElement: () => Object.assign(createCanvas(4, 4), { style: {}, remove() {} }) },
})
class Meter extends LiteRenderer {
  calls = 0
  triangles = 0
  capture = false
  override render(...args: Parameters<LiteRenderer['render']>) {
    if (this.capture) super.render(...args)
  }
  override mesh(...args: Parameters<LiteRenderer['mesh']>) {
    const geo = args[0]
    this.calls++
    this.triangles +=
      Math.min(
        geo.drawRange.count,
        (geo.index?.count ?? geo.attributes.position.count) - geo.drawRange.start,
      ) / 3
    super.mesh(...args)
  }
}
const start = performance.now()
const trip = new Ferry(JSON.parse(readFileSync('public/swarm/southern-ferry/shore.json', 'utf8')))
const renderer = new Meter(),
  view = new Crossing(trip, renderer)
const frames = [
  0, 1.9, 4, 13, 16, 19, 22, 29, 33, 36, 38.5, 40, 43, 46, 49, 50.5, 51, 53, 55, 57, 58, 70, 102, 126, 135,
]
const times: number[] = [],
  draws: number[] = []
for (let i = 0; i <= 135 * 30; i++) {
  const now = performance.now()
  if (i) trip.step(1 / 30, 0, 1, true)
  if (i >= 30) times.push(performance.now() - now)
  if (i === 1470) trip.shortcut = true
  const t = i / 30
  renderer.capture = frames.includes(t)
  renderer.calls = renderer.triangles = 0
  const before = performance.now()
  view.draw(1 / 30)
  if (!renderer.capture) continue
  draws.push(performance.now() - before)
  console.log(
    t,
    renderer.calls,
    renderer.triangles,
    Math.round(performance.now() - (t ? before : start)),
    trip.g.count,
  )
  const canvas = renderer.domElement as unknown as Canvas
  writeFileSync(`${dir}/${t}.png`, canvas.toBuffer('image/png'))
}
for (const [name, samples] of Object.entries({ update: times, lite: draws })) {
  samples.sort((a, b) => a - b)
  console.log(
    name,
    'ms (n,p50,p95)',
    samples.length,
    samples[Math.floor(samples.length / 2)],
    samples[Math.floor(samples.length * 0.95)],
  )
}
view.dispose()
