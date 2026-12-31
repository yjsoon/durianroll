// One ordinary winning roll in a fresh Node process, with the same 60 Hz
// controls as /?watch=full. Records what the aerial layers draw on every
// presented frame. Nothing here moves the player or edits the inventory.
//
//   node --import tsx tools/swarm/scale-bridge/play.ts <out> <hz> [--off] [--shots=798,1059,...]
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { createCanvas } from '@napi-rs/canvas'
import * as T from 'three'
import { finishTiles } from '../../../tiles-test'
import { Game } from '../../../src/game'
import { Driver } from '../../../src/drive'
import { LiteRenderer } from '../../../src/lite'
import { ScaleBridge, canopyBand, scaleBridge } from '../../../src/swarm/scale-bridge'

const [out = '.amp/in/orb-backup/scale-bridge/run', rate = '20', ...flags] = process.argv.slice(2)
const hz = +rate
assert([20, 30, 60].includes(hz), 'Choose 20, 30 or 60 Hz')
ScaleBridge.enabled = !flags.includes('--off')
const shots = new Set(
  (flags.find((f) => f.startsWith('--shots='))?.slice(8) ?? '')
    .split(',')
    .filter(Boolean)
    .map(Number),
)
mkdirSync(out, { recursive: true })
const ms = () => performance.now()
const digest = (value: unknown) => createHash('sha256').update(JSON.stringify(value)).digest('hex')

class Disk {
  onmessage!: (e: { data: unknown }) => void
  postMessage(name: string) {
    const data = JSON.parse(gunzipSync(readFileSync('public/map/' + name + '.bin')).toString())
    this.onmessage({ data: { name, data } })
  }
}
Object.assign(globalThis, {
  innerWidth: 640,
  innerHeight: 360,
  devicePixelRatio: 1,
  Worker: Disk,
  window: { addEventListener() {} },
  document: { body: { prepend() {} }, createElement: () => Object.assign(createCanvas(8, 8), { style: {} }) },
})
const { View } = await import('../../../src/view')
const { IslandMap, load } = await import('../../../src/map')

// Rasterise only the frames kept as evidence.
class Camera extends LiteRenderer {
  override render(scene: T.Scene, camera: T.PerspectiveCamera) {
    camera.updateMatrixWorld()
    scene.updateMatrixWorld()
  }
  expose(scene: T.Scene, camera: T.PerspectiveCamera, file: string) {
    super.render(scene, camera)
    writeFileSync(file, (this.domElement as unknown as { toBuffer(type: string): Buffer }).toBuffer('image/png'))
  }
}
const game = new Game(),
  camera = new Camera(),
  view = new View(game, camera)
const driver = new Driver(game, true)
const map = (view.map = new IslandMap(
  view.scene,
  game,
  await load('overview'),
  (await load<{ sky: never[] }>('sky')).sky,
))
await map.init()
await finishTiles()
const bridge = scaleBridge(game)

// Time spent inside the bridge, separate from the game around it.
let spent = 0,
  hooks = 0
for (const name of ['tick', 'covers', 'shoreline', 'aerial', 'mist', 'offshore'] as const) {
  const original = bridge[name] as (...args: unknown[]) => unknown
  ;(bridge as unknown as Record<string, unknown>)[name] = function (this: ScaleBridge, ...args: unknown[]) {
    const start = ms()
    try {
      return original.apply(this, args)
    } finally {
      spent += ms() - start
      hooks++
    }
  }
}

const ids: string[] = [],
  bumps: unknown[] = [],
  checkpoints: unknown[] = []
game.pickup = (item) => {
  ids.push(item.id)
  view.attach(item)
}
let frame = 0
game.bump = (item, power) => bumps.push([frame, item.id, power])

// Exact copy of the rule in Peel.clear, kept apart from it on purpose.
class Rolled {
  private cells = new Map<number, number[]>()
  private seen = 0
  private sync() {
    const strokes = game.trail.strokes
    for (; this.seen < strokes.length; this.seen++) {
      const [x, z, r] = strokes[this.seen]
      for (let i = Math.floor((x - r) / 512); i <= Math.floor((x + r) / 512); i++)
        for (let j = Math.floor((z - r) / 512); j <= Math.floor((z + r) / 512); j++) {
          const key = i * 4096 + j
          let list = this.cells.get(key)
          if (!list) this.cells.set(key, (list = []))
          list.push(this.seen)
        }
    }
  }
  has(u: number, w: number) {
    this.sync()
    if (game.taken.has('t' + u + '/' + w)) return true
    const list = this.cells.get(Math.floor(u / 512) * 4096 + Math.floor(w / 512))
    if (list)
      for (const k of list) {
        const [x, z, r] = game.trail.strokes[k]
        if ((x - u) ** 2 + (z - w) ** 2 <= r * r) return true
      }
    return false
  }
}
const rolled = new Rolled()
const blockAt = new Map<number, number[]>()
const place = (x: number, z: number) => Math.round(x * 8) * 1048576 + Math.round(z * 8)
game.sky.forEach(([x, z], i) => {
  const key = place(x, z)
  const list = blockAt.get(key)
  if (list) list.push(i)
  else blockAt.set(key, [i])
})

