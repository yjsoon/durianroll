import assert from 'node:assert/strict'
import { createCanvas } from '@napi-rs/canvas'
import * as T from 'three'
import { racer, racerNames, racerSize } from '../../../src/swarm/grid-racers'

// Phone budget, in triangles per car.
const budget = { near: 8000, far: 1400 }
const size = 260
Object.assign(globalThis, {
  innerWidth: size,
  innerHeight: size,
  devicePixelRatio: 1,
  document: { createElement: () => Object.assign(createCanvas(8, 8), { style: {} }) },
})
const { LiteRenderer } = await import('../../../src/lite')
const lite = new LiteRenderer()
lite.setSize(size, size)
lite.backdrop = 0xffff00ff

const meshes = (g: T.Group) => g.children as T.Mesh<T.BufferGeometry, T.Material>[]
const tris = (g: T.BufferGeometry) => g.index!.count / 3
// `turn` 0 looks from straight behind, and a quarter turn from the right.
function shot(car: T.Object3D, turn: number, lift: number) {
  const scene = new T.Scene()
  scene.fog = new T.Fog(0xffffff, 900, 1000)
  scene.add(car)
  const camera = new T.PerspectiveCamera(30, 1, 0.1, 100)
  const flat = 11.5 * Math.cos(lift)
  camera.position.set(flat * Math.sin(turn), 0.5 + 11.5 * Math.sin(lift), flat * Math.cos(turn))
  camera.lookAt(0, 0.5, 0)
  lite.render(scene, camera)
  return lite.buf.slice()
}
const drawn = (p: number) => p !== lite.backdrop
const count = (a: Uint32Array, f: (p: number, i: number) => boolean) => a.reduce((n, p, i) => n + +f(p, i), 0)
const rgb = (p: number) => [p & 255, (p >> 8) & 255, (p >> 16) & 255]
const angles = [0, 0.5, 1.57, 2.6, 3.14, 4, 4.71, 5.8].flatMap((a) => [0.05, 0.35, 1.1].map((b) => [a, b]))

