/** With integrate.patch applied, roll the real game past 02L twice, night off
 * then on. State and camera must match exactly. Reports Lite frame cost.
 * node --import tsx tools/swarm/runway-stars/play.ts [frame directory] */
import assert from 'node:assert/strict'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { createCanvas } from '@napi-rs/canvas'
import type { Mesh } from 'three'
import { finishTiles } from '../../../tiles-test'
import { planeHunt } from '../../../src/changi'
import { Game } from '../../../src/game'
import { LiteRenderer } from '../../../src/lite'

assert(readFileSync('src/aerodrome.ts', 'utf8').includes('runway-stars'), 'apply integrate.patch first')
const read = (key: string) => JSON.parse(gunzipSync(readFileSync(`public/map/${key}.bin`)).toString())
Object.assign(globalThis, {
  innerWidth: 854,
  innerHeight: 480,
  devicePixelRatio: 1,
  window: { addEventListener() {} },
  Worker: class {
    onmessage?: (e: unknown) => void
    postMessage(name: string) {
      this.onmessage?.({ data: { name, data: read(name) } })
    }
  },
  document: { body: { prepend() {} }, createElement: () => Object.assign(createCanvas(8, 8), { style: {} }) },
})
const { IslandMap } = await import('../../../src/map'),
  { View } = await import('../../../src/view')
const out = process.argv[2]
if (out) mkdirSync(out, { recursive: true })

async function run(night: boolean) {
  const g = new Game() as Game & { night?: boolean }
  g.night = night
  // Hold the resolution so both runs draw the same pixels.
  const renderer = new (class extends LiteRenderer {
    stars = 0
    setPixelRatio() {
      this.ratio = 1
    }
    draw(m: Mesh) {
      const t = performance.now()
      super.draw(m)
      if (m.parent?.parent?.name === 'Changi · runway stars') this.stars += performance.now() - t
    }
  })()
  const view = new View(g, renderer),
    map = new IslandMap(view.scene, g, read('overview'), read('sky').sky)
  view.map = map
  await map.init()
  g.countdown = g.quick = g.cinematic = false
  g.onDeck = false
  g.d = view.d = planeHunt.diameter
  await map.jump(...planeHunt.at, true)
  g.yaw = planeHunt.yaw
  g.pickup = (it) => view.attach(it)
  view.arrive()
  const log: unknown[] = []
  let ms = 0,
    n = 0
  for (let f = 0; f <= 360; f++) {
    if (f % 6 === 0) {
      await finishTiles()
      const t = performance.now()
      view.draw(0.1, f / 60)
      if (f > 60) (ms += performance.now() - t), n++
      else renderer.stars = 0
      const c = view.camera
      log.push([g.x, g.z, g.d, g.count, [...g.taken], c.position.toArray(), c.quaternion.toArray(), c.near, c.far])
      if (out && f % 120 === 0)
        writeFileSync(`${out}/${night ? 'night' : 'day'}-${f}.png`, (renderer.domElement as any).toBuffer('image/png'))
    }
    g.step(1 / 60, Math.sin(f / 90) * 0.35, 1)
  }
  return { log: JSON.stringify(log), ms: ms / n, stars: renderer.stars / n, count: g.count }
}
const off = await run(false),
  on = await run(true)
assert.equal(on.log, off.log, 'steering, pickups and camera match')
assert(off.count > 0, 'the roll collects cargo')
assert.equal(off.stars, 0)
console.log(`Same roll, ${on.count} pickups. Lite frame ${off.ms.toFixed(1)} ms off, ${on.ms.toFixed(1)} ms on; lights ${on.stars.toFixed(2)} ms`)
