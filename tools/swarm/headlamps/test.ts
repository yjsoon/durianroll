import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { gunzipSync } from 'node:zlib'
import * as T from 'three'
import type { Game } from '../../../src/game'
import type { Item } from '../../../src/items'
import { patchedSource } from './patched'

type NightGame = Game & { night?: boolean }
const { load } = patchedSource()
const { Actors } = (await load('actors.ts')) as typeof import('../../../src/actors')
const { Game: World } = (await load('game.ts')) as typeof import('../../../src/game')
const { Traffic } = (await load('traffic.ts')) as typeof import('../../../src/traffic')
const { Sightline } = (await load('sightline.ts')) as typeof import('../../../src/sightline')
const { roadModel } = (await load('vehicles.ts')) as typeof import('../../../src/vehicles')
const { bus } = (await load('props.ts')) as typeof import('../../../src/props')
const { makeProp } = (await load('items.ts')) as typeof import('../../../src/items')
const { motor, pathFor } = (await load('motion.ts')) as typeof import('../../../src/motion')
const { LiteRenderer } = (await load('lite.ts')) as typeof import('../../../src/lite')
const { Headlamps } = (await load('swarm/headlamps/index.ts')) as typeof import('../../../src/swarm/headlamps')

const read = (name: string) => JSON.parse(gunzipSync(readFileSync(resolve(import.meta.dirname, `../../../public/map/${name}.bin`))).toString())
const eye = new T.Vector3()
const matrices = (mesh: T.InstancedMesh) =>
  Array.from({ length: mesh.count }, (_, i) => {
    const m = new T.Matrix4()
    mesh.getMatrixAt(i, m)
    return m
  })
const path = pathFor([
  { x: 0, z: 0 },
  { x: 400, z: 0 },
])
function world(items: Item[], night?: boolean) {
  const g = new World() as NightGame
  g.onDeck = false
  g.x = g.z = 0
  g.actors = items
  if (night !== undefined) g.night = night
  return g
}
function driver(id: string, k: number, x: number, z: number, more: Partial<Item> = {}) {
  const it = makeProp(id, k, x, z)
  it.motion = motor(path, 8, 50)
  it.motion.fade = 1
  it.motion.velocity = 8
  return Object.assign(it, more)
}
function drawn(g: NightGame, actors = new Actors()) {
  eye.set(g.x - 3, 1.5, g.z)
  actors.update(g, eye, 0)
  return actors
}

