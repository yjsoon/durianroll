// node --import tsx tools/swarm/race-snacks/test.ts
import assert from 'node:assert/strict'
import * as T from 'three'
import { glint, treat } from '../../../src/swarm/race-snacks'

// Lite only needs a pixel buffer, so a stub canvas is enough.
const size = 160
Object.assign(globalThis, {
  innerWidth: size,
  innerHeight: size,
  document: {
    createElement: () => ({
      style: {},
      getContext: () => ({
        createImageData: (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }),
        putImageData() {},
      }),
    }),
  },
})
const { LiteRenderer } = await import('../../../src/lite')
const lite = new LiteRenderer()
lite.setPixelRatio(1)
lite.setSize(size, size)
const sky = 0xff3d1d10
lite.backdrop = sky
const camera = new T.PerspectiveCamera(30, 1, 0.04, 500)
const shot = (object: T.Object3D, yaw: number, distance = 2.6, height = 0.5) => {
  const scene = new T.Scene()
  scene.fog = new T.Fog(0, 100, 350)
  object.rotation.y = yaw
  scene.add(object)
  camera.position.set(0, height, distance)
  camera.lookAt(0, 0, 0)
  lite.render(scene, camera)
  return lite.buf.slice()
}
const differ = (a: Uint32Array, b: Uint32Array) => a.reduce((n, q, i) => n + +(q !== b[i]), 0)
const match = (a: Uint32Array, test: (r: number, g: number, b: number) => boolean) =>
  a.reduce((n, q) => n + +(q !== sky && test(q & 255, (q >> 8) & 255, (q >> 16) & 255)), 0)
const stars = 18 * 3

