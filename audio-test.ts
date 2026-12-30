/** Check the timing of the effects, master mute, loading after a gesture,
 * loop crossfades and resilience to an unavailable sound file. */
import assert from 'node:assert/strict'
import { statSync } from 'node:fs'
import { Ambience, Cues, levels, rolling } from './src/ambience'
import { Game, makeProp } from './src/game'
import { AirTraffic } from './src/aviation'
import { aisle } from './src/market'
import { motor, pathFor } from './src/motion'
const game = new Game()
assert.deepEqual(levels(game), { market: 0.127, street: 0, waves: 0 })
Object.assign(game, aisle(37, 0))
const halfway = levels(game)
assert(Math.abs(halfway.market - 0.127 * 0.5) < 1e-11)
assert(Math.abs(halfway.street - 0.157 * 0.5) < 1e-11)
game.onDeck = false
assert.deepEqual(levels(game), { market: 0, street: 0.157, waves: 0 })
const bus = makeProp('testBus', 19, game.x, game.z)
bus.motion = motor(
  pathFor([
    { x: 0, z: 0 },
    { x: 40, z: 0 },
  ]),
  5,
  0,
)
game.actors = [bus]
const cues = new Cues()
const calls: string[] = []
const record = (id: string, gain: number) => {
  assert(gain > 0 && gain < 0.4)
  calls.push(id)
}
bus.motion.boarding = 0.03
cues.sample(game, 1, record)
cues.sample(game, 1.1, record)
game.taken.add(bus.id)
cues.sample(game, 5, record)
game.taken.delete(bus.id)
bus.x += 58
cues.sample(game, 8, record)
bus.x -= 58
cues.sample(game, 9, record)
game.d = 1360
for (let n = 0; n <= 380; n++) {
  game.showcase = 6.4 - n / 60
  cues.sample(game, 10 + n / 60, record)
}
game.showcase = 0
game.sea = true
assert.equal(levels(game).waves, 0)
game.waterContact = true
game.waterSpeed = 1
assert.deepEqual(levels(game), { market: 0, street: 0, waves: 0.143 })
game.won = true
for (let n = 0; n <= 280; n++) {
  game.winTime = n / 60
  cues.sample(game, 25 + game.winTime, record)
}
assert.deepEqual(calls, ['brake', 'brake', 'flight', 'pop', 'pop'])
// The closest outgoing jet passes the city near t=160 s. Its sound
// must play once and only once, allowing time for the rising approach.
const aircraft = new AirTraffic()
const watcher = new Game()
Object.assign(watcher, { air: aircraft, x: -245, z: 730, d: 2, onDeck: false })
const passes = new Cues()
const samples: number[] = []
for (let f = 0; f < 8 * 60; f++) {
  const t = 154 + f / 60
  aircraft.update(t, watcher.taken)
  passes.sample(watcher, t, (id, gain) => {
    assert.equal(id, 'flyby')
    assert(gain > 0 && gain < 0.22)
    samples.push(t)
  })
}
assert.equal(samples.length, 1)
assert(Math.abs(samples[0] + 3 - 160) < 0.3)
watcher.taken.add('air/depart/0')
aircraft.update(157, watcher.taken)
assert.equal(aircraft.flyby(watcher.x, watcher.z, watcher.d, watcher.taken), 0)
class Node {
  gain = {
    value: 0,
    setTargetAtTime: (v: number) => {
      this.gain.value = v
    },
  }
  playbackRate = {
    value: 1,
    setTargetAtTime: (v: number) => {
      this.playbackRate.value = v
    },
  }
  loop = false
  started = false
  start() {
    this.started = true
  }
  connect(out: Node) {
    return out
  }
}
const clips: Node[] = [],
  mix: Node[] = [],
  requests: string[] = []
const ctx = {
  currentTime: 0,
  destination: new Node(),
  createGain() {
    const gain = new Node()
    mix.push(gain)
    return gain
  },
  createBufferSource() {
    const clip = new Node()
    clips.push(clip)
    return clip
  },
  async decodeAudioData() {
    return {}
  },
}
const drops = new Cues()
const jumping = new Game()
const hits: string[] = []
const listen = (id: string) => hits.push(id)
jumping.traction.landing = jumping.elapsed = 1
drops.sample(jumping, 1, listen)
drops.sample(jumping, 1.5, listen)
jumping.hitPower = 0.7
jumping.lastHit = jumping.elapsed = 1.75
drops.sample(jumping, 1.75, listen)
jumping.waterContact = true
jumping.traction.landing = jumping.elapsed = 2.2
drops.sample(jumping, 2.2, listen)
assert.deepEqual(hits, ['landing', 'landing'])
const original = globalThis.fetch
try {
  globalThis.fetch = async (url) => {
    requests.push(String(url))
    assert(statSync('public' + String(url)).size > 500)
    if (String(url).endsWith('/waves.mp3')) return new Response(null, { status: 404 })
    return new Response(new Uint8Array(8))
  }
  const player = new Game(),
    engine = new Ambience(ctx as unknown as AudioContext)
  engine.update(player, true)
  await new Promise((resolve) => setImmediate(resolve))
  assert.equal(new Set(requests).size, 10)
  assert.equal(mix[0].gain.value, 1)
  assert.equal(clips.length, 3)
  assert(clips.every((c) => c.started && c.loop))
  assert(mix.some((c) => c.gain.value === 0.127))
  assert(!rolling(player).gain)
  player.moving = true
  const loop = clips.find((c) => c.playbackRate.value !== 1)!
  assert(loop)
  Object.assign(player.traction, { speed: 2.3, skid: 0.7 })
  engine.update(player, true)
  assert(loop.playbackRate.value > 1.6 && rolling(player).gain > 0.05)
  player.waterContact = true
  assert.equal(rolling(player).gain, 0)
  engine.update(player, true)
  player.waterContact = false
  Object.assign(player.traction, { speed: 0, skid: 0 })
  engine.update(player, true)
  assert(loop.playbackRate.value < 0.6 && !rolling(player).gain)
  engine.quiet()
  assert.equal(mix[0].gain.value, 0)
  player.d = 1360
  player.showcase = 4.45
  engine.update(player, false)
  assert.equal(clips.length, 3)
  engine.update(player, true)
  engine.update(player, true)
  assert.equal(clips.length, 4)
  assert(!clips[3].loop && clips[3].started)
  player.sea = true
  player.showcase = 0
  engine.update(player, true)
  assert.equal(mix[1].gain.value, 0)
  assert.equal(mix[2].gain.value, 0)
  engine.update(player, false)
  assert.equal(mix[0].gain.value, 0)
} finally {
  globalThis.fetch = original
}
console.log(
  'Sound levels, aircraft Doppler timing, braking, MBS reveal, win, mute, resuming playback and missing wave loop passed.',
)
