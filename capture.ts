/** Run the real scene and fixed-step demo, reading the map worker's payloads
 * locally. No position, pickup or diameter overrides. Use --frames to record
 * selected seconds or --video to stream full-resolution frames to ffmpeg. */
import { joinRoad, cruiseControl, takeExit } from './src/road-level'
import { finishTiles } from './tiles-test'
import { filmHud } from './film'
import { createCanvas } from '@napi-rs/canvas'
import { Game } from './src/game.ts'
import { Driver } from './src/drive.ts'
import { LiteRenderer } from './src/lite.ts'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import assert from 'node:assert/strict'
import * as T from 'three'
import { place, nearbyBus } from './src/guide'
const read = (key: string) => JSON.parse(gunzipSync(readFileSync('public/map/' + key + '.bin')).toString())
class DiskWorker {
  onmessage: any
  postMessage(name: string) {
    this.onmessage({ data: { name, data: read(name) } })
  }
}
const option = (flag: string, def: string) =>
  process.argv.includes(flag) ? process.argv[process.argv.indexOf(flag) + 1] : def
let root = option('--out', '/tmp/durian-roll')
mkdirSync(root, { recursive: true })
const video = process.argv.includes('--video')
const full = process.argv.includes('--full')
const profile = process.argv.includes('--profile')
const overlay = video || process.argv.includes('--hud') ? await filmHud() : null
const range = option(
  '--frames',
  '0,2,4,6,7,8,10,11,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,30,33,36,39,41,43,46,48,54,57,60,64,70,77,82,88,93,99,104,110,116,120,124,129,131,132,133,135,137,138',
)
  .split(',')
  .map(Number)
const width = Number(option('--width', video ? '960' : '672')),
  height = Number(option('--height', String(Math.round((width * 9) / 16))))
const start = Number(option('--start', '0')),
  end = Number(option('--end', video ? (full ? '400' : '240') : String(Math.max(...range) + 0.1)))
const step = Number(option('--step', video ? '2' : '5'))
Object.assign(globalThis, {
  innerWidth: width,
  innerHeight: height,
  devicePixelRatio: 1,
  window: { addEventListener() {} },
  Worker: DiskWorker,
  document: {
    body: { prepend() {} },
    createElement: () => Object.assign(createCanvas(8, 8), { style: {} }),
  },
})
const { IslandMap } = await import('./src/map.ts'),
  { View } = await import('./src/view.ts')
class Capture extends LiteRenderer {
  capture = false
  setPixelRatio(r: number) {
    this.ratio = 1
  }
  totals = new Map<string, number>()
  draw(o: T.Mesh) {
    if (!profile) return super.draw(o)
    let p: T.Object3D | null = o
    let name = 'other'
    while (p) {
      if (p === map.hall.root) {
        name = 'hall'
        break
      }
      if (p === map.terrain) {
        name = 'base ground'
        break
      }
      if (p === map.survey.root) {
        name = 'survey'
        break
      }
      if (p === map.actors.root) {
        name = 'actors'
        break
      }
      if (p === map.horizon) {
        name = 'skyline'
        break
      }
      if (p === map.street) {
        name = 'Seng Poh'
        break
      }
      if (p === map.relief?.mesh) {
        name = 'atlas'
        break
      }
      if (p === map.routes) {
        name = 'OSM'
        break
      }
      if (p === view.shell) {
        name = 'fruit'
        break
      }
      if (p.parent === view.scene && p instanceof T.Group) name = 'buildings'
      if (p instanceof T.InstancedMesh) name = 'props'
      p = p.parent
    }
    const t = performance.now()
    super.draw(o)
    this.totals.set(name, (this.totals.get(name) || 0) + performance.now() - t)
  }
  render(scene: T.Scene, camera: T.PerspectiveCamera) {
    if (!this.capture) return
    if (!profile) return super.render(scene, camera)
    super.render(scene, camera)
    this.totals.clear()
    const start = performance.now()
    for (let i = 0; i < 7; i++) super.render(scene, camera)
    console.log(
      'Profile',
      driver.duration.toFixed(1),
      ((performance.now() - start) / 7).toFixed(1),
      Array.from(this.totals.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 6)
        .map(([key, n]) => key + ' ' + (n / 7).toFixed(1))
        .join(', '),
    )
  }
}
const g = new Game(),
  driver = new Driver(g, full),
  renderer = new Capture(),
  view = new View(g, renderer)
const map = new IslandMap(view.scene, g, read('overview'), read('sky').sky)
view.map = map
await map.init()
const roadName = option('--road', '')
if (roadName) {
  const pin = map.roads.find(roadName)
  if (pin?.route === undefined || !pin.landing) throw new Error('Choose an expressway, e.g. --road ECP')
  const road = g.express!.all[pin.route]
  const at = Number(option('--metres', String(pin.metres)))
  assert(Number.isFinite(at) && at >= 0 && at < road.length)
  const clock = Number(option('--clock', '0'))
  assert(Number.isFinite(clock) && clock >= 0, 'Choose a nonnegative time in seconds')
  g.streetTime = clock
  const p = road.point(at)
  g.d = view.d = 2
  g.countdown = g.quick = g.cinematic = false
  g.outing = true
  g.yaw = p.yaw
  await map.jump(p.x, p.z, true)
  assert(joinRoad(g, road.id, at))
  view.arrive()
  if (pin.pitch !== undefined) view.tilt = pin.pitch
  await finishTiles()
  cruiseControl(g)
  if (process.argv.includes('--take-exit')) {
    takeExit(g)
    assert(g.turnOff, 'No connected exit ahead')
  }
}
g.toll = () => overlay?.toll(driver.duration)
const pickLog: any[] = []
g.pickup = (it) => {
  view.attach(it)
  overlay?.pickup(it, g, driver.duration)
  pickLog.push({ time: driver.duration, d: g.d, id: it.id, k: it.k, name: it.name, route: it.route })
}
let last0 = performance.now(),
  n = 0,
  nf = 0,
  prev = -0.01
