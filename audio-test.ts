/** Check the timing of the effects, master mute, loading after a gesture,
 * loop crossfades and resilience to an unavailable sound file. */
import assert from 'node:assert/strict'
import { statSync } from 'node:fs'
import { Ambience, Cues, levels, rolling } from './src/ambience'
import { Mixer } from './src/audio'
import { saves } from './src/saves'
import { Game, makeProp } from './src/game'
import { AirTraffic } from './src/aviation'
import { aisle } from './src/market'
import { motor, pathFor } from './src/motion'
import { mynah } from './src/neighbours'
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
  pans: { value: number }[] = [],
  requests: string[] = []
const ctx = {
  currentTime: 0,
  destination: new Node(),
  createBuffer(_channels: number, length: number) {
    const samples = new Float32Array(length)
    return { getChannelData: () => samples }
  },
  createStereoPanner() {
    const pan = { value: 0 }
    pans.push(pan)
    return Object.assign(new Node(), { pan })
  },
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

  // Face east with the ice cream cart on the left. Staying in earshot
  // must not keep ringing it. After leaving, approach from the other side.
  const street = new Game()
  const cart = street.items.find((it) => it.k === 48)!
  Object.assign(street, { moving: true, onDeck: false, x: cart.x, z: cart.z + 5, yaw: Math.PI / 2 })
  engine.update(street, false)
  assert.equal(pans.length, 0)
  engine.update(street, true)
  ctx.currentTime = 20
  engine.update(street, true)
  assert.equal(pans.length, 1, 'one bell per visit')
  assert(pans[0].value < 0)
  street.z += 30
  engine.update(street, true)
  street.z = cart.z - 4
  engine.update(street, true)
  assert.equal(pans.length, 2)
  assert(pans[1].value > 0)

  const bird = street.actors.find((it) => it.k === mynah)!
  Object.assign(street, { x: bird.x, z: bird.z + 2, streetTime: 3 })
  engine.update(street, true)
  assert.equal(pans.length, 2, 'a nearby bird on the ground stays quiet')
  bird.motion!.flight = 3
  bird.lift = 0
  engine.update(street, true)
  assert.equal(pans.length, 2, 'a startled market bird waits to lift off')
  // A slow frame can delay the first HUD update after the bird lifts.
  street.streetTime = 3.32
  bird.lift = 0.4
  engine.update(street, true)
  assert.equal(pans.length, 3, 'the bird calls on takeoff')
  assert(pans[2].value < 0)
  engine.quiet()
  ctx.currentTime += 5
  engine.update(street, true)
  assert.equal(pans.length, 3, 'resuming does not repeat the takeoff')
  street.taken.add(bird.id)
  street.taken.add(cart.id)
  street.streetTime = bird.motion!.flight = 40
  engine.update(street, true)
  Object.assign(street, { x: cart.x, z: cart.z + 2 })
  engine.update(street, true)
  assert.equal(pans.length, 3, 'no calls from the husk')
  assert.equal(clips.filter((clip) => clip.started && !clip.loop).length, 4, 'one reveal and three street sounds')
} finally {
  globalThis.fetch = original
}
// One shared context: one volume, one mute, cues duck the other buses,
// and a burst of catches cannot stack more than three phrases.
class Level {
  value = 1
  steps: [number, number][] = []
  setTargetAtTime(v: number, t: number) {
    this.steps.push([v, t])
    this.value = v
  }
  cancelScheduledValues(t: number) {
    this.steps = this.steps.filter(([, at]) => at < t)
  }
}
const opened: { currentTime: number; state: string }[] = []
class Speaker {
  currentTime = 0
  state = 'suspended'
  destination = {}
  constructor() {
    opened.push(this)
  }
  createGain() {
    return { gain: new Level(), connect() {} }
  }
  createDynamicsCompressor() {
    const l = () => new Level()
    return { threshold: l(), knee: l(), ratio: l(), attack: l(), release: l(), connect() {} }
  }
  async resume() {
    this.state = 'running'
  }
  async suspend() {
    this.state = 'suspended'
  }
  async close() {
    this.state = 'closed'
  }
}
Object.defineProperty(globalThis, 'AudioContext', { value: Speaker, configurable: true })
saves.setItem('sgSound', 'off')
const muted = new Mixer()
assert.equal(muted.unlock(), undefined)
assert.equal(opened.length, 0, 'a muted game opens no audio')
saves.setItem('sgSound', 'on')
saves.setItem('sgVolume', '0.5')
const mixer = new Mixer()
const c = mixer.unlock()! as unknown as Speaker
assert.equal(mixer.unlock(), c as unknown)
assert.equal(opened.length, 1)
assert(mixer.running)
const master = (mixer as unknown as { master: { gain: Level } }).master.gain
assert.equal(master.value, 0.25)
const bed = mixer.bus('bed')!.gain as unknown as Level,
  fx = mixer.bus('fx')!.gain as unknown as Level,
  cue = mixer.bus('cue')!.gain as unknown as Level
assert(mixer.voice('fx', 0.2))
assert.equal(bed.steps.length, 0, 'effects do not duck')
c.currentTime = 1
assert(mixer.voice('cue', 0.16))
assert.deepEqual(bed.steps.map(([v]) => v), [0.42, 1])
assert.deepEqual(fx.steps.map(([v]) => v), [0.6, 1])
assert.equal(cue.steps.length, 0)
assert(bed.steps[1][1] > 1 && bed.steps[1][1] <= 1.22)
assert(mixer.voice('cue', 0.16) && mixer.voice('cue', 0.16))
assert.equal(mixer.voice('cue', 0.16), undefined, 'a fourth catch at once is dropped')
assert(mixer.voice('fx', 0.2), 'a full cue bus leaves effects alone')
c.currentTime = 1.17
assert(mixer.voice('cue', 0.16), 'a finished catch frees its slot')
mixer.setVolume(1.7)
assert.equal(mixer.volume, 1)
assert.equal(saves.getItem('sgVolume'), '1')
mixer.setOn(false)
assert.equal(master.value, 0)
assert.equal(c.state, 'suspended')
assert.equal(saves.getItem('sgSound'), 'off')
assert.equal(mixer.voice('cue', 0.16), undefined)
mixer.setOn(true, false)
assert.equal(saves.getItem('sgSound'), 'off', 'a replay mute leaves the saved choice')
mixer.unlock()
assert.equal(c.state, 'running')
assert.equal(master.value, 1)
mixer.close()
assert.equal(c.state, 'closed')
assert.notEqual(mixer.unlock(), c as unknown)
assert.equal(opened.length, 2)
Reflect.deleteProperty(globalThis, 'AudioContext')
console.log(
  'Shared mixer, sound levels, aircraft Doppler timing, braking, MBS reveal, win, mute, resuming playback and missing wave loop passed.',
)
