import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import * as T from 'three'
import type { Post } from '../../../src/swarm/jalan-lamps'
import { patchedSource, root } from './patched'
import { survey } from './survey'

const { dir, load } = patchedSource()
execFileSync(process.execPath, [join(root, 'node_modules/typescript/bin/tsc'), '--noEmit', '-p', dir], { stdio: 'inherit' })
const s = await survey(load)
const { lamps, g, express } = s
const { ExpressView } = (await load('express-art.ts')) as typeof import('../../../src/express-art')
const { Sightline } = (await load('sightline.ts')) as typeof import('../../../src/sightline')
const { LiteRenderer } = (await load('lite.ts')) as typeof import('../../../src/lite')
const lit = s.posts.filter(lamps.chosen)

// 1. The committed skip list is what the current map gives.
assert.deepEqual(JSON.parse(readFileSync(join(root, 'src/swarm/jalan-lamps/skipped.json'), 'utf8')), s.skipped)
assert.equal(lit.length, s.posts.length - s.street - s.nearBay)
assert(lit.length > 300)
assert(!lamps.chosen({ road: express.roads[0], at: 36 }), 'expressways stay as they are')
console.log(lit.length, 'of', s.posts.length, 'central deck lamps lit;', s.street, 'beside lit street lamps left dark')

// 2. Every bulb is on a lens that the deck builder painted, and none is missed.
{
  const cream = new T.Color(0xffedbf)
  let worst = 0
  for (const deck of s.decks) {
    const lenses: T.Vector3[] = []
    deck.root.traverse((o) => {
      if (!(o instanceof T.Mesh) || !o.geometry.attributes.color) return
      const { color, position } = o.geometry.attributes
      const hits: number[] = []
      for (let i = 0; i < color.count; i++)
        if (Math.hypot(color.getX(i) - cream.r, color.getY(i) - cream.g, color.getZ(i) - cream.b) < 1e-4) hits.push(i)
      assert.equal(hits.length % 24, 0)
      for (let i = 0; i < hits.length; i += 24) {
        const box = new T.Box3()
        for (let j = 0; j < 24; j++) box.expandByPoint(new T.Vector3().fromBufferAttribute(position as T.BufferAttribute, hits[i + j]))
        lenses.push(box.getCenter(new T.Vector3()))
      }
    })
    const posts = (deck.root.userData.lamps ?? []) as Post[]
    assert.equal(posts.length, lenses.length, deck.road.name)
    posts.forEach((post, i) => {
      const f = lamps.fitting(post)
      worst = Math.max(worst, lenses[i].distanceTo(new T.Vector3(f.x, f.y, f.z)))
    })
  }
  assert(worst < 0.01, `bulb ${worst} m off its lens`)
  console.log('largest bulb to lens offset', (worst * 1000).toFixed(2), 'mm')
}

// 3. Every pool lies on the asphalt actually built, inside its own kerbs.
const near = (post: Post) => {
  const p = post.road.point(post.at)
  return s.decks.filter((d) => {
    if (d.road === post.road) return post.at > d.start - 10 && post.at < d.end + 10
    const q = d.road.point((d.start + d.end) / 2)
    return Math.hypot(p.x - q.x, p.z - q.z) < 90
  })
}
{
  const ray = new T.Raycaster(),
    down = new T.Vector3(0, -1, 0)
  let low = Infinity,
    high = -Infinity,
    covered = 0,
    points = 0
  for (const post of lit) {
    const geometry = lamps.fixedGeometry([lamps.fitting(post)])
    const { position, color } = geometry.attributes,
      index = geometry.index!
    const roots = near(post).map((d) => d.root)
    for (const r of roots) r.updateMatrixWorld()
    const [a, b, c] = [0, 1, 2].map(() => new T.Vector3())
    for (let i = 0; i < 36 * 3; i += 3) {
      const ids = [0, 1, 2].map((j) => index.getX(i + j))
      ;[a, b, c].forEach((v, j) => v.fromBufferAttribute(position as T.BufferAttribute, ids[j]))
      const n = b.clone().sub(a).cross(c.clone().sub(a))
      assert(n.y > 0.01, `${post.road.name} ${post.at}: the pool faces up`)
      assert(color.getW(ids[0]) > 0.1, 'Lite takes its alpha from the first corner')
      const p = a.add(b).add(c).divideScalar(3)
      ray.set(p.clone().setY(p.y + 3), down)
      ray.far = 6
      const hit = ray.intersectObjects(roots, true)[0]
      points++
      assert(hit, `${post.road.name} ${post.at}: nothing under the pool`)
      const gap = p.y - hit.point.y
      if (gap < 0.005) covered++
      else low = Math.min(low, gap)
      high = Math.max(high, gap)
    }
  }
  console.log(points, 'pool faces sit', (low * 1000).toFixed(0), 'to', (high * 1000).toFixed(0), 'mm over the deck;', covered, 'pass under something')
  assert(low > 0.02, `only ${low} m clear of the asphalt`)
  assert(high < 0.2, `pool floats ${high} m`)
  assert(covered / points < 0.01, `${covered} of ${points} hidden`)
}

