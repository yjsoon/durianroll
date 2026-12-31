import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { createServer } from 'vite'

const modulePath = 'src/swarm/river-run/index.ts'
const baseline = process.argv.includes('--baseline')
const recording = process.env.RIVER_FINGERS_RECORDING
const backup = resolve('.amp/in/orb-backup')
let patched: string | undefined
if (!baseline) {
  mkdirSync(backup, { recursive: true })
  const scratch = mkdtempSync(join(backup, 'river-fingers-'))
  try {
    const patch = resolve('tools/swarm/river-fingers/integrate.patch')
    mkdirSync(join(scratch, 'src/swarm/river-run'), { recursive: true })
    copyFileSync(modulePath, join(scratch, modulePath))
    execFileSync('git', ['apply', patch], {
      cwd: scratch,
      env: { ...process.env, GIT_CEILING_DIRECTORIES: backup },
    })
    patched = readFileSync(join(scratch, modulePath), 'utf8')
  } finally {
    rmSync(scratch, { recursive: true, force: true })
  }
}

const vite = await createServer({
  server: { host: '127.0.0.1', port: 0, hmr: false, watch: null },
  plugins: [{ name: 'river-fingers-patch', enforce: 'pre', load: (id) => id === resolve(modulePath) ? patched : undefined }],
})
const browser = (...args: string[]) => execFileSync('agent-browser', ['--session', `river-${process.pid}`, ...args], { encoding: 'utf8', timeout: 30_000 }).trim()
let socket: WebSocket | undefined
try {
  await vite.listen()
  browser('open', 'about:blank')
  const { port } = new URL(browser('get', 'cdp-url'))
  const tabs = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()
  const ws = socket = new WebSocket(tabs.find((tab) => tab.type === 'page').webSocketDebuggerUrl)
  await new Promise<void>((resolve, reject) => { ws.onopen = () => resolve(); ws.onerror = reject })
  let seq = 0
  function send(method: string, params = {}) {
    return new Promise<any>((resolve, reject) => {
      const id = ++seq
      const timer = setTimeout(() => reject(Error(`CDP timed out: ${method}`)), 15_000)
      ws.onmessage = ({ data }) => {
        const reply = JSON.parse(data)
        if (reply.id !== id) return
        clearTimeout(timer)
        if (reply.error) reject(Error(reply.error.message))
        else resolve(reply.result)
      }
      ws.send(JSON.stringify({ id, method, params }))
    })
  }
  async function js(expression: string) {
    const response = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })
    if (response.exceptionDetails) throw Error(response.exceptionDetails.exception.description)
    return response.result.value
  }
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true })
  await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 2 })
  await send('Page.navigate', { url: `${vite.resolvedUrls!.local[0]}?trip=river-run&lite=1` })
  const deadline = Date.now() + 30_000
  while (!(await js(`!!document.querySelector('#rr-stick')?.onpointermove`))) {
    assert(Date.now() < deadline, 'River Run did not finish loading')
    await delay(100)
  }
  assert(await js(`matchMedia('(pointer: coarse)').matches`))
  const [x, y] = await js(`(() => {
    window.stick = document.querySelector('#rr-stick')
    window.trace = []
    for (const type of ['pointerdown', 'pointerup', 'pointercancel', 'lostpointercapture']) {
      stick.addEventListener(type, e => trace.push([e.type, e.pointerId, e.isTrusted]))
    }
    stick.addEventListener('pointercancel', () => { window.cancelTransform = stick.firstElementChild.style.transform })
    const rect = stick.getBoundingClientRect()
    return [rect.x + rect.width / 2, rect.y + rect.height / 2]
  })()`)

  const a = { id: 1, x: x - 25, y: y + 8 }
  const b = { id: 2, x: x + 22, y: y - 9 }
  const movedA = { ...a, x: x - 37, y: y - 27 }
  const movedB = { ...b, x: x + 36, y: y - 42 }
  type Touch = typeof a
  const touch = async (type: string, ...touchPoints: Touch[]) => {
    await send('Input.dispatchTouchEvent', { type, touchPoints })
    await js('new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))')
  }
  const thumb = () => js(`(() => {
    const { m41, m42 } = new DOMMatrix(stick.firstElementChild.style.transform || undefined)
    return [m41, m42].map(Math.round)
  })()`)
  const events = () => js('trace')
  const failures: string[] = []
  function expect(label: string, actual: unknown, expected: unknown) {
    try { assert.deepEqual(actual, expected) }
    catch { failures.push(`${label}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`) }
  }

  if (recording) browser('record', 'start', recording, '--fps', '15')
  for (const ending of ['release', 'lose capture', 'release then cancel'] as const) {
    if (recording && ending === 'lose capture') browser('record', 'stop')
    for (const first of ['owner', 'non-owner'] as const) {
      const label = `${ending}, ${first} first`
      await js('trace.length = 0')
      await touch('touchStart', a)
      await touch('touchStart', b)
      const downs = await events()
      assert.equal(downs.length, 2)
      const [[, owner], [, other]] = downs
      assert.notEqual(owner, other, 'Chromium must generate distinct pointer IDs')
      assert.deepEqual(downs, [['pointerdown', owner, true], ['pointerdown', other, true]])
      const afterSecond = await thumb()
      // B moves while waiting. A handoff should use this latest position, not B's down position.
      // Move A too so Chromium processes its pending capture before we try to release it.
      await touch('touchMove', movedA, movedB)
      await touch('touchMove', a, movedB)
      const afterWaitingMove = await thumb()
      const ownerFirst = first === 'owner'
      const end = async (point: Touch, id: number, last = false) => {
        if (ending === 'release then cancel' && last) await touch('touchCancel')
        else if (ending !== 'lose capture') await touch('touchEnd', point)
        else {
          await js(`stick.releasePointerCapture(${id})`)
          // Chromium reports capture loss on the next event for this pointer.
          await touch('touchMove', { ...point, y: point.y + 2 })
        }
        assert((await events()).some(([type, eventId, trusted]) => type === 'lostpointercapture' && eventId === id && trusted), `${label}: missing trusted capture loss for ${id}`)
      }
      await end(ownerFirst ? a : movedB, ownerFirst ? owner : other)
      expect(`${label}: thumb immediately after first end`, await thumb(), ownerFirst ? [22, -26] : [-25, 8])
      await touch('touchMove', ownerFirst ? { ...b, y: y - 21 } : movedA)
      expect(`${label}: surviving finger still steers`, await thumb(), ownerFirst ? [22, -21] : [-27, -20])
      await end(ownerFirst ? { ...b, y: y - 21 } : movedA, ownerFirst ? other : owner, true)
      expect(`${label}: last end centers thumb`, await thumb(), [0, 0])
      if (ending === 'lose capture') await touch('touchEnd')
      expect(`${label}: second down does not steal`, afterSecond, [-25, 8])
      expect(`${label}: second move does not steal`, afterWaitingMove, [-25, 8])
      if (ending !== 'lose capture') {
        const ends = (await events()).filter(([type]) => type === 'pointerup' || type === 'pointercancel')
        assert.deepEqual(ends, [
          ['pointerup', ownerFirst ? owner : other, true],
          [ending === 'release' ? 'pointerup' : 'pointercancel', ownerFirst ? other : owner, true],
        ])
        if (ending === 'release then cancel') expect(`${label}: centers during pointercancel`, await js('cancelTransform'), '')
      }
      console.log(label)
    }
  }

  for (const first of [a, b]) {
    await js('trace.length = 0')
    await touch('touchStart', first)
    await touch('touchStart', first === a ? b : a)
    await touch('touchCancel')
    const seen = await events()
    const downs = seen.filter(([type]) => type === 'pointerdown')
    const cancels = seen.filter(([type]) => type === 'pointercancel')
    assert.deepEqual(cancels.map(([, id, trusted]) => [id, trusted]).sort(), downs.map(([, id]) => [id, true]).sort())
    expect('system cancel centers thumb', await thumb(), [0, 0])
    await touch('touchStart', a)
    expect('fresh touch steers after cancellation', await thumb(), [-25, 8])
    await touch('touchEnd', a)
    console.log(`system cancel of both touches (first contact ${first.id}), then fresh touch`)
  }
  const escape = async () => {
    for (const type of ['keyDown', 'keyUp']) await send('Input.dispatchKeyEvent', { type, code: 'Escape', key: 'Escape' })
  }
  await touch('touchStart', a)
  await touch('touchStart', b)
  await escape()
  assert(await js('document.querySelector("#river dialog").open'), 'Escape pauses River Run')
  await escape()
  assert(!(await js('document.querySelector("#river dialog").open')), 'Escape resumes River Run')
  await touch('touchMove', movedA, movedB)
  expect('contacts held across pause no longer steer', await thumb(), [0, 0])
  await touch('touchEnd')
  await touch('touchStart', b)
  expect('fresh touch steers after resuming', await thumb(), [22, -9])
  await touch('touchEnd', b)
  console.log('pause and resume with two held touches, then fresh touch')
  assert.deepEqual(failures, [], failures.join('\n'))
} finally {
  socket?.close()
  try { browser('close') } finally { await vite.close() }
}
