// Runs integrate.patch on a scratch copy of src, with the shipped port data.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { cpSync, mkdtempSync, readFileSync, rmSync, symlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { gunzipSync } from 'node:zlib'
import { createCanvas } from '@napi-rs/canvas'
import * as T from 'three'
import type { Game } from '../../../src/game'
import type { PortItem } from '../../../src/harbour'

const repo = resolve(import.meta.dirname, '../../..')
let base = repo
if (!readFileSync(join(repo, 'src/harbour-view.ts'), 'utf8').includes('swarm/quay-lights')) {
  base = mkdtempSync(join(tmpdir(), 'quay-lights-'))
  process.on('exit', () => rmSync(base, { recursive: true, force: true }))
  cpSync(join(repo, 'src'), join(base, 'src'), { recursive: true })
  cpSync(join(repo, 'package.json'), join(base, 'package.json'))
  symlinkSync(join(repo, 'node_modules'), join(base, 'node_modules'))
  execFileSync('git', ['apply', join(import.meta.dirname, 'integrate.patch')], { cwd: base })
}
const width = 844,
  height = 475
Object.assign(globalThis, {
  innerWidth: width,
  innerHeight: height,
  document: { createElement: () => Object.assign(createCanvas(8, 8), { style: {} }) },
})
const load = (name: string) => import(pathToFileURL(join(base, 'src', name + '.ts')).href)
const { Game: NewGame } = (await load('game')) as typeof import('../../../src/game')
const { Harbour, ship } = (await load('harbour')) as typeof import('../../../src/harbour')
const { HarbourView } = (await load('harbour-view')) as typeof import('../../../src/harbour-view')
const { LiteRenderer } = (await load('lite')) as typeof import('../../../src/lite')
const { portGeometry } = (await load('ships')) as typeof import('../../../src/ships')
const { Sightline } = (await load('sightline')) as typeof import('../../../src/sightline')
const { fittings } = (await load('swarm/quay-lights/fittings')) as typeof import('../../../src/swarm/quay-lights/fittings')
const { arc } = (await load('swarm/quay-lights/index')) as typeof import('../../../src/swarm/quay-lights')

const data = JSON.parse(gunzipSync(readFileSync(join(repo, 'public/map/harbour.bin'))).toString())
const g = new NewGame() as Game & { night?: boolean }
g.port = new Harbour(data)
Object.assign(g, { onDeck: false, d: 12, streetTime: 40 })
const ships = g.port.underway.map((a) => a.it)
const scene = new T.Scene()
scene.fog = new T.Fog(0x515988, 5000, 9000)
scene.add(new T.AmbientLight())
const view = new HarbourView(scene, g, data)
const cam = new T.PerspectiveCamera(62, width / height, 0.47, 11100)
const lights = () => view.root.getObjectByName('Ship lights') as T.Mesh<T.BufferGeometry, T.MeshBasicMaterial> | undefined
type Look = { distance?: number; bearing?: number; rise?: number; fog?: number }
function draw(it: PortItem, { distance = 2 * it.length, bearing = 60, rise = 20, fog = 9000 }: Look = {}) {
  g.port!.update(g.streetTime)
  const a = it.yaw - (bearing * Math.PI) / 180
  cam.position.set(it.x + distance * Math.cos(a), rise, it.z - distance * Math.sin(a))
  cam.lookAt(it.x, it.height / 2, it.z)
  cam.updateMatrixWorld()
  view.update(cam, fog, -0.4, () => 0)
  return lights()
}
/** Lit vertices whose nearest ship is `it`, with colour and alpha as 0–255. */
function near(it: PortItem) {
  const mesh = lights()
  if (!mesh?.visible) return []
  const { position: p, color: c } = mesh.geometry.attributes
  const out: { at: T.Vector3; rgba: number[] }[] = []
  for (let i = 0; i < mesh.geometry.drawRange.count; i++) {
    const at = new T.Vector3().fromBufferAttribute(p, i)
    let best = ships[0]
    for (const s of ships) if (Math.hypot(s.x - at.x, s.z - at.z) < Math.hypot(best.x - at.x, best.z - at.z)) best = s
    if (best === it) out.push({ at, rgba: [...c.array.slice(i * 4, i * 4 + 4)] })
  }
  return out
}
const red = ({ rgba: [r, g] }: { rgba: number[] }) => r > 200 && g < 60,
  green = ({ rgba: [r, g] }: { rgba: number[] }) => g > 200 && r < 60

