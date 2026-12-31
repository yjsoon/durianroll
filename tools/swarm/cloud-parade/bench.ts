// Time the Lite sky alone against another checkout, alternating the two.
//   BASE=/path/to/base node --import tsx tools/swarm/cloud-parade/bench.ts
import { createCanvas } from '@napi-rs/canvas'
import * as T from 'three'
Object.assign(globalThis, {
  innerWidth: 390,
  innerHeight: 844,
  document: { createElement: () => Object.assign(createCanvas(8, 8), { style: {} }) },
})
const { LiteRenderer } = await import('../../../src/lite')
const { tradeWinds } = await import('../../../src/tropics')
const { tradeWinds: base } = await import(process.env.BASE + '/src/tropics.ts')
const r = new LiteRenderer()
r.setPixelRatio(1)
r.setSize(390, 844)
const scenes = [undefined, base() as T.Group, tradeWinds()].map((sky) => {
  const scene = new T.Scene()
  scene.fog = new T.Fog(0xb2e1fa, 155, 1080)
  if (sky) {
    sky.scale.setScalar(11100)
    scene.add(sky)
  }
  return { scene, ms: [] as number[] }
})
const camera = new T.PerspectiveCamera(98, 390 / 844, 0.035, 11100)
for (let i = 0; i < 1500; i++) {
  const a = i * 0.21
  camera.lookAt(Math.cos(a), 0.2, Math.sin(a))
  for (const s of i % 2 ? scenes : scenes.slice().reverse()) {
    const start = performance.now()
    r.render(s.scene, camera)
    if (i >= 100) s.ms.push(performance.now() - start)
  }
}
const [clear, old, now] = scenes.map(({ ms }) => {
  ms.sort((a, b) => a - b)
  return { p50: +ms[ms.length >> 1].toFixed(2), p95: +ms[Math.floor(ms.length * 0.95)].toFixed(2) }
})
console.log({ clear, base: old, cloudParade: now })