glint(1) // nothing is built yet
const report: Record<string, object> = {}
const kinds = [0, 1, 2] as const
for (const kind of kinds) {
  const mesh = treat(kind) as T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>
  const again = treat(kind) as typeof mesh
  assert(mesh !== again && mesh.geometry === again.geometry, 'each call gives a new mesh on shared geometry')
  assert.equal(mesh.material, (treat(0) as typeof mesh).material)
  assert(mesh.material.isMeshBasicMaterial && mesh.material.vertexColors && !mesh.material.transparent)
  assert(mesh.children.length === 0 && mesh.geometry.groups.length === 0, 'one draw')
  assert.deepEqual([...mesh.position, ...mesh.scale], [0, 0, 0, 1, 1, 1])

  const g = mesh.geometry,
    triangles = g.index!.count / 3,
    p = g.attributes.position.array as Float32Array
  assert(triangles <= 1000, `${triangles} triangles`)
  assert(g.attributes.color.count === p.length / 3 && g.index!.array.every((n) => n < p.length / 3))
  assert([...p, ...g.attributes.color.array].every(Number.isFinite))
  assert([...g.attributes.color.array].every((n) => n >= 0 && n <= 1))

  // Size and centre, for the body alone and with the star at every moment.
  const body = new T.Box3().setFromArray(p.slice(0, -stars) as unknown as number[])
  const extent = body.getSize(new T.Vector3())
  assert(body.getCenter(new T.Vector3()).length() < 1e-5, 'the body is centred')
  const still = p.slice(0, -stars)
  const v = new T.Vector3()
  for (let t = -2; t < 6; t += 0.05) {
    glint(t)
    const box = new T.Box3().setFromArray(p as unknown as number[])
    assert(box.max.x - box.min.x <= 1 && box.min.x >= -0.5 && box.max.x <= 0.5, `too wide at ${t}`)
    for (let n = 0; n < p.length; n += 3)
      assert(g.boundingSphere!.distanceToPoint(v.fromArray(p, n)) < 1e-4, 'culled while still visible')
  }
  assert.deepEqual(p.slice(0, -stars), still, 'only the star moves')

  // The clock loops, accepts a seek, and holds still for reduced motion.
  const at = (t: number, steady = false) => (glint(t, steady), p.slice(-stars))
  at(0.4).forEach((n, i) => assert(Math.abs(n - at(0.4 + 1.8 * 7)[i]) < 1e-5))
  assert(at(0.2).some((n, i) => Math.abs(n - at(0.6)[i]) > 0.01), 'the star must move')
  assert.deepEqual(at(0.3, true), at(1.1, true))
  const a = g.attributes.position as T.BufferAttribute
  assert.deepEqual(a.updateRanges, [{ start: p.length - stars, count: stars }], 'upload the star alone')

  // The star shows in Lite from the front and the back.
  const bare = new T.Mesh(g.clone(), mesh.material)
  bare.geometry.setIndex([...g.index!.array].slice(0, -16 * 3))
  glint(0, true)
  const glints = [0, Math.PI].map((yaw) => differ(shot(mesh, yaw), shot(bare, yaw)))
  assert(Math.min(...glints) > 40, `glint covers ${glints} px`)

  // A face wound the wrong way would leave a hole, or show the far wall.
  const both = new T.Mesh(bare.geometry, mesh.material.clone())
  both.material.side = T.DoubleSide
  let worst = 0
  for (let yaw = 0; yaw < 6.28; yaw += 0.26)
    for (const height of [-1.2, 0.1, 0.9, 2]) worst = Math.max(worst, differ(shot(bare, yaw, 2.6, height), shot(both, yaw, 2.6, height)))
  assert(worst < 20, `${worst} px differ when back faces draw`)

  // Bright from every side, against a night sky.
  let dim = 255
  for (let yaw = 0; yaw < 6.28; yaw += 0.26) {
    let sum = 0,
      n = 0
    for (const q of shot(bare, yaw))
      if (q !== sky) {
        sum += 0.2126 * (q & 255) + 0.7152 * ((q >> 8) & 255) + 0.0722 * ((q >> 16) & 255)
        n++
      }
    dim = Math.min(dim, sum / n)
  }
  assert(dim > 110, `mean brightness falls to ${dim}`)

  report[mesh.name] = {
    triangles,
    metres: extent.toArray().map((n) => +n.toFixed(2)).join(' x '),
    kilobytes: +((g.index!.array.byteLength + p.byteLength + g.attributes.color.array.byteLength) / 1024).toFixed(1),
    glintPixels: glints.join('/'),
    dimmestSide: Math.round(dim),
    windingPixels: worst,
  }
}

// What names each snack must face +Z, and survive at 20 m.
glint(0, true)
const [puff, kueh, gem] = kinds.map(treat)
const yolkWhite = (r: number, g: number, b: number) => r > 225 && g > 215 && b > 190
const bare = (m: T.Mesh) => {
  const g = m.geometry.clone()
  g.setIndex([...g.index!.array].slice(0, -16 * 3))
  return new T.Mesh(g, m.material)
}
assert(match(shot(bare(puff), 0), yolkWhite) > 100, 'the egg faces the front')
assert(match(shot(bare(puff), Math.PI), yolkWhite) < 10, 'the back is all crust')
const pink = (r: number, g: number, b: number) => r > 200 && g < 190 && b > g + 15,
  green = (r: number, g: number, b: number) => g > 130 && r < 110,
  golden = (r: number, g: number, b: number) => r > 190 && g > 105 && b < 130
const share = (m: T.Mesh, test: typeof pink) => {
  const s = shot(bare(m), 0.4, 20)
  return match(s, test) / match(s, () => true)
}
assert(share(puff, golden) > 0.6 && share(puff, pink) < 0.05)
assert(share(kueh, green) > 0.08 && share(kueh, pink) > 0.1 && share(kueh, golden) > 0.1)
assert(share(gem, pink) > 0.4 && share(gem, golden) > 0.15 && share(gem, green) === 0)

const start = performance.now()
for (let i = 0; i < 20000; i++) glint(i / 60)
console.table(report)
console.log(`glint: ${((performance.now() - start) / 20).toFixed(1)} µs a frame for all three`)
console.log('Race snacks: all checks passed')
