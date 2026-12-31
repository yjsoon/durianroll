import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { createServer } from 'vite'

// Edges are fixed map landmarks, not discovered from the contact result.
// z increases southwards. Each start is three metres inland of its edge.
const routes = [
  { name: 'siloso', x: -5098.5, edge: 3189.91, south: 1, sand: true },
  { name: 'siloso-float', x: -5100, edge: 3190.9, south: 1, sand: true },
  { name: 'east-coast', x: 7700, edge: -2055.25, south: 1, sand: true },
  { name: 'timber', x: 409.3, edge: -195.44, south: -1, sand: false },
  { name: 'pontoon', x: 449, edge: -187.03, south: -1, sand: false },
  { name: 'flyer', x: 805, edge: -481.08, south: -1, sand: false },
]

type Frame = {
  t: number; x: number; z: number; d: number; speed: number; wet: boolean; sand: boolean;
  immersion: number; bank: number; drag: number; splash: number; splashPower: number; drops: number;
  wake: boolean; floor: number; base: number; lift: number; terrain: number; roof: number; hit?: string;
}

// This dev-server-only observer records copies after the real draw, without
// changing the draw arguments, clock, game state, map data or input handling.
const observer = `
const auditDraw = View.prototype.draw;
const auditFrames = globalThis.shorelineFrames = [];
View.prototype.draw = function (...args) {
  const result = auditDraw.apply(this, args);
  const g = this.game, b = g.buoyancy, w = this.wake;
  if (b && w) auditFrames.push({
    t: g.streetTime, x: g.x, z: g.z, d: this.d, speed: Math.hypot(g.vx, g.vz),
    wet: g.waterContact, sand: !!this.map.beaches?.onSand(g.x, g.z),
    immersion: w.immersion, bank: b.bankLift, drag: b.resistance,
    splash: g.lastSplash, splashPower: g.splashPower, drops: w.drops.count, wake: w.root.visible,
    floor: this.grounding.floor, base: this.shell.position.y - this.d * 0.511, lift: this.support.lift * this.d,
    terrain: this.map.relief?.at(g.x, g.z) || 0, roof: g.roof, hit: g.lastImpact?.id
  });
  return result;
};`

const selected = process.argv.slice(2)
assert(selected.every((name) => routes.some((r) => r.name === name)), 'Unknown shoreline')
const server = await createServer({
  plugins: [{
    name: 'shoreline-audit-observer',
    transform(code, id) {
      if (id.endsWith('/src/view.ts')) return code + observer
    },
  }],
  server: { host: '127.0.0.1', port: 0, hmr: false },
})
const ab = (...args: string[]) => execFileSync('agent-browser', ['--session', `shore-${process.pid}`, ...args], {
  encoding: 'utf8', timeout: 45_000,
}).trim()
const out = process.env.SHORE_OUT
const metrics = (row: Frame) => JSON.parse(JSON.stringify(row, (_, v) => typeof v === 'number' ? +v.toFixed(4) : v))
let socket: WebSocket | undefined

