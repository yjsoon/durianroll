// Real offscreen Three.js renders in headless Chromium, or --lite for the CPU renderer.
// node --import tsx tools/swarm/floating-fans/shoot.ts OUT_DIR hero,close,far:far [--lite] [--time=2] [--steady]
import { mkdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { createCanvas, type Canvas } from '@napi-rs/canvas'

const flags = process.argv.slice(2).filter((s) => s.startsWith('--'))
const [dir, list = 'hero'] = process.argv.slice(2).filter((s) => !s.startsWith('--'))
const lite = flags.includes('--lite'),
  steady = flags.includes('--steady'),
  time = flags.find((s) => s.startsWith('--time='))?.slice(7) ?? '2'
const out = resolve(dir)
mkdirSync(out, { recursive: true })
const jobs = list.split(',').map((s) => s.split(':'))
const file = (shot: string, far?: string) => `${out}/${lite ? 'lite-' : ''}${shot}${far ? '-lod' : ''}${steady ? '-steady' : ''}.png`

if (lite) {
  const innerWidth = 844, innerHeight = 475
  Object.assign(globalThis, {
    innerWidth, innerHeight, devicePixelRatio: 1,
    document: { createElement: () => Object.assign(createCanvas(8, 8), { style: {} }) },
  })
  const { LiteRenderer } = await import('../../../src/lite')
  const { night } = await import('./scene')
  const r = new LiteRenderer()
  r.setPixelRatio(1)
  r.setSize(innerWidth, innerHeight)
  r.backdrop = 0xff30150b
  for (const [shot, far] of jobs) {
    const { scene, camera } = night(shot, +time, !!far, steady)
    for (let i = 0; i < 5; i++) r.render(scene, camera)
    const start = performance.now()
    for (let i = 0; i < 20; i++) r.render(scene, camera)
    console.log(file(shot, far), ((performance.now() - start) / 20).toFixed(2), 'ms')
    writeFileSync(file(shot, far), (r.domElement as unknown as Canvas).toBuffer('image/png'))
  }
} else {
  const { createServer } = await import('vite')
  const server = await createServer({ server: { port: 4391 }, logLevel: 'error' })
  await server.listen()
  const { promisify } = await import('node:util')
  const run = promisify((await import('node:child_process')).execFile)
  const ab = async (...args: string[]) => (await run('agent-browser', ['--session', 'floating-fans', ...args])).stdout.trim()
  try {
    await ab('open', 'about:blank')
    await ab('set', 'viewport', '1280', '720', '1')
    for (const [shot, far] of jobs) {
      await ab('open', `http://localhost:${server.config.server.port}/tools/swarm/floating-fans/gl.html?shot=${shot}&time=${time}${far ? '&far' : ''}${steady ? '&steady' : ''}`)
      await ab('wait', '--fn', 'document.title.startsWith("{")')
      console.log(file(shot, far), await ab('get', 'title'))
      await ab('screenshot', file(shot, far))
    }
  } finally {
    await ab('close')
    await server.close()
  }
}
