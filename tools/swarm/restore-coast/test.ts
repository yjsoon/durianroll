import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { mkdir, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { promisify } from 'node:util'
import { createServer } from 'vite'

// Installed agent-browser drives real Chromium/SwiftShader; the probe steps the
// app's animation queue so recovery can be compared at the same game instant.
function installProbe() {
  const w = window as any
  const queue = new Map<number, FrameRequestCallback>()
  let id = 0, time = 0
  w.requestAnimationFrame = (cb: FrameRequestCallback) => (queue.set(++id, cb), id)
  w.cancelAnimationFrame = (id: number) => queue.delete(id)
  w.tick = () => {
    time = Math.max(time, performance.now()) + 1000 / 30
    const pending = [...queue.values()]
    queue.clear()
    for (const cb of pending) cb(time)
  }
  w.__THREE_DEVTOOLS__ = new EventTarget()
  w.__THREE_DEVTOOLS__.addEventListener('observe', ({ detail }: CustomEvent) => {
    if (detail.isWebGLRenderer) w.renderer = detail
  })
}

async function prepare(trip: string) {
  const w = window as any
  const mandai = trip === 'mandai-wings'
  const { Aviary, Crossing } = await import(/* @vite-ignore */ `/src/swarm/${trip}/view.ts`)
  const proto = (mandai ? Aviary : Crossing).prototype
  const resize = proto.resize
  let view: any
  proto.resize = function () {
    view = this
    return resize.call(this)
  }
  dispatchEvent(new Event('resize'))
  const route = mandai ? view.g : view.trip
  const g = mandai ? route : route.g
  const renderer = w.renderer
  const dialog = document.querySelector('main dialog')!
  const resume = document.querySelector<HTMLButtonElement>(mandai ? '.resume' : '#sf-resume')!
  const key = (type: string, code: string) => dispatchEvent(new KeyboardEvent(type, { code }))
  key('keydown', 'KeyW')
  w.tick()
  key('keyup', 'KeyW')
  for (let i = 0; i < (mandai ? 52 : 360); i++) {
    if (mandai) {
      for (let j = 0; j < 3; j++) view.step(1 / 90, 0, 1, true)
      view.update(1 / 30)
    } else route.step(1 / 30, 0, 1, true)
  }

  let frame: number[] = []
  const render = renderer.render
  renderer.render = function (...args: any[]) {
    render.apply(this, args)
    const gl = renderer.getContext() as WebGL2RenderingContext
    const { drawingBufferWidth: width, drawingBufferHeight: height } = gl
    const rgba = new Uint8Array(width * height * 4)
    gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, rgba)
    let hash = 2166136261
    for (const byte of rgba) hash = Math.imul(hash ^ byte, 16777619)
    frame = [width, height, renderer.info.render.calls, hash >>> 0]
  }
  // Set a non-default camera and make the first normal frame after the fixture.
  view.tilt = 0.12
  if (!mandai) view.zoom = 1.2
  w.tick()

  const geometry = new Set<any>(), instances = new Set<any>()
  const materials = new Set<any>(), textures = new Set<any>()
  view.scene.traverse((obj: any) => {
    if (!obj.isMesh) return
    geometry.add(obj.geometry)
    if (obj.isInstancedMesh) instances.add(obj)
    for (const material of Array.isArray(obj.material) ? obj.material : [obj.material]) {
      if (materials.has(material)) continue
      materials.add(material)
      const uniforms = renderer.properties.has(material) ? renderer.properties.get(material).uniforms : null
      for (const { value } of Object.values(uniforms ?? {}) as any[])
        if (value?.isTexture && !value.isRenderTargetTexture) textures.add(value)
    }
  })
  w.coast = {
    key,
    resume: () => resume.click(),
    escape: () => key('keydown', 'Escape'),
    loss: renderer.getContext().getExtension('WEBGL_lose_context'),
    view: () => ({
      open: dialog.open, disabled: resume.disabled, focused: document.activeElement === resume,
      contextLost: renderer.getContext().isContextLost(), frame,
    }),
    redraw: () => dispatchEvent(new Event('resize')),
    state: () => ({
      time: g.streetTime, elapsed: g.elapsed, x: g.x, z: g.z, d: g.d, yaw: g.yaw, vx: g.vx, vz: g.vz,
      count: g.count, points: g.points, taken: [...g.taken], steady: g.steady,
      cargo: view.cargo.map((piece: any) => piece.id), tilt: view.tilt,
      mark: localStorage.getItem(`sgTrip/${trip}`),
      ...(mandai
        ? { seen: [...g.seen], focus: [...g.focus], stamped: g.stamped, wind: g.wind }
        : { boat: route.boat, aboard: route.aboard, tide: route.tide, packed: route.pieces,
            guide: route.guide, stamped: route.stamped, zoom: view.zoom }),
    }),
    listeners: () => [geometry, instances, materials, textures].map((set) =>
      [...set].map((resource) => resource._listeners?.dispose?.length ?? 0)),
  }
  return { ...w.coast.state(), extension: !!w.coast.loss }
}

