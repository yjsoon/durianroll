import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import * as T from 'three'
import { blockId } from '../../../src/housing'
import { Sightline } from '../../../src/sightline'
import { facing, maxQuads, maxStoreys, share, slack } from '../../../src/swarm/beacon-decks'
import { VoidWindows, light } from '../../../src/swarm/void-windows'
import { play } from '../../play-route/route'
import { town } from '../void-windows/town'

type Layer = T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>
const draws = (root: T.Object3D) => (root.children as Layer[]).filter((m) => m.visible)
const count = (root: T.Object3D) => draws(root).reduce((sum, m) => sum + m.geometry.drawRange.count / 3, 0)
const triangles = (night: VoidWindows) => count(night.root)

// Exercise the actual View at 619A. Day/night should add and remove one root
// and dispose each live buffer and material once, even on a second visit.
let previous: T.Object3D | undefined
let disposed = 0,
  cycles = 0
const intervals = [false, true, true, false, false, true, true, false]
await play({
  start: { x: 9228, z: -8534.3, d: 0.85, yaw: -Math.PI, pitch: -0.3 },
  hz: 30,
  seconds: intervals.length / 30,
  controls: ({ game, frame }) => {
    game.night = intervals[frame]
    return {}
  },
  done: ({ view, game, map, frame }) => {
    const roots = view.scene.getObjectsByProperty('name', 'Void windows')
    assert.equal(game.night, intervals[frame - 1])
    assert.equal(!!view.scene.userData.night, game.night)
    assert.equal(roots.length, +game.night)
    if (game.night) {
      const [root] = roots
      assert.equal(draws(root).length, 2)
      if (previous) assert.equal(root, previous)
      else {
        cycles++
        const reference = new VoidWindows(new T.Scene())
        reference.update(game, map, undefined, view.camera.position)
        assert.equal(count(root), triangles(reference), 'View passes the real lens')
        reference.update(game, map)
        assert(count(root) < triangles(reference), 'Camera culling is active')
        reference.dispose()
        for (const mesh of draws(root)) {
          mesh.geometry.addEventListener('dispose', () => disposed++)
          mesh.material.addEventListener('dispose', () => disposed++)
        }
      }
    } else assert.equal(disposed, cycles * 4, 'Day frees all active buffers and materials')
    previous = roots[0]
    return false
  },
})
assert.equal(cycles, 2)
assert.equal(disposed, 8)

const { game: g, scene, map, visit } = await town()
g.night = true
const homes = g.housing!
assert.equal(maxStoreys, 16)
assert.equal(maxQuads, 8_000)
assert.equal(share(13), 0.36)
assert.equal(share(14), 0.18)
assert.equal(homes.rows.filter((row) => row[4] > 13 && row[4] <= maxStoreys).length, 2522)

// Frozen from the former 13-storey renderer. Round to 0.1 mm so that minor
// differences in trigonometric functions across engines don't fail the test.
const lowRise: Record<string, string> = {
  '310174': '1f81eab636bf69d1',
  '560231': 'bd575eb7baa837ea',
  '163006': 'd35d8462f767fa19',
  '522619': '859993ff68800dba',
  '160079': '6ddd5fadbcabb785',
  '160058': '5ebe752fb21d73c0',
  '527491': 'f0a155f98945c90e',
}
const digest = (glow: ReturnType<typeof light>) =>
  createHash('sha256')
    .update(JSON.stringify(glow, (_, v) => typeof v === 'number' ? Math.round(v * 10000) : v))
    .digest('hex').slice(0, 16)

