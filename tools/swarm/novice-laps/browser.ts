// Replay planned key holds into the real browser entry point. The only shim
// supplies the main animation callback's cadence; it can't see the game.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { lap, profiles, rates } from './laps'

const browserMatrix = [
  'wrong-way:20', 'seats-overshoot:30', 'second-helping:60', 'late-ramp-turn:30',
  'straight:20', 'hesitate:20', 'counter-glance:30', 'counter-overshoot:30',
  'seats-glance:20', 'boost-then-lift:20',
]
const [out, url = 'http://127.0.0.1:4189/', selection = browserMatrix.join(',')] = process.argv.slice(2)
assert(out, 'Pass an output directory for screenshots and the browser log')
const runs = selection === 'all' ? rates.flatMap(hz => profiles.map(({ id }) => `${id}:${hz}`)) : selection.split(',')
const ab = (...args: string[]) => execFileSync('agent-browser', ['--session', 'novice-laps', '--args', '--disable-webgl', ...args], { encoding: 'utf8' }).trim()
mkdirSync(out, { recursive: true })

const clock = `(() => {
  const live = window.requestAnimationFrame.bind(window)
  let next, zero = 0, frame = 0
  const changes = { pickup: [], impact: [], toasts: [], count: [] }
  const previous = {}
  window.requestAnimationFrame = (cb) => {
    if (!document.getElementById('hud') || document.getElementById('hud').hidden) return live(cb)
    if (!next && !frame) zero = performance.now()
    next = cb
    return 1
  }
  Object.assign(window, { lapClock: {
    ready: () => !!next,
    painted: () => new Promise(resolve => live(() => live(resolve))),
    changes,
    tick(count, hz) {
      for (let i = 0; i < count; i++) {
        if (!next) throw Error('Missing game animation callback')
        const cb = next
        next = undefined
        const time = ++frame / hz
        cb(zero + time * 1000)
        for (const id of Object.keys(changes)) {
          const el = document.getElementById(id)
          const label = el && !el.hidden ? el.textContent.trim() : ''
          if (label !== previous[id]) {
            changes[id].push([time, label])
            previous[id] = label
          }
        }
      }
    },
  } })
})()`