// Off costs nothing: no mesh, buffer or draw is ever made.
const first = ships.find((s) => s.idx === 0)!
const children = view.root.children.length
draw(first)
draw(first, { distance: 500 })
assert(!lights(), 'nothing is built by day')
const day = view.root.children.length
g.night = true
assert(draw(first)!.visible)
assert.equal(view.root.children.length, day + 1, 'night adds one mesh')
assert(day >= children)
const material = lights()!.material
assert(!Array.isArray(material) && material.side === T.FrontSide, 'one mesh, one pass')
assert(material.isMeshBasicMaterial && material.vertexColors && !material.depthWrite && !material.map)

// Every fitting touches the model it belongs to, at both close detail levels.
const ray = new T.Raycaster(),
  solid = new T.MeshBasicMaterial({ side: T.DoubleSide })
let panes = 0
for (const idx of new Set(ships.map((s) => s.idx))) {
  const f = fittings(idx)!
  assert(f, `type ${idx} sails unlit`)
  for (const lod of [0, 1]) {
    const hull = new T.Mesh(portGeometry(idx, lod), solid)
    for (const r of f.rows)
      for (let i = 0; i < r.count; i++) {
        const u = r.mid + (i - (r.count - 1) / 2) * r.pitch
        const from = r.axis ? new T.Vector3(u, r.y, r.at) : new T.Vector3(r.at, r.y, u)
        ray.set(from, r.axis ? new T.Vector3(0, 0, -r.side) : new T.Vector3(-r.side, 0, 0))
        const hit = ray.intersectObject(hull)[0]
        assert(hit && hit.distance > 0.01 && hit.distance < 0.8, `type ${idx} lod ${lod} pane ${from.toArray()}: ${hit?.distance}`)
        panes++
      }
    const box = new T.Box3().setFromObject(hull).expandByScalar(1.5)
    for (const [, x, y, z] of f.lamps) assert(box.containsPoint(new T.Vector3(x, y, z)), `type ${idx} lamp floats`)
  }
}

// Port and starboard come from the course sailed, not the module's own frame.
for (const it of ships) {
  const t = g.streetTime
  g.port.update(t - 0.5)
  const [x, z] = [it.x, it.z]
  g.port.update(t + 0.5)
  const course = new T.Vector2(it.x - x, it.z - z).normalize()
  for (const [bearing, colour, other] of [[70, green, red], [-70, red, green]] as const) {
    draw(it, { bearing })
    const lit = near(it)
    assert(lit.some(colour) && !lit.some(other), `${it.id} shows the wrong sidelight at ${bearing}`)
    for (const v of lit.filter(colour)) {
      // Compass right of the course is (-dz, dx) with south at +Z.
      const side = -course.y * (v.at.x - it.x) + course.x * (v.at.z - it.z)
      assert(side * Math.sign(bearing) > 0, `${it.id} carries it on the wrong side`)
    }
  }
  draw(it, { bearing: 180 })
  assert(near(it).length && !near(it).some((v) => red(v) || green(v)), 'only the stern light shows from astern')
  draw(it, { bearing: 0 })
  assert(near(it).some(red) && near(it).some(green), 'both sidelights show dead ahead')
}
// Horizontal arcs: 225° ahead, 112.5° each side, 135° astern.
const rad = Math.PI / 180
for (const [kind, on, off] of [[0, [0, 112, -112], [117, -117, 180]], [1, [0, -60, -112], [5, 60, -117]], [2, [0, 60, 112], [-5, -60, 117]], [3, [117, -117, 180], [0, 112, -112]]] as const) {
  for (const a of on) assert(arc(kind, a * rad) > 0.99, `${kind} at ${a}`)
  for (const a of off) assert(arc(kind, a * rad) < 0.01, `${kind} at ${a}`)
}