// 4. The real deck layer: day, night, hiding, moving on and going back to day.
type Night = typeof g & { night: boolean }
const night = g as Night
const scene = new T.Scene()
scene.fog = new T.Fog(0x515988, 155, 1080)
const decks = new ExpressView(express, scene, g)
const camera = new T.PerspectiveCamera(62, 16 / 9, 0.04, 1250)
const stand = (road: Post['road'], at: number) => {
  const p = road.point(at),
    back = road.point(at - 9)
  Object.assign(g, { x: p.x, z: p.z, d: 2 })
  decks.update(g)
  camera.position.set(back.x, 3.5, back.z)
  camera.lookAt(p.x, 3, p.z)
  camera.updateMatrixWorld()
}
const drive = express.elevated.find((r) => r.name === 'Esplanade Drive' && r.to === 'North')!
const before = () => decks.root.children.length
{
  const meshes = (o: T.Object3D) => {
    let n = 0
    o.traverseVisible((m) => void (n += +(m instanceof T.Mesh)))
    return n
  }
  stand(drive, 90)
  const plain = before()
  const light = new lamps.JalanLamps(decks.root)
  night.night = false
  light.update(g, camera)
  assert.equal(meshes(light.root), 0, 'no draw by day')
  night.night = true
  light.update(g, camera)
  assert.equal(meshes(light.root), 2)
  const count = light.halos.count
  assert(count >= 9)
  const geometry = light.fixed.geometry
  light.update(g, camera)
  assert.equal(light.fixed.geometry, geometry, 'nothing is rebuilt while the decks stay the same')

  const shown = () => light.root.visible && light.halos.count
  g.d = 71
  assert(g.visual > 70)
  light.update(g, camera)
  assert.equal(shown(), false, 'too big to care about a street lamp')
  g.d = 2
  Object.assign(g, { cableRide: {} })
  light.update(g, camera)
  assert.equal(shown(), false, 'off on the cable car, like the street lamps')
  Object.assign(g, { cableRide: undefined })
  decks.root.visible = false
  light.update(g, camera)
  assert.equal(shown(), false, 'hidden with the decks')
  decks.root.visible = true
  // A deck hidden behind a tunnel takes its lamps with it.
  const patch = decks.root.children.find((o) => o.visible && (o.userData.lamps as Post[] | undefined)?.some(lamps.chosen))!
  const own = (patch.userData.lamps as Post[]).filter(lamps.chosen).length
  patch.visible = false
  light.update(g, camera)
  assert.equal(light.halos.count, count - own)
  patch.visible = true

  // The busiest view anywhere in the survey, and both batches cull behind the camera.
  let most = 0,
    triangles = 0
  for (const { road, at } of lit) {
    stand(road, at)
    light.update(g, camera)
    if (light.halos.count < most) continue
    most = light.halos.count
    triangles = light.fixed.geometry.index!.count / 3 + most * 12
  }
  stand(drive, 90)
  light.update(g, camera)
  const frustum = new T.Frustum()
  const sees = () => {
    camera.updateMatrixWorld()
    frustum.setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
    light.root.updateMatrixWorld()
    return [light.fixed, light.halos].filter((m) => frustum.intersectsObject(m)).length
  }
  assert.equal(sees(), 2)
  camera.position.set(g.x, 900, g.z)
  camera.lookAt(g.x, 2000, g.z + 1)
  assert.equal(sees(), 0, 'nothing drawn when the lamps are out of view')
  stand(drive, 90)
  const t = performance.now()
  for (let i = 0; i < 2000; i++) light.update(g, camera)
  const steady = (performance.now() - t) / 2000
  const live = decks.root.children.find((o) => o.visible && (o.userData.lamps as Post[] | undefined)?.some(lamps.chosen))!
  const t2 = performance.now()
  for (let i = 0; i < 50; i++) {
    const last = light.fixed.geometry
    live.visible = !live.visible
    light.update(g, camera)
    assert.notEqual(light.fixed.geometry, last)
  }
  const rebuild = (performance.now() - t2) / 50
  console.log(`2 draws, at most ${most} lamps and ${triangles} triangles; ${steady.toFixed(4)} ms a frame, ${rebuild.toFixed(2)} ms when decks change (Node)`)

  // Halos sit on their bulbs, full size from a distance and small up close.
  const matrix = new T.Matrix4(),
    spot = new T.Vector3(),
    size = new T.Vector3()
  const look = (metres: number) => {
    const f = lamps.fitting((live.userData.lamps as Post[]).filter(lamps.chosen)[0])
    camera.position.set(f.x + metres, f.y, f.z)
    light.update(g, camera)
    for (let i = 0; i < light.halos.count; i++) {
      light.halos.getMatrixAt(i, matrix)
      if (spot.setFromMatrixPosition(matrix).distanceTo(new T.Vector3(f.x, f.y, f.z)) < 0.01) return size.setFromMatrixScale(matrix).x
    }
    assert.fail('no halo on the bulb')
  }
  assert(Math.abs(look(40) - 1) < 1e-4 && Math.abs(look(6) - 0.25) < 1e-3)
  stand(drive, 90)

  const cut = new Sightline()
  cut.update(camera, new T.Vector3(g.x, 1, g.z), 2)
  light.update(g, camera, cut)
  for (const m of [light.fixed, light.halos]) {
    const material = m.material as T.MeshBasicMaterial
    assert(material.userData.durianEye && material.transparent && !material.depthWrite)
  }
  light.dispose()
  assert.equal(before(), plain, 'nothing left after the night')
}