let ws: WebSocket | undefined
try {
  ab('open', 'about:blank')
  const { port } = new URL(ab('get', 'cdp-url'))
  const browser = await (await fetch(`http://127.0.0.1:${port}/json/version`)).json()
  const socket = ws = new WebSocket(browser.webSocketDebuggerUrl)
  await new Promise<void>((resolve, reject) => { socket.onopen = () => resolve(); socket.onerror = reject })
  let seq = 0
  const pending = new Map<number, { resolve: (result: any) => void; reject: (error: Error) => void }>()
  socket.onmessage = ({ data }) => {
    const answer = JSON.parse(data)
    const call = pending.get(answer.id)
    if (!call) return
    pending.delete(answer.id)
    if (answer.error) call.reject(Error(answer.error.message))
    else call.resolve(answer.result)
  }
  socket.onclose = () => { for (const call of pending.values()) call.reject(Error('Browser closed')) }
  const send = (method: string, params = {}, sessionId?: string) => new Promise<any>((resolve, reject) => {
    const id = ++seq
    pending.set(id, { resolve, reject })
    socket.send(JSON.stringify({ id, method, params, sessionId }))
  })
  const results = []
  for (const spec of runs) {
    const [id, rate] = spec.split(':')
    const p = profiles.find((p) => p.id === id)
    const hz = rates.find((h) => h === Number(rate))
    assert(p && hz, `Unknown lap: ${spec}`)
    const plan = lap(p, hz)
    // Give each lap a new incognito context so pagehide autosaves can't leak.
    const { browserContextId } = await send('Target.createBrowserContext', { disposeOnDetach: true })
    const { targetId } = await send('Target.createTarget', { url: 'about:blank', browserContextId })
    const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true })
    const page = (method: string, params = {}) => send(method, params, sessionId)
    const evaluate = async (expression: string) => {
      const reply = await page('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })
      if (reply.exceptionDetails) throw Error(reply.result.description ?? reply.exceptionDetails.text)
      return reply.result.value
    }
    await send('Target.activateTarget', { targetId })
    await page('Page.enable')
    await page('Emulation.setDeviceMetricsOverride', { width: 720, height: 450, mobile: false, deviceScaleFactor: 2 })
    await page('Page.addScriptToEvaluateOnNewDocument', { source: clock })
    await page('Page.navigate', { url })
    const deadline = Date.now() + 120_000
    while (!(await evaluate('window.lapClock?.ready()'))) {
      assert.notEqual(await evaluate('document.getElementById("hud")?.hidden === false && !window.lapClock'), true, 'Missing replay clock')
      if (Date.now() > deadline) throw Error(`Market did not start: ${await evaluate('document.body.innerText')}`)
      await delay(150)
    }
    assert(await evaluate('localStorage.getItem("sgMarketSave") === null'), `${spec}: not a fresh market save`)
    assert.match(await evaluate('document.querySelector("#count").textContent'), /0 picked up/)
    assert.equal(await evaluate('devicePixelRatio'), 2)

    const cues = new Map<number, string>()
    if (id === 'wrong-way') cues.set(6 * hz, 'rear-wall')
    if (id === 'seats-overshoot') cues.set(1.8 * hz, 'toss')
    if (id === 'second-helping') {
      cues.set(4.8 * hz, 'ready')
      cues.set(7.1 * hz, 'bonus')
    }
    if (id === 'late-ramp-turn') cues.set(Math.round((plan.ramp! + 1.3) * hz), 'ramp')
    const total = Math.round((plan.end.time + 0.6) * hz)
    cues.set(total, 'exit')
    let frame = 0, held = ''
    async function keys(next: string) {
      for (const [symbols, type] of [[held, 'keyUp'], [next, 'rawKeyDown']]) {
        for (const key of symbols) {
          if ((type === 'keyUp' ? next : held).includes(key)) continue
          await page('Input.dispatchKeyEvent', {
            type, code: key === '+' ? 'ShiftLeft' : `Key${key}`,
            key: key === '+' ? 'Shift' : key.toLowerCase(), windowsVirtualKeyCode: key === '+' ? 16 : key.charCodeAt(0),
          })
        }
      }
      held = next
    }
    const beats = [...plan.inputs, { frame: Math.round(plan.end.time * hz), keys: '' }, { frame: total, keys: '' }]
    for (const beat of beats) {
      while (frame < beat.frame) {
        const next = Math.min(frame + 20, beat.frame, ...Array.from(cues.keys()).filter((f) => f > frame))
        await evaluate(`lapClock.tick(${next - frame}, ${hz})`)
        frame = next
        if (cues.has(frame)) {
          await evaluate('lapClock.painted()')
          const { data } = await page('Page.captureScreenshot', { format: 'webp', quality: 78 })
          assert(data, `No picture for ${spec} ${cues.get(frame)}`)
          writeFileSync(join(out, `${id}-${hz}-${cues.get(frame)}.webp`), Buffer.from(data, 'base64'))
        }
      }
      await keys(beat.keys)
    }
    const { pickup, impact, toasts, count } = await evaluate('lapClock.changes') as Record<string, [number, string][]>
    const first = pickup.find(([, text]) => text)
    const exit = toasts.find(([, text]) => /Turn left.*(?:Tiong Bahru Road|fruit crates)/.test(text))
    const result = { id, hz, first, exit, impact, count: count.at(-1), pictures: [...cues.values()] }
    results.push(result)
    writeFileSync(join(out, 'browser.json'), JSON.stringify(results, null, 2) + '\n')
    console.log(spec, JSON.stringify(result))
    assert(first && first[0] - plan.firstMove! < 1.7, `${spec}: no prompt pickup banner`)
    assert(exit, `${spec}: missing street arrival toast`)
    if (id === 'second-helping') assert(impact.some(([, text]) => /Kopitiam stool.*\+250/.test(text)), `${spec}: no stool reward`)
    if (id === 'seats-overshoot') assert(impact.some(([, text]) => /Catch the kopi peng/.test(text)), `${spec}: no toss cue`)
    await send('Target.disposeBrowserContext', { browserContextId })
  }
} finally {
  ws?.close()
  ab('close')
}
