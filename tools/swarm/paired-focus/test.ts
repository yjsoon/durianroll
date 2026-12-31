import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { createServer } from 'vite'

const server = await createServer({ server: { host: '127.0.0.1', watch: null, hmr: false } })
const ab = async (...args: string[]) =>
  (await promisify(execFile)('agent-browser', ['--session', `focus-${process.pid}`, ...args])).stdout.trim()
const js = async <T>(code: string): Promise<T> => JSON.parse(await ab('eval', code))
const wait = (code: string) => ab('wait', '--fn', code)
const click = (name: string) => ab('find', 'role', 'button', 'click', '--name', name, '--exact')
const active = 'document.activeElement.textContent.trim()'
const seed = JSON.stringify({ x: -2637, z: 0, d: 1.24, count: 15, elapsed: 3, taken: ['h0', 'h1'], onDeck: true, yaw: 2.479 })
const saveKey = 'sgMarketSave'
const frames = 'advance()'
const button = (n: number, pressed: boolean) => js(`(gp.buttons[${n}].pressed = ${pressed}, ${frames})`)
const tap = async (n: number) => {
  await button(n, true)
  await button(n, false)
}

let cdp: WebSocket | undefined
try {
  await server.listen()
  const origin = server.resolvedUrls!.local[0]
  await ab('open', origin + 'notices.txt')
  await ab('set', 'viewport', '800', '640', '2')
  const { port } = new URL(await ab('get', 'cdp-url'))
  const pages = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()
  const page = pages.find((p: { url: string }) => p.url === origin + 'notices.txt')
  assert(page, 'Could not find the Chromium test tab')
  const socket = cdp = new WebSocket(page.webSocketDebuggerUrl)
  await new Promise<void>((resolve, reject) => {
    socket.onopen = () => resolve()
    socket.onerror = () => reject(Error('Could not connect to Chromium'))
  })
  let seq = 0
  const send = (method: string, params: object) => new Promise<void>((resolve, reject) => {
    const id = ++seq
    socket.onmessage = (event) => {
      const reply = JSON.parse(event.data)
      if (reply.id !== id) return
      if (reply.error) reject(Error(reply.error.message))
      else resolve()
    }
    socket.send(JSON.stringify({ id, method, params }))
  })
  // Supply the W3C pad at the browser input boundary. Main still polls it
  // and the browser still handles Tab, touch, modal focus and WebGL events.
  const fixture = () => {
    let frame: FrameRequestCallback | undefined
    const gp = {
      index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0],
      buttons: Array.from({ length: 16 }, () => ({ pressed: false, value: 0 })),
    }
    Object.assign(window, {
      gp,
      requestAnimationFrame(callback: FrameRequestCallback) {
        frame = callback
        return 1
      },
      advance() {
        frame?.(performance.now())
        return true
      },
    })
    Object.assign(navigator, { getGamepads() { return [gp] } })
  }
  await send('Page.enable', {})
  await send('Page.addScriptToEvaluateOnNewDocument', { source: `(${fixture})()` })
  const boot = async (query = '') => {
    await js(`(localStorage.setItem('${saveKey}', ${JSON.stringify(seed)}), true)`)
    await send('Page.navigate', { url: origin + query })
    await wait('window.gp && document.querySelector("#splash")?.hidden && !document.querySelector("#menu").open')
    await ab('press', 'Escape')
    await js(frames)
    assert(await js(menuOpen), 'Escape did not open Pause')
  }
  const focus = (name: string) => `${active} === ${JSON.stringify(name)}`
  const marked = (name: string) => `document.querySelector('#menu .pad-focus')?.textContent.trim() === ${JSON.stringify(name)}`
  const menuOpen = `document.querySelector('#menu').open`
  const cases = {
    async keyboard() {
      await boot()
      await click('Start over')
      await tap(13)
      assert(await js(focus('Restart roll')), 'D-pad did not reach Restart roll')
      await ab('press', 'Shift+Tab')
      assert(await js(focus('Keep rolling')), 'Shift+Tab did not focus Keep rolling')
      const before = await js(`localStorage.getItem('${saveKey}')`)
      assert(before, 'The test must start with a saved roll')
      await tap(0)
      assert.equal(await js(`localStorage.getItem('${saveKey}')`), before, 'A deleted the saved roll')
      assert.equal(await js(menuOpen), false, 'A did not choose Keep rolling')

      await ab('press', 'Escape')
      await click('Start over')
      assert.equal(await js(`document.activeElement.closest('#menu') !== null`), false)
      await tap(0)
      assert(await js(`${menuOpen} && ${focus('Keep rolling')}`), 'An unfocused A must only set focus')
      await tap(0)
      assert.equal(await js(menuOpen), false, 'A did not activate the newly focused button')
    },
    async touch() {
      await send('Emulation.setTouchEmulationEnabled', { enabled: true })
      await boot()
      await tap(13)
      const [x, y] = await js<[number, number]>(`(() => {
        const summary = document.querySelector('#menu summary')
        summary.scrollIntoView({block: 'center'})
        const box = summary.getBoundingClientRect()
        return [box.x + box.width / 2, box.y + box.height / 2]
      })()`)
      await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] })
      await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
      const detailsOpen = `document.querySelector('#menu details')?.open`
      await wait(`${focus('How to play')} && ${detailsOpen}`)
      await tap(0)
      await send('Emulation.setTouchEmulationEnabled', { enabled: false })
      assert(await js(menuOpen), 'A clicked the pre-touch target')
      assert.equal(await js(detailsOpen), false, 'A did not activate the touched summary')
    },
    async recovery() {
      await boot('?at=1.27850,103.84966&heading=30&d=2')
      const before = await js(`localStorage.getItem('${saveKey}')`)
      assert(before, 'The trip test must start with a saved roll')
      for (let i = 0; i < 30 && !(await js(focus('Back to my roll'))); i++) await tap(12)
      assert(await js(marked('Back to my roll')), 'D-pad did not mark the trip exit')
      await js(`(document.querySelector('#menu .primary').focus(), true)`)
      assert(await js(focus('Resume')), 'Resume must have real DOM focus before recovery')
      await js(`(window.glLoss = document.querySelector('#view').getContext('webgl2').getExtension('WEBGL_lose_context'), glLoss.loseContext(), true)`)
      const recoverOpen = `document.querySelector('#recover').open`
      await wait(recoverOpen)
      // Press before restore, so the first poll must not interpret it as a new A.
      await js('(gp.buttons[0].pressed = true, glLoss.restoreContext(), true)')
      await wait(`!${recoverOpen}`)
      await js(frames)
      assert(await js('location.search.includes("at=") && ' + menuOpen), 'Held A activated an action after restore')
      assert(await js(focus('Resume')), 'Recovery did not return DOM focus to Resume')
      assert.equal(await js(marked('Back to my roll')), false, 'Recovery kept stale gamepad selection')
      await button(0, false)
      await tap(0)
      assert(await js('location.search.includes("at=") && !' + menuOpen), 'Fresh A did not resume the trip')
      assert.equal(await js(`localStorage.getItem('${saveKey}')`), before, 'Trip changed the main slot')
    },
  }
  const failures = []
  for (const [name, run] of Object.entries(cases)) {
    if (process.argv[2] && process.argv[2] !== name) continue
    try {
      await run()
      console.log(`${name}: passed`)
    } catch (error) {
      console.error(`${name}:`, error)
      failures.push(name)
    }
  }
  assert.deepEqual(failures, [])
} finally {
  cdp?.close()
  await ab('close').catch(() => {})
  await server.close()
}
