// Run from the checkout root. --bench also runs unchanged on the base.
import assert from 'node:assert/strict'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import * as T from 'three'
import { Housing } from '../../../src/housing'
import { aisle, heading, hallLocal } from '../../../src/market'
import { LiteRenderer } from '../../../src/lite'
import { isSite, isFind } from '../../../src/districts'
import { finishTiles } from '../../../tiles-test'
import { play, type Frame } from '../../play-route/route'

const homes = new Housing(JSON.parse(gunzipSync(readFileSync('public/map/housing.bin')).toString()))
const output = process.argv.find((a) => a.startsWith('--out='))?.slice(6)
if (output) mkdirSync(output, { recursive: true })
function arrival(code: string) {
  const h = homes.byPostal.get(code)!
  return { x: h[8], z: h[9], yaw: -h[10], d: 0.85, pitch: -0.14 }
}
function photos(name: string, times: number[]) {
  return {
    capture: ({ frame, dt }: Frame) =>
      !!output && times.some((t) => Math.max(1, Math.round(t / dt)) === frame),
    png: ({ frame }: Frame, data: Buffer) => writeFileSync(`${output}/${name}-${frame}.png`, data),
  }
}
if (process.argv.includes('--bench')) {
  for (let cycle = 0; cycle < 2; cycle++) {
    const r = await play({
      start: arrival('521619'),
      hz: 30,
      seconds: 12,
      controls: () => ({ forward: 1, boost: true }),
      capture: ({ frame }) => frame === 1 || frame % 15 === 0,
    })
    const { loadMs, mapBytes, updateMs, viewMs, rasterMs, captures, trace } = r
    console.log(
      JSON.stringify({
        loadMs,
        mapBytes,
        updateMs,
        viewMs,
        rasterMs,
        captures,
        start: trace[0],
        end: trace.at(-1),
      }),
    )
  }
  process.exit(0)
}

// Inspect both faces at a common lens and distance without neighbouring blocks
// hiding the rear elevation. Only the inspection camera moves, never the player.
function elevations(group: T.Group, code: string, angle: number, height: number) {
  if (!output) return
  const scene = new T.Scene(),
    renderer = new LiteRenderer()
  scene.fog = new T.Fog(0xbfeeff, 300, 450)
  scene.add(group.clone())
  renderer.setSize(900, 520)
  const camera = new T.PerspectiveCamera(34, 900 / 520, 0.1, 500)
  const { x, z } = group.position
  for (const [label, sign] of [
    ['front', 1],
    ['back', -1],
    ['roof', 1],
    ['five', 1],
  ] as const) {
    const above = label === 'roof'
    const close = label === 'five'
    const flat = homes.byPostal.get(code)!
    const cx = close ? flat[6] : x
    const cz = close ? flat[7] : z
    const distance = close ? 17 : above ? 81 : 114
    camera.position.set(
      cx + sign * Math.sin(angle) * distance,
      above ? 136 : 14,
      cz + sign * Math.cos(angle) * distance,
    )
    camera.lookAt(cx, close ? 14 : height * 0.5, cz)
    renderer.render(scene, camera)
    writeFileSync(
      `${output}/${code}-${label}.png`,
      Buffer.from(renderer.domElement.toDataURL().split(',')[1], 'base64'),
    )
  }
}

