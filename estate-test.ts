/** Check the real block geometries, material sharing and void deck camera cutouts. */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { createCanvas } from '@napi-rs/canvas'
import * as T from 'three'
import { pocketBlock, pocketType } from './src/pocket-block'
import { estateBlock, pattern } from './src/hdb-art'
import { walkUp } from './src/frontage'
import { planDeck, soffit } from './src/void-deck'
import { Housing, setFlatHeights } from './src/housing'
import { type Chunk, type Sky, ring } from './src/game'
Object.assign(globalThis, { document: { createElement: () => createCanvas(1, 1) } })
const load = (name: string) => JSON.parse(gunzipSync(readFileSync('public/map/' + name + '.bin')).toString())
const homes = new Housing(load('housing')),
  sky: Sky[] = load('sky').sky
setFlatHeights(sky)
const checkAll = process.argv.includes('--all')
let plates = 0,
  open = 0,
  total = 0,
  peak = 0,
  peakId = 0,
  consumed = 0,
  catalogue = 0,
  seen = 0
const counts: Record<string, number[]> = {}
let shared: T.Material | undefined
const examples = new Set([
  '570203',
  '150081',
  '141078',
  '310080',
  '460090',
  '521619',
  '520740',
  '763478',
  '460004',
  '160128',
])
const types = new Set<string>()
for (const k of load('overview').chunks) {
  const chunk: Chunk = load(k)
  for (const [, type, , r, i] of chunk.b) {
    if (!type.startsWith('hdb') && type !== 'carpark') continue
    const [x, z, , , h, w, b, , style] = sky[i]
    const parcel = homes.byIndex.get(i)
    if (style !== 7 || parcel) {
      assert.equal(pocketType(i, style, parcel), type)
      if (i % 97 === 0) {
        const L = Math.max(h, w, b)
        const model = pocketBlock(sky[i], i, parcel, L)!
        const size = new T.Box3().setFromObject(model, true).getSize(new T.Vector3())
        for (const [j, value] of [w, h, b].entries()) {
          const ratio = (size.getComponent(j) * L) / value
          assert(
            ratio >= 0.98 && ratio <= 1.22,
            type + ' ' + i + ' ' + size.toArray() + ' ' + j + ' ' + ratio,
          )
        }
      }
    }
    if (walkUp(x, z, h, type)) continue
    const home = homes.byIndex.get(i)
    catalogue++
    if (!checkAll && !(home && examples.has(home[3])) && i % 97 !== 0) continue
    if (home) examples.delete(home[3])
    types.add(type)
    const deck = planDeck(home, ring(r))
    const g = estateBlock(h, type, i, r, x, z, home, deck)
    assert.equal(g.children.length, home ? 2 : 1)
    const mesh = g.children[0] as T.Mesh<T.BufferGeometry, T.MeshLambertMaterial>
    if (shared) assert.equal(shared, mesh.material)
    shared = mesh.material
    for (const obj of g.children) {
      const m = obj as T.Mesh
      const { geometry: geo } = m
      const n = geo.attributes.position.count
      assert(geo.index && geo.index.count % 3 === 0)
      for (const index of geo.index.array) assert(index < n)
      for (const attribute of Object.values(geo.attributes)) {
        assert.equal(attribute.count, n)
        assert(attribute.array.every(Number.isFinite), i + ' has a non-finite attribute')
      }
      geo.computeBoundingBox()
      assert((geo.boundingBox?.min.y ?? 0) > -0.1)
      if (m.userData.blockPlate) {
        const t = geo.index.count
        assert(t === 6 || t === 12)
        if (t === 12) plates++
        const a = home![10]
        const normals = geo.attributes.normal
        assert(normals.getX(0) * Math.sin(a) + normals.getZ(0) * Math.cos(a) > 0.999)
        m.material.map.dispose()
        m.material.dispose()
      }
      geo.dispose()
    }
    const a = mesh.geometry.index!.array
    const count = a.length / 3
    if (count > peak) {
      peak = count
      peakId = i
    }
    total += count
    ;(counts[deck ? 'open' : type] ??= []).push(count)
    if (deck) {
      open++
      const { piers } = deck
      const before = a.slice()
      const pier = piers.find((s) => !s.lift)!
      assert(g.userData.revealDeck)
      g.userData.revealDeck(pier.x - 1, pier.z, pier.x + 1, pier.z, 0.85)
      assert(!before.every((v, i) => a[i] === v))
      g.userData.revealDeck(pier.x - 1, pier.z, pier.x + 1, pier.z, 0)
      assert(before.every((v, i) => a[i] === v))
      assert(h > soffit)
    }
    if (home) {
      const p = pattern(type, i, home)
      assert(p.era === home[5] && p.point === (type === 'hdb-point'))
      consumed++
    }
    seen++
  }
}
for (const [type, row] of Object.entries(counts))
  console.log(type, row.length, Math.round(row.reduce((a, b) => a + b) / row.length), Math.max(...row))
console.log({
  catalogue,
  seen,
  consumed,
  plates,
  open,
  types,
  peak,
  peakId,
  average: Math.round(total / seen),
})
assert.deepEqual([...examples], [])
assert.equal(types.size, 4)
assert(open > 20 && plates > 50)
assert(total / seen < 3100 && peak < 24000)