// Lights stay on the drawn hull as it sails, turns and rocks in the swell.
let worst = 0
for (const it of ships)
  for (const t of [3, 260, 1911]) {
    g.streetTime = t
    // Side on and close enough that no glow is enlarged for distance.
    draw(it, { distance: Math.min(180, 1.5 * it.length), bearing: 90 })
    const lit = near(it)
    assert(lit.length, `${it.id} unlit at ${t}`)
    const c = Math.cos(it.yaw),
      s = Math.sin(it.yaw)
    for (const { at } of lit) {
      const dx = at.x - it.x,
        dz = at.z - it.z
      const along = Math.abs(c * dx - s * dz) - it.length / 2,
        across = Math.abs(s * dx + c * dz) - it.width / 2
      worst = Math.max(worst, along, across, at.y - it.height * 1.03)
      assert(at.y > 0, 'nothing dips under water')
    }
  }
assert(worst < 4.5, `a light strays ${worst.toFixed(1)} m from its hull`)

// Collection, island play, cable rides, tunnels and indoors.
g.streetTime = 40
draw(first)
assert(near(first).length)
const others = () => ships.filter((s) => s !== first).map((s) => near(s).length)
const before = others()
g.taken.add(first.id)
draw(first)
assert.equal(near(first).length, 0, 'a collected ship goes dark')
assert.deepEqual(others(), before, 'its neighbours do not')
g.taken.delete(first.id)
draw(first)
assert(near(first).length)
const shown = () => !!lights()?.visible && view.root.visible
for (const [name, on, off] of [
  ['sea', () => (g.sea = true), () => (g.sea = false)],
  ['night', () => (g.night = false), () => (g.night = true)],
  ['cable', () => (g.cableRide = { line: { id: 'sentosa' } } as Game['cableRide']), () => (g.cableRide = undefined)],
  ['won', () => (g.won = true), () => (g.won = false)],
] as const) {
  on()
  draw(first)
  assert(!shown(), name)
  off()
  draw(first)
  assert(shown(), name + ' again')
}
// Anchored ships keep their own look, and nothing writes to port or save data.
const anchored = [...g.port.byId.values()].find((s) => s.k === ship && !s.moving)!
const snapshot = JSON.stringify([ships, [...g.taken]])
draw(anchored, { distance: 200 })
for (let i = 0; i < (lights()!.visible ? lights()!.geometry.drawRange.count : 0); i++) {
  const p = lights()!.geometry.attributes.position
  assert(Math.hypot(p.getX(i) - anchored.x, p.getZ(i) - anchored.z) > anchored.r || ships.some((s) => Math.hypot(p.getX(i) - s.x, p.getZ(i) - s.z) < s.r + 10))
}
assert.equal(JSON.stringify([ships, [...g.taken]]), snapshot)

// No animation of its own, with or without reduced motion.
const picture = () => JSON.stringify(near(first))
draw(first)
const still = picture()
g.steady = true
draw(first)
assert.equal(picture(), still)
g.steady = false

// Smooth, one-way fade into the haze, gone before the hull is culled.
let last = Infinity
for (let d = 400; d <= 1080; d += 20) {
  draw(first, { distance: d, fog: 1080 })
  const peak = Math.max(0, ...near(first).map((v) => v.rgba[3]))
  assert(peak <= last && (last === Infinity || last - peak < 40), `fade jumps at ${d}`)
  last = peak
}
assert(last < 3)