for (const [code, number, year, floors, span, depth] of [
  ['521619', '619A', 2021, 16, 59, 19.8],
  ['522619', '619B', 2021, 12, 54, 18.2],
  ['521620', '620A', 2021, 16, 59, 19.8],
  ['522620', '620B', 2021, 12, 54, 18.2],
  ['460090', '90', 1977, 14, 95, 11.8],
  ['460091', '91', 1977, 14, 83, 10.8],
  ['160079', '79', 1937, 5, 51, 0],
  ['160080', '80', 1937, 5, 51, 0],
] as const) {
  const flat = homes.byPostal.get(code)!
  const [id, , , , , , x, z, , , a] = flat
  assert.deepEqual(homes.matches(`Blk ${number} ${flat[2]}`), [flat])
  assert.deepEqual([flat[1], flat[5], flat[4], flat[11] ?? 0], [number, year, floors, depth])
  const progress = (px: number, pz: number) => (x - px) * Math.sin(a) + (z - pz) * Math.cos(a)
  let entered = false
  const run = await play({
    start: arrival(code),
    hz: 30,
    seconds: depth ? 18 : 11,
    ...photos(code, [0, 4, 6.2, 7, 10]),
    controls(ctx) {
      const { game, map, frame, time } = ctx
      if (!frame) {
        const block = game.building(id)
        assert.equal(block.s, span)
        assert.equal(block.name, 'Blk ' + number)
        assert(!isSite(block) && !isFind(block) && !game.eligible(block))
        const group = map.details.get(id)!
        assert.equal(group.children.length, 2)
        const plate = group.children[1] as T.Mesh
        assert.equal(plate.name, `Blk ${number} ${flat[2]}`)
        if (depth) {
          const n = plate.geometry.attributes.normal
          assert(
            n.getX(4) * Math.sin(a) + n.getZ(4) * Math.cos(a) < -0.99,
            'courtyard number must face the return approach: ' + code,
          )
          assert.equal(game.deck(id)!.distance, depth)
          if (code === '521619') {
            // Decoration has no collision bodies. Check the rendered court itself
            // for a continuous canopy and unobstructed lanes from both mouths.
            const next = homes.byPostal.get('521620')!
            const start = z + depth + 0.5, end = next[7] - next[11]! - 0.5
            const link = x - 6
            for (let p = start; p < end; p += 2) {
              const up = new T.Raycaster(new T.Vector3(link, 0.1, p), new T.Vector3(0, 1, 0))
              const roof = up.intersectObject(group)[0]
              assert(roof && roof.point.y > 2.5 && roof.point.y < 3.5, 'covered link with headroom')
            }
            for (const lane of [x, next[6], link])
              for (const offset of [-1.25, 0, 1.25])
                for (const height of [0.35, 1.2, 2.5]) {
                  const eye = new T.Vector3(lane + offset, height, start)
                  const ray = new T.Raycaster(eye, new T.Vector3(0, 0, 1), 0, end - start)
                  assert.equal(ray.intersectObject(group).length, 0, `blocked courtyard at ${eye.toArray()}`)
                }
          }
          // Sight the entire text and arrow, not just the centre of the sign.
          for (const k of [0, 4]) {
            const vertex = (i: number) =>
              new T.Vector3()
                .fromBufferAttribute(plate.geometry.attributes.position, k + i)
                .applyMatrix4(plate.matrixWorld)
            const eye = vertex(0)
              .lerp(vertex(3), 0.5)
              .addScaledVector(new T.Vector3().fromBufferAttribute(n, k), 10)
            eye.y = 1.2
            for (const v of [0.12, 0.5, 0.88])
              for (let j = 1; j < 24; j++) {
                const target = vertex(0)
                  .lerp(vertex(2), v)
                  .lerp(vertex(1).lerp(vertex(3), v), j / 24)
                const hit = new T.Raycaster(eye, target.sub(eye).normalize()).intersectObject(group)[0]
                assert(hit?.object === plate, `${code}: obscured plate ${k} at ${j}/24, ${v}`)
              }
          }
        }
        elevations(group, code, a, game.sky[id][4])
      }
      entered ||= game.underBlock?.home[0] === id
      return { forward: !depth && time >= 8 ? -1 : 1, boost: true, zoom: time > 5 ? 1 : 0 }
    },
    done: ({ game }) => !!depth && entered && !game.underBlock && progress(game.x, game.z) > depth + 1,
  })
  const last = run.trace.at(-1)!
  if (depth) {
    assert(entered && progress(last.x, last.z) > depth + 1, `${code} exit ${JSON.stringify(last)}`)
    assert(run.pickups.some((p) => p.id.startsWith(`vd${id}/`)))
  } else {
    assert(run.stalls.length && progress(last.x, last.z) < -2, `${code} reverse after wall contact`)
  }
  console.log(code, run.seconds, last.count, run.stalls)
}

