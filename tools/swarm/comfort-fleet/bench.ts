// Isolated cost of blue cabs. Same script on the starting commit for "before".
import { createCanvas } from '@napi-rs/canvas'
import * as T from 'three'
Object.assign(globalThis, {
  innerWidth: 390,
  innerHeight: 844,
  devicePixelRatio: 1,
  document: { createElement: () => Object.assign(createCanvas(8, 8), { style: {} }) },
})
const { LiteRenderer } = await import('../../../src/lite')
const { roadModel } = await import('../../../src/vehicles')
const { bodyVariant } = await import('../../../src/fleet')
const { mat } = await import('../../../src/art')
const lite = new LiteRenderer()
lite.setSize(390, 844)
const bytes = (g: T.BufferGeometry) =>
  Object.values(g.attributes).reduce((n, a) => n + a.array.byteLength, g.index!.array.byteLength)
const p = (s: number[], f: number) => s.sort((a, b) => a - b)[Math.ceil(s.length * f) - 1].toFixed(2)
const began = performance.now()
const trims = [...new Set(Array.from({ length: 64 }, (_, i) => bodyVariant(15, 'car' + i)))].sort()
const models = trims.flatMap((t) => [roadModel(15, t), roadModel(15, t, true)])
console.log(`${trims.length} bodies built in ${(performance.now() - began).toFixed(1)} ms, ${models.reduce((n, g) => n + bytes(g), 0)} bytes`)
for (const [name, far, count, away] of [
  ['8 near', false, 8, 16],
  ['60 far', true, 60, 95],
] as const) {
  const scene = new T.Scene()
  scene.fog = new T.Fog(0xffffff, 900, 1000)
  let triangles = 0
  for (let i = 0; i < count; i++) {
    const g = roadModel(15, bodyVariant(15, 'car' + i), far)
    const car = new T.Mesh(g, mat)
    car.scale.setScalar(4.5)
    car.position.set(((i % 6) - 2.5) * 3.4, 0, -Math.floor(i / 6) * 7)
    car.rotation.y = Math.PI / 2 + (i % 2) * Math.PI
    triangles += g.index!.count / 3
    scene.add(car)
  }
  const camera = new T.PerspectiveCamera(name === '60 far' ? 24 : 62, 390 / 844, 0.1, 500)
  camera.position.set(0, away * 0.4, away)
  camera.lookAt(0, 0, 0)
  const samples: number[] = []
  for (let i = 0; i < 160; i++) {
    const t = performance.now()
    lite.render(scene, camera)
    if (i >= 40) samples.push(performance.now() - t)
  }
  console.log(name, triangles, 'triangles', p(samples, 0.5), '/', p(samples, 0.95), 'ms')
}