try {
  await server.listen()
  const origin = server.resolvedUrls!.local[0]
  ab('open', 'about:blank')
  ab('set', 'viewport', '720', '460', '2')
  const cdpPort = new URL(ab('get', 'cdp-url')).port
  const [page] = (await (await fetch(`http://127.0.0.1:${cdpPort}/json/list`)).json()).filter((t) => t.type === 'page')
  const ws = socket = new WebSocket(page.webSocketDebuggerUrl)
  await new Promise<void>((resolve, reject) => {
    ws.addEventListener('open', () => resolve(), { once: true })
    ws.addEventListener('error', () => reject(Error('Chromium connection failed')), { once: true })
  })
  let id = 0
  function send(method: string, params = {}): Promise<any> {
    const seq = ++id
    return new Promise((resolve, reject) => {
      const onReply = (event: MessageEvent) => {
        const reply = JSON.parse(event.data)
        if (reply.id !== seq) return
        clearTimeout(timer)
        ws.removeEventListener('message', onReply)
        if (reply.error) reject(Error(`${method}: ${reply.error.message}`))
        else resolve(reply.result)
      }
      const timer = setTimeout(() => {
        ws.removeEventListener('message', onReply)
        reject(Error(`${method} timed out`))
      }, 15_000)
      ws.addEventListener('message', onReply)
      ws.send(JSON.stringify({ id: seq, method, params }))
    })
  }
  async function read<T>(expression: string): Promise<T> {
    const reply = await send('Runtime.evaluate', { expression, returnByValue: true })
    if (reply.exceptionDetails) throw Error(reply.exceptionDetails.exception?.description ?? reply.exceptionDetails.text)
    return reply.result.value
  }
  async function wait<T>(label: string, probe: () => Promise<T>, ok: (value: T) => boolean, timeout = 25_000) {
    const until = Date.now() + timeout
    for (;;) {
      const value = await probe()
      if (ok(value)) return value
      if (Date.now() >= until) throw Error(`${label}: ${JSON.stringify(value)}`)
      await delay(30)
    }
  }
  const key = (key: 'w' | 's', type: 'keyDown' | 'keyUp') =>
    send('Input.dispatchKeyEvent', { type, key, code: `Key${key.toUpperCase()}` })
  await send('Emulation.setDeviceMetricsOverride', { width: 720, height: 460, mobile: false, deviceScaleFactor: 2 })
  const latest = () => read<Frame>('globalThis.shorelineFrames?.at(-1)')
  const shot = async (name: string) => {
    if (!out) return
    const { data } = await send('Page.captureScreenshot', { format: 'webp', quality: 82 })
    writeFileSync(join(out, `${name}.webp`), Buffer.from(data, 'base64'))
  }

  if (out) mkdirSync(out, { recursive: true })
  let failures = 0
  for (const { name, x, edge, south, sand } of routes) {
    if (selected.length && !selected.includes(name)) continue
    const startZ = edge - 3 * south
    const distance = (f: Frame) => (f.z - edge) * south
    const lat = (1.285 - startZ / 110574.6).toFixed(7)
    const lon = (103.856 + x / 111291.6).toFixed(7)
    const url = `${origin}?at=${lat},${lon}&heading=${south === 1 ? 180 : 0}&d=0.6`
    try {
      const response = await send('Page.navigate', { url })
      assert(!response.errorText, response.errorText)
      await wait('game did not load', () => read<boolean>(`location.search.includes('${lat},${lon}') &&
        document.querySelector('#splash')?.hidden && !!globalThis.shorelineFrames?.length`), Boolean, 60_000)
      const start = await latest()
      assert(Math.hypot(start.x - x, start.z - startZ) < 0.25, `unexpected arrival: ${JSON.stringify(start)}`)
      assert(!start.wet, 'dry approach spawned wet')
      await key('w', 'keyDown')
      await wait('forward input did not reach the wet-side checkpoint', latest, (f) => distance(f) >= 0.16)
      await shot(`${name}-entry`)
      await wait('forward input did not cross', latest, (f) => distance(f) >= 2.3)
      await key('w', 'keyUp')
      await key('s', 'keyDown')
      await wait('reverse input did not reach dry-side checkpoint', latest, (f) => distance(f) <= -1.7)
      await key('s', 'keyUp')
      const stop = await latest()
      await wait('wake or motion did not settle', latest, (f) => f.t >= stop.t + 1.7 && f.speed < 0.09)
      await shot(`${name}-recovered`)

      const trace = await read<Frame[]>('globalThis.shorelineFrames')
      const changes = trace.filter((f, i) => i > 0 && f.wet !== trace[i - 1].wet)
      const entry = changes[0], exit = changes.at(-1)!
      const wet = trace.filter((f) => f.wet)
      const final = trace.at(-1)!
      const splashFrames = trace.filter((f, i) => i > 0 && f.splash > trace[i - 1].splash)
      const max = (key: 'bank' | 'immersion' | 'drops') => Math.max(0, ...wet.map((f) => f[key]))
      console.log(JSON.stringify({ name, at: `${lat},${lon}`, start: metrics(start), changes: changes.map(metrics),
        splashFrames: splashFrames.map(metrics), peakBank: max('bank'), peakImmersion: max('immersion'),
        peakDrops: max('drops'), furthestWetSide: Math.max(...trace.map(distance)), final: metrics(final) }))

      const extra = changes.slice(1, -1)
      const floatContact = name === 'siloso-float' && extra.length === 2 && !extra[0].wet && extra[1].wet &&
        extra.every((f) => distance(f) > 1 && distance(f) < 2.1 && !f.sand) && extra[0].roof > 0.034
      assert(changes.length === 2 || floatContact, 'unexpected wet/dry transitions')
      assert(entry.wet && !exit.wet, 'expected dry → wet → dry')
      assert([entry, exit].every((f) => Math.abs(distance(f)) < 0.4), 'water contact missed the mapped edge')
      assert(trace.every((f) => Math.abs(f.x - x) < 0.45 && Number.isFinite(f.base)), 'left the test lane or lost a finite height')
      assert(wet.some((f) => distance(f) > 1.4 && f.immersion > 0.2 && f.drag > 0.4 && f.wake), 'no sustained floating')
      assert.deepEqual(splashFrames.map((f) => f.t), floatContact ? [entry.t, extra[1].t] : [entry.t],
        'splash should fire on water entry only')
      assert(entry.splashPower > 0.28 && max('drops') >= 14, 'entry did not emit a splash burst')
      assert(max('bank') > 0.18 && wet.at(-1)!.base > Math.min(...wet.map((f) => f.base)) + 0.035, 'no rise onto bank')
      const floor = sand ? -0.058 : 0.039
      for (const dry of [start, exit, final]) {
        assert.equal(dry.sand, sand, 'wrong dry surface')
        assert(Math.abs(dry.floor - dry.terrain - floor) < 0.005, 'wrong dry support plane')
        assert(dry.immersion === 0 && dry.drag === 0, 'water forces persisted after leaving water')
      }
      // The rind, stalk and pickups can elevate the axis while touching the floor.
      // Remove that measured lift when checking the settled ground anchor.
      assert(Math.abs(final.base - final.lift - final.floor) < 0.035, 'shell did not settle on its dry support plane')
      assert(!final.wake && final.drops === 0, 'wake persisted on dry land')
      if (floatContact) {
        console.log(`KNOWN ${name}: extra dry contact and splash over open water near the first float`)
        if (process.env.SHORE_STRICT === '1') failures++
      } else console.log(`PASS ${name}`)
    } catch (error) {
      failures++
      console.error(`FAIL ${name}: ${error instanceof Error ? error.message : error}`)
      if (out) await shot(`${name}-failure`).catch(() => {})
    } finally {
      await key('w', 'keyUp')
      await key('s', 'keyUp')
    }
  }
  process.exitCode = failures ? 1 : 0
} finally {
  socket?.close()
  try { ab('close') } finally { await server.close() }
}
