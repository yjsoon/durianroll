// node --import tsx tools/swarm/cloud-parade/test.ts
// Works before and after integrate.patch. Nothing here needs a browser.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createCanvas } from '@napi-rs/canvas'
import * as T from 'three'
import { cloudParade, drift, forecast, overlap } from '../../../src/swarm/cloud-parade'
import { survey } from './flicker'

const banks = cloudParade()
const sky = new T.Group()
sky.add(new T.Object3D(), ...banks)

// Supertrees and Tekka address the banks as children 1 to 3 of the sky.
assert.equal(banks.length, 3)

// Phone budget, down from 41,600 triangles and 23 draws.
let triangles = 0,
  bytes = 0
for (const { geometry: g } of banks) {
  triangles += g.index!.count / 3
  for (const a of [g.index!, ...Object.values(g.attributes)]) bytes += a.array.byteLength
}
assert(triangles <= 9000, `${triangles} triangles`)
assert(bytes <= 350_000, `${bytes} bytes`)
assert.equal(new Set(banks.map((b) => b.material)).size, 1)

// Variety, and no two clouds of a bank through each other.
const clouds = forecast()
assert.equal(new Set(clouds.flat().map((c) => c.kind)).size, 5)
for (const bank of clouds)
  bank.forEach((a, i) => bank.slice(i + 1).forEach((b) => assert(!overlap(a, b), JSON.stringify([a, b]))))

for (const { geometry: g, name } of banks) {
  const p = g.attributes.position,
    [a, b, c, n] = Array.from({ length: 4 }, () => new T.Vector3())
  for (let i = 0; i < p.count; i++) {
    a.fromBufferAttribute(p, i)
    // Inside the far plane at every angle, behind the fogged city, above the sea.
    assert(a.length() < 0.99 && a.length() > 0.8, `${name} at ${a.length()}`)
    assert(a.y > 0, name + ' below the horizon')
  }
  for (let i = 0; i < g.index!.count; i += 3) {
    a.fromBufferAttribute(p, g.index!.getX(i))
    b.fromBufferAttribute(p, g.index!.getX(i + 1))
    c.fromBufferAttribute(p, g.index!.getX(i + 2))
    n.crossVectors(b.clone().sub(a), c.clone().sub(a))
    assert(n.dot(a) < 0, name + ' has a face turned away from the player')
  }
}

// Movement: one direction, never a jump, none with Reduced motion or a pause.
const turns = () => banks.map((b) => b.rotation.y)
drift(sky, 5000, false)
assert.deepEqual(turns(), [0, 0, 0], 'a first frame late in a session must not jump')
for (let i = 1; i <= 300; i++) drift(sky, 5000 + i / 30, false)
const after = turns()
assert(after.every((r) => r < 0 && r > -0.03), String(after))
assert.equal(new Set(after).size, 3)
drift(sky, 5010, false)
drift(sky, 5010.03, true)
assert.deepEqual(turns(), after)
drift(sky, 9000, false)
assert(turns().every((r, i) => Math.abs(r - after[i]) < 0.0003), 'a stall must not jump')
drift(sky, 0, false)
assert(turns().every((r, i) => Math.abs(r - after[i]) < 0.0003), 'a restarted clock must not jump')

// Lite, on a 390 x 844 phone. WebGL has the same survey in gl.html.
Object.assign(globalThis, {
  innerWidth: 390,
  innerHeight: 844,
  document: { createElement: () => Object.assign(createCanvas(8, 8), { style: {} }) },
})
const { LiteRenderer } = await import('../../../src/lite')
async function lite(root: T.Object3D, advance: (t: number) => void) {
  const r = new LiteRenderer()
  r.setPixelRatio(1)
  r.setSize(390, 844)
  const spent: number[] = []
  let blue = 0
  const paint = (scene: T.Scene, camera: T.PerspectiveCamera) => {
    const start = performance.now()
    r.render(scene, camera)
    spent.push(performance.now() - start)
    const d = r.image.data
    for (let p = 0; p < d.length; p += 4) if (d[p + 2] - d[p] > 90) blue++
    return d
  }
  const result = survey(root, 390 / 844, paint, advance)
  spent.sort((a, b) => a - b)
  return { ...result, medianMs: +spent[spent.length >> 1].toFixed(2), blue: +(blue / r.buf.length / result.frames).toFixed(3) }
}
const now = await lite(sky, (t) => drift(sky, t, false))
assert(now.changes > 500, 'the clouds do not move')
assert(now.flashes / (now.frames * 390 * 844) < 1e-5, `${now.flashes} flashes`)
assert(now.blue > 0.5, `only ${now.blue} of the view is blue`)
console.log({ triangles, kilobytes: Math.round(bytes / 1024), lite: now })

// Compare with another checkout: BASE=/path/to/base
if (process.env.BASE) {
  const { tradeWinds } = await import(process.env.BASE + '/src/tropics.ts')
  const old = tradeWinds() as T.Group
  console.log({
    base: await lite(old, (t) => [0.0016, 0.0039, 0.0064].forEach((v, i) => (old.children[i + 1].rotation.y = t * v))),
  })
}

// The hook touches two shared files and nothing about pause, replay or saves.
const patch = readFileSync(new URL('./integrate.patch', import.meta.url), 'utf8')
assert.deepEqual(
  [...patch.matchAll(/^\+\+\+ b\/(.*)$/gm)].map((m) => m[1]),
  ['src/tropics.ts', 'src/view.ts'],
)
console.log('Cloud parade: all checks passed')
