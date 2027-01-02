// Three browser checks of the built game, adapted from Straits Rush's
// performance and review notes (https://github.com/agrimsingh/straits-rush).
// Node 24 and agent-browser. Build first; each command serves `dist` itself.
//
//   cost <off query> <on query> [seconds]   off, on, on, off frame gaps
//   shaders [--record]                      programs linked against the budget
//   look --before <dist> --out <dir> [--held]   shuffled before and after pairs
import { preview } from 'vite'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { setTimeout as delay } from 'node:timers/promises'

const [command, ...rest] = process.argv.slice(2)
const flag = (name) => rest.includes(name)
const option = (name) => (rest.includes(name) ? rest[rest.indexOf(name) + 1] : undefined)
const plain = rest.filter((v, i) => !v.startsWith('--') && !rest[i - 1]?.match(/^--(before|out)$/))
process.env.AGENT_BROWSER_NAMESPACE = 'durian-checks'
// The preview server shares this process, so the browser must never block it.
const run = promisify(execFile)
const ab = async (...args) => (await run('agent-browser', ['--session', 'check', ...args])).stdout.trim()
const servers = []
async function serve(outDir = 'dist') {
  const server = await preview({
    build: { outDir },
    preview: { port: 0, host: '127.0.0.1' },
    logLevel: 'silent',
  })
  servers.push(server)
  return `http://127.0.0.1:${server.httpServer.address().port}/`
}
const query = (q) => '?' + q.replace(/^[/?]+/, '')
// A new browser for every visit: a warm shader cache or a full heap from the
// previous side would be charged to the wrong one.
async function visit(url, seconds, read) {
  try {
    await ab('open', url)
    await ab('set', 'viewport', '1280', '720', '2')
    await ab(
      'eval',
      `(() => {
      const gaps = (window.gaps = [])
      let then = 0
      const frame = (now) => {
        if (then && document.getElementById('splash')?.hidden !== false) gaps.push(now - then)
        then = now
        requestAnimationFrame(frame)
      }
      requestAnimationFrame(frame)
    })()`,
    )
    if (typeof seconds === 'function') await seconds()
    else await delay(seconds * 1000)
    return await read()
  } finally {
    await ab('close').catch(() => {})
  }
}
const json = async (source) => {
  let value = JSON.parse(await ab('eval', source))
  if (typeof value === 'string') value = JSON.parse(value)
  return value
}
const renderer = `(() => {
  const gl = document.getElementById('view')?.getContext('webgl2')
  const names = gl?.getExtension('WEBGL_debug_renderer_info')
  return gl ? String(gl.getParameter(names ? names.UNMASKED_RENDERER_WEBGL : gl.RENDERER)) : 'Lite canvas'
})()`

async function cost() {
  const [off, on, time = '30'] = plain
  if (!off || !on) throw new Error('Usage: cost <off query> <on query> [seconds]')
  const base = await serve()
  const rows = []
  for (const [side, q] of [
    ['off', off],
    ['on', on],
    ['on', on],
    ['off', off],
  ]) {
    const r = await visit(base + query(q), Number(time), () =>
      json(`JSON.stringify((() => {
        const s = window.gaps.slice().sort((a, b) => a - b)
        const mean = s.reduce((a, b) => a + b, 0) / (s.length || 1)
        return { frames: s.length, mean, p95: s[Math.floor(s.length * 0.95)] ?? 0, worst: s.at(-1) ?? 0, gpu: ${renderer} }
      })())`),
    )
    rows.push({ side, ...r })
    console.log(
      `${side.padEnd(3)} ${String(r.frames).padStart(5)} frames  mean ${r.mean.toFixed(1)} ms  p95 ${r.p95.toFixed(1)} ms  worst ${r.worst.toFixed(0)} ms`,
    )
  }
  const mean = (side) => rows.filter((r) => r.side === side).reduce((a, r) => a + r.mean, 0) / 2
  const spread = (side) => Math.abs(rows.filter((r) => r.side === side).reduce((a, r) => r.mean - a, 0))
  const added = mean('on') - mean('off'),
    noise = Math.max(spread('off'), spread('on'))
  console.log(
    `Added ${added.toFixed(2)} ms a frame. The two runs of one side differ by up to ${noise.toFixed(2)} ms.`,
  )
  console.log(
    Math.abs(added) > noise
      ? 'The difference is larger than the control spread.'
      : 'The difference is inside the control spread: this run cannot tell the two sides apart.',
  )
  console.log(`Renderer: ${rows[0].gpu}`)
  if (/swiftshader|llvmpipe|software/i.test(rows[0].gpu))
    console.log('This is a software renderer. Trust the comparison only on a machine with a GPU.')
}

