// node --import tsx tools/swarm/void-windows/play.ts <output directory>
// Needs integrate.patch. Lite stills at each stop, then the same roll through
// a void deck with the night flag off and on.
import assert from 'node:assert/strict'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { Housing } from '../../../src/housing'
import { LiteRenderer } from '../../../src/lite'
import { play, type Controls } from '../../play-route/route'
import { dusk, setNight, stand, stops, type Stop } from './stage'

const out = process.argv[2]
assert(out, 'Pass an output directory')
mkdirSync(out, { recursive: true })
const homes = new Housing(JSON.parse(gunzipSync(readFileSync('public/map/housing.bin')).toString()))
// Lite's light and haze are constants on this base, so dim lit surfaces here.
const mesh = LiteRenderer.prototype.mesh
LiteRenderer.prototype.mesh = function (g, m, material, pane) {
  if (material.isMeshLambertMaterial || (material as { isMeshToonMaterial?: boolean }).isMeshToonMaterial)
    this.tint.multiplyScalar(0.3)
  this.fogStart = 1e6
  this.fogEnd = 2e6
  mesh.call(this, g, m, material, pane)
}
function run(stop: Stop, night: boolean, seconds: number, controls: Controls, still: boolean) {
  let most = 0
  return play({
    start: stand(stop, homes.byPostal.get(stops[stop].postal)!),
    hz: 30,
    seconds,
    size: [960, 540],
    controls: () => controls,
    enter({ game, view }) {
      dusk(view)
      ;(view.renderer as LiteRenderer).backdrop = 0xff885951
      setNight(game, night)
    },
    capture: ({ frame }) => (still ? frame === 2 : frame % 30 === 0),
    png: ({ frame }, png) => {
      if (still) writeFileSync(`${out}/lite-${stop}-${night ? 'on' : 'off'}.png`, png)
      else if (night && frame % 60 === 0) writeFileSync(`${out}/roll-${frame}.png`, png)
    },
    done({ view }) {
      const root = view.scene.getObjectByName('Void windows')
      assert.equal(!!root, night, 'The scene holds the layer only at night')
      most = Math.max(most, root?.children.filter((o) => o.visible).length ?? 0)
      return false
    },
  }).then((r) => ({ ...r, most }))
}
for (const stop of Object.keys(stops) as Stop[]) for (const night of [false, true]) await run(stop, night, 0.1, {}, true)

await run('newer', false, 12, { forward: 1 }, false) // Warm up.
const off = await run('newer', false, 12, { forward: 1 }, false)
const on = await run('newer', true, 12, { forward: 1 }, false)
const poses = (r: typeof on) => r.trace.map(({ scene: _, ...pose }) => pose)
assert.deepEqual(poses(on), poses(off), 'Light never changes the roll')
assert.deepEqual(on.pickups, off.pickups)
assert.equal(on.mapBytes, off.mapBytes)
assert.deepEqual(on.stalls, [])
const extra = on.captures.map((c, i) => [c.calls - off.captures[i].calls, c.triangles - off.captures[i].triangles])
assert(extra.every(([draws]) => draws >= 0 && draws <= 2) && on.most <= 2)
console.log({ pickups: on.pickups.length, extra: JSON.stringify(extra), viewMs: [off.viewMs, on.viewMs], rasterMs: [off.rasterMs, on.rasterMs] })
