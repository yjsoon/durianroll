// Run against a local Vite preview. Chromium, emulated touch, no production hooks.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { setTimeout as delay } from 'node:timers/promises'

const [out, url = 'http://localhost:4189/'] = process.argv.slice(2)
const ab = (...args) =>
  execFileSync('agent-browser', ['--session', `mile-${process.pid}`, ...args], { encoding: 'utf8' }).trim()
mkdirSync(out, { recursive: true })

function probe() {
  // Three r180 announces scenes and renderers to its devtools extension.
  window.__THREE_DEVTOOLS__ = new EventTarget()
  const scenes = []
  __THREE_DEVTOOLS__.addEventListener('observe', ({ detail }) => {
    if (detail.isScene) scenes.push(detail)
    if (detail.isWebGLRenderer) window.renderer = detail
  })
  const draws = []
  let calls = 0,
    triangles = 0,
    resized = 0
  for (const name of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced']) {
    const proto = WebGL2RenderingContext.prototype,
      fn = proto[name]
    proto[name] = function (...args) {
      calls++
      if (args[0] === this.TRIANGLES)
        triangles +=
          (args[name.includes('Arrays') ? 2 : 1] * (name.endsWith('Instanced') ? args.at(-1) : 1)) / 3
      return fn.apply(this, args)
    }
  }
  const proto = HTMLCanvasElement.prototype
  const desc = Object.getOwnPropertyDescriptor(proto, 'width')
  Object.defineProperty(proto, 'width', {
    ...desc,
    set(n) {
      if (this.id === 'view') resized++
      desc.set.call(this, n)
    },
  })
  const request = window.requestAnimationFrame
  window.requestAnimationFrame = (cb) =>
    request((t) => {
      const start = performance.now()
      const first = document.getElementById('splash')?.hidden && !window.ready
      if (first) {
        window.ready = start
        if (location.search === '?watch=full') document.getElementById('pause').click()
      }
      cb(t)
      if (calls) draws.push([calls, triangles, performance.now() - start])
      calls = triangles = 0
    })
  window.measure = () => {
    const objects = new Set()
    for (const scene of scenes)
      scene.traverse((o) => {
        if (o.isInstancedMesh) objects.add(o)
        if (o.geometry) objects.add(o.geometry)
        if (o.material?.map) objects.add(o.material.map)
        if (o.shadow?.map) objects.add(o.shadow.map)
      })
    const listeners = [...objects].map((o) => o._listeners?.dispose?.length || 0)
    const gl = renderer.getContext(),
      ext = gl.getExtension('WEBGL_debug_renderer_info')
    return {
      device: gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER),
      width: gl.drawingBufferWidth,
      height: gl.drawingBufferHeight,
      resized,
      ready,
      draws: draws.slice(-1),
      count: objects.size,
      max: Math.max(...listeners),
      callbacks: listeners.reduce((a, b) => a + b, 0),
      ...renderer.info.memory,
      label: document.getElementById('stamp').textContent,
    }
  }
}

