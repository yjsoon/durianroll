/** Run with node --import tsx tools/night-lap/check-paddock.ts */
import * as T from 'three'
import { at, finish, length } from '../../src/night-lap/course'
import { Paddock } from '../../src/night-lap/paddock'
import { floodlights, frame, pitBuilding } from '../../src/night-lap/paddock-side'

function assert(ok: unknown, message = 'Track fixture regression'): asserts ok {
  if (!ok) throw new Error(message)
}

const race = new Paddock()
const camera = new T.PerspectiveCamera(60, 16 / 9, 0.08, 3500)
const position = (s: number, x = 0, y = 0) => new T.Vector3().setFromMatrixPosition(frame(s, x, y))
const find = (name: string) => {
  const o = race.root.getObjectByName(name)
  assert(o, name)
  return o
}

function step(s: number, seconds = 1, steady = false, lite = false, red = 0, done = false) {
  camera.position.copy(position(s - 7.4, 0, 3.95))
  camera.lookAt(position(s + 6.2, 0, 1.13))
  race.update(camera, s, seconds, steady, lite, red, done)
  race.root.updateMatrixWorld()
}

const sizes = new Set<ArrayBufferLike>()
const cached = new Set<T.BufferGeometry>(), own = new Set<T.BufferGeometry>()
const instances = new Set<T.InstancedMesh>()
race.root.traverse(m => {
  if (!(m instanceof T.Mesh)) return
  const g = m.geometry as T.BufferGeometry
  const name = m.parent?.name ?? ''
  const shared = name.startsWith('grandstand') || name === 'Pit crew' || m.name.startsWith('lamp-posts')
  if (shared) cached.add(g)
  else own.add(g)
  if (m instanceof T.InstancedMesh) {
    instances.add(m)
    sizes.add(m.instanceMatrix.array.buffer)
    if (m.instanceColor) sizes.add(m.instanceColor.array.buffer)
  }
  if (g.index) {
    sizes.add(g.index.array.buffer)
    assert(g.index.count % 3 === 0)
    for (const k of g.index.array) assert(k < g.attributes.position.count)
  }
  for (const a of Object.values(g.attributes)) {
    assert(a.count === g.attributes.position.count)
    assert(a.array.every(Number.isFinite))
    sizes.add(a.array.buffer)
  }
})
const bytes = [...sizes].reduce((n, b) => n + b.byteLength, 0)
assert(bytes < 4.7e6)

// Gantry lights come in pairs, and FINISH overrides the start signal.
const grid = find('Singapore grid lights')
const lamps = find('Grid red lamps') as T.Mesh
const pictures = find('Grid LED board').children
for (const red of [0, 1, 2, 3, 4, 5, 0]) {
  step(-31, 1, false, false, red)
  assert(grid.visible && pictures[red ? 0 : 1].visible)
  assert(pictures.filter(p => p.visible).length === 1)
  assert(lamps.visible === (red > 0))
  assert(lamps.geometry.drawRange.count === red * lamps.geometry.userData.pair)
}
step(finish, 2, false, false, 4, true)
assert(grid.visible && pictures[2].visible && !lamps.visible)
const goal = find('Finish marker')
const marker = new T.Box3().setFromObject(goal).getCenter(new T.Vector3())
assert(marker.distanceTo(position(finish, -9.45, marker.y)) < 0.5)

