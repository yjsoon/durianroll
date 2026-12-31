// Real WebGL census against a local Vite preview. Chromium through
// agent-browser and its debugging protocol, local content only.
//   node tools/swarm/heap-check/browser.mjs <out.json> [url] [laps] [stops] [travel|watch]
// `watch` follows ?watch=full to the result and samples every 15 s; laps is then a cap in minutes.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import { setTimeout as delay } from 'node:timers/promises'

const [out, url = 'http://localhost:4189/', laps = '8', stops = '6', mode = 'travel'] = process.argv.slice(2)
assert(out, 'usage: browser.mjs <out.json> [url] [laps] [stops]')
const ab = (...args) =>
  execFileSync('agent-browser', ['--session', `heap-${process.pid}`, ...args], { encoding: 'utf8' }).trim()
const circuit = ['Chinatown', 'Kallang', 'Toa Payoh', 'Changi', 'Queenstown', 'Orchard', 'Woodlands', 'East Coast']
  .slice(0, +stops)

function probe() {
  // Three r180 announces its renderer to the devtools extension.
  window.__THREE_DEVTOOLS__ = new EventTarget()
  __THREE_DEVTOOLS__.addEventListener('observe', ({ detail }) => {
    if (detail.isWebGLRenderer) window.renderer = detail
  })
  // Count live GL objects at the driver boundary as well as in Three.
  const live = (window.glLive = { buffers: 0, textures: 0, vaos: 0, programs: 0 })
  const proto = WebGL2RenderingContext.prototype
  for (const [make, drop, key] of [
    ['createBuffer', 'deleteBuffer', 'buffers'],
    ['createTexture', 'deleteTexture', 'textures'],
    ['createVertexArray', 'deleteVertexArray', 'vaos'],
    ['createProgram', 'deleteProgram', 'programs'],
  ]) {
    const create = proto[make],
      remove = proto[drop]
    proto[make] = function (...a) {
      live[key]++
      return create.apply(this, a)
    }
    proto[drop] = function (o) {
      if (o) live[key]--
      return remove.call(this, o)
    }
  }
  window.measure = () => ({
    ...renderer.info.memory,
    programs: renderer.info.programs.length,
    gl: { ...live },
    canvases: document.querySelectorAll('canvas').length,
    stored: Object.entries(localStorage).reduce((n, [k, v]) => n + k.length + v.length, 0),
    save: (localStorage.sgMarketSave || '').length,
    count: document.getElementById('count')?.textContent,
  })
}

const rows = []
try {
  ab('open', 'about:blank')
  ab('set', 'viewport', '960', '540', '1')
  const { port } = new URL(ab('get', 'cdp-url'))
  const tabs = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()
  const ws = new WebSocket(tabs.find((t) => t.type === 'page').webSocketDebuggerUrl)
  await new Promise((resolve) => (ws.onopen = resolve))
  let seq = 0
  const waiting = new Map()
  ws.onmessage = (e) => {
    const answer = JSON.parse(e.data)
    const job = waiting.get(answer.id)
    if (!job) return
    waiting.delete(answer.id)
    if (answer.error) job.reject(Error(answer.error.message))
    else job.resolve(answer.result)
  }
  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      const id = ++seq
      waiting.set(id, { resolve, reject })
      ws.send(JSON.stringify({ id, method, params }))
    })
  async function js(expression) {
    const reply = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })
    if (reply.exceptionDetails) throw Error(reply.exceptionDetails.exception?.description ?? expression)
    return reply.result.value
  }
  async function wait(expression, limit = 90000) {
    const start = Date.now()
    while (!(await js(expression))) {
      if (Date.now() - start > limit) throw Error('timed out: ' + expression)
      await delay(100)
    }
  }
  const key = async (type, code, k) => send('Input.dispatchKeyEvent', { type, code, key: k })
  await send('Page.enable')
  await send('Page.addScriptToEvaluateOnNewDocument', { source: `(${probe})()` })
  await send('Page.navigate', { url: new URL(mode === 'watch' ? '?watch=full' : '?pace=free', url).href })
  await wait('document.querySelector("#splash")?.hidden && !!window.renderer')
  const device = await js(`(() => { const gl = renderer.getContext(), e = gl.getExtension('WEBGL_debug_renderer_info')
    return gl.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : gl.RENDERER) })()`)
  console.log(device)
  const sample = async (extra) => {
    await send('HeapProfiler.collectGarbage')
    await delay(300)
    await send('HeapProfiler.collectGarbage')
    const { usedSize } = await send('Runtime.getHeapUsage')
    const dom = await send('Memory.getDOMCounters')
    rows.push({ ...extra, heap: usedSize, nodes: dom.nodes, listeners: dom.jsEventListeners, ...(await js('measure()')) })
    console.log(JSON.stringify(rows.at(-1)))
    writeFileSync(out, JSON.stringify({ device, url, mode, circuit: mode === 'watch' ? undefined : circuit, rows }, null, 1))
  }
  const began = Date.now()
  while (mode === 'watch') {
    await delay(15000)
    const state = await js(`(() => { const stamp = document.getElementById('stamp')?.textContent ?? ''
      return { stamp, size: document.getElementById('size')?.textContent, done: /^(Win|Got)/.test(stamp) } })()`)
    await sample({ s: Math.round((Date.now() - began) / 1000), ...state })
    if (state.done || Date.now() - began > +laps * 60000) break
  }
  for (let lap = 0; mode !== 'watch' && lap <= +laps; lap++) {
    for (const stop of circuit) {
      await key('keyDown', 'KeyM', 'm')
      await key('keyUp', 'KeyM', 'm')
      await wait('menu.open && document.querySelectorAll("#menu .destinations button").length > 20')
      const found = await js(`(() => { const b = [...document.querySelectorAll('#menu .destinations button')]
        .find((b) => b.textContent.trim() === ${JSON.stringify(stop)}); b?.click(); return !!b })()`)
      assert(found, 'no destination ' + stop)
      await wait('!menu.open')
      await key('keyDown', 'KeyW', 'w')
      await delay(1500)
      await key('keyUp', 'KeyW', 'w')
    }
    await sample({ lap })
  }
  ws.close()
} finally {
  ab('close')
}
