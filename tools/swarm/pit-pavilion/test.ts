/** node --import tsx tools/swarm/pit-pavilion/test.ts [folder for Lite frames] */
import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { createCanvas } from '@napi-rs/canvas'
import * as T from 'three'
import { crews, GARAGES, HEIGHT, LENGTH, paddock, WIDTH } from '../../../src/swarm/pit-pavilion/index'
import { Kit } from '../../../src/swarm/pit-pavilion/kit'
import { camera, stage, views } from './views'

type Mesh = T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>
const near = paddock(),
  far = paddock(true)
const triangles = (g: T.Group) => (g.children as Mesh[]).reduce((n, m) => n + m.geometry.index!.count / 3, 0)
const bytes = (g: T.Group) =>
  (g.children as Mesh[]).reduce(
    (n, { geometry: { attributes, index } }) =>
      n + index!.array.byteLength + Object.values(attributes).reduce((m, a) => m + a.array.byteLength, 0),
    0,
  )

for (const [name, g, calls, limit, memory] of [
  ['near', near, 3, 24000, 2200],
  ['far', far, 2, 1800, 130],
] as const) {
  assert.equal(g.children.length, calls)
  assert(triangles(g) <= limit, `${name}: ${triangles(g)} triangles`)
  assert(bytes(g) <= memory * 1024, `${name}: ${bytes(g)} bytes`)
  // The parent places this box beside the pit lane. Nothing may poke through the track or the ground.
  const box = new T.Box3().setFromObject(g)
  const want = [-WIDTH / 2, 0, -LENGTH / 2, WIDTH / 2, HEIGHT, LENGTH / 2]
  ;[...box.min.toArray(), ...box.max.toArray()].forEach((v, i) =>
    assert(Math.abs(v - want[i]) < 0.03 && (i < 3 ? v >= want[i] - 1e-4 : v <= want[i] + 1e-4), `${name} bound ${i}: ${v}`),
  )
  g.traverse((o) => {
    assert(!(o as T.Light).isLight && !(o as T.Sprite).isSprite)
    if (!(o instanceof T.Mesh)) return
    assert(!o.material.map, 'no textures')
    for (const a of Object.values(o.geometry.attributes as Record<string, T.BufferAttribute>))
      assert(a.array.every(Number.isFinite))
    // Mirrored or missing faces would show up as empty triangles.
    const p = o.geometry.attributes.position,
      t = new T.Triangle()
    const { array } = o.geometry.index!
    for (let i = 0; i < array.length; i += 3)
      assert(t.setFromAttributeAndIndices(p, array[i], array[i + 1], array[i + 2]).getArea() > 1e-6, `${o.name} ${i}`)
  })
  console.log(name, { calls, triangles: triangles(g), KiB: Math.round(bytes(g) / 1024) })
}

// From the track, each of the 36 openings sits under its crew's board, in order towards −Z.
const ray = new T.Raycaster()
const look = (g: T.Group, y: number, z: number) => {
  ray.set(new T.Vector3(40, y, z), new T.Vector3(-1, 0, 0))
  const hit = ray.intersectObject(g.children[1])[0]
  assert(hit, `nothing lit at ${y}, ${z}`)
  const colors = hit.object as Mesh
  return { x: hit.point.x, color: new T.Color().fromBufferAttribute(colors.geometry.attributes.color, hit.face!.a).getHex() }
}
for (let i = 0; i < GARAGES; i++) {
  const z = 60 - (i + 0.5) * (220 / GARAGES)
  for (const g of [near, far]) assert.equal(look(g, 4.35, z + 1.6).color, crews[Math.floor(i / 3)], `board ${i + 1}`)
  assert(look(near, 2.8, z + 1.5).x < 2.5, `garage ${i + 1} has depth`)
}
// Numbers must not be mirrored: 7 has its stem on the reader's right, which is −Z.
const seven = new Kit()
seven.digits(0xffffff, 7, 0, 0, 0, 1)
const low = seven.p.flatMap((_, i) => (i % 3 === 1 && seven.p[i] < -0.4 ? [seven.p[i + 1]] : []))
assert(low.length && low.every((z) => z < 0))
const twelve = new Kit()
twelve.digits(0xffffff, 12, 0, 0, 0, 1)
const single = new Kit()
single.digits(0xffffff, 1, 0, 0, 0, 1)
const lead = twelve.p.slice(0, single.p.length).filter((_, i) => i % 3 === 2)
assert(lead.every((z) => z > -0.05), 'the tens digit reads first')

// The portable renderer paints the same scene, without scene lights or a night fog.
Object.assign(globalThis, {
  document: { createElement: () => Object.assign(createCanvas(1, 1), { style: {} }) },
  innerWidth: 844,
  innerHeight: 475,
})
const { LiteRenderer } = await import('../../../src/lite')
const lite = new LiteRenderer()
lite.setPixelRatio(1)
lite.setSize(innerWidth, innerHeight)
lite.backdrop = 0xff30150b
const out = process.argv[2]
if (out) mkdirSync(out, { recursive: true })
for (const [name, g] of [['', near], ['far-', far]] as const) {
  const scene = stage(g)
  scene.fog = new T.Fog(0, 5000, 6000)
  for (const view of Object.keys(views)) {
    const start = performance.now()
    lite.render(scene, camera(view, innerWidth / innerHeight))
    const ms = performance.now() - start
    const { data } = lite.image
    let glow = 0
    for (let i = 0; i < data.length; i += 4) if (data[i] > 225 && data[i + 1] > 150 && data[i + 2] < 215) glow++
    const share = (100 * glow) / (data.length / 4)
    if (!['above', 'rear'].includes(view)) assert(share > 0.4, `${name}${view}: warm light covers ${share.toFixed(2)}%`)
    if (out) writeFileSync(`${out}/${name}${view}.png`, (lite.domElement as unknown as ReturnType<typeof createCanvas>).toBuffer('image/png'))
    console.log('lite', name + view, ms.toFixed(1) + ' ms', share.toFixed(1) + '% warm')
  }
}
console.log('ok')