// 1. Every lamp sits just proud of the body it belongs to, near and far.
{
  const ray = new T.Raycaster()
  const bodies: [string, Partial<Item>, number, T.BufferGeometry[]][] = []
  for (const k of [16, 54, 55, 56, 57, 21]) bodies.push(['car ' + k, {}, k, [roadModel(k, 0), roadModel(k, 0, true)]])
  const { fleet } = (await load('swarm/taxi-ranks/cabs.ts')) as typeof import('../../../src/swarm/taxi-ranks/cabs')
  for (const trim of [0, 1, 2, 3, 10, 11, 12, 13, 14, 15, 16, 17, 18, 21])
    bodies.push([
      'cab ' + trim,
      { cabTrim: trim, s: trim < 10 ? 4.5 : fleet[(trim - 10) % 3].length },
      15,
      [roadModel(15, trim), roadModel(15, trim, true)],
    ])
  // Double-deck, diesel single-deck and battery single-deck.
  for (const [route, single, ev] of [['80', false, false], ['33', true, false], ['307', true, true]] as const)
    bodies.push(['bus ' + route, { route, dest: 'BEDOK' }, 19, [bus(route, 'BEDOK'), roadModel(19, 0, true, single, ev)]])
  for (const [name, more, k, shapes] of bodies) {
    const it = driver(name, k, 0, 0, more)
    it.motion!.offset = 100
    const lamps = new Headlamps(new T.Group())
    lamps.begin(world([], true))!.place(it, new T.Matrix4().makeScale(it.s, it.s, it.s))
    lamps.end()
    const signs = matrices(lamps.signs)
    assert.equal(signs.length, k === 15 || k === 19 ? 2 : 0, name)
    const spots: [string, T.Vector3, number][] = []
    for (const s of [-1, 1]) {
      spots.push(['head', new T.Vector3(0, 0.64, 0.6 * s).applyMatrix4(matrices(lamps.heads)[0]), 1])
      spots.push(['tail', new T.Vector3(0, 0.7, 0.6 * s).applyMatrix4(matrices(lamps.tails)[0]), -1])
    }
    signs.forEach((m, i) => spots.push(['sign', new T.Vector3().applyMatrix4(m), i ? -1 : 1]))
    for (const [far, geometry] of shapes.entries()) {
      const mesh = new T.Mesh(geometry, new T.MeshBasicMaterial({ side: T.DoubleSide, vertexColors: true }))
      mesh.scale.setScalar(it.s)
      mesh.updateMatrixWorld()
      for (const [part, p, way] of spots) {
        ray.set(p.clone().setX(p.x + way * 3), new T.Vector3(-way, 0, 0))
        const hit = ray.intersectObject(mesh)[0]
        assert(hit, `${name} ${far} ${part}: no bodywork behind it`)
        const gap = hit.distance - 3
        assert(gap > 0 && gap < 0.27, `${name} ${far} ${part}: ${gap.toFixed(3)} m off the body`)
        if (far || part === 'sign') continue
        // The painted lamp it covers really is a lamp: bright, or red behind.
        const color = geometry.attributes.color as T.BufferAttribute
        const offsets = [0, 0.05, -0.05, 0.1, -0.1]
        const found = offsets.some((y) =>
          offsets.some((z) => {
            ray.set(new T.Vector3(p.x + way * 3, p.y + y, p.z + z), new T.Vector3(-way, 0, 0))
            const face = ray.intersectObject(mesh)[0]?.face
            if (!face) return false
            const [r, g, b] = [color.getX(face.a), color.getY(face.a), color.getZ(face.a)]
            return way > 0 ? r > 0.8 && g > 0.75 : r > 0.25 && g < 0.2 && b < 0.2
          }),
        )
        assert(found, `${name} ${part}: not over the painted lamp`)
      }
    }
  }
  console.log(bodies.length, 'bodies: lamps, tails and signs fit near and far')
}

// 2. Shape budget, facing, and LiteRenderer's flat per-triangle colour.
{
  const lamps = new Headlamps(new T.Group())
  let triangles = 0,
    bytes = 0
  const a = new T.Vector3(),
    b = new T.Vector3(),
    c = new T.Vector3()
  for (const mesh of [lamps.heads, lamps.tails, lamps.signs]) {
    const { position: p, color } = mesh.geometry.attributes,
      index = mesh.geometry.index!
    triangles += index.count / 3
    bytes += index.array.byteLength + p.array.byteLength + color.array.byteLength
    for (let i = 0; i < index.count; i += 3) {
      const at = [0, 1, 2].map((j) => index.getX(i + j))
      a.fromBufferAttribute(p, at[0])
      b.fromBufferAttribute(p, at[1]).sub(a)
      c.fromBufferAttribute(p, at[2]).sub(a)
      b.cross(c)
      assert(b.x > 1e-7 || b.y > 1e-5, 'faces forward or up')
      assert(color.getW(at[0]) > 0, 'Lite would draw nothing')
      assert(color.getW(at[0]) >= Math.max(color.getW(at[1]), color.getW(at[2])), 'starts at the bright edge')
    }
    assert.equal(mesh.castShadow, false)
    const material = mesh.material as T.MeshBasicMaterial
    assert(material.isMeshBasicMaterial && material.vertexColors && !material.depthWrite && material.side === T.FrontSide)
  }
  assert(triangles <= 300 && bytes <= 16 * 1024, `${triangles} triangles, ${bytes} bytes`)
  console.log(triangles, 'triangles in all three shapes,', bytes, 'bytes')
}

