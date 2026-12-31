// node --import tsx tools/swarm/podium-confetti/test.ts
import assert from 'node:assert/strict'
import { createCanvas } from '@napi-rs/canvas'
import * as T from 'three'
import { burst, fireworks } from '../../../src/swarm/podium-confetti'
import { nightBay, rider } from './scene'

const [w, h] = [390, 844]
Object.assign(globalThis, {
  innerWidth: w,
  innerHeight: h,
  document: { createElement: () => Object.assign(createCanvas(8, 8), { style: {} }) },
})
const { LiteRenderer } = await import('../../../src/lite')

const meshes = (root: T.Group) => root.children as T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>[]
// Only what a renderer would draw. The rest of each buffer is stale by design.
const snapshot = (root: T.Group) =>
  meshes(root).map(({ geometry: g }) => {
    const n = g.userData.positionLength / 3
    return [
      g.drawRange.count,
      ...['position', 'color'].map((k) => g.attributes[k].array.slice(0, n * g.attributes[k].itemSize)),
    ]
  })

let peak = 0,
  bytes = 0
for (const seed of [0, 1, 41, 2026, -7]) {
  const root = fireworks(seed)
  assert.deepEqual(snapshot(root), snapshot(fireworks(seed)), 'a seed always gives the same display')

  // Draws: Three splits a two-sided transparent mesh in two unless told not to.
  let calls = 0
  root.traverse((o) => {
    if (!(o instanceof T.Mesh)) return
    const m = o.material as T.MeshBasicMaterial
    assert(m.isMeshBasicMaterial && m.transparent && !m.depthWrite)
    calls += m.side === T.DoubleSide && !m.forceSinglePass ? 2 : 1
  })
  assert(calls <= 4, `${calls} draw calls`)

  let low = Infinity
  const colors = new Set<string>(),
    v = new T.Vector3()
  for (let t = 0; t < 8; t += 0.05) {
    burst(root, t, false)
    let triangles = 0
    for (const [i, { geometry: g }] of meshes(root).entries()) {
      triangles += g.drawRange.count / 3
      const n = g.userData.positionLength / 3,
        index = g.index!.array.subarray(0, g.drawRange.count)
      assert(index.every((k) => k < n), 'the draw range must not reach stale vertices')
      const p = g.attributes.position,
        c = g.attributes.color
      for (let k = 0; k < n; k++) {
        v.fromBufferAttribute(p, k)
        assert(g.boundingSphere!.containsPoint(v), `culled at ${v.toArray()}`)
        assert(c.getW(k) >= 0 && c.getW(k) <= 1)
        if (i) low = Math.min(low, v.y)
        if (i && c.getW(k) > 0.3) {
          const hsl = new T.Color(c.getX(k), c.getY(k), c.getZ(k)).getHSL({ h: 0, s: 0, l: 0 })
          if (hsl.s > 0.5) colors.add(String(Math.floor(hsl.h * 12)))
        }
      }
      // A halo is centred on its shell, which bursts at the top of its climb.
      if (!i)
        for (let k = 0; k < n; k += 117) {
          let y = 0
          for (let j = 0; j < 117; j++) y += p.getY(k + j) / 117
          assert(y > 40 && y < 90, `halo at ${y}`)
        }
    }
    peak = Math.max(peak, triangles)
  }
  assert(low > -1.5, `a spark reaches ${low} m`)
  assert(colors.size >= 5, `only ${colors.size} hues`)

  // Pure clock: loops at 8 s, and accepts a seek or a negative time.
  burst(root, 2.5, false)
  const at = snapshot(root)
  for (const t of [10.5, 802.5, -5.5]) {
    burst(root, 1, false)
    burst(root, t, false)
    assert.deepEqual(snapshot(root), at, `${t} s differs from 2.5 s`)
  }
  // Reduced motion: one frame, whatever the clock says.
  burst(root, 0, true)
  const still = snapshot(root)
  assert((still[1][0] as number) > 1000)
  peak = Math.max(peak, ((still[0][0] as number) + (still[1][0] as number)) / 3)
  const version = meshes(root)[1].geometry.attributes.position.version
  burst(root, 3.7, true)
  assert.deepEqual(snapshot(root), still)
  assert.equal(meshes(root)[1].geometry.attributes.position.version, version, 'a still frame must not upload')
  burst(root, 2.5, false)
  assert.deepEqual(snapshot(root), at, 'motion must resume on the clock')

  bytes = 0
  for (const { geometry: g } of meshes(root))
    for (const a of [g.index!, ...Object.values(g.attributes)]) bytes += a.array.byteLength
}
assert(peak <= 8000, `${peak} triangles`)
assert(bytes <= 700_000, `${bytes} bytes`)

// Lite on a 390 x 844 phone: visible from all round, no jump and no strobe.
const lite = new LiteRenderer()
lite.setPixelRatio(1)
lite.setSize(w, h)
lite.backdrop = 0xff3d1d10
const root = fireworks(41),
  scene = nightBay(root)
const frame = (camera: T.PerspectiveCamera, scene: T.Scene) => {
  lite.render(scene, camera)
  return lite.image.data.slice()
}
const added = (a: Uint8ClampedArray, b: Uint8ClampedArray) => {
  let n = 0
  for (let i = 0; i < a.length; i += 4)
    if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 60) n++
  return n
}
const solo = new T.Scene()
solo.fog = scene.fog
solo.add(root)
for (const yaw of [0, 1.57, 3.14, 4.71]) {
  const camera = rider(w / h, yaw, 260)
  root.visible = false
  const empty = frame(camera, solo)
  root.visible = true
  for (const [t, steady] of [[0.6, false], [2.4, false], [4.4, false], [6.2, false], [0, true]] as const) {
    burst(root, t, steady)
    const n = added(empty, frame(camera, solo))
    assert(n > 300, `only ${n} px at yaw ${yaw}, ${steady ? 'steady' : t}`)
  }
}
scene.add(root)
const camera = rider(w / h)
const light: number[] = [],
  steps: number[] = []
let before: Uint8ClampedArray | undefined
for (let i = 0; i <= 240; i++) {
  burst(root, i / 30, false)
  const now = frame(camera, scene)
  let sum = 0
  for (let k = 0; k < now.length; k += 4) sum += 0.2126 * now[k] + 0.7152 * now[k + 1] + 0.0722 * now[k + 2]
  light.push(sum / (w * h))
  if (before) steps.push(added(before, now))
  before = now
}
// The last step crosses the loop. It must look like any other.
assert(steps[239] <= Math.max(...steps.slice(0, 239)), `the loop jumps by ${steps[239]} px`)
const swing = Math.max(...light.slice(1).map((l, i) => Math.abs(l - light[i])))
assert(swing < 1.5, `whole-view light jumps ${swing} of 255 in a frame`)

const time = (work: (i: number) => void) => {
  const spent: number[] = []
  for (let i = 0; i < 480; i++) {
    const start = performance.now()
    work(i)
    spent.push(performance.now() - start)
  }
  return +spent.sort((a, b) => a - b)[240].toFixed(3)
}
const updateMs = time((i) => burst(root, i / 60, false))
const emptyMs = time(() => lite.render(solo, camera))
solo.add(root)
const drawMs = time((i) => {
  burst(root, i / 60, false)
  lite.render(solo, camera)
})
console.log({
  peakTriangles: peak,
  kilobytes: Math.round(bytes / 1024),
  updateMs,
  liteAddedMs: +(drawMs - emptyMs).toFixed(3),
  lightSwing: +swing.toFixed(2),
})
console.log('Bay fireworks: all checks passed')
