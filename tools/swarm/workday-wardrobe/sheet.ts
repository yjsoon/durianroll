// Model sheet drawn with the game's own Lite renderer.
// node --import tsx tools/swarm/workday-wardrobe/sheet.ts out.png [walk|ride|far|wait] [yaw]
import { writeFileSync } from 'node:fs'
import { createCanvas, type Canvas } from '@napi-rs/canvas'
import * as T from 'three'

const [file, mode = 'walk', turn = '0'] = process.argv.slice(2)
const innerWidth = 2000, innerHeight = 1200
Object.assign(globalThis, {
  innerWidth, innerHeight, devicePixelRatio: 1,
  document: { createElement: () => Object.assign(createCanvas(8, 8), { style: {} }) },
})
const { LiteRenderer } = await import('../../../src/lite')
const { mat } = await import('../../../src/art')
const { walkerPose, dress } = await import('../../../src/crowd')
const { riderPose } = await import('../../../src/riders')
const { firstRider, walkerHeight } = await import('../../../src/neighbours')

const scene = new T.Scene()
scene.fog = new T.Fog(0xffffff, 100, 300)
const roles = [[0, 1], [0, 3], [2, 1], [2, 3], [3, 1], [3, 3], [5, 1], [5, 3]]
const yaws = [-0.5, -Math.PI / 2 - 0.5, Math.PI - 0.6]
for (const [i, [style, choice]] of roles.entries())
  for (const [j, yaw] of yaws.entries()) {
    const frame = (i * 3 + j * 5) % 16
    const g = mode === 'ride' ? dress(riderPose(firstRider + style, frame), style, choice)
      : walkerPose(style, mode === 'far' ? frame % 4 : mode === 'wait' ? 16 : frame, mode === 'far', choice, mode === 'wait')
    const m = new T.Mesh(g, mat)
    m.scale.setScalar(walkerHeight(style))
    m.position.set((i - 3.5) * 1.25 + (j - 1) * 0.02, (1 - j) * 1.95, 0)
    m.rotation.y = -Math.PI / 2 + yaw + Number(turn)
    scene.add(m)
  }
const camera = new T.PerspectiveCamera(12, innerWidth / innerHeight, 0.1, 100)
camera.position.set(0, 2.2, 28.5)
camera.lookAt(0, 0.85, 0)
camera.updateProjectionMatrix()
const r = new LiteRenderer()
r.setPixelRatio(1)
r.ratio = 1
r.setSize(innerWidth, innerHeight)
r.backdrop = 0xffe6dccb
r.render(scene, camera)
writeFileSync(file, (r.domElement as unknown as Canvas).toBuffer('image/png'))