const exec = promisify(execFile)
let session: string | undefined
const ab = async (...args: string[]) => (await exec('agent-browser', [
  '--session', session!, '--args', '--use-angle=swiftshader,--enable-unsafe-swiftshader', ...args,
], { timeout: 60_000 })).stdout.trim()
const js = async (code: string) => JSON.parse(await ab('eval', code))
const dir = resolve('.amp/in/orb-backup')
await mkdir(dir, { recursive: true })
const init = resolve(dir, 'restore-coast-probe.js')
await writeFile(init, `(${installProbe.toString()})();`)
const server = await createServer({ server: { host: '127.0.0.1', port: 0 }, clearScreen: false })
const total = (rows: number[][]) => rows.map((ns) => ns.reduce((a, b) => a + b, 0))
const leaks: string[] = []
try {
  await server.listen()
  const url = server.resolvedUrls!.local[0]
  for (const trip of ['mandai-wings', 'southern-ferry']) {
    session = `coast-${process.pid}-${trip[0]}`
    await ab('--init-script', init, 'open', `${url}?trip=${trip}&webgl`)
    await ab('set', 'viewport', '640', '360', '2')
    await ab('wait', '#view')
    // tsx's keepNames transform annotates nested functions before serialization.
    const initial = await js(`(() => { const __name = f => f; return (${prepare.toString()})(${JSON.stringify(trip)}) })()`)
    assert(initial.extension && initial.count > 0 && initial.cargo.length > 0, `${trip}: WebGL and cargo required`)
    if (trip === 'mandai-wings') assert(initial.seen.length > 0, 'fixture must have observed a bird')
    else assert(initial.aboard && initial.boat.dock === -1 && initial.packed > 0, 'fixture must be at sea with the basket')

    await js(`(coast.key('keydown', 'KeyE'), coast.redraw(), true)`)
    const before = await js('coast.state()')
    const original = await js('coast.view().frame')
    assert(original[2] > 0, `${trip}: no draws before loss`)
    const counts = [total(await js('coast.listeners()'))]
    assert(counts[0][0] > 0 && counts[0][2] > 0, `${trip}: missing geometry or material bindings`)
    if (trip === 'mandai-wings') assert(counts[0][1] > 0 && counts[0][3] > 0, 'Mandai instance and texture bindings required')
    let firstRestore: number[][] | undefined
    for (let i = 0; i < 3; i++) {
      await js('(coast.loss.loseContext(), true)')
      await ab('wait', '--fn', 'coast.view().open && coast.view().disabled && coast.view().contextLost')
      await js('(coast.escape(), coast.redraw(), tick(), tick(), true)')
      assert.deepEqual(await js('coast.view().frame'), original, `${trip}: drew while lost`)
      assert.deepEqual(await js('coast.state()'), before, `${trip}: advanced while lost`)
      const lost = total(await js('coast.listeners()'))
      if (lost.some(Boolean)) leaks.push(`${trip} loss ${i + 1}: ${lost.join('/')}`)

      await js('(coast.loss.restoreContext(), true)')
      await ab('wait', '--fn', '!coast.view().disabled && !coast.view().contextLost')
      const restored = await js('coast.view()')
      assert(restored.open && restored.focused, `${trip}: restore should require deliberate Resume`)
      assert.deepEqual(restored.frame, original, `${trip}: restored frame differs`)
      await js('(tick(), true)')
      assert.deepEqual(await js('coast.state()'), before, `${trip}: advanced before Resume`)
      const listeners = await js('coast.listeners()')
      counts.push(total(listeners))
      // The new caches only upload what this camera can see. Bindings for
      // earlier views may disappear, and each visible resource gets one owner.
      firstRestore ??= listeners
      if (listeners.flat().some((n: number) => n > 1) || JSON.stringify(listeners) !== JSON.stringify(firstRestore))
        leaks.push(`${trip} restore ${i + 1}: listeners grew`)
    }
    await js('(coast.resume(), tick(), true)')
    const after = await js('coast.state()')
    assert(!await js('coast.view().open') && after.time > before.time, `${trip}: did not resume`)
    if (trip === 'mandai-wings') assert.equal(after.yaw, before.yaw, 'held turn key survived the pause')
    else {
      assert(after.guide, 'held turn key disabled the ferry guide after Resume')
      assert(await js('coast.view().frame[3]') !== original[3], 'ferry did not redraw after moving')
    }
    console.log(`${trip}: geometry/instance/material/texture listeners ${counts.map((row) => row.join('/')).join(' → ')}; state and paused redraw unchanged`)
    await ab('close')
    session = undefined
  }
  assert.deepEqual(leaks, [], 'old WebGL dispose listeners survived context loss')
} finally {
  if (session) await ab('close').catch(() => {})
  await server.close()
}