// Real pixels in Lite: windows and lamps win over the hull that carries them.
const lite = new LiteRenderer()
lite.setPixelRatio(1)
lite.setSize(width, height)
lite.backdrop = 0xff885951
const frame = () => {
  lite.render(scene, cam)
  return lite.buf.slice()
}
for (const idx of new Set(ships.map((s) => s.idx)))
  for (const [bearing, scale] of [[60, 1.2], [-60, 4], [60, 14]]) {
    const it = ships.find((s) => s.idx === idx)!
    const mesh = draw(it, { bearing, distance: scale * it.length, rise: 12 + it.height / 2 })!
    const lit = frame()
    mesh.visible = false
    const dark = frame()
    let warm = 0,
      side = 0,
      amber = 0
    lit.forEach((v, i) => {
      if (v === dark[i]) return
      const [r, green, b] = [v & 255, (v >> 8) & 255, (v >> 16) & 255]
      if (r > 190 && green > 130 && b < 235) warm++
      if (r > 240 && green > 150 && b < 190) amber++
      if (bearing > 0 ? green > r + 40 : r > green + 90) side++
    })
    assert(warm > 2 && side > 0, `type ${idx} from ${scale} lengths: ${warm} warm, ${side} sidelight pixels`)
    if (scale < 2) assert(amber > 20, `type ${idx} windows: ${amber} pixels`)
  }

// WebGL has 24 depth bits and a near plane of a few centimetres when the roll is
// small. Panes stay at least two steps in front of the wall at any distance.
const near0 = cam.near
cam.near = 0.035
const tanker = ships.find((s) => s.idx === 2)!
for (const distance of [150, 500, 1000]) {
  draw(tanker, { distance, rise: 40 })
  const wall = new T.Mesh(portGeometry(2, 0), solid)
  for (const o of view.root.children)
    if (o instanceof T.InstancedMesh && o.visible && o.geometry.attributes.color)
      for (let i = 0; i < o.count; i++)
        if (o.instanceMatrix.array[i * 16 + 12] === Math.fround(tanker.x)) {
          wall.geometry = o.geometry
          o.getMatrixAt(i, wall.matrixWorld)
        }
  // Bridge and cabin quads, by their amber. Corners 0 and 2 meet at the centre.
  const lit = near(tanker).filter(({ rgba: [r, g, b] }) => r === 255 && g > 80 && b < 120 && g > b)
  let checked = 0
  for (let i = 0; i < lit.length; i += 6) {
    const sight = lit[i].at.clone().lerp(lit[i + 2].at, 0.5).sub(cam.position),
      reach = sight.length()
    ray.set(cam.position, sight.normalize())
    const hit = ray.intersectObject(wall)[0]
    if (!hit || hit.distance < reach) continue
    const steps = (1 / reach - 1 / hit.distance) * cam.near * 2 ** 24
    assert(steps > 2, `pane ${steps.toFixed(1)} depth steps off the wall at ${distance} m`)
    checked++
  }
  assert(checked >= 4, `${checked} panes face the lens at ${distance} m`)
}
cam.near = near0

// The GPU path cuts the same hole through lights and hull around the fruit.
const cut = new Sightline()
cut.update(cam, new T.Vector3(), 12)
view.update(cam, 9000, -0.4, () => 0, cut)
assert.equal(lights()!.material.userData.durianEye.w, 12)

// Budget. A camera high over the strait sees the most ships at once.
let most = 0
for (let t = 0; t < 4000; t += 97) {
  g.streetTime = t
  for (const it of [ships[1], ships[11], ships[20]]) most = Math.max(most, draw(it, { distance: 5200, rise: 2600, fog: 1e6 })!.geometry.drawRange.count / 3)
}
const { position, color } = lights()!.geometry.attributes
const kib = (position.array.byteLength + color.array.byteLength) / 1024
assert(most <= 6000 && kib <= 400, `${most} triangles, ${kib} KiB`)
let draws = 0
view.root.traverseVisible((o) => {
  if (o.name === 'Ship lights') draws++
})
assert.equal(draws, 1)
const time = (night: boolean) => {
  g.night = night
  const start = performance.now()
  for (let i = 0; i < 2000; i++) view.update(cam, 1e6, -0.4, () => 0)
  return (performance.now() - start) / 2000
}
time(true), time(false)
const runs = Array.from({ length: 5 }, () => time(true) - time(false)).sort((a, b) => a - b)
console.log(`Ship lights passed: ${ships.length} ships, ${panes} pane mounts, 1 draw, peak ${most} triangles, ${kib.toFixed(0)} KiB, widest stray ${worst.toFixed(1)} m, night CPU +${runs[2].toFixed(3)} ms a frame`)
