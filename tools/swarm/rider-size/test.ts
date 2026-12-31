import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { copyFileSync, mkdirSync, mkdtempSync, readdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { createCanvas, type ImageData } from '@napi-rs/canvas'
import * as T from 'three'
import * as baseCargo from '../../../src/cargo'
import { mat } from '../../../src/art'
import { durian } from '../../../src/durian'
import { Grounding } from '../../../src/grounding'
import { makeProp } from '../../../src/items'
import { LiteRenderer } from '../../../src/lite'
import { LoadContact } from '../../../src/load-contact'
import { firstRider, isAnimal, isLiving, corgi, mynah, pigeon } from '../../../src/neighbours'
import { model, specs } from '../../../src/props'
import { joinRide, riderPose } from '../../../src/riders'
import { feetOut } from '../../../src/swarm/cargo-tumble/trophies'

// Exercise the actual integration patch against a copy of the shared files.
const root = fileURLToPath(new URL('../../../', import.meta.url))
const scratch = join(root, '.amp/in/orb-backup')
mkdirSync(scratch, { recursive: true })
const work = mkdtempSync(join(scratch, 'rider-size-test-'))
try {
  mkdirSync(join(work, 'src'))
  for (const name of readdirSync(join(root, 'src'))) {
    const from = join(root, 'src', name), to = join(work, 'src', name)
    if (name === 'cargo.ts' || name === 'flight.ts') copyFileSync(from, to)
    else symlinkSync(from, to)
  }
  copyFileSync(join(root, 'load-test.ts'), join(work, 'load-test.ts'))
  symlinkSync(join(root, 'tiles-test.ts'), join(work, 'tiles-test.ts'))
  execFileSync('git', ['apply', fileURLToPath(new URL('integrate.patch', import.meta.url))], {
    cwd: work, env: { ...process.env, GIT_CEILING_DIRECTORIES: scratch },
  })
  const cargo: typeof baseCargo = await import(pathToFileURL(join(work, 'src/cargo.ts')).href)
  const flight: typeof import('../../../src/flight') = await import(pathToFileURL(join(work, 'src/flight.ts')).href)

  const diameter = 7.2, otter = 10
  const four = [mynah, pigeon, corgi, otter]
  const kinds = [...four, ...specs.map((_, k) => k).filter(k => isAnimal(k) && !four.includes(k)), firstRider, 8]
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(70, 1, 0.04, 10_000)
  scene.fog = new T.Fog(0xc1eef6, 10_001, 10_002)
  Object.assign(globalThis, { document: { createElement: () => Object.assign(createCanvas(8, 8), { style: {} }) } })
  const renderer = new LiteRenderer()
  const capture = process.argv.find(arg => arg.startsWith('--capture='))
  const captures: ImageData[][] = [[], []]
  const exposure: number[][] = []
  const renderContext = (renderer.domElement as unknown as ReturnType<typeof createCanvas>).getContext('2d')
  renderer.setSize(360, 360)
  const point = new T.Vector3(), ground = new Grounding()
  const stats = []
  for (const [mode, api] of [baseCargo, cargo].entries()) {
    const shell = durian(), contact = new LoadContact(shell), pieces: T.Group[] = []
    scene.clear().add(shell)
    for (const [i, k] of kinds.entries()) {
      const item = makeProp('passenger' + i, k, 0, 0, i * 1.7)
      const piece = new T.Group()
      const mesh = new T.Mesh(isLiving(k) ? riderPose(k, 0) : model(k), mat)
      if (k === 8) feetOut(mesh)
      piece.add(mesh)
      piece.userData = { item, d: diameter, original: api.initialSize(item, diameter), at: 0 }
      assert.equal(api.trimCargo(pieces, item, 0), -1)
      api.landing(piece, shell, pieces, item, 0, 0, -1, diameter, 0.32)
      if (isLiving(k)) joinRide(piece, item.id, k)
      shell.add(piece)
      pieces.push(piece)
    }
    const seats = pieces.map(p => [p.position.toArray(), p.quaternion.toArray(), p.userData.original])
    api.positionCargo(pieces, diameter, false)
    const scales = pieces.map(p => p.scale.x)
    const lengths = four.map((k, i) => Array.from({ length: 36 }, (_, f) =>
      riderPose(k, f % 18, f >= 18).boundingBox!.getSize(point).x * scales[i]))
    let gap = Infinity, radial = Infinity, lift = 0
    const best = pieces.map(() => 0)
    for (let frame = 0; frame < 36; frame++) {
      shell.quaternion.setFromEuler(new T.Euler(frame * Math.PI / 9, frame * Math.PI / 6, 0, 'YXZ'))
      ground.slopeX = frame < 18 ? 0 : 0.08
      ground.slopeZ = frame < 18 ? 0 : -0.13
      shell.scale.setScalar(diameter)
      shell.position.set(0, diameter * 0.5, 0)
      for (const [i, piece] of pieces.entries()) {
        const k = kinds[i]
        if (k !== 8) (piece.children[0] as T.Mesh).geometry = riderPose(k, frame % 18, frame >= 18)
      }
      api.positionCargo(pieces, diameter, false)
      contact.place(ground, pieces, diameter, 1 / 60, false)
      lift = Math.max(lift, contact.lift)
      shell.updateMatrixWorld(true)
      for (const [i, piece] of pieces.entries()) {
        assert(piece.visible && piece.children[0].visible && piece.scale.x === piece.scale.y && piece.scale.y === piece.scale.z)
        const mesh = piece.children[0] as T.Mesh, pos = mesh.geometry.attributes.position
        for (let j = 0; j < pos.count; j++) {
          point.fromBufferAttribute(pos, j).applyMatrix4(mesh.matrixWorld)
          gap = Math.min(gap, point.y - ground.slopeX * point.x - ground.slopeZ * point.z)
          if (isAnimal(kinds[i])) radial = Math.min(radial, point.sub(shell.position).length() / diameter)
        }
      }
      if (frame >= 18) continue
      camera.position.copy(shell.position).add(point.set(0, 0.72, 1.72).multiplyScalar(diameter))
      camera.lookAt(shell.position)
      renderer.render(scene, camera)
      if (capture) captures[mode].push(renderContext.getImageData(0, 0, 360, 360))
      const full = renderer.buf.slice(), ray = camera.position.clone().sub(shell.position).normalize()
      const pixels = pieces.map(() => 0)
      for (const [i, piece] of pieces.entries()) {
        if (point.copy(piece.position).normalize().applyQuaternion(shell.quaternion).dot(ray) < 0.45) continue
        piece.visible = false
        renderer.render(scene, camera)
        piece.visible = true
        for (let j = 0; j < full.length; j++) if (full[j] !== renderer.buf[j]) pixels[i]++
        best[i] = Math.max(best[i], pixels[i])
      }
      if (mode === 1 && capture) exposure.push(pixels)
    }
    assert(gap >= -1e-5, `ground penetration ${gap} m`)
    assert(radial > 0.49, `animal vertex too far into shell: ${radial} D`)
    assert(best.every(n => n >= 12), `passenger did not clear the shell and its neighbours: ${best}`)
    stats.push({ seats, scales, lengths, best, gap, radial, lift })

    if (mode === 1) {
      // The old save's allocation survives, but it must not set the drawn scale.
      pieces[0].userData.original = 0.331
      pieces[0].userData.d = 1.6
      for (const d of [1.6, diameter, 1900]) {
        api.positionCargo(pieces, d, false)
        const [m, p, c, o] = pieces.map(piece => piece.scale.x)
        assert(m >= 0.108 && p > m && c > p && o > c)
        assert(Math.min(...pieces.slice(0, -2).map(piece => piece.scale.x)) > 0.08)
      }
      api.positionCargo(pieces, diameter, false)
      assert.equal(pieces[0].scale.x, scales[0])
      shell.scale.setScalar(diameter)
      for (const highlight of [false, true]) {
        const obj = pieces[0], item = obj.userData.item
        const f = flight.makeFlight(obj, item, new T.Vector3(3, 0, 1), diameter, 0.32, highlight)
        const flights = [f]
        obj.userData.flying = true
        flight.placeFlights(flights, shell, camera, 0, 0, false)
        assert(Math.abs(obj.scale.x - item.s / diameter) < 1e-8)
        flight.placeFlights(flights, shell, camera, f.duration, 0, false)
        assert.equal(flights.length, 0)
        assert(Math.abs(obj.scale.x - scales[0]) < 1e-8)
      }
    }
  }
  const [before, after] = stats
  assert.deepEqual(before.seats, after.seats)
  assert.deepEqual(before.scales.slice(-2), after.scales.slice(-2), 'pedestrian and stool keep legacy sizing')
  assert.deepEqual(before.scales.slice(0, 4), Array(4).fill(0.246))
  assert(Math.min(...before.lengths[0].map((n, i) => n / before.lengths[2][i])) > 0.98)
  const mynaToCorgi = Math.max(...after.lengths[0]) / Math.min(...after.lengths[2])
  assert(mynaToCorgi < 0.65 && Math.max(...after.lengths[1]) < Math.min(...after.lengths[2]))
  assert(Math.max(...after.lengths[2]) < Math.min(...after.lengths[3]))
  assert(after.lift <= before.lift + 0.015)

  for (const [i, result] of stats.entries()) {
    console.log(i === 0 ? 'Before' : 'After', JSON.stringify({
      scale: result.scales.slice(0, 4).map(n => n.toFixed(3)),
      length: result.lengths.map(a => [Math.min(...a).toFixed(3), Math.max(...a).toFixed(3)]),
      visible: `${result.best.length}/${result.best.length}`,
      pixels: result.best.slice(0, 4), minPixels: Math.min(...result.best),
      groundGap: result.gap, innerRadius: result.radial, maxLift: result.lift,
    }))
  }
  if (capture) {
    const image = createCanvas(720, 720), ctx = image.getContext('2d')
    const frames = exposure.map((_, i) => i)
    const mynaFrame = frames.reduce((best, f) => exposure[f][0] > exposure[best][0] ? f : best)
    const pigeonFrame = frames.filter(f => f !== mynaFrame).reduce((best, f) => exposure[f][1] > exposure[best][1] ? f : best)
    for (const [row, frame] of [mynaFrame, pigeonFrame].entries()) {
      for (const mode of [0, 1]) ctx.putImageData(captures[mode][frame], mode * 360, row * 360)
    }
    writeFileSync(resolve(capture.slice('--capture='.length)), image.toBuffer('image/png'))
  }
  if (process.argv.includes('--load')) await import(pathToFileURL(join(work, 'load-test.ts')).href)
} finally {
  rmSync(work, { recursive: true, force: true })
}