const budgetFile = new URL('./shader-budget.json', import.meta.url)
async function shaders() {
  const budget = JSON.parse(readFileSync(budgetFile, 'utf8'))
  const base = await serve()
  // Wait on the replay's own clock, so a slow machine sees the same stretch
  // of the roll as a fast one.
  const played = async () => {
    for (const started = Date.now(); Date.now() - started < budget.seconds * 20_000; await delay(3000)) {
      const clock = /(\d+):(\d\d)/.exec(
        await ab('eval', `document.getElementById('stamp')?.textContent ?? ''`),
      )
      if (clock && Number(clock[1]) * 60 + Number(clock[2]) >= budget.seconds) return
    }
    throw new Error(`The replay did not reach ${budget.seconds} s.`)
  }
  const text = await visit(base + query(budget.route) + '&perf', played, () =>
    ab('eval', `document.getElementById('perf')?.textContent ?? ''`),
  )
  const count = Number(/(\d+) shaders/.exec(text)?.[1])
  if (!Number.isFinite(count)) throw new Error('The ?perf panel reported no shader count: ' + text)
  console.log(`${count} shader programs ${budget.seconds} s into ${budget.route}. Budget ${budget.programs}.`)
  if (flag('--record')) {
    writeFileSync(budgetFile, JSON.stringify({ ...budget, programs: count }, null, 2) + '\n')
    console.log('Recorded the new budget.')
  } else if (count > budget.programs) {
    console.error('Over budget. Reuse an existing material, or run with --record and say why in the commit.')
    process.exitCode = 1
  }
}

async function look() {
  const before = option('--before'),
    out = option('--out')
  if (!before || !out) throw new Error('Usage: look --before <dist of the old build> --out <dir> [--held]')
  const views = JSON.parse(readFileSync(new URL('./look-views.json', import.meta.url), 'utf8'))
  const list = flag('--held') ? views.held : views.tuned
  const sides = { before: await serve(before), after: await serve() }
  mkdirSync(out, { recursive: true })
  const key = {}
  for (const [i, view] of list.entries()) {
    const left = Math.random() < 0.5 ? 'before' : 'after'
    const n = String(i + 1).padStart(2, '0')
    for (const [slot, side] of [
      ['left', left],
      ['right', left === 'before' ? 'after' : 'before'],
    ])
      await visit(sides[side] + query(view.query), views.seconds, () =>
        ab('screenshot', `${out}/${n}-${slot}.png`),
      )
    key[n] = { view: view.name, query: view.query, left }
    console.log(`${n} ${view.name}`)
  }
  writeFileSync(`${out}/key.json`, JSON.stringify(key, null, 2) + '\n')
  console.log(
    `Give a reviewer the ${list.length} pairs in ${out} without key.json. Ask which frame of each pair looks more like Singapore from where the player stands, and why. Open key.json only after they answer.`,
  )
}

try {
  await (
    { cost, shaders, look }[command] ?? (() => Promise.reject(new Error('Commands: cost, shaders, look')))
  )()
} finally {
  for (const server of servers) await new Promise((done) => server.httpServer.close(done))
}
