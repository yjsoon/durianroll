// Apply integrate.patch first. FRAMES=dir saves the frames from the drives.
import assert from 'node:assert/strict'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import * as T from 'three'
import { play, type Frame } from '../../play-route/route'
import { airfield } from '../../../src/changi'
import { shuttleRoutes } from '../../../src/aviation'
import { surfaces } from '../../../src/contact'
import { cityItems } from '../../../src/districts'
import { inPoly } from '../../../src/geo'
import { landmarks, pocketLandmark } from '../../../src/landmarks'
import { jewelBase, towerPlan } from '../../../src/swarm/jewel-skin'

const J = landmarks.find((l) => l.name === 'Jewel Changi Airport')!
const C = landmarks.find((l) => l.name === 'Changi Control Tower')!
assert(J.make().children.length === 2 && C.make().children.length === 1, 'two draws for Jewel, one for the tower')
const [solid, glass] = J.make().children as T.Mesh[]
const tower = C.make().children[0] as T.Mesh
const triangles = (m: T.Mesh) => m.geometry.attributes.position.count / 3
const vertices = (m: T.Mesh) => {
  const p = m.geometry.attributes.position
  return Array.from({ length: p.count }, (_, i) => new T.Vector3().fromBufferAttribute(p, i))
}
const between = (a: number, low: number, high: number, what: string) =>
  assert(a >= low && a <= high, `${what}: ${a.toFixed(2)} outside ${low}–${high}`)

// Phone budget. The models they replace had 13,240 and 1,492 triangles.
between(triangles(solid) + triangles(glass), 1, 13240, 'Jewel triangles')
between(triangles(tower), 1, 1492, 'tower triangles')
const riding = triangles(pocketLandmark(J.name)!.children[0] as T.Mesh)
between(riding, 1, 1400, 'triangles on the pile')
assert.equal((glass.material as T.Material).side, T.FrontSide, 'glass is shaded once per pixel')
assert(!glass.castShadow)

// Published plan: about 210 × 156 m, long axis on the airport grid, 12 m oculus.
const panes = vertices(glass)
const plan = panes.map((v) => airfield(J.x + v.x, J.z + v.z))
const span = (k: 0 | 1) => Math.max(...plan.map((p) => p[k])) - Math.min(...plan.map((p) => p[k]))
between(span(0), 208, 212, 'Jewel length')
between(span(1), 154, 158, 'Jewel width')
const lip = panes.filter((v) => v.y === 25).map((v) => Math.hypot(v.x, v.z) * 2)
between(Math.min(...lip), 11.8, 12.2, 'oculus')
between(Math.max(...lip), 11.8, 12.2, 'oculus')
between(Math.max(...panes.map((v) => v.y)), 36, 38, 'Jewel height')

// Watertight apart from the pavement and the oculus, and facing outwards.
const edges = new Map<string, number>()
const key = (v: T.Vector3) => v.toArray().map((n) => Math.round(n * 100)).join()
const areas = new Map<number, number[]>()
for (let i = 0; i < panes.length; i += 3) {
  const t = new T.Triangle(...(panes.slice(i, i + 3) as [T.Vector3, T.Vector3, T.Vector3]))
  const mid = t.getMidpoint(new T.Vector3()), n = t.getNormal(new T.Vector3())
  if (mid.y < 20) assert(n.x * mid.x + n.z * mid.z > 0, 'wall faces the road')
  else assert(n.y > 0, 'roof faces the sky')
  // Panes arrive ring by ring, from the pavement to the oculus.
  const ring = [64, 64, 64, 64, 64, 64, 64, 64, 48, 32, 32, 24, 16, 16]
  let row = 0
  for (let left = i / 6; left >= ring[row]; row++) left -= ring[row]
  areas.set(row, [...(areas.get(row) ?? []), t.getArea()])
  for (const [a, b] of [[t.a, t.b], [t.b, t.c], [t.c, t.a]]) {
    const e = [key(a), key(b)].sort().join(' ')
    edges.set(e, (edges.get(e) ?? 0) + 1)
  }
}
const open = [...edges.values()].filter((n) => n === 1).length
assert(open === 64 + 16 && ![...edges.values()].some((n) => n > 2), `holes in the glass: ${open}`)
const mean = (a: number[]) => a.reduce((s, v) => s + v, 0) / a.length
const sizes = [...areas.values()].map(mean)
assert(sizes.length === 14 && sizes.slice(-5).every((a, i, all) => !i || a < all[i - 1]), 'panes taper into the oculus')
assert(sizes.at(-1)! < sizes[0] * 0.3 && Math.max(...sizes) < sizes[0] * 1.5, 'pane scale')

