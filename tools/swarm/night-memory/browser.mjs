// Measure sheet warm-up in Chromium against a built preview. Emulated phone
// viewport, local content only, no production hooks.
//   node tools/swarm/night-memory/browser.mjs <out> <origin> market|town|restore|parity [runs]
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { setTimeout as delay } from 'node:timers/promises'

const [out, origin = 'http://localhost:4191/', scene = 'market', runs = '1'] = process.argv.slice(2)
assert(out && ['market', 'town', 'restore', 'parity'].includes(scene))
// The corner shared by the four 1536 px downtown tiles. Twelve tiles are in range.
const town = '?at=1.300736,103.844409&heading=200&d=120'
const paths = { market: '', town, restore: town, parity: '' }
const ab = (...args) =>
  execFileSync('agent-browser', ['--session', `night-${process.pid}`, ...args], { encoding: 'utf8' }).trim()
mkdirSync(out, { recursive: true })

function probe() {
  // Three r180 announces scenes and renderers to its devtools extension.
  window.__THREE_DEVTOOLS__ = new EventTarget()
  const scenes = []
  __THREE_DEVTOOLS__.addEventListener('observe', ({ detail }) => {
    if (detail.isScene) scenes.push(detail)
    if (detail.isWebGLRenderer) window.renderer = detail
  })
  const big = (s) => s && s.width * s.height >= 512 * 512
  const kind = (s) =>
    s instanceof HTMLCanvasElement ? 'canvas' : s instanceof HTMLImageElement ? 'image' : 'data'
  const P = WebGL2RenderingContext.prototype
  const uploads = [],
    copies = [],
    frames = []
  let frame = 0,
    quiet = performance.now(),
    live = 0,
    made = 0,
    bound
  const create = P.createTexture,
    remove = P.deleteTexture,
    bind = P.bindTexture,
    sub = P.texSubImage2D
  P.createTexture = function () {
    live++
    made++
    return create.call(this)
  }
  P.deleteTexture = function (t) {
    if (t) live--
    return remove.call(this, t)
  }
  P.bindTexture = function (target, t) {
    if (target === this.TEXTURE_2D) bound = t
    return bind.call(this, target, t)
  }
  P.texSubImage2D = function (...a) {
    const start = performance.now()
    sub.apply(this, a)
    const source = a.at(-1)
    if (a.length === 7 && big(source)) {
      // The call returns before the GPU process has the pixels. Wait for it.
      this.finish()
      const ms = performance.now() - start
      uploads.push({ kind: kind(source), w: source.width, h: source.height, ms, frame })
      quiet = performance.now()
    }
  }
  const draw = CanvasRenderingContext2D.prototype.drawImage
  CanvasRenderingContext2D.prototype.drawImage = function (...a) {
    const start = performance.now()
    draw.apply(this, a)
    if (a[0] instanceof HTMLImageElement && big(a[0])) {
      copies.push({ w: this.canvas.width, h: this.canvas.height, ms: performance.now() - start, frame })
      quiet = performance.now()
    }
  }
  const canvases = []
  const element = document.createElement
  document.createElement = function (tag, ...rest) {
    const el = element.call(this, tag, ...rest)
    if (String(tag).toLowerCase() === 'canvas') canvases.push(new WeakRef(el))
    return el
  }
  const request = window.requestAnimationFrame
  window.requestAnimationFrame = (cb) =>
    request((t) => {
      const start = performance.now()
      if (document.getElementById('splash')?.hidden && !window.ready) window.ready = start
      frame++
      cb(t)
      frames.push(performance.now() - start)
    })
  window.quietFor = () => performance.now() - quiet
  function sheets() {
    const found = new Map()
    for (const scene of scenes)
      scene.traverse((o) => {
        for (const m of [].concat(o.material || [])) {
          const maps = Object.values(m).filter((v) => v?.isTexture)
          for (const { value } of Object.values(renderer.properties.get(m).uniforms ?? {}))
            if (value?.isTexture) maps.push(value)
          for (const map of maps) {
            if (!big(map.image) || found.has(map)) continue
            // Name terrain patches by their atlas square.
            const at = o.geometry.userData.ground && m.userData.detail && o.geometry.attributes.position
            const name = at
              ? Math.round((at.getX(0) + 28170) / 3840) + '_' + Math.round((at.getZ(0) + 20940) / 3840)
              : o.name || o.parent?.name || 'unnamed ' + map.image.width + 'x' + map.image.height
            found.set(map, { name, kind: kind(map.image), w: map.image.width, h: map.image.height })
          }
        }
      })
    return found
  }
  window.measure = () => {
    const held = canvases.map((c) => c.deref()).filter(Boolean)
    const gl = renderer.getContext(),
      ext = gl.getExtension('WEBGL_debug_renderer_info')
    const list = [...sheets().values()].sort((a, b) => (a.name < b.name ? -1 : 1))
    const sum = (rows) => rows.reduce((n, r) => n + r.ms, 0)
    const busy = new Set(uploads.map((u) => u.frame))
    return {
      device: gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER),
      limit: gl.getParameter(gl.MAX_TEXTURE_SIZE),
      buffer: [gl.drawingBufferWidth, gl.drawingBufferHeight],
      sheets: list,
      sheetCanvasBytes: list.reduce((n, s) => n + (s.kind === 'canvas' ? s.w * s.h * 4 : 0), 0),
      canvases: held.length,
      canvasBytes: held.reduce((n, c) => n + c.width * c.height * 4, 0),
      copies: copies.length,
      copyMs: sum(copies),
      uploads: uploads.length,
      uploadMs: sum(uploads),
      uploadsByKind: Object.fromEntries(
        ['canvas', 'image'].map((k) => [k, uploads.filter((u) => u.kind === k).length]),
      ),
      worstUploadFrameMs: Math.max(0, ...[...busy].map((f) => frames[f - 1] ?? 0)),
      textures: live,
      texturesMade: made,
      three: { ...renderer.info.memory },
    }
  }
  // Read level 0 of every sheet back from the game's own context.
  window.texels = async () => {
    const gl = renderer.getContext(),
      fb = gl.createFramebuffer(),
      result = {}
    for (const [map, { name, w, h }] of sheets()) {
      renderer.initTexture(map)
      const bytes = new Uint8Array(w * h * 4)
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb)
      gl.framebufferTexture2D(
        gl.FRAMEBUFFER,
        gl.COLOR_ATTACHMENT0,
        gl.TEXTURE_2D,
        renderer.properties.get(map).__webglTexture,
        0,
      )
      gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, bytes)
      const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))
      result[name] = w + 'x' + h + ' ' + [...digest].map((b) => b.toString(16).padStart(2, '0')).join('')
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    gl.deleteFramebuffer(fb)
    renderer.resetState()
    return result
  }
}