// 5. LiteRenderer: warm light at night, exactly the old pixels by day.
{
  const canvas = () => ({
    style: {},
    getContext: () => ({ createImageData: (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }), putImageData() {} }),
  })
  Object.assign(globalThis, { document: { createElement: canvas }, innerWidth: 480, innerHeight: 270 })
  const lite = new LiteRenderer()
  lite.setSize(480, 270)
  scene.userData.night = true
  stand(drive, 90)
  const { level } = (await load('road-level.ts')) as typeof import('../../../src/road-level')
  const p = drive.point(90),
    q = drive.point(130)
  camera.position.set(p.x, level(drive, 90) + 3, p.z)
  camera.lookAt(q.x, level(drive, 130) + 2, q.z)
  const frame = () => {
    lite.render(scene, camera)
    return lite.buf.slice()
  }
  const plain = frame()
  const light = new lamps.JalanLamps(decks.root)
  night.night = false
  light.update(g, camera)
  assert(frame().every((v, i) => v === plain[i]), 'day is unchanged')
  night.night = true
  light.update(g, camera)
  const after = frame()
  let warm = 0
  after.forEach((v, i) => {
    if (v === plain[i]) return
    if ((v & 255) >= (plain[i] & 255) && (v & 255) > ((v >> 16) & 255)) warm++
  })
  assert(warm > 1500, `${warm} warm pixels`)
  console.log('LiteRenderer:', warm, 'pixels warmed at night, none by day')
}