// 3. Which vehicles are lit. Everything else in the actor list stays dark.
const count = (a: InstanceType<typeof Actors>) => {
  const l = a.headlamps!
  return [l.heads.count, l.tails.count, l.signs.count]
}
{
  const highway = driver('x', 16, 12, 4)
  highway.motion!.highway = { route: { span: () => ({ grade: 1 }) }, at: 0, y: 0, angle: 0 } as never
  const gone = driver('gone', 16, 12, -4)
  const ghost = driver('ghost', 16, 20, -4)
  ghost.motion!.fade = 0
  const bike = driver('bike', 13, 9, 2)
  const g = world([driver('a', 16, 10, 0), driver('b', 15, 18, 0), driver('c', 19, 34, 0, { route: '80', dest: 'SENGKANG' }), driver('d', 21, 50, 0), highway, gone, ghost, bike], true)
  g.taken.add(gone.id)
  assert.deepEqual(count(drawn(g)), [4, 4, 4], 'car, cab, bus and van only')

  const cab = driver('rank', 15, 10, 0, { cabTrim: 10 })
  const at = (offset: number, velocity: number) => {
    Object.assign(cab.motion!, { offset, velocity })
    return count(drawn(world([cab], true)))[0]
  }
  assert.equal(at(-6.6, 0), 0, 'parked in its berth')
  assert.equal(at(0, 0), 0, 'parked at the head of the rank')
  assert.equal(at(-6.6, 3), 1, 'pulling forward')
  assert.equal(at(20, 0), 1, 'held in traffic after leaving')
  const waiting = driver('red light', 54, 10, 0)
  waiting.motion!.velocity = 0
  assert.equal(count(drawn(world([waiting], true)))[0], 1, 'queueing traffic keeps its lamps')
}

// 4. Fading, distance and a collection part way through a night.
{
  const it = driver('fade', 15, 10, 0)
  const g = world([it], true),
    actors = drawn(g)
  const lamps = actors.headlamps!
  let last = 2
  for (const fade of [1, 0.8, 0.6, 0.48, 0.3, 0.05]) {
    it.motion!.fade = fade
    drawn(g, actors)
    const v = lamps.heads.instanceColor!.getX(0)
    assert(Math.abs(v - fade) < 1e-6 && v < last)
    last = v
    // LiteRenderer drops a body below 0.47. No sign may hang on alone.
    if (fade < 0.47) assert.equal(lamps.signs.count, 0)
    else assert.equal(lamps.signs.count, 2)
  }
  it.motion!.fade = 1
  it.x = 145
  drawn(g, actors)
  assert(Math.abs(lamps.heads.instanceColor!.getX(0) - 0.5) < 1e-6, 'eases in before the draw distance')
  it.x = 10
  g.taken.add(it.id)
  drawn(g, actors)
  assert.deepEqual(count(actors), [0, 0, 0])
  assert(!lamps.heads.visible && !lamps.tails.visible && !lamps.signs.visible, 'no empty draws')
}

// 5. The wider cull at night covers the whole pool, for every body length.
{
  const { reach } = (await load('swarm/headlamps/index.ts')) as typeof import('../../../src/swarm/headlamps')
  for (const [k, more] of [[16, {}], [57, {}], [21, {}], [19, { route: '80', dest: 'SENGKANG' }]] as const) {
    const it = driver('reach', k, 0, 0, more)
    const lamps = new Headlamps(new T.Group())
    lamps.begin(world([], true))!.place(it, new T.Matrix4().makeScale(it.s, it.s, it.s))
    const p = new T.Vector3(),
      m = matrices(lamps.heads)[0],
      shape = lamps.heads.geometry.attributes.position as T.BufferAttribute
    let furthest = 0
    for (let i = 0; i < shape.count; i++) furthest = Math.max(furthest, p.fromBufferAttribute(shape, i).applyMatrix4(m).length())
    assert(furthest < 0.83 * it.s + 0.8 + reach, `${k}: pool ends ${furthest} m out`)
  }
}

