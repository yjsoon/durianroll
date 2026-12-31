import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import * as T from 'three'
import { light as before } from '../../../src/swarm/void-windows'
import { patched } from './patched'

const { dir, integrated, load } = patched()
// Traces every pane to its painted glass and every lamp to its tube, now with
// 14, 15 and 16 storeys. Also hides and picks up each block.
const args = ['--import', 'tsx', 'tools/swarm/void-windows/test.ts']
console.log(execFileSync(process.execPath, args, { cwd: dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim())
execFileSync(process.execPath, ['node_modules/typescript/bin/tsc', '--noEmit'], { cwd: dir, stdio: 'inherit' })

const { town } = (await load('tools/swarm/void-windows/town.ts')) as typeof import('../void-windows/town')
const { VoidWindows, light } = (await load('src/swarm/void-windows/index.ts')) as typeof import('../../../src/swarm/void-windows')
const { slack } = (await load('src/swarm/beacon-decks/index.ts')) as typeof import('../../../src/swarm/beacon-decks')
const { game: g, scene, map, visit } = await town()
const homes = g.housing!
type Layer = T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>
type Night = InstanceType<typeof VoidWindows>
const triangles = (n: Night) =>
  (n.root.children as Layer[]).reduce((sum, m) => sum + (m.visible ? m.geometry.drawRange.count / 3 : 0), 0)
/** World corners of every submitted quad, keyed so two packs can be compared. */
function quads(n: Night) {
  const out = new Map<string, T.Vector3[]>()
  for (const m of n.root.children as Layer[]) {
    if (!m.visible) continue
    const p = m.geometry.attributes.position,
      c = m.geometry.attributes.color
    for (let i = 0; i < (m.geometry.drawRange.count / 6) * 4; i += 4) {
      const at = [0, 1, 2, 3].map((k) => new T.Vector3().fromBufferAttribute(p, i + k).add(m.position))
      const paint = [0, 1, 2, 3].map((k) => [c.getX(i + k), c.getY(i + k), c.getZ(i + k), m.name === 'Void windows · wash' ? c.getW(i + k) : 1])
      out.set(JSON.stringify([m.name, at.map((v) => v.toArray().map((q) => q.toFixed(2))), paint]), at)
    }
  }
  return out
}

// Height. Every built block up to 16 storeys lights, nothing above does, and
// up to 13 storeys the light is exactly what it was.
const heights = new Map<number, number>()
let same = 0
for (const postal of ['521619', '570269', '440076', '120115', '362206', '527491', '670427', '310174', '560231']) {
  const home = homes.byPostal.get(postal)!
  await visit(home[8], home[9])
  for (const [id, root] of map.details) {
    const row = homes.byIndex.get(id)
    if (!row) continue
    const glow = light(g, id, root)
    assert.equal(!!glow, row[4] <= 16, `Blk ${row[1]} has ${row[4]} storeys`)
    if (glow) assert(glow.panes.p.length > 0, `Blk ${row[1]} has lit homes`)
    if (glow && root.userData.revealDeck) assert(glow.wash.p.length > 0, `Blk ${row[1]} has a lit deck`)
    if (!integrated && row[4] <= 13) {
      assert.deepEqual(glow, before(g, id, root), `Blk ${row[1]} is unchanged`)
      same++
    }
    heights.set(row[4], (heights.get(row[4]) ?? 0) + 1)
  }
}
for (const storeys of [13, 14, 15, 16, 17]) assert(heights.get(storeys), `Covers ${storeys} storeys`)

// Culling. An eye that wanders up to the slack without a repack must never be
// in front of a quad that was left out.
const every = new VoidWindows(scene),
  night = new VoidWindows(scene)
let checked = 0
for (const postal of ['521619', '362206', '310174']) {
  const home = homes.byPostal.get(postal)!
  await visit(home[8], home[9])
  every.update(g, map)
  const all = quads(every)
  for (let k = 0; k < 12; k++) {
    const turn = (k * Math.PI) / 6
    const eye = new T.Vector3(home[8] + Math.sin(turn) * 14 * k, 1.5 + (k % 4) * 9, home[9] + Math.cos(turn) * 14 * k)
    night.update(g, map, undefined, eye.clone().addScalar(1000))
    night.update(g, map, undefined, eye)
    const kept = quads(night)
    for (const key of kept.keys()) assert(all.has(key), 'Nothing is moved or recoloured')
    assert(kept.size < all.size, 'Walls that face away are left out')
    for (const [key, at] of all) {
      if (kept.has(key)) continue
      const plane = new T.Plane().setFromCoplanarPoints(at[0], at[1], at[2])
      // The worst place within the slack is straight towards the plane.
      const worst = eye.clone().addScaledVector(plane.normal, slack - 0.05)
      assert(plane.distanceToPoint(worst) <= 0, 'A pane left out could be seen')
      checked++
    }
    // Inside the slack the buffers stay put. Past it they are packed again.
    const version = () => ((night.root.children[0] as Layer).geometry.attributes.position as T.BufferAttribute).version
    const v = version()
    night.update(g, map, undefined, eye.clone().add(new T.Vector3(slack - 0.1, 0, 0)))
    assert.equal(version(), v)
    night.update(g, map, undefined, eye.clone().add(new T.Vector3(0, slack + 0.1, 0)))
    assert(version() !== v || triangles(night) === 0)
  }
}

// Budget in the densest estates of a survey of all 10,239 homes (README).
// Each is swept with the durian and its lens around the door, at the smallest
// size and just below the size at which detailed blocks go.
const dense = ['362206', '362215', '362213', '363206', '363215', '527491', '570216']
const peak: Record<string, number> = {}
const repacks: number[] = []
for (const [name, d, back, up] of [['near', 0.85, 4, 2], ['far', 39, 130, 60]] as const) {
  peak[name] = 0
  for (const postal of dense) {
    const home = homes.byPostal.get(postal)!
    for (let k = 0; k < 9; k++) {
      const x = home[8] + ((k % 3) - 1) * 40,
        z = home[9] + (Math.floor(k / 3) - 1) * 40
      await visit(x, z, d)
      for (let j = 0; j < 4; j++) {
        const eye = new T.Vector3(x + Math.sin((j * Math.PI) / 2) * back, up, z + Math.cos((j * Math.PI) / 2) * back)
        night.update(g, map, undefined, eye.clone().addScalar(1000))
        const start = performance.now()
        night.update(g, map, undefined, eye)
        repacks.push(performance.now() - start)
        peak[name] = Math.max(peak[name], triangles(night))
      }
    }
  }
}
repacks.sort((a, b) => a - b)
assert(night.root.children.length === 2, 'Still two draws')
assert(peak.near <= 16000 && peak.far <= 16000, JSON.stringify(peak))
await visit(9228, -8510.3, 60)
night.update(g, map, undefined, new T.Vector3(9228, 100, -8300))
assert.equal(triangles(night), 0, 'Distant boxes have no lights')
night.dispose()
every.dispose()
assert.equal(scene.getObjectByName('Void windows'), undefined, 'Night off leaves nothing in the scene')
console.log({ heights: Object.fromEntries([...heights].sort(([a], [b]) => a - b)), unchangedLowRise: same, culledQuadsChecked: checked, peak, repackMs: [0.5, 0.95, 1].map((f) => +repacks[Math.ceil(repacks.length * f) - 1].toFixed(1)) })
