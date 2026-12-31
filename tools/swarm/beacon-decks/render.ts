// node --import tsx tools/swarm/beacon-decks/render.ts <output directory>
// Re-render one real frame with only the lit windows changed. City lights,
// traffic, cutaways and the camera must stay exactly where View put them.
import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import type { Canvas } from '@napi-rs/canvas'
import * as T from 'three'
import { play, type Entry } from '../../play-route/route'
import { VoidWindows } from '../../../src/swarm/void-windows'

const out = process.argv[2]
assert(out, 'Pass an output directory')
mkdirSync(out, { recursive: true })

// Blk 619A's south door is at 9228, -8510.3. Negative z is further out.
const front = (back: number, d: number, pitch: number, side = 0): Entry => ({
  x: 9228 + side, z: -8510.3 - back, yaw: -Math.PI, d, pitch,
})
const stops = {
  near: front(24, 0.85, -0.3),
  deck: front(-3, 0.85, -0.12),
  far: front(74, 0.85, -0.16, 12),
  grown: front(80, 12, -0.12, 10),
}
for (const [name, start] of Object.entries(stops)) {
  const { captures } = await play({
    start, hz: 30, seconds: 0.1, size: [960, 540],
    controls: () => ({}),
    enter: ({ game }) => void (game.night = true),
    capture: ({ frame }) => frame === 2,
    png: ({ view, game, map }, image) => {
      const { scene, camera } = view
      const root = scene.getObjectByName('Void windows')!
      assert(root?.visible, 'Ordinary night has a lit window layer')
      const renderer = view.renderer as unknown as {
        calls: number
        triangles: number
        domElement: Canvas
        render: (s: T.Scene, c: T.PerspectiveCamera) => void
      }
      function draw() {
        const { calls, triangles } = renderer
        renderer.render(scene, camera)
        return {
          png: renderer.domElement.toBuffer('image/png'),
          calls: renderer.calls - calls,
          triangles: renderer.triangles - triangles,
        }
      }
      writeFileSync(`${out}/${name}-night.png`, image)
      root.visible = false
      const unlit = draw()
      writeFileSync(`${out}/${name}-unlit.png`, unlit.png)
      assert(!image.equals(unlit.png), `${name}: homes light up`)

      // No simultaneous layers. Draw every pane on the same real blocks.
      const full = new VoidWindows(scene)
      full.update(game, map)
      const uncut = draw()
      full.dispose()
      root.visible = true
      assert(image.equals(uncut.png), `${name}: the facing cull changes no pixel`)
      const active = draw()
      assert(image.equals(active.png))
      const calls = active.calls - unlit.calls
      const triangles = active.triangles - unlit.triangles
      assert(calls > 0 && calls <= 2 && triangles > 0 && triangles <= 16_000)
      assert(triangles < uncut.triangles - unlit.triangles)
      console.log(name, { calls, triangles, withoutCull: uncut.triangles - unlit.triangles })
    },
  })
  assert.equal(captures.length, 1)
}

// Re-run the same steering by day and at night. A visual layer must have
// no influence on motion or on which objects stick to the durian.
const roll = (night: boolean) =>
  play({
    start: front(16, 0.85, -0.14),
    hz: 30,
    seconds: 12,
    size: [960, 540],
    controls: () => ({ forward: 1 }),
    enter: ({ game }) => void (game.night = night),
    capture: ({ frame }) => frame % 30 === 0,
  })
const day = await roll(false)
const night = await roll(true)
const pose = (r: typeof day) => r.trace.map(({ scene: _, ...p }) => p)
assert.deepEqual(pose(night), pose(day), 'Light never changes the roll')
assert.deepEqual(night.pickups, day.pickups)
assert.deepEqual(night.stalls, [], 'The roll is not stuck')
assert(night.trace.some((p) => p.z > -8500), 'The roll passes under the block')
for (const [name, route] of Object.entries({ day, night }))
  console.log('roll', name, {
    viewMs: route.viewMs,
    rasterMs: route.rasterMs,
    pickups: route.pickups.length,
    stalls: route.stalls.length,
  })
