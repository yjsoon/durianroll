import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'

// Each beat holds exactly these keys for this many seconds. W stays down
// across W/WA transitions.
type Beat = [seconds: number, keys: string]
const routes: { id: string; beats: Beat[]; pair: string; paid: boolean }[] = [
  { id: 'early-left', beats: [[3.5, 'W'], [.55, 'WA'], [1.2, 'W']], pair: 'Puff + bandung', paid: true },
  { id: 'late-left', beats: [[4.4, 'W'], [.55, 'WA'], [1.2, 'W']], pair: 'Puff + bandung', paid: false },
  { id: 'reverse', beats: [[5.5, 'W'], [1, 'SA'], [1.3, 'S']], pair: 'Puff + bandung', paid: true },
  { id: 'toast', beats: [[.2, 'W'], [.55, 'WA'], [2.75, 'W'], [.55, 'WA'], [1.2, 'W']], pair: 'Toast + cane', paid: true },
]
const [url = 'http://127.0.0.1:4188/', out, only] = process.argv.slice(2)
assert(!only || routes.some(({ id }) => id === only), `Unknown route: ${only}`)
if (out) mkdirSync(out, { recursive: true })
const session = `errands-${process.pid}`
const ab = (...args: string[]) => execFileSync('agent-browser', [
  '--session', session, '--args', '--disable-webgl', ...args,
], { encoding: 'utf8', timeout: 30_000 }).trim()

// The shim supplies the animation cadence and samples only the visible HUD.
// It can't access Game. All steering goes through Chromium keyboard input.
const clock = `(() => {
  const live = window.requestAnimationFrame.bind(window)
  let pending, loop, start, frame = 0
  window.requestAnimationFrame = (cb) => {
    if (document.getElementById('hud')?.hidden !== false || (loop && cb !== loop)) return live(cb)
    if (!loop) { loop = cb; start = performance.now() }
    pending = cb
    return 1
  }
  const log = { order: [], pickup: [] }
  const read = (id) => {
    const el = document.getElementById(id)
    const visible = id === 'chope' ? el?.querySelector('.step') : el
    return !el || el.hidden || !visible ? '' : visible.innerText.trim().replace(/\\s+/g, ' ')
  }
  window.errands = {
    ready: () => !!pending,
    read, log,
    tick(count, hz, stop) {
      for (let i = 1; i <= count; i++) {
        if (!pending) throw Error('Missing gameplay frame')
        const cb = pending
        pending = undefined
        cb(start + ++frame * 1000 / hz)
        const row = document.getElementById('chope')
        const order = [read('chope'), !row.hidden && row.querySelector('i')?.hidden === false]
        const pickup = read('pickup')
        if (JSON.stringify(log.order.at(-1)?.slice(1)) !== JSON.stringify(order)) log.order.push([frame, ...order])
        if (log.pickup.at(-1)?.[1] !== pickup) log.pickup.push([frame, pickup])
        if (stop && order[0].includes(stop)) return i
      }
      return count
    },
  }
})()`

