import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { createCanvas } from '@napi-rs/canvas'
import * as T from 'three'

const width = 844,
  height = 390
Object.assign(globalThis, {
  innerWidth: width,
  innerHeight: height,
  document: { createElement: () => Object.assign(createCanvas(1, 1), { style: {} }) },
})
const { LiteRenderer } = await import('../../../src/lite')
const { gantry, lights } = await import('../../../src/swarm/grid-lights')
const { stage, views } = await import('./stage')
const meshes = (root: T.Object3D, all = true) => {
  const out: T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>[] = []
  root[all ? 'traverse' : 'traverseVisible']((o) => {
    if (o instanceof T.Mesh) out.push(o)
    else assert(o instanceof T.Group, `unexpected ${o.type}`)
  })
  return out
}

// Every face, glow included, stays out of the 14 m by 5.6 m road opening.
const model = gantry()
const face = new T.Box3(),
  point = new T.Vector3()
const opening = new T.Box3(new T.Vector3(-7, -1, -9), new T.Vector3(7, 5.6, 9))
let bytes = 0
for (const mesh of meshes(model)) {
  const { index, attributes } = mesh.geometry
  bytes += (index?.array.byteLength ?? 0) + Object.values(attributes).reduce((n, a) => n + a.array.byteLength, 0)
  for (let i = 0; i < (index?.count ?? attributes.position.count); i += 3) {
    face.makeEmpty()
    for (let j = i; j < i + 3; j++)
      face.expandByPoint(point.fromBufferAttribute(attributes.position, index ? index.getX(j) : j))
    assert(!face.intersectsBox(opening), `${mesh.name} blocks the road at ${face.min.toArray()}`)
    assert(face.min.y >= -1e-6, `${mesh.name} is below ground`)
  }
  assert(!mesh.material.map, 'no textures')
}

const renderer = new LiteRenderer()
renderer.setSize(width, height)
renderer.backdrop = 0xff30170b
const pixel = (at: T.Vector3, camera: T.Camera) => {
  const p = at.clone().project(camera)
  const v = renderer.buf[Math.round(((1 - p.y) / 2) * height) * width + Math.round(((p.x + 1) / 2) * width)]
  return [v & 255, (v >> 8) & 255, (v >> 16) & 255]
}
const { scene, camera, model: staged } = stage('driver', width / height)
const other = gantry()
const pictures = new Map<string, number>()
let peak = 0,
  draws = 0
// Descending order also catches a stale lamp when the count drops.
for (const finish of [true, false])
  for (const reds of [5, 0, 3, 1, 4, 2, 0]) {
    lights(staged, reds, finish)
    renderer.render(scene, camera)
    for (let i = 0; i < 5; i++)
      for (const y of [7.62, 6.76]) {
        const [r, g] = pixel(new T.Vector3((i - 2) * 2.5 + 0.22, y - 0.12, 0.84), camera)
        assert.equal(r > 230 && g < 120, i < reds, `reds=${reds} finish=${finish}, lamp ${i}, y=${y}: ${r},${g}`)
        assert(i < reds || r < 150, `lamp ${i} should be dark at ${reds}`)
      }
    // Count bright white and green light inside the board.
    let white = 0,
      green = 0
    for (let y = 8.5; y < 11; y += 0.045)
      for (let x = -5.35; x < 5.35; x += 0.045) {
        const [r, g, b] = pixel(new T.Vector3(x, y, 0.5), camera)
        if (r === 255 && g === 255 && b === 255) white++
        if (g > 200 && r < 150 && b < 210) green++
      }
    const picture = white > 2000 ? 'finish' : green > 500 ? 'go' : 'singapore'
    assert.equal(picture, finish ? 'finish' : reds ? 'singapore' : 'go', `reds=${reds} finish=${finish}`)
    pictures.set(picture, (pictures.get(picture) ?? 0) + 1)
    const shown = meshes(staged, false)
    const triangles = shown.reduce((n, { geometry: g }) => {
      return n + Math.min(g.drawRange.count, g.index?.count ?? g.attributes.position.count) / 3
    }, 0)
    peak = Math.max(peak, triangles)
    draws = Math.max(draws, shown.length)
  }
assert.equal(pictures.size, 3)
lights(staged, 5, false)
assert.equal(meshes(other, false).length, 2, 'a second gantry keeps its own lights')
assert(draws <= 3 && peak <= 9000 && bytes <= 900 * 1024, `${draws} draws, ${peak} triangles, ${bytes} bytes`)

const out = process.argv[2]
if (out) {
  mkdirSync(out, { recursive: true })
  for (const name of Object.keys(views) as (keyof typeof views)[]) {
    const s = stage(name, width / height)
    renderer.render(s.scene, s.camera)
    writeFileSync(`${out}/lite-${name}.png`, (renderer.domElement as unknown as ReturnType<typeof createCanvas>).toBuffer('image/png'))
  }
}
const shares = meshes(model).map((m) => `${m.name} ${(m.geometry.index?.count ?? m.geometry.attributes.position.count) / 3}`)
console.log(`14 light states correct in LiteRenderer; road opening clear.`)
console.log(`Peak ${draws} draws, ${peak} triangles; ${(bytes / 1024).toFixed(0)} KiB geometry. ${shares.join(', ')}`)