// Leaves and lawns stay under the roof.
const paint = solid.geometry.attributes.color
const down = new T.Vector3(0, -1, 0)
let leaves = 0
for (const [i, v] of vertices(solid).entries()) {
  if (v.y < 23 || paint.getY(i) < 1.25 * Math.max(paint.getX(i), paint.getZ(i))) continue
  leaves++
  const cover = new T.Raycaster(new T.Vector3(v.x, 60, v.z), down).intersectObject(glass)[0]
  assert(cover && cover.point.y > v.y, `foliage through the roof at ${v.toArray().map(Math.round)}`)
}
assert(leaves > 500, 'found the foliage')

// Published tower: 25.0–25.4 m deck, 7.0–7.2 m shaft, 78 m to the radome.
const across = (low: number, high: number) =>
  2 * Math.max(...vertices(tower).filter((v) => v.y >= low && v.y <= high).map((v) => Math.hypot(v.x, v.z)))
between(across(59, 61), 25, 25.4, 'tower deck')
between(across(0, 0), 7, 7.2, 'tower shaft')
const radome = vertices(tower).filter((v) => Math.hypot(v.x, v.z) < 3.5 && v.y > 74)
between(Math.max(...radome.map((v) => v.y)), 77.9, 78.1, 'radome')

// Shell and mapped roads. Six-metre ways and the store are in the basement.
const world = jewelBase.flatMap(([x, z]) => [x + J.x, z + J.z])
for (const tile of ['7_-5', '7_-4']) {
  const { r } = JSON.parse(gunzipSync(readFileSync(`public/map/${tile}.bin`)).toString())
  for (const [width, name, p] of r) {
    if (width === 6 || name === 'Baggage Storage') continue
    for (let i = 2; i < p.length; i += 2)
      for (let t = 0; t <= 1; t += 0.02) {
        const x = p[i - 2] + (p[i] - p[i - 2]) * t, z = p[i - 1] + (p[i + 1] - p[i - 1]) * t
        assert(!inPoly(x, z, world), `Jewel stands on ${name || 'a road'} at ${x.toFixed()}, ${z.toFixed()}`)
      }
  }
}
// Both portals sit on the guideway: a ray down the line meets the dark mouth
// at the shell, never the white frame or the lattice.
const colors = solid.geometry.attributes.color
const line = shuttleRoutes[0].find(([, v]) => v === -14)![1]
for (const side of [-1, 1])
  for (const y of [9.5, 12, 14.8]) {
    const c = Math.cos((23 * Math.PI) / 180), s = Math.sin((23 * Math.PI) / 180)
    const from = new T.Vector3(c * side * 160 - s * line, y, s * side * 160 + c * line)
    const hit = new T.Raycaster(from, new T.Vector3(-c * side, 0, -s * side)).intersectObject(solid)[0]
    between(hit.distance, 40, 75, 'portal distance')
    assert(colors.getX(hit.face!.a) < 0.1, 'Skytrain meets the frame')
  }

// Contact follows the glass at every bearing, within 2 m.
const item = cityItems().find((t) => t.id === 'L' + J.name)!
const facing = new T.Raycaster()
for (let i = 0; i < 90; i++) {
  const a = (i * Math.PI) / 45
  const [x, z] = [180 * Math.cos(a), 180 * Math.sin(a)]
  facing.set(new T.Vector3(x, 1.5, z), new T.Vector3(-x, 0, -z).normalize())
  const seen = 180 - facing.intersectObject(glass)[0].distance
  let r = 180
  while (surfaces(item, J.x + Math.cos(a) * r, J.z + Math.sin(a) * r, 3).every((h) => h.distance > 0)) r -= 0.05
  between(r - seen, -0.1, 2.5, `contact at ${i * 4}°`)
}