try {
  ab('open', 'about:blank')
  ab('set', 'viewport', '390', '844', '2')
  const { port } = new URL(ab('get', 'cdp-url'))
  const tabs = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()
  const page = tabs.find((t) => t.type === 'page')
  const ws = new WebSocket(page.webSocketDebuggerUrl)
  await new Promise((resolve) => (ws.onopen = resolve))
  let seq = 0
  function send(method, params = {}) {
    const id = ++seq
    return new Promise((resolve, reject) => {
      ws.onclose = () => reject(Error('Chromium disconnected during ' + method))
      ws.onmessage = (e) => {
        const answer = JSON.parse(e.data)
        if (answer.id !== id) return
        if (answer.error) reject(Error(answer.error.message))
        else resolve(answer.result)
      }
      ws.send(JSON.stringify({ id, method, params }))
    })
  }
  async function js(expression) {
    const reply = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })
    if (reply.exceptionDetails) throw Error(reply.exceptionDetails.exception.description)
    return reply.result.value
  }
  async function wait(expression) {
    const start = Date.now()
    while (!(await js(expression))) {
      if (Date.now() - start > 60000) throw Error(expression + ': ' + (await js('document.body.innerText')))
      await delay(120)
    }
  }
  const size = (width, height) =>
    send('Emulation.setDeviceMetricsOverride', { width, height, mobile: true, deviceScaleFactor: 2 })
  const paint = () =>
    js('new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => r(true))))')
  const shot = async (name) => {
    const { data } = await send('Page.captureScreenshot', { format: 'png' })
    writeFileSync(`${out}/${name}.png`, Buffer.from(data, 'base64'))
  }
  await size(390, 844)
  await send('Emulation.setTouchEmulationEnabled', { enabled: true })
  await send('Page.enable')
  if (process.argv.includes('--album')) {
    // Keep the GL census (which intentionally references scenes) out of this run.
    await send('Page.navigate', { url })
    await wait('document.querySelector("#splash")?.hidden && window.view && !menu.open')
    await paint()
    assert(await js(`!!view.getContext('2d')`), 'Run --album with AGENT_BROWSER_ARGS=--disable-webgl')
    await js(`window.hiddenCount = 0; window.exhibits = [];
      document.addEventListener('visibilitychange', () => { if (document.hidden) hiddenCount++ })`)
    const touch = (type, y) =>
      send('Input.dispatchTouchEvent', { type, touchPoints: y ? [{ x: 90, y }] : [] })
    const key = async (code, key) => {
      for (const type of ['keyDown', 'keyUp']) await send('Input.dispatchKeyEvent', { type, code, key })
    }
    await touch('touchStart', 465)
    await touch('touchMove', 385)
    await wait('parseInt(count.textContent) > 0')
    await shot('rolling')
    await touch('touchEnd')
    const other = await send('Target.createTarget', { url: 'about:blank' })
    await wait('document.hidden && menu.open && hiddenCount > 0')
    await delay(500)
    await send('Target.activateTarget', { targetId: page.id })
    await send('Target.closeTarget', { targetId: other.targetId })
    await wait('!document.hidden && menu.open')
    const saved = await js('JSON.parse(localStorage.sgMarketSave)')
    assert(saved.count && saved.elapsed > 0)
    await paint()
    await shot('paused')
    await js(`document.querySelector('#close').click()`)
    const visits = []
    for (let visit = 1; visit <= 20; visit++) {
      await key('KeyC', 'c')
      await wait('menu.open && document.querySelector("#exhibit canvas")')
      await js(`exhibits.push(new WeakRef(document.querySelector('#exhibit canvas'))); following.click()`)
      await paint()
      if (visit === 1) await shot('collection')
      await js(`document.querySelector('#close').click()`)
      await key('Escape', 'Escape')
      await js(`document.querySelector('.day-trips').click()`)
      await wait('document.querySelectorAll(".trip-card").length > 0')
      await paint()
      if (visit === 1) await shot('stamps')
      await js(`document.querySelector('#close').click()`)
      await paint()
      assert(await js('!menu.open && !menu.childElementCount'))
      if ([1, 10, 20].includes(visit)) {
        await send('HeapProfiler.collectGarbage')
        visits.push({
          visit,
          ...(await send('Memory.getDOMCounters')),
          ...(await js(`({
          canvases: document.querySelectorAll('canvas').length, held: exhibits.filter(e => e.deref()).length,
          count: count.textContent, w: view.width, h: view.height })`)),
        })
      }
    }
    console.log(visits)
    assert(visits.every((v) => !v.held && v.canvases === visits[0].canvases))
    await send('Page.reload')
    await wait(
      '!window.exhibits && document.querySelector("#splash")?.hidden && parseInt(count.textContent) > 0',
    )
    await paint()
    assert.equal(await js('parseInt(count.textContent)'), visits.at(-1).count.split(' ')[0] * 1)
    await shot('reentry')
    writeFileSync(`${out}/album.json`, JSON.stringify(visits))
  } else {
    await send('Page.addScriptToEvaluateOnNewDocument', { source: `(${probe})()` })
    await send('Network.clearBrowserCache')
    const rows = []
    for (const phase of ['cold', 'warm']) {
      await send('Page.navigate', { url: new URL('?watch=full', url).href })
      await wait('!!window.ready')
      assert(await js(`matchMedia('(pointer: coarse)').matches && devicePixelRatio === 2`))
      await paint()
      rows.push(await js('measure()'))
      console.log(phase, rows.at(-1))
      if (phase === 'cold') {
        await send('Page.navigate', { url: 'about:blank' })
        await wait('!window.ready')
      }
    }
    await shot('portrait')
    await size(844, 390)
    await wait('innerWidth === 844 && view.width > view.height')
    await paint()
    await shot('landscape')
    rows.push(await js('measure()'))
    const prior = rows.at(-1)
    console.log('rotated', prior)
    assert(prior.width > prior.height && prior.label.startsWith('Paused'))
    for (let n = 1; n <= 5; n++) {
      await js(`window.loss = renderer.getContext().getExtension('WEBGL_lose_context'); loss.loseContext()`)
      await wait('recover.open')
      await js('loss.restoreContext()')
      await wait('!recover.open')
      await paint()
      const current = await js('measure()')
      rows.push(current)
      assert.equal(current.label, prior.label)
      console.log('restore', n, current)
    }
    await shot('restored')
    writeFileSync(`${out}/gl.json`, JSON.stringify(rows))
    if (!process.argv.includes('--baseline')) {
      assert.equal(prior.resized - rows[1].resized, 1)
      assert(rows.slice(3).every((r) => r.max === prior.max && r.callbacks <= prior.callbacks))
    }
  }
  ws.close()
} finally {
  ab('close')
}
