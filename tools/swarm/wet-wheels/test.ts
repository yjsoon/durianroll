import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import * as T from 'three'
import { play, type Frame, type Route } from '../../play-route/route'
import { makeProp } from '../../../src/items'
import { portStart } from '../../../src/port-run'
import { streamEnd } from '../../../src/merlion-jet'
import { Game } from '../../../src/game'
import { Buoyancy } from '../../../src/buoyancy'
import { Shore } from '../../../src/water'
import { WetWheels } from '../../../src/swarm/wet-wheels'

const out = process.argv[2]
if (out) mkdirSync(out, { recursive: true })
function shots(name: string, frames: number[]): Pick<Route, 'capture' | 'png'> {
  return {
    capture: ({ frame }) => !!out && frames.includes(frame),
    png: ({ frame }, image) => writeFileSync(`${out}/${name}-${frame}.png`, image),
  }
}
const layer = ({ view }: Frame) => view.scene.getObjectByName('Wet wheels') as T.Mesh | undefined

// Isolated pose fixture, not a pickup. Pass a horizontal and a tilted panel
// through the surface at the same projected tip velocity. Compare the actual
// emitted geometry with a cup, and check the draining ship above the surface.
function dip(k: number, span: number, tilt: number, speed: number) {
  const g = new Game(),
    shell = new T.Group(),
    item = new T.Group()
  Object.assign(g, { onDeck: false, x: 0, z: 0, d: 2, waterContact: true })
  g.buoyancy = new Buoyancy(new Shore({ land: [], water: [] }))
  const fx = new WetWheels(new T.Scene(), false)
  item.userData.item = { k, s: span }
  item.rotation.z = tilt
  item.scale.setScalar(span)
  const counts: number[] = []
  for (let i = 0; i <= 60; i++) {
    g.streetTime = i / 60
    item.position.y = Math.abs(Math.sin(tilt)) * 0.46 * span + (speed * (Math.abs(i - 15) - 7)) / 60
    fx.update(g, shell, [item], 2, 0, 0)
    counts.push(fx.mesh.geometry.drawRange.count / 3)
  }
  return { strike: counts[15], draining: counts[40] }
}
const cup = dip(2, 0.14, 0, 2),
  bike = dip(13, 0.46, 0, 2),
  panel = dip(28, 0.39, 0, 2)
const edge = dip(28, 0.39, Math.PI / 2, 2),
  slow = dip(28, 0.39, 0, 0.6),
  ship = dip(-12, 0.5, 0, 2)
assert.deepEqual(dip(2, 0.002, 0, 2), { strike: 0, draining: 0 }, 'souvenir displaced a bay')
assert(cup.strike > 0 && bike.strike > cup.strike)
assert(panel.strike > edge.strike && panel.strike > slow.strike)
assert(ship.draining > bike.draining && ship.draining > panel.draining)
console.log('Pose fixture, triangles', { cup, bike, panel, edge, slow, ship })

for (const hz of [30, 20, 60] as const) {
  let wet = false,
    transitions = 0,
    damp = false
  let priorY = 0,
    priorV = 0,
    height = 0,
    speed = 0,
    low = 1,
    high = 0
  const run = await play({
    start: 'siloso',
    hz,
    seconds: hz === 30 ? 46 : 16,
    ...shots(`reverse${hz}`, [71, 150, 161, 230, 280, 345, 480, 1380]),
    controls: ({ time }) =>
      time < 5 ? { forward: 1 } : time < 9.5 ? { forward: -1 } : time < 13 ? { forward: 1 } : {},
    done(ctx) {
      const { game, view, time, frame } = ctx
      if (wet !== game.waterContact) {
        wet = !wet
        transitions++
      }
      const effects = layer(ctx)
      if (!transitions) assert(!effects?.visible && !view.wake!.drops.count)
      if (transitions === 2 && time > 9.2) damp ||= !!effects?.visible
      if (wet && effects) {
        assert(effects.renderOrder > view.wake!.surface.mesh.renderOrder)
        assert(!(effects.material as T.Material).depthWrite)
        assert(effects.geometry.drawRange.count <= effects.geometry.index!.count)
      }
      const y = view.shell.position.y / view.d
      if (frame > 1) {
        height = Math.max(height, Math.abs(y - priorY))
        speed = Math.max(speed, Math.abs(game.vz - priorV) / game.d)
      }
      priorY = y
      priorV = game.vz
      if (time >= 16) {
        low = Math.min(low, y)
        high = Math.max(high, y)
        assert(wet && Math.abs(game.vz) < 0.02 && !view.wake!.drops.count)
      }
      if (frame === 4 * hz) {
        const buffer = effects!.geometry.attributes.position.array.slice()
        const clock = game.streetTime
        view.draw(0, time)
        assert.equal(game.streetTime, clock)
        assert.deepEqual(effects!.geometry.attributes.position.array, buffer)
      }
      return false
    },
  })
  assert.equal(transitions, 3)
  assert(run.pickups.some((p) => p.id === 'siloso/swim/1'))
  assert.equal(new Set(run.pickups.map((p) => p.id)).size, run.pickups.length)
  assert(damp, 'wet trail remains visible behind the fruit after the spray has landed')
  assert(height < 0.35 && speed < 1.6)
  if (hz === 30) assert(low > 0.13 && high < 0.29 && high - low > 0.02)
  console.log(hz, 'Hz: plunge, reverse, beach, re-entry', { height, speed, low, high })
}