const out = process.env.FRAMES
if (out) mkdirSync(out, { recursive: true })
const record = (name: string, frames: number[]) => ({
  size: [960, 540] as [number, number],
  capture: ({ time }: Frame) => !!out && frames.includes(time),
  png: ({ time }: Frame, image: Buffer) => writeFileSync(`${out}/${name}-${time}.png`, image),
})
const gap = (x: number, z: number) => {
  const p = jewelBase.map(([u, v]) => new T.Vector2(u + J.x, v + J.z))
  let best = Infinity
  p.forEach((a, i) => {
    const d = p[(i + 1) % p.length].clone().sub(a)
    const t = Math.max(0, Math.min(1, ((x - a.x) * d.x + (z - a.y) * d.y) / d.lengthSq()))
    best = Math.min(best, Math.hypot(a.x + d.x * t - x, a.y + d.y * t - z))
  })
  return inPoly(x, z, world) ? -best : best
}
const giant = { x: J.x - 260, z: J.z + 1900, pitch: 0 }
for (const hz of [20, 30, 60] as const) {
  // Boost at the glass beside the south gateway, then back away from it.
  let nearest = Infinity
  const wall = await play({
    start: { x: J.x + 8, z: J.z + 118, yaw: -0.1, d: 3, pitch: -0.15 }, hz, seconds: 7,
    controls: ({ time, game }) => {
      nearest = Math.min(nearest, gap(game.x, game.z))
      return { forward: time < 4 ? 1 : -1, boost: true }
    },
    ...record('gateway', hz === 30 ? [1, 2, 6] : []),
  })
  between(nearest, 1.2, 2.2, `${hz} Hz: 3 m durian at the glass`)
  const last = wall.trace.at(-1)!
  assert(gap(last.x, last.z) > 6, 'reverses away')

  // Straight at the tower: stopped by the slim shaft, then around under the deck.
  let core = Infinity, under = 0
  await play({
    start: { x: C.x, z: C.z + 32, yaw: 0, d: 3, pitch: -0.3 }, hz, seconds: 10,
    controls: ({ time, game }) => {
      const r = Math.hypot(game.x - C.x, game.z - C.z)
      core = Math.min(core, r)
      if (r < towerPlan.deck) under++
      return { forward: time < 5 ? 1 : 0.5, side: time < 5 ? 0 : 1, boost: time < 5 }
    },
    ...record('tower', hz === 30 ? [1, 3, 8] : []),
  })
  between(core, towerPlan.shaft + 1.2, towerPlan.shaft + 2.2, `${hz} Hz: at the shaft`)
  assert(under > hz, 'rolls under the deck')

  // Four spans per pickup is unchanged. Too small bounces, big enough collects.
  for (const [d, takes] of [[300, false], [900, true]] as const) {
    let riders: string[] = []
    const run = await play({
      start: { ...giant, x: J.x - 100, z: J.z + (d === 300 ? 700 : 1500), yaw: 0.02, d }, hz, seconds: 6,
      controls: ({ view, map, game }) => {
        riders = view.stickers.map((s) => s.name)
        if (game.taken.has(item.id)) assert(!map.specials.get(item.id)!.visible, 'still standing after pickup')
        return { forward: 1, boost: true }
      },
      ...record(`giant-${d}`, hz === 30 ? [1, 2, 3, 4] : []),
    })
    const hits = run.pickups.filter((p) => p.name === J.name || p.name === C.name)
    assert(hits.every((p) => p.d >= p.span * 4))
    const jewels = hits.filter((p) => p.name === J.name).length
    assert.equal(jewels, takes ? 1 : 0, `${hz} Hz: Jewel at ${d} m`)
    if (takes) assert(riders.includes(J.name), 'Jewel rides on the durian')
  }
  console.log(`${hz} Hz: glass gap ${nearest.toFixed(2)} m, shaft ${core.toFixed(2)} m, ${(under / hz).toFixed(1)} s under the deck`)
}
console.log('Triangles', { solid: triangles(solid), glass: triangles(glass), tower: triangles(tower), riding })