// Upload each atlas file both ways with Three's unpack state and compare
// every mip level. Runs in its own context on a blank page.
async function parity(ids) {
  const gl = document.createElement('canvas').getContext('webgl2'),
    fb = gl.createFramebuffer()
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true)
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false)
  gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE)
  function levels(source, w, h) {
    const count = Math.floor(Math.log2(Math.max(w, h))) + 1,
      texture = gl.createTexture(),
      read = []
    gl.bindTexture(gl.TEXTURE_2D, texture)
    gl.texStorage2D(gl.TEXTURE_2D, count, gl.SRGB8_ALPHA8, w, h)
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, source)
    gl.generateMipmap(gl.TEXTURE_2D)
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb)
    for (let level = 0; level < count; level++) {
      const lw = Math.max(1, w >> level),
        lh = Math.max(1, h >> level),
        bytes = new Uint8Array(lw * lh * 4)
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, level)
      gl.readPixels(0, 0, lw, lh, gl.RGBA, gl.UNSIGNED_BYTE, bytes)
      read.push(bytes)
    }
    gl.deleteTexture(texture)
    return read
  }
  const rows = []
  for (const id of ids) {
    const image = new Image()
    image.src = '/map/atlas/' + id + '.webp'
    await image.decode()
    const { width: w, height: h } = image
    const copy = document.createElement('canvas')
    copy.width = w
    copy.height = h
    copy.getContext('2d').drawImage(image, 0, 0)
    const a = levels(copy, w, h),
      b = levels(image, w, h)
    let texels = 0,
      differing = 0,
      ink = 0
    for (let level = 0; level < a.length; level++)
      for (let i = 0; i < a[level].length; i += 4) {
        texels++
        if (a[level][i] | a[level][i + 1] | a[level][i + 2]) ink++
        for (let k = 0; k < 4; k++)
          if (a[level][i + k] !== b[level][i + k]) {
            differing++
            break
          }
      }
    rows.push({ id, w, h, levels: a.length, texels, differing, ink })
  }
  return rows
}