const fps = 60 / step
const ff = video
  ? spawn(
      'ffmpeg',
      [
        '-hide_banner',
        '-loglevel',
        'error',
        '-y',
        '-f',
        'rawvideo',
        '-pixel_format',
        'rgba',
        '-video_size',
        width + 'x' + height,
        '-framerate',
        String(fps),
        '-i',
        '-',
        '-an',
        '-vcodec',
        'libx264',
        '-preset',
        'veryfast',
        '-threads',
        '2',
        '-crf',
        option('--crf', '19'),
        '-pix_fmt',
        'yuv420p',
        '-movflags',
        '+faststart',
        root + '/play.mp4',
      ],
      { stdio: ['pipe', 'inherit', 'inherit'] },
    )
  : null
const rows: any[] = []
// Compare CPU-only scene updates between builds with --measure --frames none.
// This includes the local disk loader and excludes presentation/GPU work.
const measure = process.argv.includes('--measure')
const timings: {
  time: number
  zone: string
  draw: number
  physics: number
  total: number
  items: number
}[] = []
while (n <= end * 60 && !driver.done) {
  const t = n / 60
  renderer.capture = video ? t >= start && t < end : range.some((sec) => sec > prev && sec <= t)
  if (roadName || g.d > 27) await finishTiles()
  const stamp = performance.now()
  view.draw(n === 0 ? 0 : step / 60, t)
  const drawn = measure ? performance.now() : 0
  if (renderer.capture) {
    const canvas = renderer.domElement as any
    const dt = performance.now() - stamp
    if (overlay) overlay.draw(canvas.getContext('2d'), g, t)
    nf++
    const row = [
      t.toFixed(2),
      driver.at,
      Math.round(g.x),
      Math.round(g.z),
      g.d.toFixed(2),
      g.count,
      view.stickers.length,
      Math.round(dt) + 'ms',
      pickLog.at(-1)?.name ?? '',
      place(g),
      nearbyBus(g)?.dest ?? '',
    ]
    if (!video || n % 300 === 0) console.log(row.join(' '))
    rows.push(row)
    if (video) {
      const pixels = canvas.data()
      if (!ff!.stdin.write(pixels)) await once(ff!.stdin, 'drain')
    } else writeFileSync(root + '/' + t.toFixed(2) + '.png', canvas.toBuffer('image/png'))
  }
  const beforeTick = measure ? performance.now() : 0
  prev = t
  for (let i = 0; i < step; i++) {
    const x = g.x,
      z = g.z
    if (roadName) {
      g.step(1 / 60, 0, 0)
      driver.duration += 1 / 60
    } else driver.tick(1 / 60)
    view.roll(g.x - x, g.z - z)
  }
  if (measure && !renderer.capture) {
    const physics = performance.now() - beforeTick
    timings.push({
      time: t,
      zone: g.sea ? 'sea' : g.indoors ? 'market' : g.d < 48 ? 'street' : g.d < 250 ? 'town' : 'island',
      draw: drawn - stamp,
      physics,
      total: drawn - stamp + physics,
      items: g.items.length,
    })
  }
  n += step
  if (n % 120 === 0) await new Promise<void>((r) => setImmediate(r))
}
if (ff) {
  ff.stdin.end()
  const [code] = await once(ff, 'exit')
  assert.equal(code, 0)
  overlay!.writeSound(root + '/pips.s16le', start, nf / fps)
}
if (measure) {
  writeFileSync(root + '/timings.json', JSON.stringify(timings))
  for (const zone of new Set(timings.map((r) => r.zone))) {
    const scores = timings.filter((r) => r.zone === zone).sort((a, b) => a.total - b.total)
    const percentages = [0.5, 0.95, 0.99, 1].map((q) =>
      scores[Math.floor((scores.length - 1) * q)].total.toFixed(2),
    )
    console.log(
      'CPU scene + physics (ms)',
      zone,
      'p50/95/99/max',
      percentages.join('/'),
      'worst at',
      scores.at(-1)?.time,
    )
  }
}
writeFileSync(root + '/path.json', JSON.stringify(rows))
writeFileSync(root + '/picks.json', JSON.stringify(pickLog))
console.log(
  'Frames',
  nf,
  'Time',
  ((performance.now() - last0) / 1000).toFixed(1),
  'stuck',
  driver.stuck,
  'Sands',
  g.taken.has('LMarina Bay Sands'),
  driver.duration,
)
if (!roadName && end >= 200) assert(g.taken.has('LMarina Bay Sands') && (driver.done || full))
if (!roadName && full && end >= 330) assert(g.won && driver.done && g.result === 'Win liao lor!')
if (full) console.log('Offshore', g.collectedIslands, g.result || 'Rolling')
