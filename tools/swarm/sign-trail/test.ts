import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import * as T from 'three'
import { play } from '../../play-route/route'
import { distance, heading, walks } from './network'
import boards from '../../../src/swarm/sign-trail/boards.json'
import { StreetPlates } from '../../../src/plates'

if (process.argv[2]) mkdirSync(process.argv[2], { recursive: true })
const outward = boards.filter((b) => b.front.arrows.length === 2)
const home = boards.filter((b) => b.back.arrows.length === 2)
assert.deepEqual(
  outward.map((b) => b.front.arrows),
  [
    [0, 2],
    [0, -2],
    [1, 0],
  ],
)
assert.deepEqual(
  home.map((b) => b.back.arrows),
  [
    [0, -1],
    [3, -1],
    [-2, 0],
  ],
)
assert.deepEqual(
  outward.map((b) => b.front.metres),
  [
    [155, 225],
    [95, 75],
    [95, 170],
  ],
)
assert.equal(new Set(boards.map((b) => `${b.x}/${b.z}`)).size, boards.length)
assert(boards.length <= 32, 'atlas overflow')
const hz = Number(process.env.RATE ?? 20) as 20 | 30 | 60

for (const [i, w] of walks.entries()) {
  if (process.env.SITE && i !== +process.env.SITE) continue
  // Independently surveyed gate locations, in metres. The player should
  // stop on the pavement just outside the stair, not at the gate centre.
  const gate: [number, number] = [
    [-8.45, -1791.75],
    [-3228.5, -84],
    [-1052.3, 920.9],
  ][i] as [number, number]
  const title = ['Bugis MRT A', 'Tiong Bahru MRT A', 'Tg Pagar MRT B'][i]
  assert.equal(outward[i].front.title, title)
  const signs = boards.filter((b) => b.front.title === title)
  assert.equal(signs.filter((b) => b.shade).length, 1)
  assert(distance(w.end.at(-1)!, gate) < 11)
  assert(signs.some((b) => b.brown && b.front.metres[0] <= 10 && distance([b.x, b.z], gate) < 16))
  for (const via of ['link', 'crossing'] as const) {
    const points = [...w.start, ...w[via], ...w.end]
    for (const [j, p] of points.entries()) {
      if (j) assert(distance(p, points[j - 1]) < 75, 'missing pavement link')
      assert(
        signs.some((b) => distance([b.x, b.z], p) < 40),
        'unsigned junction',
      )
    }
    for (const reverse of [false, true]) {
      const path = reverse ? points.slice().reverse() : points
      const [x, z] = path[0]
      let next = 1,
        changed = 0,
        retries = 0
      const fork = reverse ? home[i] : outward[i]
      const branch = reverse ? w.end.length - 1 : w.start.length - 1
      let seen = false
      const r = await play({
        start: { x, z, d: i === 0 ? 2 : 1.05, yaw: heading(path[0], path[1]) },
        hz,
        seconds: 120,
        size: process.env.PORTRAIT ? [360, 640] : [960, 540],
        capture: ({ frame }) => !!process.argv[2] && (frame === 1 || frame % (hz * 2) === 0),
        png: ({ frame }, png) =>
          writeFileSync(
            `${process.argv[2]}/${i}-${via}-${+reverse}-${String(frame).padStart(4, '0')}.png`,
            png,
          ),
        controls({ game: g, time, view }) {
          if (time === 0) {
            const pole = g.items.find((p) => p.trailFace !== undefined)
            assert(pole, 'missing walking signs')
            if (via === 'link' && !reverse) {
              const plates = new StreetPlates()
              const resources = new Set<T.Object3D>()
              for (let n = 0; n < 20; n++) {
                plates.begin(1.05)
                plates.show(pole, 0)
                plates.finish(x, z)
                for (const o of plates.root.children) resources.add(o)
                plates.begin(16)
                plates.finish(x, z)
                assert(!plates.root.visible)
              }
              assert.equal(resources.size, plates.root.children.length, 'retained extra scene objects')
            }
          }
          if (!seen && next <= branch && Math.hypot(g.x - fork.x, g.z - fork.z) < 11) {
            // A centre in frame can still leave half an arrow or a distance
            // off screen. Check the four actual vertices of the approach face.
            const panel = view.scene.getObjectByName('Walking directions') as T.Mesh
            assert(panel?.visible)
            const slot = boards.indexOf(fork)
            const vertices = panel.geometry.getAttribute('position')
            const front =
              (view.camera.position.z - fork.z) * Math.cos(fork.yaw) +
                (view.camera.position.x - fork.x) * Math.sin(fork.yaw) >
              0
            seen =
              front !== reverse &&
              [0, 1, 2, 3].every((corner) => {
                const point = new T.Vector3().fromBufferAttribute(
                  vertices,
                  slot * 8 + Number(reverse) * 4 + corner,
                )
                if (point.y === 0) return false
                point.project(view.camera)
                return Math.abs(point.x) < 0.96 && Math.abs(point.y) < 0.96 && Math.abs(point.z) < 1
              })
            if (seen)
              assert(
                g.items.some((p) => p.trailFace === slot),
                'fork did not stream in',
              )
          }
          const pos: [number, number] = [g.x, g.z]
          if (distance(pos, path[next]) < 1.15) {
            next++
            changed = time
          }
          if (next === path.length) return {}
          // A bus may stop across the near lane. Back up to the kerb to
          // let it pull away rather than holding boost against its side.
          if (
            i === 0 &&
            reverse &&
            via === 'crossing' &&
            next === w.end.length &&
            time - changed > 3 &&
            retries < 3
          ) {
            next--
            changed = time
            retries++
          }
          const a = heading(pos, path[next]) - g.yaw
          const delta = Math.atan2(Math.sin(a), Math.cos(a))
          return {
            turn: Math.max(-1, Math.min(1, delta * 6)),
            forward: Math.max(0, Math.cos(delta)),
            side: Math.sin(delta),
            boost: true,
          }
        },
        done: ({ time }) => next === path.length || time - changed > 24,
      })
      const end = r.trace.at(-1)!
      console.log(
        title,
        via,
        reverse ? 'return' : 'out',
        end.d.toFixed(2) + 'm',
        r.seconds.toFixed(2) + 's',
        'retries',
        retries,
        'fork',
        seen,
      )
      assert.equal(next, path.length, `blocked going to ${path[next]} from ${end.x},${end.z}`)
      assert(seen, 'fork behind player or outside frame')
      assert(end.count > 0, 'no cargo')
    }
  }
}
