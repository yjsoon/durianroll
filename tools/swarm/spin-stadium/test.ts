import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { resolve } from 'node:path'
import { promisify } from 'node:util'
import { createServer } from 'vite'

const server = await createServer({ server: { host: '127.0.0.1', hmr: false } })
const run = promisify(execFile)
const browser = async (...args: string[]) => JSON.parse((await run('agent-browser',
  ['--session', `spin-stadium-${process.pid}`, '--json', ...args],
  { timeout: 40_000 })).stdout).data

async function screenshot(name: string) {
  if (process.env.SPIN_STADIUM_CAPTURES) {
    await browser('screenshot', resolve(process.env.SPIN_STADIUM_CAPTURES, `${name}.png`))
  }
}

async function sample() {
  return (await browser('eval', `new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => {
    const c = document.querySelector('#view')
    const { width, height } = c
    const pixels = c.getContext('2d').getImageData(0, 0, width, height).data
    let opaque = 0
    for (let i = 3; i < pixels.length; i += 4) if (pixels[i] === 255) opaque++
    resolve({ width, height, opaque, paused: document.querySelector('#kallang dialog').open })
  })))`)).result as { width: number; height: number; opaque: number; paused: boolean }
}

try {
  await server.listen()
  await browser('open', `${server.resolvedUrls!.local[0]}?trip=kallang-wave&lite`)
  await browser('set', 'viewport', '390', '844', '2')
  await browser('wait', '#kallang .pause')
  await browser('click', '#kallang .pause')
  const portrait = await sample()
  assert(portrait.paused && portrait.height > portrait.width && portrait.opaque > 0, 'start on a visible, paused portrait scene')
  await screenshot('portrait-paused')

  await browser('set', 'viewport', '844', '390', '2')
  const landscape = await sample()
  assert(landscape.paused && landscape.width > landscape.height, 'the canvas rotated without closing the pause dialog')
  await screenshot('landscape-paused')

  await browser('click', '#kallang .resume')
  const resumed = await sample()
  assert(!resumed.paused && resumed.opaque > 0, 'resume draws the landscape scene')
  console.log(`Opaque pixels, portrait paused → landscape paused → landscape resumed: ${portrait.opaque} → ${landscape.opaque} → ${resumed.opaque}`)
  assert(landscape.opaque > 0, 'rotation must redraw the stadium before Resume')
} finally {
  try { await browser('close') } finally { await server.close() }
}