/** World corners of every submitted quad, keyed so two packs can be compared. */
function quads(n: VoidWindows) {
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

// Deliberately exceed the budget by submitting multiple real neighbourhoods
// together. Cache each block while the matching map tile is still present.
const packed = new VoidWindows(new T.Scene())
assert.equal(triangles(packed), 0, 'Empty batches are hidden')
const crowded = { details: new Map<number, T.Group>(), specials: new Map<string, T.Group>() }
const focus = new T.Vector3(9228, 2, -8534)
const sizes = new Map<number, number>()
const heights = new Map<number, number>()
let same = 0
for (const postal of ['521619', '570269', '440076', '120115', '362206', '670427', ...Object.keys(lowRise)]) {
  const home = homes.byPostal.get(postal)!
  await visit(home[8], home[9])
  if (lowRise[postal]) {
    const host = map.details.get(home[0]) ?? map.specials.get(blockId(home[0]))!
    assert.equal(digest(light(g, home[0], host)), lowRise[postal], `${postal} is unchanged`)
    same++
  }
  for (const [id, root] of map.details) {
    const row = homes.byIndex.get(id)
    if (!row) continue
    const glow = light(g, id, root)
    assert.equal(!!glow, row[4] <= 16, `Blk ${row[1]} has ${row[4]} storeys`)
    if (glow) assert(glow.panes.p.length > 0, `Blk ${row[1]} has lit homes`)
    if (glow && root.userData.revealDeck) assert(glow.wash.p.length > 0, `Blk ${row[1]} has a lit deck`)
    heights.set(row[4], (heights.get(row[4]) ?? 0) + 1)
    if (glow && root.visible) {
      const { x, y, z } = focus.clone().sub(root.position)
      sizes.set(id, facing(glow.panes.p, x, y, z).length + facing(glow.wash.p, x, y, z).length)
      crowded.details.set(id, root)
    }
  }
  packed.update(g, crowded, undefined, focus)
}
for (const storeys of [13, 14, 15, 16, 17]) assert(heights.get(storeys), `Covers ${storeys} storeys`)
const visible = [...crowded.details].filter(([, root]) => root.visible)
visible.sort(([, a], [, b]) => a.position.distanceToSquared(focus) - b.position.distanceToSquared(focus))
const requested = visible.reduce((n, [id]) => n + sizes.get(id)!, 0)
assert(requested > maxQuads, 'The stress case must exercise the cap')
let kept = 0
for (const [id] of visible) {
  if (kept + sizes.get(id)! > maxQuads) break
  kept += sizes.get(id)!
}
assert(kept > 0 && kept <= maxQuads, 'At least the nearest block fits')
assert.equal(triangles(packed), kept * 2, 'The nearest complete blocks fit within the shared cap')
const snapshot = (n: VoidWindows) => draws(n.root).map((mesh) =>
  mesh.geometry.attributes.position.array.slice(0, mesh.geometry.drawRange.count * 2))
const initial = snapshot(packed)
packed.update(g, crowded)
assert(triangles(packed) > requested * 2, 'Omitting the eye asks for all faces')
packed.update(g, crowded, undefined, focus)
assert.deepEqual(snapshot(packed), initial, 'Restoring the eye restores the original geometry')
crowded.details = new Map(visible.reverse())
packed.update(g, crowded, undefined, focus)
assert.equal(triangles(packed), kept * 2, 'Independent of the block traversal order')
const watch = () => {
  for (const mesh of packed.root.children as Layer[])
    mesh.material.addEventListener('dispose', () => disposed++)
}
watch()
const cut = new Sightline()
packed.update(g, crowded, cut, focus)
for (const mesh of draws(packed.root)) assert(mesh.material.userData.durianEye)
watch()
packed.update(g, crowded, cut, focus)
packed.dispose()
assert.equal(disposed, 12, 'Two original materials and their WebGL cutaways freed once each')

// Culling. An eye that wanders up to the slack without a repack must never be
// in front of a quad that was left out.
const every = new VoidWindows(new T.Scene()),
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

// Budget in seven dense estates.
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
for (const mesh of night.root.children as Layer[])
  assert(mesh.geometry.index!.count <= maxQuads * 6, 'Camera path has bounded buffers')
assert(peak.near > 0 && peak.far > 0 && peak.near <= 16000 && peak.far <= 16000, JSON.stringify(peak))
await visit(9228, -8510.3, 60)
night.update(g, map, undefined, new T.Vector3(9228, 100, -8300))
assert.equal(triangles(night), 0, 'Distant boxes have no lights')
night.dispose()
every.dispose()
assert.equal(scene.getObjectByName('Void windows'), undefined, 'Night off leaves nothing in the scene')
console.log({
  heights: Object.fromEntries([...heights].sort(([a], [b]) => a - b)),
  unchangedLowRise: same,
  cycles,
  overflow: [requested * 2, kept * 2],
  culledQuadsChecked: checked,
  peak,
  repackMs: [0.5, 0.95, 1].map((f) => +repacks[Math.ceil(repacks.length * f) - 1].toFixed(1)),
})