// 6. Real streets. Day matches the untouched source exactly, night moves no
// body, and the lamps follow the bodies through a minute of traffic.
{
  const { Actors: Original } = await import('../../../src/actors')
  const integrated = readFileSync(resolve(import.meta.dirname, '../../../src/actors.ts'), 'utf8').includes('swarm/headlamps')
  const network = read('life'),
    turns = read('turns')
  const lens = new T.PerspectiveCamera(62, 16 / 9, 0.04, 1250)
  let busiest = [0, 0, 0],
    frames = 0
  for (const [x, z] of [[-687, 704], [-1786, -1781], [20, 20]]) {
    const g = new World() as NightGame
    g.traffic = new Traffic(network, turns)
    g.onDeck = false
    g.x = x
    g.z = z
    g.refresh([])
    const day = new Original(),
      patched = new Actors()
    const pose = (a: { groups: Map<string, T.InstancedMesh> }, cars = false) =>
      [...a.groups]
        .filter(([key, m]) => m.count && (!cars || (m.material as T.Material).userData.coverage))
        .map(([key, m]) => [key, m.count, [...m.instanceMatrix.array.slice(0, m.count * 16)], [...(m.instanceColor?.array.slice(0, m.count * 3) ?? [])]])
    const state = () => JSON.stringify(g.actors.map((it) => [it.id, it.x, it.z, it.yaw, it.k, it.s, it.motion!.fade, it.motion!.velocity]))
    for (let i = 0; i < 60; i++) {
      for (let j = 0; j < 20; j++) {
        g.streetTime += 1 / 20
        g.moveActors(1 / 20)
      }
      lens.position.set(g.x - 4 * Math.sin(i / 9), 1.7, g.z + 4 * Math.cos(i / 9))
      lens.lookAt(g.x, 0.6, g.z)
      lens.updateMatrixWorld()
      const before = state()
      g.night = false
      day.update(g, lens.position, 0, lens)
      patched.update(g, lens.position, 0, lens)
      if (!i) {
        assert.equal(patched.headlamps, undefined, 'nothing exists by day')
        if (!integrated) assert.equal(patched.root.children.length, day.root.children.length)
      } else assert.equal(patched.headlamps!.root.visible, false, 'hidden again by day')
      assert.deepEqual(pose(patched), pose(day), 'day is unchanged')
      g.night = true
      patched.update(g, lens.position, 0)
      const night = pose(patched, true)
      day.update(g, lens.position, 0)
      assert.deepEqual(night, pose(day, true), 'night moves no body')
      const n = count(patched)
      const cars = night.reduce((s, [, c]) => s + (c as number), 0)
      const lit = patched.headlamps!
      assert(n[0] === n[1] && n[0] <= cars)
      assert(lit.root.children.filter((o) => o.visible).length <= 3)
      // Heads and tails stay a body length apart, on some drawn body's axis.
      const bodies = [...patched.groups.values()].filter((m) => (m.material as T.Material).userData.coverage).flatMap(matrices)
      const tails = matrices(lit.tails)
      matrices(lit.heads).forEach((m, k) => {
        const p = new T.Vector3().setFromMatrixPosition(m).add(new T.Vector3().setFromMatrixPosition(tails[k])).multiplyScalar(0.5)
        assert(bodies.some((b) => Math.hypot(b.elements[12] - p.x, b.elements[14] - p.z) < 0.08), 'on a body')
      })
      busiest = busiest.map((v, k) => Math.max(v, n[k]))
      assert.equal(state(), before, 'drawing changes no simulation or save state')
      frames++
    }
  }
  assert(busiest[0] > 8 && busiest[2] > 2, `too quiet to prove much: ${busiest}`)
  console.log(frames, 'street frames, busiest', busiest.join('/'), 'heads/tails/signs in 3 draws')
}

