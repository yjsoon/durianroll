/** Check the timing of the effects, master mute, loading after a gesture,
 * loop crossfades and resilience to an unavailable sound file. */
import assert from 'node:assert/strict'
import { statSync } from 'node:fs'
import { Ambience, Cues, Platforms, greenMan, levels, rolling } from './src/ambience'
import { MRT } from './src/mrt-data'
import { crossing } from './src/wayfinding'
import { Mixer } from './src/audio'
import { Music, arrangement, score } from './src/music'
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
  buffer?: { name?: string }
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
  // Each clip remembers its file, so a check can tell a koel from a wok.
  async decodeAudioData(bytes: ArrayBuffer) {
    return { name: new TextDecoder().decode(bytes) }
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
    return new Response(String(url))
  }
  const player = new Game(),
    engine = new Ambience(ctx as unknown as AudioContext)
  engine.update(player, true)
  await new Promise((resolve) => setImmediate(resolve))
  // The ten loops and effects, then the crowd and six stall clips the food centre asks for.
  assert.equal(new Set(requests).size, 17)
  // The recorded crowd and the koel come and go with the place, apart from these counts.
  const named = (clip: Node, id: string) => !!clip.buffer?.name?.includes(id)
  const rest = () => clips.filter((c) => !named(c, 'food-court') && !named(c, 'koel'))
  assert.equal(mix[0].gain.value, 1)
  assert.equal(rest().length, 3)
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
  assert.equal(rest().length, 3)
  engine.update(player, true)
  engine.update(player, true)
  assert.equal(rest().length, 4)
  assert(!rest()[3].loop && rest()[3].started)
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
  const firstFlight = bird.motion!.flight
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

  // A muted trip cannot hide a departure from the cart. Sound returning
  // beside it stays quiet, and the next real approach rings again.
  street.taken.delete(cart.id)
  engine.update(street, true)
  assert.equal(pans.length, 4, 'the same cart rings on a new visit')
  engine.update(street, false)
  street.z = cart.z + 14
  engine.update(street, false)
  street.z = cart.z + 9
  engine.update(street, true)
  assert.equal(pans.length, 4, 'a muted trip within earshot changes nothing')
  engine.update(street, false)
  street.z = cart.z + 17
  engine.update(street, false)
  street.z = cart.z + 14
  engine.update(street, true)
  street.z = cart.z + 9
  engine.update(street, true)
  assert.equal(pans.length, 5, 'a muted departure rearms the next approach')
  engine.update(street, false)
  street.z = cart.z + 17
  engine.update(street, false)
  street.z = cart.z + 9
  engine.update(street, true)
  assert.equal(pans.length, 5, 'no bell when sound returns beside the cart')
  street.z = cart.z + 17
  engine.update(street, true)
  street.z = cart.z + 9
  engine.update(street, true)
  assert.equal(pans.length, 6, 'the next real approach rings after a silent return')
  street.taken.add(cart.id)

  // Two birds lifting together share one call. The cooldown ends at 1.5 s.
  const other = street.actors.find((it) => it.k === mynah && it !== bird)!
  for (const [gap, calls] of [
    [0.167, 6],
    [1.5, 7],
  ] as const) {
    const flight = firstFlight + gap
    Object.assign(street, { x: other.x, z: other.z + 2, streetTime: flight + 0.32 })
    other.motion!.flight = flight
    other.lift = 0.4
    engine.update(street, true)
    assert.equal(pans.length, calls, 'a second bird lifting ' + gap + ' s after the first')
  }
  const played = rest().filter((clip) => clip.started && !clip.loop).length
  assert.equal(played, 8, 'one reveal and seven street sounds')

  // The stalls clatter every few seconds of street time while the durian is
  // in the food centre, no louder than the hall around them. A paused street
  // clock, the street outside and a mute all keep them quiet.
  const shots = () => rest().filter((clip) => clip.started && !clip.loop).length
  const diner = new Game()
  for (let n = 0; n <= 240; n++) {
    diner.streetTime = 40 + n / 8
    engine.update(diner, true)
  }
  const served = shots() - played
  assert(served >= 4 && served <= 13, served + ' stall sounds in 30 s')
  const loudest = Math.max(...mix.slice(-served).map((m) => m.gain.value))
  assert(loudest > 0.05 && loudest <= 0.127 * 0.72 + 1e-9, 'stall level ' + loudest)
  for (let n = 0; n < 80; n++) engine.update(diner, true)
  assert.equal(shots() - played, served, 'a held clock holds the stalls')
  diner.onDeck = false
  for (let n = 0; n <= 240; n++) {
    diner.streetTime = 80 + n / 8
    engine.update(diner, n > 120)
  }
  assert.equal(shots() - played, served, 'no stalls outdoors or while muted')

  // The recorded food court loops one whole 17.5 s period at six tenths of
  // the hall's level, and fades out with the hall.
  const crowd = clips.filter((c) => named(c, 'food-court')) as (Node & { loopStart: number; loopEnd: number })[]
  assert.equal(crowd.length, 1, 'one crowd loop')
  assert(crowd[0].loop && crowd[0].started && Math.abs(crowd[0].loopEnd - crowd[0].loopStart - 17.5) < 1e-9)
  diner.onDeck = true
  engine.update(diner, true)
  assert(mix.some((m) => Math.abs(m.gain.value - 0.6 * 0.127) < 1e-9), 'the crowd sits under the hall')
  diner.onDeck = false
  engine.update(diner, true)
  assert(!mix.some((m) => Math.abs(m.gain.value - 0.6 * 0.127) < 1e-9), 'no crowd on the street')

  // A koel calls every minute or two at street sizes: never twice within
  // 55 s, never indoors and never to a durian the size of a block.
  const koels = () => clips.filter((c) => named(c, 'koel')).length
  const birder = new Game()
  Object.assign(birder, { onDeck: false, x: 300, z: 300 })
  birder.items = []
  engine.update(birder, true)
  await new Promise((resolve) => setImmediate(resolve))
  const heard: number[] = []
  const pansBefore = pans.length
  let count = koels()
  for (let t = 200; t < 800; t += 0.5) {
    birder.streetTime = t
    engine.update(birder, true)
    if (koels() > count) heard.push(t)
    count = koels()
  }
  assert(heard.length >= 4 && heard.length <= 10, heard.length + ' koel calls in ten minutes')
  for (let i = 1; i < heard.length; i++) assert(heard[i] - heard[i - 1] >= 55, 'calls ' + heard)
  assert.equal(pans.length, pansBefore, 'the koel comes from nowhere in particular')
  for (const change of [{ d: 41 }, { d: 1, onDeck: true, ...aisle(10, 0) }, { onDeck: false, x: 300, z: 300, sea: true }]) {
    Object.assign(birder, change)
    for (let t = 800; t < 1400; t += 0.5) {
      birder.streetTime = t
      engine.update(birder, true)
    }
    assert.equal(koels(), count, 'no koel with ' + JSON.stringify(change))
  }
  assert(!requests.some((url) => /crossing|doors/.test(url)), 'nothing fetched before it is near')

  // A green man ticks from his own side, as one loop of eighteen whole
  // ticks, and stops with the red man. The first sighting only downloads it.
  const walker = new Game()
  const lamp = makeProp('testCrossing', crossing, 0, 0)
  Object.assign(walker, { moving: true, onDeck: false, x: 300, z: 300, yaw: Math.PI / 2, streetTime: 2 })
  Object.assign(lamp, { x: walker.x, z: walker.z - 8, yaw: 0 })
  walker.items = [lamp]
  const loops = () => clips.filter((clip) => clip.loop).length
  const before = loops()
  engine.update(walker, true)
  assert.equal(loops(), before)
  await new Promise((resolve) => setImmediate(resolve))
  engine.update(walker, true)
  assert.equal(loops(), before + 1)
  const ticking = clips[clips.length - 1] as Node & { loopStart: number; loopEnd: number }
  assert(ticking.started && Math.abs((ticking.loopEnd - ticking.loopStart) / 0.125 - 18) < 1e-9)
  const level = mix[mix.length - 1]
  assert(level.gain.value > 0.03 && level.gain.value < 0.08)
  assert(pans[pans.length - 1].value < -0.5, 'the crossing is on the left')
  walker.streetTime = 12
  engine.update(walker, true)
  assert.equal(level.gain.value, 0, 'red man')
  walker.streetTime = 29
  engine.update(walker, true)
  assert(level.gain.value > 0.03)
  assert.equal(loops(), before + 1, 'one loop for every crossing')
} finally {
  globalThis.fetch = original
}
// Only the nearest green man within 30 m sounds, at the sizes where he is
// drawn. Crossings on the other road run fourteen seconds apart.
{
  const g = new Game()
  const lamp = (id: string, z: number, yaw: number) =>
    Object.assign(makeProp(id, crossing, 0, 0), { x: 300, z: 300 + z, yaw })
  Object.assign(g, { onDeck: false, x: 300, z: 300, yaw: Math.PI / 2, streetTime: 3 })
  g.items = [lamp('a', 8, 0)]
  const right = greenMan(g)!
  assert(right.pan > 0.5 && right.gain > 0.03 && right.gain < 0.07)
  g.streetTime = 10.5
  assert(greenMan(g), 'the flashing green man still ticks')
  g.streetTime = 11.5
  assert.equal(greenMan(g), undefined)
  g.streetTime = 3
  g.items = [lamp('a', 31, 0)]
  assert.equal(greenMan(g), undefined, 'out of earshot')
  g.items = [lamp('a', 6, Math.PI / 2), lamp('b', -20, 0)]
  const far = greenMan(g)!
  assert(far.pan < 0 && far.gain < right.gain, 'the nearer red man is passed over')
  g.streetTime = 15
  assert(greenMan(g)!.pan > 0, 'the cross street has its turn')
  g.streetTime = 3
  g.taken.add('b')
  assert.equal(greenMan(g), undefined)
  g.taken.clear()
  g.d = 14
  assert.equal(greenMan(g), undefined)
  g.d = 1
  g.onDeck = true
  Object.assign(g, aisle(10, 0))
  g.items = [lamp('a', 0, 0)]
  g.items[0].x = g.x
  g.items[0].z = g.z + 5
  assert.equal(greenMan(g), undefined, 'not from inside the food centre')
}
// The door warning sounds once, 3.2 s after a train stops at a station, and
// is over before the eight-second wait ends. Find a real stop on the
// timetable first, without the code under test.
{
  const mrt = new MRT([])
  const car = mrt.trains[0].cars[2]
  let stop = -1,
    held = -1,
    was = { x: NaN, z: NaN }
  const atStation = () => mrt.stations.some((s) => Math.hypot(s.x - car.x, s.z - car.z) < 80)
  for (let t = 0; t < 1500 && (stop < 0 || held < 0); t += 0.125) {
    mrt.update(t)
    const moved = Math.hypot(car.x - was.x, car.z - was.z)
    if (car.active && moved < 1e-6 && stop < 0 && t > 20) stop = t - 0.125
    if (car.active && moved > 1.5 && held < 0 && !mrt.stations.some((s) => Math.hypot(s.x - car.x, s.z - car.z) < 300))
      held = t
    was = { x: car.x, z: car.z }
  }
  assert(stop > 0 && held > 0, 'a stop and an open stretch on the first line')
  mrt.update(stop + 1)
  assert(atStation(), 'the first halt is at a platform')
  const g = new Game()
  Object.assign(g, { onDeck: false, x: car.x + 6, z: car.z + 6, mrt })
  g.d = 2
  const platforms = new Platforms()
  const rings: number[] = []
  for (let t = stop - 12; t < stop + 7.9; t += 1 / 12) {
    g.streetTime = t
    mrt.schedule(t)
    const gain = platforms.sample(g)
    if (gain) {
      assert(gain > 0.05 && gain <= 0.12, 'warning level ' + gain)
      rings.push(t - stop)
    }
  }
  assert.equal(rings.length, 1, 'one warning for one stop')
  // The stop above is known to an eighth of a second, and the platform is watched every quarter.
  assert(rings[0] >= 3.05 && rings[0] < 3.55, 'the warning starts ' + rings[0] + ' s into the wait')
  assert(platforms.trains)
  // A train held between stations stands just as still and stays silent.
  mrt.update(held)
  Object.assign(g, { x: car.x + 6, z: car.z + 6 })
  const waiting = new Platforms()
  for (let t = 0; t < 10; t += 1 / 12) {
    g.streetTime = 2000 + t
    mrt.schedule(held)
    assert.equal(waiting.sample(g), 0)
  }
  g.d = 60
  assert.equal(waiting.sample(g), 0)
  assert(!waiting.trains, 'too large to hear a platform')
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
// The tune has its own bus and its own saved switch. A catch still ducks
// it, and turning it off leaves the sound, the volume and the cues alone.
const tuneBus = mixer.bus('music')!.gain as unknown as Level
assert.equal(mixer.music, true, 'music plays until a player turns it off')
assert.equal(mixer.voice('music', 1), undefined, 'the music bus takes no one-shot phrases')
c.currentTime = 3
assert(mixer.voice('cue', 0.16))
assert.deepEqual(tuneBus.steps.slice(-2), [
  [0.4, 3],
  [1, 3.16],
])
mixer.setMusic(false)
assert.equal(saves.getItem('sgMusic'), 'off')
assert.equal(saves.getItem('sgSound'), 'off', 'the music switch leaves the saved mute')
assert(mixer.on && mixer.running && master.value === 1)
c.currentTime = 4
assert(mixer.voice('cue', 0.16), 'effects play with the music off')
assert.equal(new Mixer().music, false, 'the switch survives a reload')
mixer.setMusic(true)
mixer.close()
assert.equal(c.state, 'closed')
assert.notEqual(mixer.unlock(), c as unknown)
assert.equal(opened.length, 2)
Reflect.deleteProperty(globalThis, 'AudioContext')

// One tune in every arrangement. The market has no rhythm section, the
// street adds bass and percussion, the city a horn pad, and the sea a horn
// answer: the first phrase at half speed, an octave down.
const part = (stage: number, name: string, from = 0, to = 64, pass = 0) =>
  Array.from({ length: to - from }, (_, i) => score(stage, from + i, pass))
    .flat()
    .filter((n) => n.part === name)
const melody = (stage: number, from = 0, to = 64) =>
  part(stage, 'lead', from, to)
    .filter((n) => n.level > 0.5)
    .map((n) => [n.step, n.length, n.midi])
assert.equal(melody(0).length, 41)
assert.deepEqual(melody(1), melody(0))
assert.deepEqual(melody(2), melody(0))
assert.deepEqual(melody(3), melody(0, 32), 'the pluck keeps the second half at sea')
for (const name of ['bass', 'thump', 'block', 'shaker', 'horn']) {
  assert.equal(part(0, name).length, 0, 'the market has no ' + name)
  assert.equal(part(1, name).length > 0, name !== 'horn', 'the street has ' + name)
}
assert.equal(part(0, 'spoon').length, 28)
assert.equal(part(1, 'spoon').length, 0)
assert.equal(part(2, 'horn').length, 16)
assert.deepEqual(
  part(3, 'horn', 0, 32).map((n) => [n.step, n.length, n.midi]),
  melody(0, 0, 16).map(([step, length, midi]) => [step * 2, length * 2, midi - 12]),
)
assert.equal(part(1, 'lead', 32, 48, 1).length, 0, 'every other pass rests the third phrase')
assert.equal(part(1, 'lead', 0, 64, 1).length, 31)

const roller = new Game()
assert.equal(arrangement(roller), 0)
roller.onDeck = false
assert.equal(arrangement(roller), 1)
roller.d = 100
assert.equal(arrangement(roller), 2)
roller.sea = true
assert.equal(arrangement(roller), 3)
roller.sea = false
roller.d = 2
roller.cableRide = {} as Game['cableRide']
assert.equal(arrangement(roller), undefined, 'the cable car keeps its bells')
roller.cableRide = undefined
roller.soundwalk = {} as Game['soundwalk']
assert.equal(arrangement(roller), undefined, 'Soundwalk is led by its own sound')

// The scheduler on a test clock. Notes are placed at most half a second
// ahead, a new arrangement waits for the next two-bar phrase, and a pause
// resumes on the next note, never from the top.
type Shot = { type: string; hz: number; at: number }
const shots: Shot[] = []
class Param {
  value = 0
  setValueAtTime(v: number) {
    this.value = v
  }
  setTargetAtTime(v: number) {
    this.value = v
  }
  exponentialRampToValueAtTime() {}
}
class Part {
  type = 'sine'
  frequency = new Param()
  gain = new Param()
  buffer?: unknown
  connect(out: Part) {
    return out
  }
  start(at: number) {
    shots.push({ type: this.buffer ? 'noise' : this.type, hz: this.frequency.value, at })
  }
  stop() {}
}
const made: Part[] = []
const stage = {
  currentTime: 0,
  sampleRate: 8000,
  createGain() {
    const g = new Part()
    made.push(g)
    return g
  },
  createOscillator: () => new Part(),
  createBiquadFilter: () => new Part(),
  createBufferSource: () => new Part(),
  createBuffer: (_: number, length: number) => ({ getChannelData: () => new Float32Array(length) }),
}
const band = new Music(stage as unknown as BaseAudioContext, new Part() as unknown as AudioNode)
const fader = made[0].gain
const beat = 60 / 108 / 2
const run = (until: number, want: number | undefined, on = true) => {
  for (; stage.currentTime < until - 1e-9; stage.currentTime += 0.08) band.update(want, on)
}
band.update(0, false)
assert.equal(shots.length, 0)
assert.equal(fader.value, 0)
band.update(0, true)
assert.equal(fader.value, 1)
assert(shots.length > 0 && shots.every((s) => s.at >= 0.06 && s.at < 0.5 + beat))
assert.equal(shots[0].type, 'triangle')
assert(Math.abs(shots[0].hz - 493.88) < 0.01, 'the tune opens on B')
run(1, 0)
run(6, 1)
const boundary = 0.06 + 16 * beat
const bassline = shots.filter((s) => s.type === 'sawtooth')
assert(Math.abs(bassline[0].at - boundary) < 1e-9, 'the street joins on the phrase, at ' + bassline[0].at)
assert(Math.abs(bassline[0].hz - 98) < 0.01)
assert(shots.every((s) => s.type !== 'noise' || s.at >= boundary - 1e-9))
const third = shots.filter((s) => s.type === 'triangle' && Math.abs(s.at - boundary) < 1e-9)
assert(Math.abs(third[0].hz - 493.88) < 0.01, 'the tune carries on into bar three')
assert.equal(band.stage, 1)
assert.equal(band.pass, 0)
const ahead = shots.reduce((most, s) => Math.max(most, s.at), 0)
assert(ahead < stage.currentTime + 0.5 + beat)
const paused = { step: band.step, count: shots.length }
run(20, 1, false)
assert.equal(fader.value, 0)
assert.equal(shots.length, paused.count, 'a pause schedules nothing')
run(21, undefined)
assert.equal(shots.length, paused.count, 'a sound-led trip schedules nothing')
band.update(1, true)
assert.equal(fader.value, 1)
assert(shots.length > paused.count)
assert(shots.slice(paused.count).every((s) => s.at >= stage.currentTime))
assert(band.step > paused.step && band.step <= paused.step + 3, 'play resumes where it stopped')
// A long frame leaves no note in the past and no burst to catch up, and
// the notes after it land on the same beat as the notes before it.
const before = shots.length,
  downbeat = stage.currentTime + 0.06
stage.currentTime += 4
band.update(1, true)
const late = shots.slice(before)
assert(late.length > 0 && late.length < 12)
for (const s of late) {
  assert(s.at >= stage.currentTime)
  const off = (((s.at - downbeat) / beat + 0.5) % 1) - 0.5
  assert(Math.abs(off) < 1e-6 || Math.abs(off - 0.14) < 1e-6, 'off the beat by ' + off)
}
console.log(
  'Shared mixer, sound levels, aircraft Doppler timing, braking, MBS reveal, win, mute, resuming playback and missing wave loop passed.',
)
console.log('One tune in four arrangements, phrase changes, the music switch, pause and a slow frame passed.')
