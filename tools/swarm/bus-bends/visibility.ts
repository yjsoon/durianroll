// The Orchard Central rank is close to a passing double-decker.
// Check the actual post-cull instance matrices and camera clearance on
// the original continuous input, then pan past the Blk 18 entrance.
import assert from 'node:assert/strict'
import { Matrix4, Raycaster, Vector2, Vector3 } from 'three'
import { play } from '../../play-route/route'

const transform = new Matrix4()
const point = new Vector3()
const side = new Vector2()
const ray = new Raycaster()
const sizes: [number, number][] = [[1024, 576], [390, 844], [1280, 400]]
for (const size of sizes) {
  let frames = 0,
    margin = Infinity
  const rank = await play({
    start: { x: -1798.75, z: -1775.9, yaw: -1.06, d: 1.3, pitch: 0.04 },
    hz: 30,
    seconds: 4,
    size,
    controls: ({ time }) => (time < 2 ? { forward: 0.63 } : {}),
    done: ({ game, map, view, frame }) => {
      if (frame < 40 || frame > 105) return false
      const bus = game.actors.find((it) => it.id === 'car6498/1')
      assert(bus?.motion && bus.route === '123' && bus.motion.fade === 1)
      const body = map.actors.groups.get('123/BEACH STN')
      assert(body?.visible, 'hidden double-decker at frame ' + frame)
      let present = false
      for (let i = 0; i < body.count; i++) {
        body.getMatrixAt(i, transform)
        point.setFromMatrixPosition(transform)
        if (Math.hypot(point.x - bus.x, point.z - bus.z) > 0.002) continue
        for (const s of point.setFromMatrixScale(transform).toArray()) assert(Math.abs(s - 12) < 0.001)
        assert.equal(body.instanceColor!.getX(i), 1)
        present = true
      }
      assert(present, 'missing instance at frame ' + frame)
      const eye = view.camera.position
      const x = eye.x - bus.x, z = eye.z - bus.z
      const c = Math.cos(bus.yaw), s = Math.sin(bus.yaw)
      if (Math.abs(c * x - s * z) < 6) margin = Math.min(margin, Math.abs(s * x + c * z) - 1.27)
      point.copy(view.shell.position).project(view.camera)
      assert(Math.abs(point.x) < 0.03 && Math.abs(point.y) < 0.82)
      assert.equal(game.yaw, -1.06)
      frames++
      return false
    },
  })
  assert.equal(frames, 66)
  assert(Number.isFinite(margin) && margin > 0.1, 'lens entered 123 by ' + -margin)
  assert.equal(rank.stalls.length, 0)
  console.log(size, 'service 123', frames, 'full-size frames, minimum clearance', margin.toFixed(3))
}

// The columns on these walk-ups project in front of the outline. Aim at
// the actual detail mesh, not a box which might miss the projecting trim.
let samples = 0
await play({
  start: { x: -2641.94, z: -92.5, yaw: 1.30191, d: 1.15 },
  hz: 30,
  seconds: 1,
  size: sizes[0],
  controls: () => ({ turn: -0.5 }),
  done: ({ view, map, game }) => {
    if (game.yaw > 0.99 || game.yaw < 0.7) return false
    const block = map.details.get(57141)
    assert(block?.visible)
    ray.near = view.camera.near
    ray.far = 0.48
    for (const u of [-0.45, 0, 0.45]) {
      ray.setFromCamera(side.set(u, 0.17), view.camera)
      assert(!ray.intersectObject(block, true).length, 'entrance fills the lens at ' + game.yaw)
      samples++
    }
    return false
  },
})
assert(samples >= 24)
console.log(samples, 'Blk 18 entrance sightlines clear')