// Ignore the straight path, follow the left arrow and turn back to read B.
for (const hz of [20, 30, 60] as const) {
  let inside = false,
    exit = 0
  const run = await play({
    start: arrival('521619'),
    hz,
    seconds: 26,
    ...(hz === 30 ? photos('hunt', [0, 4, 8, 10.7, 13, 15, 18, 20, 22, 24, 25]) : {}),
    controls({ game: g, time }) {
      if (g.x < 9260.7 && !inside) return { side: -1, boost: true }
      inside ||= g.underBlock?.home[3] === '522619'
      if (inside && !g.underBlock && g.z > -8486 && !exit) exit = time
      if (exit)
        return {
          turn: g.yaw < -0.02 ? 1 : 0,
          zoom: time - exit < 1 ? 1 : 0,
          pitch: time - exit < 0.14 ? -1 : 0,
        }
      return { forward: 1, boost: true }
    },
  })
  assert(inside && exit && run.trace.at(-1)!.z > -8486 && !run.stalls.length)
  assert(
    run.pickups.some((p) => p.id.startsWith('vd120057/')) &&
      !run.pickups.some((p) => p.id.startsWith('vd118780/')),
  )
  console.log(hz, 'Hz to 619B', exit, 's;', run.pickups.length, 'pickups')
}

let under78 = false
const curve = await play({
  start: { x: -2862.33, z: 148.8675, d: 0.85, yaw: Math.atan2(14.78, -19.225) },
  hz: 30,
  seconds: 11,
  controls: ({ game }) => {
    under78 ||= game.underLink?.source === 'w1173008761'
    return { forward: 1, boost: true }
  },
  ...photos('curve', [1, 5, 10]),
})
assert(under78 && curve.trace.at(-1)!.z > 170.1 && !curve.stalls.length)

const ramp = await play({
  start: { ...aisle(32, 0), hall: true, d: 1.7, yaw: heading },
  hz: 30,
  seconds: 10,
  controls: () => ({ forward: 1, boost: true }),
  ...photos('ramp', [0, 3, 5, 7, 9]),
})
const out = ramp.trace.at(-1)!
assert(hallLocal(out.x, out.z).u > 69 && out.count > 5 && !ramp.stalls.length)

// Legal giant fixture north of both footprints, outside pickup reach.
const giant = await play({
  start: { x: 9228, z: -8740, d: 300, yaw: Math.PI },
  hz: 30,
  seconds: 1.5,
  controls: () => ({ forward: 1, boost: true }),
  ...photos('giant', [0, 0.5, 1]),
})
for (const name of ['Blk 619A', 'Blk 619B']) {
  const hits = giant.pickups.filter((p) => p.name === name)
  assert.equal(hits.length, 1)
  assert(hits[0].d >= hits[0].span * 4 && hits[0].elapsed > 0)
  console.log(name, hits[0].d, 'm, threshold', hits[0].span * 4)
}

// Separate eviction fixture, not part of any drive. Travel by the normal
// directory API and watch the real geometry and canvas dispose events.
await play({
  start: arrival('521619'),
  hz: 20,
  seconds: 0.05,
  controls: () => ({}),
  async enter({ map, game }) {
    let released = 0
    const clock = game.streetTime
    for (let i = 0; i < 20; i++) {
      const group = map.details.get(118780)!
      const [body, sign] = group.children as T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>[]
      for (const obj of [body.geometry, sign.geometry, sign.material, sign.material.map!])
        obj.addEventListener('dispose', () => released++)
      for (const code of ['460090', '521619']) {
        const { x, z } = arrival(code)
        await map.jump(x, z, true)
        await finishTiles()
        map.update(game.streetTime)
        assert.equal(map.details.has(118780), code === '521619')
        assert.equal(
          game.items.filter((it) => it.id === 'vd118780/resident').length,
          code === '521619' ? 1 : 0,
        )
      }
      assert.equal(group.parent, null)
      assert.equal(game.streetTime, clock)
      assert.equal(released, (i + 1) * 4)
    }
    console.log('20 round trips, disposed:', released)
  },
})

// At this diameter the camera rises above the link while the fruit is underneath.
await play({
  start: { x: 9222, z: -8475, yaw: Math.PI, d: 2.5 },
  fixedStart: true,
  hz: 30,
  seconds: 0.2,
  controls: () => ({}),
  capture: ({ frame }) => frame === 5,
  png({ view }) {
    const r = view.renderer as LiteRenderer
    const eye = view.shell.position.clone().applyMatrix4(view.camera.matrixWorldInverse)
    const p = eye.clone().applyMatrix4(view.camera.projectionMatrix)
    const pixel = Math.floor((1 - p.y) * r.h / 2) * r.w + Math.floor((1 + p.x) * r.w / 2)
    const surface = 1 / r.depth[pixel]
    assert(surface > -eye.z - 1.5 && surface < -eye.z, 'fruit visible through the covered link')
  },
})