let socket: WebSocket | undefined
try {
  ab('open', 'about:blank')
  const { host } = new URL(ab('get', 'cdp-url'))
  const browser = await (await fetch(`http://${host}/json/version`)).json()
  const ws = socket = new WebSocket(browser.webSocketDebuggerUrl)
  await new Promise<void>((resolve, reject) => { ws.onopen = () => resolve(); ws.onerror = reject })
  let seq = 0
  const pending = new Map<number, (answer: { error?: { message: string }; result: any }) => void>()
  ws.onmessage = ({ data }) => {
    const answer = JSON.parse(data)
    pending.get(answer.id)?.(answer)
  }
  const send = (method: string, params = {}, sessionId?: string) => new Promise<any>((resolve, reject) => {
    const id = ++seq
    const timer = setTimeout(() => {
      pending.delete(id)
      reject(Error(`Chromium timed out: ${method}`))
    }, 120_000)
    pending.set(id, ({ result, error }) => {
      clearTimeout(timer)
      pending.delete(id)
      if (error) reject(Error(`${method}: ${error.message}`))
      else resolve(result)
    })
    ws.send(JSON.stringify({ id, method, params, sessionId }))
  })

  for (const hz of [30, 60]) for (const route of routes.filter(({ id }) => !only || id === only)) {
    const { id, beats, pair, paid } = route
    const tag = `${id}-${hz}`
    const { browserContextId } = await send('Target.createBrowserContext', { disposeOnDetach: true })
    const { targetId } = await send('Target.createTarget', { url: 'about:blank', browserContextId })
    const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true })
    const page = (method: string, params = {}) => send(method, params, sessionId)
    const evaluate = async (expression: string) => {
      const reply = await page('Runtime.evaluate', { expression, returnByValue: true })
      if (reply.exceptionDetails) throw Error(reply.result.description ?? reply.exceptionDetails.text)
      return reply.result.value
    }
    const picture = async (label: string) => {
      if (!out || hz !== 60) return
      const { data } = await page('Page.captureScreenshot', { format: 'webp', quality: 80 })
      writeFileSync(join(out, `${id}-${label}.webp`), Buffer.from(data, 'base64'))
    }
    await send('Target.activateTarget', { targetId })
    await page('Page.enable')
    await page('Emulation.setDeviceMetricsOverride', { width: 800, height: 500, mobile: false, deviceScaleFactor: 2 })
    await page('Page.addScriptToEvaluateOnNewDocument', { source: clock })
    await page('Page.navigate', { url })
    const deadline = Date.now() + 120_000
    while (!(await evaluate('window.errands?.ready()'))) {
      assert(!await evaluate('document.getElementById("hud")?.hidden === false && !window.errands'), `${tag}: replay clock did not install`)
      assert(Date.now() < deadline, `${tag}: market did not load`)
      await delay(100)
    }
    assert.equal(await evaluate('localStorage.getItem("sgMarketSave")'), null, tag)
    assert.match(await evaluate('errands.read("count")'), /0 picked up/, tag)
    assert.match(await evaluate('errands.read("district")'), /Tiong Bahru Market/, tag)
    // The initial HUD setup precedes the camera's first world matrix.
    // Sample one idle frame before checking the projected tissue pin.
    await evaluate(`errands.tick(1, ${hz})`)
    const opening = await evaluate('errands.read("chope")')
    assert.equal(opening, '1/4 Chope with tissues', `${tag}: meal prompt at spawn`)
    assert(await evaluate(`(() => {
      const meal = document.getElementById('chope')
      return meal.classList.contains('teaching') && !meal.querySelector('i').hidden &&
        !meal.querySelector('.meal-pin').hidden && document.getElementById('tips').hidden &&
        document.getElementById('target').hidden && meal.scrollWidth <= meal.clientWidth + 1
    })()`), `${tag}: a single ticket and a visible food pin`)

    let held = '', captured = false
    const keys = async (next: string) => {
      for (const [letters, other, type] of [[held, next, 'keyUp'], [next, held, 'rawKeyDown']]) {
        for (const letter of letters) if (!other.includes(letter)) {
          await page('Input.dispatchKeyEvent', {
            type, code: `Key${letter}`, key: letter.toLowerCase(), windowsVirtualKeyCode: letter.charCodeAt(0),
          })
        }
      }
      held = next
    }
    for (const [index, [seconds, input]] of [...beats, [.3, ''] as Beat].entries()) {
      await keys(input)
      let left = Math.round(seconds * hz)
      while (left > 0) {
        const size = Math.min(hz, left)
        const stop = out && hz === 60 && !captured ? 'Tray returned!' : ''
        const stepped = await evaluate(`errands.tick(${size}, ${hz}, ${JSON.stringify(stop)})`)
        left -= stepped
        if (stop && (await evaluate('errands.read("chope")')).includes(stop)) {
          await picture('returned')
          captured = true
        }
      }
      if (id === 'reverse' && index === 0) {
        assert.match(await evaluate('errands.read("chope")'), /4\/4 Back to TRAYS/, tag)
        await picture('straight-missed')
      }
      if (!paid && index === beats.length - 1) {
        assert.match(await evaluate('errands.read("chope")'), /4\/4 Back to TRAYS/, tag)
        await picture('missed')
      }
    }

    const log = await evaluate('errands.log') as { order: [number, string, boolean][]; pickup: [number, string][] }
    // Leaving the game invokes its normal pagehide save. Use a same-origin
    // static resource so we can read that save without booting another roll.
    const saveCheck = new URL('map/RIDE.txt', url).href
    await page('Page.navigate', { url: saveCheck })
    const saveDeadline = Date.now() + 10_000
    while (await evaluate('location.href') !== saveCheck) {
      assert(Date.now() < saveDeadline, `${tag}: did not leave the game`)
      await delay(50)
    }
    const saved = await evaluate(`(() => {
      const s = JSON.parse(localStorage.getItem('sgMarketSave'))
      return s && { returned: s.trayReturned === true, points: s.points }
    })()`)
    const order = log.order.filter(([, text]) => text)
    const result = { id, hz, order, earlyPickups: log.pickup.filter(([frame, text]) => frame <= 3 * hz && text), saved }
    console.log(JSON.stringify(result))
    const labels = order.map(([, text]) => text)
    assert.equal(labels[0], opening, tag)
    assert(order.some(([, text, arrow]) => text === '2/4 Choped! Find curry puff' && arrow), tag)
    const drinks = id === 'toast' ? 'Toast + sugarcane' : 'Puff + kopi or bandung'
    assert(order.some(([, text, arrow]) => text === '3/4 ' + drinks && arrow), tag)
    assert(order.some(([, text, arrow]) => text === `4/4 ${pair} · Find TRAYS` && arrow), tag)
    // The extra drink seen in the original trace should leave the matching cue in place.
    assert(!labels.some(text => text.startsWith('Extra drink')), tag)
    assert.deepEqual(labels.filter(text => text.includes('Tray returned!')), paid ? ['✓ +150 Tray returned!'] : [], tag)
    assert.equal(saved?.returned, paid, `${tag}: normal autosave disagrees with HUD`)
    await send('Target.disposeBrowserContext', { browserContextId })
  }
} finally {
  socket?.close()
  ab('close')
}