type Field = Map<number, number>
let crowns: Field = new Map(),
  roofs: Field = new Map()
function turnover(before: Field, after: Field) {
  let change = 0,
    total = 0
  for (const [key, value] of after) {
    change += Math.abs(value - (before.get(key) ?? 0))
    total += value
  }
  for (const [key, value] of before) {
    if (!after.has(key)) change += value
    total += value
  }
  return total ? (2 * change) / total : 0
}
const errors: string[] = []
const rows: Record<string, number>[] = []
const handover: Record<string, unknown> = {}
let previousEarly: Map<number, number[]> | undefined
let wasCoarse = false,
  builtAt = 0,
  roofVersion = -1,
  peakBytes = 0,
  bareSeen = 0,
  evidence = 0
const update: number[] = [],
  bridgeMs: number[] = []

function instances(mesh: T.InstancedMesh | undefined, visit: (v: ArrayLike<number>, k: number, i: number) => void) {
  if (!mesh?.visible || !mesh.parent?.visible) return
  const v = mesh.instanceMatrix.array
  for (let i = 0; i < mesh.count; i++) visit(v, i * 16, i)
}

while (!driver.done && frame < hz * 240) {
  frame++
  spent = hooks = 0
  const start = ms()
  for (let j = 0; j < 60 / hz; j++) {
    const { x, z } = game
    driver.tick(1 / 60)
    view.roll(game.x - x, game.z - z)
  }
  view.draw(1 / hz, frame / hz)
  const cpu = ms() - start
  await finishTiles()
  await new Promise<void>((resolve) => setImmediate(resolve))
  if (frame > hz) {
    update.push(cpu)
    bridgeMs.push(spent)
  }
  const { x, z, visual: d } = game
  const city = map.aerial
  const relief = map.relief
  const early = bridge.early?.mesh
  peakBytes = Math.max(peakBytes, bridge.bytes)
  // Outside the band the handover batch must not exist at all.
  if (early && (d <= canopyBand[0] || d > canopyBand[1] || game.sea))
    errors.push(`handover batch alive at ${d.toFixed(1)} m, frame ${frame}`)

  // Crown area drawn within six diameters, by survey position.
  const near = 6 * d,
    nextCrowns: Field = new Map()
  let fine = 0,
    coarse = 0
  const isCoarse = !!city && city['peel']?.rows === city['source'].canopy
  const audit = frame % 10 === 0 && d > 91
  for (const mesh of [city?.trees, early]) {
    const second = mesh === early
    instances(mesh, (v, k) => {
      const u = v[k + 12],
        w = v[k + 14]
      if (audit && rolled.has(u, w)) errors.push(`crown drawn on rolled land at ${u},${w}, frame ${frame}`)
      if (Math.hypot(u - x, w - z) > near) return
      const area = Math.hypot(v[k], v[k + 2]) * Math.hypot(v[k + 8], v[k + 10]) * v[k + 5] * mesh!.scale.y
      nextCrowns.set(place(u, w) * 2 + (second || isCoarse ? 1 : 0), area)
      if (second || isCoarse) coarse++
      else fine++
    })
  }
  if (audit && city?.root.visible) {
    // Evidence of collected land: rows the roll has cleared, none drawn.
    const peel = city['peel']
    let bare = 0
    if (peel) for (let i = 0; i < peel.bare.length; i++) bare += peel.bare[i]
    bareSeen = Math.max(bareSeen, bare)
    if (bare) evidence++
  }
  // Roof height drawn at each building, whichever batch draws it.
  const nextRoofs: Field = new Map()
  for (const mesh of [map.horizon, city?.blocks]) {
    instances(mesh, (v, k) => {
      const u = v[k + 12],
        w = v[k + 14]
      if (audit) {
        const list = blockAt.get(place(u, w))
        if (list?.every((i) => game.taken.buildings[i]))
          errors.push(`roof drawn for collected building ${list[0]}, frame ${frame}`)
      }
      if (Math.hypot(u - x, w - z) > near) return
      const key = place(u, w)
      nextRoofs.set(key, Math.max(nextRoofs.get(key) ?? 0, v[k + 5] * mesh!.scale.y))
    })
  }
  const reliefScale = relief?.mesh.visible ? relief.mesh.scale.y : 0
  if (map.horizon.instanceMatrix.version !== roofVersion) {
    roofVersion = map.horizon.instanceMatrix.version
    builtAt = reliefScale
  }
  const material = relief?.patches[0].mesh.material
  const atlas = relief?.mesh.visible ? (material!.transparent ? material!.opacity : 1) : 0
  // The moment the coarse clumps become the indexed set, they should be
  // the clumps the handover batch was already drawing.
  if (isCoarse && !wasCoarse && previousEarly && city) {
    let same = 0,
      moved = 0,
      missing = 0,
      extra = 0
    const reach = 0.9 * Math.max(1010, d * 10.5)
    const seen = new Set<number>()
    instances(city.trees, (v, k, i) => {
      const u = v[k + 12],
        w = v[k + 14]
      if (Math.abs(u - x) > reach || Math.abs(w - z) > reach) return
      const key = place(u, w)
      seen.add(key)
      const old = previousEarly!.get(key)
      if (!old) return void missing++
      const colour = city.trees.instanceColor!.array
      const close = (a: number, b: number) => Math.abs(a - b) <= 0.02 * Math.max(1, Math.abs(a), Math.abs(b))
      const ok =
        [0, 2, 5, 8, 10, 13].every((n) => close(v[k + n], old[n])) &&
        [0, 1, 2].every((n) => colour[i * 3 + n] === old[16 + n])
      if (ok) same++
      else moved++
    })
    for (const [key, old] of previousEarly)
      if (!seen.has(key) && Math.abs(old[12] - x) < reach * 0.98 && Math.abs(old[14] - z) < reach * 0.98) extra++
    Object.assign(handover, { frame, d, same, moved, missing, extra })
  }
  wasCoarse = isCoarse
  previousEarly = undefined
  if (early?.visible) {
    previousEarly = new Map()
    const colour = early.instanceColor!.array
    instances(early, (v, k, i) => {
      previousEarly!.set(place(v[k + 12], v[k + 14]), [
        ...Array.prototype.slice.call(v, k, k + 16),
        colour[i * 3],
        colour[i * 3 + 1],
        colour[i * 3 + 2],
      ])
    })
  }
  rows.push({
    f: frame,
    d: +d.toFixed(2),
    sea: +game.sea,
    shore: +bridge.shore.toFixed(4),
    crowns: +turnover(crowns, nextCrowns).toFixed(4),
    roofs: +turnover(roofs, nextRoofs).toFixed(4),
    fine,
    coarse,
    early: early?.count ?? 0,
    atlas: +atlas.toFixed(4),
    ground: +(map.terrain.visible && !game.sea),
    hill: +(relief?.at(x, z) ?? 0).toFixed(3),
    scale: +reliefScale.toFixed(5),
    lag: +Math.abs(reliefScale - builtAt).toFixed(4),
    fogNear: Math.round(view.fog.near),
    fogFar: Math.round(view.fog.far),
    sky: +view.sky.visible,
    boxes: map.horizon.visible ? map.horizon.count : 0,
    chart: city?.root.visible ? city.blocks.count : 0,
    camY: +view.camera.position.y.toFixed(1),
    cpu: +cpu.toFixed(3),
    bridge: +spent.toFixed(4),
    hooks,
  })
  crowns = nextCrowns
  roofs = nextRoofs
  if (shots.has(frame)) camera.expose(view.scene, view.camera, `${out}/${frame}.png`)
  if (frame % hz === 0 || driver.done) {
    const { yaw, count, points, elapsed, streetTime, collectedIslands } = game
    checkpoints.push([frame, game.x, game.z, yaw, game.d, count, points, elapsed, streetTime, collectedIslands])
  }
}
const pct = (list: number[], q: number) => {
  const s = list.slice().sort((a, b) => a - b)
  return +s[Math.max(0, Math.ceil(q * s.length) - 1)].toFixed(3)
}
const result = {
  hz,
  bridged: ScaleBridge.enabled,
  frames: frame,
  won: game.won,
  islands: game.collectedIslands,
  pickups: ids.length,
  points: game.points,
  physics: { ids: digest(ids), bumps: digest(bumps), checkpoints: digest(checkpoints) },
  updateMs: [0.5, 0.95, 0.99].map((q) => pct(update, q)),
  bridgeMs: [0.5, 0.95, 0.99, 1].map((q) => pct(bridgeMs, q)),
  peakBytes,
  bareSeen,
  evidence,
  handover,
  errors: errors.slice(0, 20),
  errorCount: errors.length,
  rows,
}
writeFileSync(`${out}/run.json`, JSON.stringify(result))
console.log(JSON.stringify({ ...result, rows: undefined }))
