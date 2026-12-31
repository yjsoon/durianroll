import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import * as T from 'three'
import { play, type Frame } from '../../play-route/route'
import { cbd, cbdBase, cbdModel } from '../../../src/cbd'
import { letters, roofUv } from '../../../src/cbd-atlas'
import { inPoly } from '../../../src/geo'

const ids = [74441, 74451, 71489, 71484, 74495, 74500]
const out = process.env.FRAMES
if (out) mkdirSync(out, { recursive: true })
function record(name: string, times: number[]) {
  return {
    capture: ({ time }: Frame) => times.includes(time),
    png: ({ time }: Frame, image: Buffer) => {
      if (out) writeFileSync(`${out}/${name}-${time}.png`, image)
    },
  }
}

// Point at the UIC end of the podium rather than the residential doors.
// Hold boost into the wall, then back into Shenton Way with the pickup.
const bench = process.argv.includes('--bench')
const seen = new Set<T.BufferGeometry>()
const scenes: WeakRef<T.Scene>[] = []
for (let i = 0; i < (bench ? 20 : 3); i++) {
  const hz = bench ? 30 : ([20, 30, 60] as const)[i]
  const r = await play({
    start: { x: -757, z: 796, yaw: 2.13, d: 2, pitch: -0.13 }, hz, seconds: 9,
    enter: ({ view }) => { if (bench) scenes.push(new WeakRef(view.scene)) },
    controls: ({ time }) => ({ forward: time < 6 ? 1 : -1, boost: true }),
    ...record('shenton', hz === 30 && i < 2 ? [2, 4, 6, 8] : []),
  })
  assert(r.stalls.some(s => s.from < 5 && s.to >= 6))
  assert(r.trace.at(-1)!.x < -749 && r.pickups.length > 0)
  assert.equal(r.trace[0].elapsed, 0)
  for (const id of ids) for (const far of [false, true]) seen.add(cbdModel(id, far).geometry)
  assert.equal(seen.size, 12)
  if (i < 2 || i === 19) console.log(JSON.stringify({ cycle: i + 1, hz, load: r.loadMs, bytes: r.mapBytes,
    update: r.updateMs, view: r.viewMs, raster: r.captures, start: r.trace[0].scene, exit: r.trace.at(-1)!.scene }))
  // WeakRef keeps its target alive until this turn ends, even after await on a resolved promise.
  if (bench) await new Promise(resolve => setImmediate(resolve))
}
if (bench) {
  if (global.gc) {
    global.gc()
    console.log('Retained scenes after GC:', scenes.filter(s => s.deref()).length, '/', scenes.length)
  }
  process.exit(0)
}

// The next sequential sign slot used to show the cooling plant over the UIC shops.
const [left, bottom, right, top] = letters('uic')
const [x, y] = roofUv('service', 0.5, 0.5)
assert(x < left || x > right || y < top || y > bottom, 'UIC plaque overlaps the service roof')

// A real setback in both LODs, not just a strip of green paint. The low
// corner above the residences' garden should see sky through the recess.
for (const far of [false, true]) {
  const model = cbdModel(74495, far)
  const ray = new T.Raycaster(new T.Vector3(-16, 0, -30), new T.Vector3(0, 0, 1))
  ray.ray.origin.y = 90
  const slab = ray.intersectObject(model)[0].distance
  ray.ray.origin.y = 107
  assert(ray.intersectObject(model)[0].distance > slab + 1, 'L27 sky garden is recessed')
}

for (const hz of [20, 30, 60] as const) {
  let covered = 0
  const drive = await play({
    start: { x: -116, z: 611, yaw: 0.78, d: 1, pitch: -0.13 }, hz, seconds: 14,
    size: hz === 20 ? [360, 640] : [640, 360],
    controls: ({ time, game: g }) => {
      if (g.underLink === cbd.get(74495)!.arcade && inPoly(g.x, g.z, cbdBase(74495)!)) covered++
      return { forward: time < 9 ? 1 : -1, boost: true }
    },
    ...record(`drive-${hz}`, hz === 60 ? [] : [4, 6, 8, 12]),
  })
  assert(covered > 5 * hz && drive.trace[9].x > -100 && drive.trace.at(-1)!.x < -106)
  assert(!drive.pickups.some(p => p.name === cbd.get(74495)!.name))

  // Come west between the financial centre and the bay. Reverse diagonally
  // towards the river to pick up the two smaller offices on the way back.
  const attached = new Set<string>()
  const giant = await play({
    start: { x: 1000, z: 585, yaw: -Math.PI / 2, d: 880, pitch: -0.13 }, hz, seconds: 7,
    controls: ({ time, game, view }) => {
      for (const id of ids) {
        const name = cbd.get(id)!.name
        if (!game.taken.buildings[id]) continue
        if (view.stickers.some(s => s.name === name)) attached.add(name)
        const root = view.scene.getObjectByName('Downtown Core')!
        assert(!root.children.some(o => o.name === name && o.visible), `returned: ${name}`)
      }
      return { forward: time < 4 ? 1 : -1, side: time < 4 ? 0 : 0.23, boost: true }
    },
    ...record('return', hz === 30 ? [1, 2, 3, 4, 5, 6, 7] : []),
  })
  assert(giant.trace[4].x < -1200 && giant.trace.at(-1)!.x > 0)
  for (const id of ids) {
    const name = cbd.get(id)!.name
    const hits = giant.pickups.filter(p => p.name === name)
    assert.equal(hits.length, 1, name)
    assert(hits[0].d >= hits[0].span * 4 && attached.has(name), name)
  }
  console.log(hz, 'Hz: covered seconds', covered / hz, 'attached', attached.size)
}
