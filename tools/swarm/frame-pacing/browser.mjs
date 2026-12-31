// Node 24 and agent-browser. No benchmark code in the shipped entry point.
import { execFileSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { setTimeout as delay } from 'node:timers/promises'
import assert from 'node:assert/strict'

const [out, url = 'http://localhost:4189/', device = 'desktop'] = process.argv.slice(2)
const mobile = device === 'phone'
const width = mobile ? 390 : 960, height = mobile ? 844 : 540
const ab = (...args) => execFileSync('agent-browser', ['--session', 'pacing', ...args], { encoding: 'utf8' }).trim()
mkdirSync(out, { recursive: true })

function probe() {
  const info = window.probe = { frames: [], workers: [], ready: 0, renderer: '', done: false }
  const pending = new Map()
  const now = () => performance.now()
  window.Worker = class extends Worker {
    constructor(...args) {
      super(...args)
      this.addEventListener('message', ({ data }) => {
        info.workers.push([data.name, now() - pending.get(data.name), pending.size])
        pending.delete(data.name)
      })
    }
    postMessage(name, ...args) {
      pending.set(name, now())
      super.postMessage(name, ...args)
    }
  }
  let calls = 0, triangles = 0
  const gl = WebGL2RenderingContext.prototype
  for (const method of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) {
    const fn = gl[method]
    gl[method] = function (...args) {
      calls++
      if (args[0] === this.TRIANGLES) triangles += args[method.includes('Arrays') ? 2 : 1] / 3 * (method.endsWith('Instanced') ? args.at(-1) : 1)
      return fn.apply(this, args)
    }
  }
  const request = requestAnimationFrame
  let prior, clock
  window.requestAnimationFrame = cb => request(stamp => {
    if (!document.getElementById('splash')?.hidden) return cb(stamp)
    const n = info.frames.length
    if (n === 0) {
      const canvas = document.getElementById('view')
      const ctx = canvas.getContext('webgl2')
      const ext = ctx?.getExtension('WEBGL_debug_renderer_info')
      info.renderer = ctx ? ctx.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : ctx.RENDERER) : 'Lite'
      info.ready = now()
      info.coarse = matchMedia('(pointer: coarse)').matches
      info.dpr = devicePixelRatio
      info.entry = document.querySelector('script[type=module]').src.split('/').pop()
      prior = info.ready
      clock = stamp
    }
    if (n === (info.renderer === 'Lite' ? 150 : 5)) {
      info.done = true
      info.hud = document.getElementById('hud').innerText.slice(0, 200)
      info.elapsed = document.getElementById('stamp').textContent
      info.heap = performance.memory?.usedJSHeapSize
      info.resources = performance.getEntriesByType('resource').map(r => [new URL(r.name).pathname, r.encodedBodySize, r.transferSize])
      return
    }
    calls = triangles = 0
    const start = now()
    // Keep input timing and adaptive-quality windows identical on slow hosts.
    cb(clock + n * 120)
    info.frames.push([start - prior, now() - start, calls, triangles, pending.size, document.getElementById('view').width])
    prior = start
  })
}

try {
  ab('open', 'about:blank')
  ab('set', 'viewport', String(width), String(height), '2')
  const { port } = new URL(ab('get', 'cdp-url'))
  const tabs = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()
  const ws = new WebSocket(tabs.find(t => t.type === 'page').webSocketDebuggerUrl)
  await new Promise(resolve => ws.onopen = resolve)
  let seq = 0
  function send(method, params = {}) {
    const id = ++seq
    return new Promise((resolve, reject) => {
      ws.onmessage = e => {
        const answer = JSON.parse(e.data)
        if (answer.id !== id) return
        if (answer.error) reject(Error(answer.error.message))
        else resolve(answer.result)
      }
      ws.send(JSON.stringify({ id, method, params }))
    })
  }
  const evaluate = async expression => (await send('Runtime.evaluate', { expression, returnByValue: true })).result.value
  await send('Emulation.setDeviceMetricsOverride', { width, height, mobile, deviceScaleFactor: 2 })
  await send('Emulation.setTouchEmulationEnabled', { enabled: mobile })
  await send('Emulation.setCPUThrottlingRate', { rate: mobile ? 2 : 1 })
  await send('Page.enable')
  await send('Page.addScriptToEvaluateOnNewDocument', { source: `(${probe})()` })
  await send('Network.clearBrowserCache')
  for (const phase of ['cold', 'warm']) {
    await send('Page.navigate', { url: new URL('?watch=full', url).href })
    const start = Date.now()
    while (true) {
      await delay(500)
      assert(await evaluate('!!window.probe'), 'missing instrumentation')
      const ready = await evaluate('window.probe?.ready')
      if (ready && (phase === 'cold' || await evaluate('window.probe.done'))) break
      if (Date.now() - start > 240000) throw Error(await evaluate('document.body.innerText'))
    }
    const result = await evaluate('window.probe')
    assert.equal(mobile, result.coarse)
    console.log(phase, result.entry, result.renderer, result.ready, result.frames.length, result.hud)
    writeFileSync(`${out}/${phase}.json`, JSON.stringify(result))
    if (phase === 'cold') {
      await send('Page.navigate', { url: 'about:blank' })
      await delay(500)
    }
  }
  ws.close()
} finally {
  ab('close')
}
