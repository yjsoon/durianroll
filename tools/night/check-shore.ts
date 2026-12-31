// node --import tsx tools/night/check-shore.ts
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { createCanvas } from '@napi-rs/canvas'
import * as T from 'three'
import { LiteRenderer } from '../../src/lite'
import { Relief } from '../../src/relief'
import { Strait } from '../../src/strait'
import { Trail } from '../../src/trail'
import { finishTiles } from '../../tiles-test'

Object.assign(globalThis, {
  document: { createElement: () => Object.assign(createCanvas(8, 8), { style: {} }) },
})
const trail = new Trail()
const sea = new Strait()
sea.plane.rotation.x = -Math.PI / 2
sea.plane.geometry.userData.ground = true
const { h } = JSON.parse(gunzipSync(readFileSync('public/map/relief.bin')).toString())
const relief = new Relief(h, trail)
const scene = new T.Scene()
scene.fog = new T.Fog(0x515988, 6000, 7000)
scene.add(sea.plane, relief.mesh)
const camera = new T.PerspectiveCamera(32, 16 / 9, 1, 5000)
camera.up.set(0, 0, -1)
const lite = new LiteRenderer()
lite.setSize(320, 180)
let samples = 0

// Look straight down over the seam between the last East Coast atlas
// patch and the open strait. A static blue rectangle used to cover half
// the waves. Check both colour and depth against the unobstructed sea.
function check(x: number, z: number, height: number, d: number, open: boolean) {
  camera.position.set(x, height, z)
  camera.lookAt(x, 0, z)
  for (const night of [false, true]) {
    scene.userData.night = night
    trail.night.value = sea.wind.night.value = +night
    sea.plane.material.color.setHex(night ? 0x5575a5 : 0xffffff)
    sea.update(x, z, d, night ? 500 : 10)
    relief.mesh.visible = false
    lite.render(scene, camera)
    const bare = lite.buf.slice()
    const depth = lite.depth.slice()
    relief.mesh.visible = true
    lite.render(scene, camera)
    assert(new Set(bare).size > 1, 'No crests to check')
    for (let i = 0; i < bare.length; i++) {
      if (open) {
        assert.equal(lite.buf[i], bare[i], 'Atlas over the open sea')
        assert.equal(lite.depth[i], depth[i], 'Atlas obscures wake')
      } else assert(lite.depth[i] > depth[i], 'Hole in elevated water or low land')
      samples++
    }
  }
}

const x = 5000,
  z = 2100
const last = relief.patches.find(({ id }) => id === '8_5')!
assert(last && !relief.patches.some(({ id }) => id === '8_6'))
relief.setScale(350, false, x, z)
await finishTiles()
relief.setScale(350, false, x, z)
assert(relief.mesh.visible && last.detail && relief.overview)
check(x, z, 800, 350, true)
relief.setScale(1600, true, x, z)
assert(!last.detail && last.mesh.material.map === relief.overview)
check(x, z, 800, 1600, true)

// On the same sheet, Upper Seletar Reservoir is blue but high above
// the sea. Changi's apron is levelled to zero but must stay dry.
assert.equal(relief.height(-6000, -12700), 26)
check(-6000, -12700, 130, 160, false)
assert.equal(relief.height(16200, -7600), 0)
check(16200, -7600, 130, 160, false)
console.log('Shore OK', { samples })

// The chart may hide the sky for a top-down view. At the upper tilt
// limit the far plane or a side of the strait can enter even a landscape
// shot. Verify the visibility decision against independent ray casts.
let poses = 0
for (const [aspect, fov] of [[16 / 9, 62], [32 / 9, 62], [9 / 19.5, 98]]) {
  for (const d of [1600, 6200, 9800]) {
    for (const zoom of [0.66, 1, 2.15]) {
      for (const pitch of [0.53, 0.99, 1.32]) {
        sea.update(0, 0, d, 20)
        const radius = Math.max(5340, d * 2.855) * zoom
        const eye = radius * Math.sin(pitch + 0.065) + d * 0.559
        const far = Math.max(48000, radius * 2.65)
        const cam = new T.PerspectiveCamera(fov, aspect, d * 0.039, Math.max(d * 23, far))
        cam.position.set(0, eye, radius * Math.cos(pitch + 0.065))
        cam.rotation.x = -pitch
        cam.updateMatrixWorld()
        const covered = sea.coversSky(cam)
        if (pitch < 0.54) assert(!covered, 'Sky culled with the horizon in view')
        if (aspect === 16 / 9 && pitch >= 0.99) assert(covered, 'Unnecessary sky draw overhead')
        const uv = sea.plane.geometry.attributes.uv
        const centre = uv.getX(144)
        if (!covered) sea.extend(cam, far)
        assert(Math.abs(centre - uv.getX(144)) < 1e-5, 'Wave phase shifted')
        for (const sx of [-1, 1])
          for (const sy of [-1, 1]) {
            const ray = new T.Vector3(sx, sy, 1).unproject(cam).sub(cam.position)
            const t = (sea.plane.position.y - eye) / ray.y
            if (covered) assert(t >= 0 && t < 1)
            if (t >= 0 && (covered || t * cam.far < far)) {
              const hit = ray.multiplyScalar(t).add(cam.position)
              assert(Math.max(Math.abs(hit.x), Math.abs(hit.z)) < sea.plane.scale.x / 2)
            }
          }
        poses++
      }
    }
  }
}
console.log('Horizon OK', { poses })