function socket(url) {
  const ws = new WebSocket(url),
    waiting = new Map(),
    events = []
  let seq = 0
  ws.onmessage = (e) => {
    const answer = JSON.parse(e.data)
    if (!answer.id) return void events.push(answer)
    const [resolve, reject] = waiting.get(answer.id)
    waiting.delete(answer.id)
    if (answer.error) reject(Error(answer.error.message))
    else resolve(answer.result)
  }
  return {
    events,
    opened: new Promise((resolve) => (ws.onopen = resolve)),
    send: (method, params = {}) =>
      new Promise((resolve, reject) => {
        waiting.set(++seq, [resolve, reject])
        ws.send(JSON.stringify({ id: seq, method, params }))
      }),
    close: () => ws.close(),
  }
}

async function once(run) {
  // A session that has just closed can refuse the next launch for a moment.
  for (let attempt = 0; ; attempt++)
    try {
      ab('open', 'about:blank')
      break
    } catch (error) {
      if (attempt === 4) throw error
      await delay(2000)
    }
  ab('set', 'viewport', '390', '844', '2')
  const { port } = new URL(ab('get', 'cdp-url'))
  const list = async (path) => (await fetch(`http://127.0.0.1:${port}/json/${path}`)).json()
  const page = socket((await list('list')).find((t) => t.type === 'page').webSocketDebuggerUrl)
  const browser = socket((await list('version')).webSocketDebuggerUrl)
  await Promise.all([page.opened, browser.opened])
  async function js(expression) {
    const reply = await page.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })
    if (reply.exceptionDetails) throw Error(reply.exceptionDetails.exception?.description ?? expression)
    return reply.result.value
  }
  async function wait(expression, limit = 120000) {
    const start = Date.now()
    while (!(await js(expression))) {
      assert(Date.now() - start < limit, expression)
      await delay(150)
    }
  }
  // Chromium's own accounting for every process, in bytes.
  async function memory() {
    browser.events.length = 0
    await browser.send('Tracing.start', {
      traceConfig: {
        includedCategories: ['disabled-by-default-memory-infra'],
        excludedCategories: ['*'],
        memoryDumpConfig: { triggers: [] },
      },
    })
    const { success } = await browser.send('Tracing.requestMemoryDump', {
      deterministic: true,
      levelOfDetail: 'detailed',
    })
    assert(success)
    await browser.send('Tracing.end')
    const start = Date.now()
    while (!browser.events.some((e) => e.method === 'Tracing.tracingComplete')) {
      assert(Date.now() - start < 30000, 'trace')
      await delay(100)
    }
    const processes = {}
    for (const { method, params } of browser.events)
      for (const e of method === 'Tracing.dataCollected' ? params.value : []) {
        if (e.ph !== 'v' || !e.args?.dumps) continue
        const p = (processes[e.pid] ??= { top: {} })
        const { process_totals, allocators } = e.args.dumps
        if (process_totals) p.footprint = parseInt(process_totals.private_footprint_bytes, 16)
        for (const [name, { attrs }] of Object.entries(allocators ?? {}))
          if (!name.includes('/') && attrs?.size) p.top[name] = parseInt(attrs.size.value, 16)
      }
    const { processInfo } = await browser.send('SystemInfo.getProcessInfo')
    const pick = (type, has) =>
      Object.entries(processes)
        .filter(
          ([pid, p]) => processInfo.some((i) => i.id === +pid && i.type === type) && (!has || has in p.top),
        )
        .map(([, p]) => p)
        .sort((a, b) => b.footprint - a.footprint)[0]
    return { renderer: pick('renderer', 'v8'), gpu: pick('GPU') }
  }
  await page.send('Emulation.setDeviceMetricsOverride', {
    width: 390,
    height: 844,
    mobile: true,
    deviceScaleFactor: 2,
  })
  await page.send('Emulation.setTouchEmulationEnabled', { enabled: true })
  await page.send('Page.enable')
  let result
  if (scene === 'parity') {
    await page.send('Page.navigate', { url: new URL('map/CREDITS.txt', origin).href })
    await wait('document.readyState === "complete"')
    const ids = [...JSON.parse(readFileSync('src/atlas-files.json', 'utf8')), 'island', 'hawker', 'rows']
    result = await js(`(${parity})(${JSON.stringify(ids)})`)
  } else {
    await page.send('Page.addScriptToEvaluateOnNewDocument', { source: `(${probe})()` })
    await page.send('Page.navigate', { url: new URL(paths[scene], origin).href })
    await wait('!!window.ready')
    assert(await js(`matchMedia('(pointer: coarse)').matches && devicePixelRatio === 2`))
    // Idle start: nothing moves the fruit. Wait until no sheet has been
    // copied or uploaded for five seconds.
    await wait(`measure().sheets.length > 1 && quietFor() > 5000`)
    await page.send('HeapProfiler.collectGarbage')
    await delay(500)
    const chromium = await memory()
    result = { ...(await js('measure()')), chromium }
    if (run === 0) {
      const { data } = await page.send('Page.captureScreenshot', { format: 'png' })
      writeFileSync(`${out}/${scene}.png`, Buffer.from(data, 'base64'))
    }
    result.texels = await js('texels()')
    if (scene === 'restore') {
      // Three forgets every upload. A direct picture must come back from
      // its compressed bytes, a canvas from its backing store.
      const kinds = Object.fromEntries(result.sheets.map((s) => [s.name, s.kind]))
      await js(`window.loss = renderer.getContext().getExtension('WEBGL_lose_context'); loss.loseContext()`)
      await wait('recover.open')
      await js('loss.restoreContext()')
      await wait('!recover.open')
      await js('new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => r(true))))')
      const again = await js('texels()')
      assert.deepEqual(again, result.texels)
      result.restored = Object.keys(again).filter((name) => kinds[name] === 'image')
      console.log('restored', result.restored.length, 'direct sheets of', Object.keys(again).length)
    }
  }
  page.close()
  browser.close()
  ab('close')
  return result
}

const results = []
try {
  for (let run = 0; run < +runs; run++) {
    results.push(await once(run))
    if (scene === 'parity' || scene === 'restore') break
    const { sheetCanvasBytes, canvasBytes, copyMs, uploadMs, chromium } = results.at(-1)
    console.log(scene, run, {
      sheetCanvasBytes,
      canvasBytes,
      copyMs,
      uploadMs,
      canvas: chromium.renderer.top.canvas,
    })
  }
} finally {
  try {
    ab('close')
  } catch {}
}
writeFileSync(`${out}/${scene}.json`, JSON.stringify(results, null, 1))
if (scene === 'parity') {
  const rows = results[0]
  const total = (key) => rows.reduce((n, r) => n + r[key], 0)
  console.log(
    rows.length,
    'files',
    total('texels'),
    'texels',
    total('differing'),
    'differing',
    total('ink'),
    'not black',
  )
  assert(rows.length === 98 && total('differing') === 0 && total('ink') > total('texels') * 0.9)
}
