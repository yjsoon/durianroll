// A real WebGL check of what test.ts measures with a hand port. Each pose
// is a frame recorded by pose.ts: the real hall, tables and fruit, the same
// lens, drawn by three's WebGLRenderer before and after closeFocus(). Run
// `npm run local` and open /tools/swarm/close-focus/webgl.html.
import * as T from 'three'
import poses from './poses.json'
import { mat } from '../../../src/art'
import { durian } from '../../../src/durian'
import type { Game } from '../../../src/game'
import { Hall } from '../../../src/hall'
import { model } from '../../../src/props'
import { Sightline } from '../../../src/sightline'
import { closeFocus } from '../../../src/swarm/close-focus'

const W = 640,
  H = 360
const out = document.getElementById('out')!
const renderer = new T.WebGLRenderer({ antialias: false })
renderer.setPixelRatio(1)
renderer.setSize(W, H)
const gl = renderer.getContext()
function pixels() {
  const p = new Uint8Array(W * H * 4)
  gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, p)
  return p
}
function keep(caption: string) {
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  c.getContext('2d')!.drawImage(renderer.domElement, 0, 0)
  const f = document.createElement('figure')
  f.append(c, Object.assign(document.createElement('figcaption'), { textContent: caption }))
  return f
}
const results: unknown[] = []
for (const pose of poses) {
  const scene = new T.Scene()
  scene.background = new T.Color(0xb2e1fa)
  const sun = new T.DirectionalLight(0xfff1d2, 2)
  sun.position.set(pose.fruit[0] - 23, 48, pose.fruit[2] - 12)
  sun.target.position.fromArray(pose.fruit)
  scene.add(new T.HemisphereLight(0xfffaff, 0xc4d8ff, 1.93), sun, sun.target)
  const hall = new Hall()
  for (const bay of hall.bays) bay.getObjectByName('far')!.visible = false
  scene.add(hall.root)
  const props = new Map<number, T.InstancedMesh>()
  const place = new T.Object3D()
  for (const k of new Set(pose.items.map((i) => i[0]))) {
    const items = pose.items.filter((i) => i[0] === k)
    const batch = new T.InstancedMesh(model(k), mat, items.length)
    for (const [n, [, x, y, z, yaw, s]] of items.entries()) {
      place.position.set(x, y, z)
      place.rotation.set(0, yaw, 0)
      place.scale.setScalar(s)
      place.updateMatrix()
      batch.setMatrixAt(n, place.matrix)
    }
    batch.frustumCulled = false
    scene.add(batch)
    props.set(k, batch)
  }
  const fruit = durian()
  fruit.position.fromArray(pose.fruit)
  fruit.quaternion.fromArray(pose.turn)
  fruit.scale.setScalar(pose.d)
  scene.add(fruit)
  const cam = new T.PerspectiveCamera(pose.camera.fov, W / H, pose.camera.near, 2300)
  cam.matrix.fromArray(pose.camera.matrix)
  cam.matrix.decompose(cam.position, cam.quaternion, cam.scale)
  cam.updateMatrixWorld()
  // The hall's own pop-outs for this lens: roof, board, diners, stalls.
  hall.cover(
    { indoors: true, x: pose.fruit[0], z: pose.fruit[2], d: pose.d, meal: {} } as unknown as Game,
    cam.position,
  )
  const sightline = new Sightline()
  sightline.update(cam, fruit.position, pose.d)
  // Count the fruit's pixels that reach the screen: frames with and without it.
  const others = scene.children.filter((o) => o !== fruit && !(o as T.Light).isLight)
  const read = () => {
    renderer.render(scene, cam)
    const withFruit = pixels()
    fruit.visible = false
    renderer.render(scene, cam)
    const without = pixels()
    fruit.visible = true
    let seen = 0
    for (let i = 0; i < withFruit.length; i += 4)
      if (withFruit[i] !== without[i] || withFruit[i + 1] !== without[i + 1] || withFruit[i + 2] !== without[i + 2]) seen++
    return seen
  }
  for (const o of others) o.visible = false
  renderer.render(scene, cam)
  const alone = pixels()
  fruit.visible = false
  renderer.render(scene, cam)
  const empty = pixels()
  fruit.visible = true
  for (const o of others) o.visible = true
  let whole = 0
  for (let i = 0; i < alone.length; i += 4)
    if (alone[i] !== empty[i] || alone[i + 1] !== empty[i + 1] || alone[i + 2] !== empty[i + 2]) whole++
  const row = document.createElement('div')
  row.className = 'row'
  const base = read()
  renderer.render(scene, cam)
  const programs = renderer.info.programs!.length
  row.append(keep(`${pose.play} ${pose.time} s, base: ${(100 - (base / whole) * 100).toFixed(1)}% of the fruit hidden`))
  closeFocus(sightline, { props, hall }, true)
  const fix = read()
  renderer.render(scene, cam)
  row.append(keep(`with closeFocus: ${(100 - (fix / whole) * 100).toFixed(1)}% hidden`))
  out.append(row)
  results.push({
    play: pose.play,
    time: pose.time,
    fruitPixels: whole,
    webgl: { base: +(1 - base / whole).toFixed(4), fix: +(1 - fix / whole).toFixed(4) },
    meter: pose.meter,
    programs: { base: programs, fix: renderer.info.programs!.length },
    renderer: gl.getParameter(gl.VERSION),
  })
}
;(window as unknown as { results: unknown }).results = results
out.append(Object.assign(document.createElement('pre'), { id: 'results', textContent: JSON.stringify(results, null, 1) }))