// Closest point on linearised 25 cm pieces. Check the entire loop, not
// just the nearest known station (adjacent returns can be very close).
const road = Array.from({ length: Math.ceil(length * 4) }, (_, i) => at(i / 4))
const bins = new Map<string, number[]>()
for (let i = 0; i < road.length; i++) {
  const p = road[i], key = Math.floor(p.x / 10) + ',' + Math.floor(p.z / 10)
  if (!bins.has(key)) bins.set(key, [])
  bins.get(key)!.push(i)
}
function clearance(p: T.Vector3) {
  const x = Math.floor(p.x / 10), z = Math.floor(p.z / 10)
  let best = Infinity
  for (let u = x - 1; u <= x + 1; u++) for (let v = z - 1; v <= z + 1; v++) {
    const bin = bins.get(u + ',' + v)
    if (!bin) continue
    for (const i of bin) {
      const a = road[i], b = road[(i + 1) % road.length]
      const dx = b.x - a.x, dz = b.z - a.z
      const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz)))
      best = Math.min(best, (a.x + dx * t - p.x) ** 2 + (a.z + dz * t - p.z) ** 2)
    }
  }
  return Math.sqrt(best)
}
const v = new T.Vector3()
const sites = floodlights()
assert(sites.length >= 325 && sites.length <= 390)
for (const m of sites) {
  v.setFromMatrixPosition(m)
  assert(clearance(v) > 7.75, 'Mast crossing a wall')
  assert(v.distanceTo(position(7)) > 12)
}
let minimum = Infinity, halo = Infinity
for (const art of [find('Anderson Bridge night race'), grid, goal]) {
  art.traverse(m => {
    if (!(m instanceof T.Mesh)) return
    const points = m.geometry.attributes.position
    for (let i = 0; i < points.count; i++) {
      v.fromBufferAttribute(points, i).applyMatrix4(m.matrixWorld)
      if (v.y > 5.5) continue
      if (m.material.transparent) halo = Math.min(halo, clearance(v))
      else minimum = Math.min(minimum, clearance(v))
    }
  })
}
assert(minimum > 7.1, 'Gate in race lane: ' + minimum)
assert(halo > 7, 'Glow inside wall: ' + halo)

const workers = find('Pit crew')
const room = (m: T.Object3D) => m.children.filter(child => child instanceof T.InstancedMesh) as T.InstancedMesh[]
function pose(key: string) {
  const group = race.root.children.find(o => o.visible && o.name === key)
  assert(group, 'No ' + key)
  return room(group).map(i => i.instanceMatrix.array.slice(0, i.count * 16).join()).join('/')
}
for (const lite of [false, true]) {
  const fan = lite ? 'grandstand-far' : 'grandstand'
  step(-31, 1, false, lite)
  const fans = pose(fan), crew = pose('Pit crew')
  const local = new T.Matrix4().copy(pitBuilding).invert().multiply(workers.matrixWorld).elements
  assert(local[12] > 14 && local[12] < 14.13, 'Pit crew leaves work area')
  step(-31, 2.1, false, lite)
  assert(fans !== pose(fan) && crew !== pose('Pit crew'))
  step(-31, 1, false, lite)
  assert(fans === pose(fan) && crew === pose('Pit crew'))
  step(-31, 4, true, lite)
  const still = [pose(fan), pose('Pit crew')]
  step(-22, 6, true, lite)
  step(-31, 8, true, lite)
  assert(still[0] === pose(fan) && still[1] === pose('Pit crew'))
}

for (const lite of [false, true]) {
  let samples = 0, sum = 0, peak = 0, calls = 0
  const seen = new Set<string>()
  for (let s = -150; s < length - 150; s++) {
    step(s, 0.022 * s, false, lite, s < 0 ? 5 : 0)
    let triangles = 0, draws = 0
    race.root.traverseVisible(m => {
      seen.add(m.name)
      if (!(m instanceof T.Mesh)) return
      const g = m.geometry
      const count = m instanceof T.InstancedMesh ? m.count : 1
      if (m instanceof T.InstancedMesh) assert(count > 0 && count <= m.instanceMatrix.count)
      triangles += count * Math.min(g.index?.count ?? g.attributes.position.count, g.drawRange.count) / 3
      draws++
    })
    samples++
    sum += triangles
    peak = Math.max(peak, triangles)
    calls = Math.max(calls, draws)
  }
  assert(sum / samples < (lite ? 8500 : 18500) && peak < (lite ? 40000 : 96000))
  assert(calls <= (lite ? 39 : 56))
  for (const key of ['Pit crew', 'Finish marker', 'Anderson amber lines', 'Esplanade bridge deck', 'Singapore pit building',
    'lamp-posts glow', 'lamp-posts-far glow', 'Grid red lamps', 'flag', 'crowd']) assert(seen.has(key), key)
  console.log(lite ? 'Lite' : 'WebGL', { samples, mean: Math.round(sum / samples), peak, calls })
}

const drop = new Set<T.BufferGeometry | T.InstancedMesh>()
for (const g of cached) g.addEventListener('dispose', () => { throw new Error('Freed cached geometry') })
for (const g of own) g.addEventListener('dispose', () => drop.add(g))
for (const m of instances) m.addEventListener('dispose', () => drop.add(m))
race.dispose()
race.dispose()
assert(race.root.children.length === 0 && drop.size === own.size + instances.size)
console.log('Race fixtures', { bytes, masts: sites.length, clearance: minimum, halo, released: drop.size })