// 7. LiteRenderer: day pixels are identical, night gets warm and red light,
// and the fruit's sightline cuts the lamps with the body.
{
  const canvas = () => ({
    style: {},
    getContext: () => ({ createImageData: (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }), putImageData() {} }),
  })
  Object.assign(globalThis, { document: { createElement: canvas }, innerWidth: 480, innerHeight: 270 })
  const lite = new LiteRenderer()
  lite.setSize(480, 270)
  lite.backdrop = 0xff100c08
  const camera = new T.PerspectiveCamera(50, 16 / 9, 0.1, 500)
  const items = [driver('near', 16, 6, -2), driver('away', 54, 16, 2)]
  items[0].yaw = Math.PI
  const frame = (night: boolean | undefined, focus = false) => {
    const actors = new Actors()
    const scene = new T.Scene()
    scene.fog = new T.Fog(0x515988, 155, 1080)
    scene.add(actors.root)
    camera.position.set(-4, 1.8, 0)
    camera.lookAt(12, 0.4, 0)
    if (focus) {
      actors.sightline = new Sightline()
      actors.sightline.update(camera, new T.Vector3(12, 0.7, -3), 4)
    }
    const g = world(items)
    if (night !== undefined) g.night = night
    actors.update(g, camera.position, 0)
    lite.render(scene, camera)
    if (focus) {
      for (const o of actors.headlamps!.root.children) {
        const m = (o as T.Mesh).material as T.Material
        assert(m.userData.durianEye && m.transparent && !m.depthWrite, 'cut material keeps its blending')
      }
    }
    return lite.buf.slice()
  }
  const same = (a: Uint32Array, b: Uint32Array) => a.every((v, i) => v === b[i])
  const plain = frame(undefined)
  assert(same(frame(false), plain), 'flag off draws the same pixels')
  const lit = frame(true)
  let warm = 0,
    red = 0
  for (let i = 0; i < lit.length; i++) {
    if (lit[i] === plain[i]) continue
    const r = lit[i] & 255,
      gr = (lit[i] >> 8) & 255,
      b = (lit[i] >> 16) & 255
    if (r > b && gr > b && r > gr * 0.95) warm++
    if (r > gr * 1.3 && r > b * 1.3) red++
  }
  assert(warm > 400 && red > 20, `${warm} warm and ${red} red pixels`)
  assert(!same(frame(true, true), lit), 'the sightline opens the lamps too')
  // Lite skips a body below 0.47 opacity. Its lamps must go with it.
  for (const it of items) it.motion!.fade = 0.4
  assert(same(frame(true), frame(false)), 'no lamps left behind by a faded body')
  console.log('LiteRenderer:', warm, 'warm and', red, 'red pixels changed at night, none by day')
}

// 8. The shader hooks still find their anchors in this Three release.
{
  const lamps = new Headlamps(new T.Group())
  for (const [mesh, tinted] of [[lamps.heads, false], [lamps.signs, true]] as const) {
    const { vertexShader, fragmentShader } = T.ShaderLib.basic
    const shader = { vertexShader, fragmentShader, uniforms: {} }
    ;(mesh.material as T.Material).onBeforeCompile(shader as never, undefined as never)
    assert(shader.vertexShader.includes('lampFade=vec2(1.,-mvPosition.z)'))
    assert.equal(shader.vertexShader.includes('lampFade.x=instanceColor.r'), !tinted)
    assert(shader.fragmentShader.includes('diffuseColor.a*=lampFade.x'))
    for (const anchor of ['#include <project_vertex>', '#include <clipping_planes_fragment>'])
      assert((shader.vertexShader + shader.fragmentShader).includes(anchor), 'left for Sightline')
  }
}
console.log('headlamps: ok')