assert.equal(racerNames.length, 5)
const tail: number[][] = []
for (let id = 0; id < racerNames.length; id++) {
  const near = racer(id),
    far = racer(id, true)
  assert(meshes(near).length <= 3 && meshes(far).length === 1, 'draws')
  for (const [group, isFar] of [
    [near, false],
    [far, true],
  ] as const) {
    group.traverse((o) => assert(o instanceof T.Group || o instanceof T.Mesh, 'only plain meshes'))
    // A second car reuses every buffer and material but moves on its own.
    const twin = racer(id, isFar)
    assert.notEqual(twin, group)
    meshes(group).forEach((m, i) => {
      assert.equal(meshes(twin)[i].geometry, m.geometry)
      assert.equal(meshes(twin)[i].material, m.material)
      assert(!Array.isArray(m.material), 'one draw per mesh')
      for (const a of Object.values(m.geometry.attributes)) assert(a.array.every(Number.isFinite))
    })
    const box = new T.Box3().setFromObject(group)
    assert(Math.abs(box.max.x - box.min.x - racerSize.width) < 0.012, `width ${box.max.x - box.min.x}`)
    assert(Math.abs(box.max.z - box.min.z - racerSize.length) < 0.012, `length ${box.max.z - box.min.z}`)
    assert(box.min.y > -0.001 && box.min.y < 0.004, `road contact ${box.min.y}`)
    assert(box.max.y < racerSize.height + 0.005, `height ${box.max.y}`)
    // Low nose towards -z, tall wing behind.
    const p = meshes(group)[0].geometry.attributes.position
    let nose = 0,
      wing = 0
    for (let i = 0; i < p.count; i++) {
      if (p.getZ(i) < -2.4) nose = Math.max(nose, p.getY(i))
      if (p.getZ(i) > 2.4) wing = Math.max(wing, p.getY(i))
    }
    assert(nose < 0.45 && wing > 0.95, 'faces -z')
  }
  const total = meshes(near).reduce((n, m) => n + tris(m.geometry), 0)
  assert(total <= budget.near && tris(meshes(far)[0].geometry) <= budget.far, `budget ${total}`)

  let least = 1
  for (const [turn, lift] of angles) {
    const a = shot(near, turn, lift),
      b = shot(far, turn, lift)
    // Compare solid outlines, without the haze round the lamps.
    const body = new T.Group().add(new T.Mesh(meshes(near)[0].geometry, meshes(near)[0].material))
    const solid = shot(body, turn, lift)
    least = Math.min(
      least,
      count(solid, (p, i) => drawn(p) && drawn(b[i])) / count(solid, (p, i) => drawn(p) || drawn(b[i])),
    )
    assert(count(a, drawn) >= count(solid, drawn))
    // LiteRenderer skips the backs of closed solids. That must never open a hole.
    for (const g of [body, far]) {
      const geometry = meshes(g)[0].geometry
      const culled = shot(g, turn, lift)
      geometry.userData.closed = false
      const whole = shot(g, turn, lift)
      geometry.userData.closed = true
      const lost = count(whole, (p, i) => p !== culled[i]) / count(whole, drawn)
      assert(lost < 0.02, `${racerNames[id]} loses ${(lost * 100).toFixed(1)}% at ${turn}, ${lift}`)
    }
  }
  assert(least > 0.88, `${racerNames[id]} changes outline with distance: ${least}`)

  // Rain light and wing strips from straight behind, and none from the front.
  const bare = new T.Group().add(new T.Mesh(meshes(near)[0].geometry, meshes(near)[0].material))
  const lights = new T.Group().add(new T.Mesh(meshes(near)[1].geometry, meshes(near)[1].material))
  const lit = shot(near, 0, 0.1),
    alone = shot(lights, 0, 0.1)
  lite.backdrop = 0xff000000
  const black = shot(lights, 0, 0.1)
  lite.backdrop = 0xffff00ff
  // Solid lamp pixels ignore the backdrop. Haze and empty road do not.
  const solid = (i: number) => alone[i] === black[i]
  const cores = count(alone, (_, i) => solid(i)),
    seen = count(lit, (p, i) => solid(i) && p === alone[i]) / cores
  assert(cores > 25 && seen > 0.95, `${racerNames[id]} shows ${seen} of ${cores} lamp pixels`)
  const ahead = shot(near, Math.PI, 0.1),
    dark = shot(bare, Math.PI, 0.1)
  assert(
    ahead.every((p, i) => p === dark[i]),
    'no lamps ahead',
  )
  const red = count(shot(far, 0, 0.1), (p) => {
    const [r, g, b] = rgb(p)
    return drawn(p) && r === 255 && g < 110 && b < 110
  })
  assert(red > 25, `${racerNames[id]} far rear lamps ${red}`)

  const chase = shot(near, 0.35, 0.3)
  // Coarse colour histogram of the paint, which is what tells cars apart.
  const hist = new Array(64).fill(0)
  for (const p of chase)
    if (drawn(p)) {
      const [r, g, b] = rgb(p)
      if (Math.max(r, g, b) > 110) hist[(r >> 6) * 16 + (g >> 6) * 4 + (b >> 6)]++
    }
  const sum = hist.reduce((a, b) => a + b, 0)
  assert(sum > count(chase, drawn) * 0.3, 'bright enough at night')
  tail.push(hist.map((v) => v / sum))
  console.log(
    racerNames[id].padEnd(16),
    `near ${total} triangles, ${meshes(near).length} draws; far ${tris(meshes(far)[0].geometry)}, 1 draw; outline match ${least.toFixed(3)}`,
  )
}
for (let a = 0; a < racerNames.length; a++)
  for (let b = a + 1; b < racerNames.length; b++) {
    const shared = tail[a].reduce((n, v, i) => n + Math.min(v, tail[b][i]), 0)
    assert(shared < 0.55, `${racerNames[a]} and ${racerNames[b]} look alike from behind: ${shared}`)
    console.log(
      `${racerNames[a]} / ${racerNames[b]}: ${(shared * 100).toFixed(0)}% shared paint from the chase view`,
    )
  }
for (const bad of [-1, racerNames.length, 1.5, NaN])
  assert.equal(meshes(racer(bad))[0].geometry, meshes(racer(0))[0].geometry)
console.log('grid racers passed')