// Cut across the sloping edge instead of driving into the lagoon.
await play({
  start: 'siloso',
  hz: 20,
  seconds: 8,
  controls: ({ time }) =>
    time < 2.3 ? { forward: 1 } : time < 5 ? { side: 1 } : { side: 1, forward: -0.65 },
  ...shots('skim', [60, 86, 100, 160]),
  done(ctx) {
    const { game, frame } = ctx
    if (frame === 60) assert(game.waterContact && Math.abs(game.vx) > 4 && Math.abs(game.vz) < 0.1)
    if (frame === 86) assert(!game.waterContact && layer(ctx)?.visible)
    if (frame === 160) assert(!game.waterContact && !layer(ctx)?.visible)
    return false
  },
})

// Place ONE loose item before the first tick. The normal roll decides if it
// fits, when to collect it and where it lands. No position or velocity writes.
const entries: number[] = []
for (const kind of [149, 13]) {
  const run = await play({
    start: { x: -5100, z: 3175, yaw: Math.PI, d: 7.3, pitch: 0.22 },
    hz: 20,
    seconds: 4,
    enter({ game }) {
      game.stock.push(makeProp('wet-wheels/carry', kind, -5100, 3182.5))
    },
    controls({ game }) {
      const pace = game.traction.pace(false, false, false, 1)
      return { forward: Math.min(1, 7.2 / (1.575 * game.d ** 0.77 * pace)) }
    },
    ...shots(`cargo${kind}`, [41, 48, 51, 56, 60, 70, 80]),
    done({ game, view }) {
      if (game.waterContact && entries.length === (kind === 149 ? 0 : 1)) {
        assert(view.stickers.some((p) => p.userData.item.id === 'wet-wheels/carry' && !p.userData.flying))
        entries.push(game.vz)
      }
      return false
    },
  })
  assert.equal(run.pickups.filter((p) => p.id === 'wet-wheels/carry').length, 1)
}
assert(Math.abs(entries[0] - entries[1]) < 0.05)
console.log('Pail / bicycle entry m/s', entries)

// Roll under the jet, hit the plinth while afloat, then back out through the spray.
let shower = -100,
  jets = 0,
  impact = false,
  under = false,
  crossings = 0
const wall = await play({
  start: { x: -134, z: -197, yaw: -Math.PI / 2, d: 12, pitch: 0.2 },
  hz: 20,
  seconds: 6,
  controls: ({ time }) => ({ forward: time < 2.65 ? 1 : -1 }),
  ...shots('jet', [32, 47, 49, 55, 68, 90]),
  done(ctx) {
    const { game: g, view } = ctx
    const inside = streamEnd(g) < 1
    if (inside && !under) crossings++
    under = inside
    if (g.lastShower > shower) {
      jets++
      shower = g.lastShower
      assert(g.waterContact && view.wake!.drops.count && layer(ctx)?.visible)
    }
    if (g.waterContact && g.lastImpact?.id === 'LMerlion' && g.elapsed - g.lastHit < 0.05)
      impact = layer(ctx)!.geometry.drawRange.count > 6 * 32
    return false
  },
})
// The 12 m fruit still intersects the stream at the wall. No second
// shower should fire on reversing until the whole pile has cleared it.
assert(crossings === 1 && jets === crossings && !under)
assert(impact && wall.trace.at(-1)!.x > -140)
console.log('Jet passes / wet impact / recovery', jets, impact, wall.trace.at(-1)!.x)

const hull = await play({
  start: portStart,
  hz: 20,
  seconds: 5,
  controls: () => ({ forward: 1, boost: true }),
  ...shots('hull', [42, 55, 62, 66, 70, 73, 78]),
})
assert(hull.pickups.some((p) => p.id === 'hm27'))
const giant = await play({
  start: { x: 352, z: 1250, d: 1600, yaw: 0 },
  hz: 20,
  seconds: 10,
  controls({ game: g }) {
    if (!g.sea) return { forward: 1, boost: true }
    const target = g.nextIsland!
    const a = Math.atan2(target.x - g.x, g.z - target.z)
    return { forward: Math.cos(a), side: Math.sin(a), boost: true }
  },
  ...shots('giant', [35, 60, 75, 80]),
  done(ctx) {
    if (layer(ctx)?.visible) assert(layer(ctx)!.geometry.attributes.position.array.every(Number.isFinite))
    return ctx.game.collectedIslands >= 3
  },
})
assert.equal(giant.pickups.filter((p) => p.kind === -3).length, 3)
console.log(
  'Fast ferry and islands',
  giant.pickups.filter((p) => p.kind === -3).map((p) => p.name),
)

// Twenty continuous shoreline turns, then stop on land. Even when the player
// picks up more toys the effect must reuse one material, mesh and buffers.
let forward = 1,
  exits = 0,
  end = Infinity,
  mesh: T.Mesh | undefined
const cycles = await play({
  start: 'siloso',
  hz: 20,
  seconds: 120,
  size: [360, 640],
  ...shots('portrait', [62, 145, 220]),
  controls({ game, time }) {
    if (game.z > 3195) forward = -1
    if (game.z < 3187 && forward < 0) {
      forward = 1
      if (++exits === 20) end = time
    }
    return time >= end ? {} : { forward }
  },
  done(ctx) {
    const fx = layer(ctx)
    if (fx) {
      mesh ??= fx
      assert.equal(fx, mesh)
      assert.equal(ctx.view.scene.children.filter((o) => o.name === 'Wet wheels').length, 1)
    }
    if (ctx.time < end + 3) return false
    assert(mesh && !mesh.visible && !mesh.geometry.drawRange.count && !ctx.game.waterContact)
    return true
  },
})
assert.equal(exits, 20)
assert(cycles.seconds >= end + 3)
console.log('Shoreline cycles, seconds, final scene', exits, cycles.seconds, cycles.trace.at(-1)!.scene)
