import assert from 'node:assert/strict'
import { clamp } from '../src/geo'
import { ideal, safeSpeed, snacks } from '../src/night-lap/line'
import { Race } from '../src/night-lap/race'
import { LapSound } from '../src/night-lap/sound'

// Small Web Audio stand-in. Keep the generated PCM, end sources on the
// simulated audio clock, and count connected voices and parameter writes.
let writes = 0
class Param {
  value = 1
  setTargetAtTime(value: number, t: number, tau: number) {
    assert(Number.isFinite(value + t + tau) && tau > 0)
    this.value = value
    writes++
  }
  cancelScheduledValues() {}
}
class Clip {
  data: Float32Array
  constructor(
    size: number,
    readonly sampleRate: number,
  ) {
    this.data = new Float32Array(size)
  }
  getChannelData() {
    return this.data
  }
  get duration() {
    return this.data.length / this.sampleRate
  }
}
class Gain {
  gain = new Param()
  connected = false
  connect() {
    this.connected = true
  }
  disconnect() {
    this.connected = false
  }
}
class Source {
  buffer!: Clip
  volume!: Gain
  loop = false
  end = Infinity
  playbackRate = new Param()
  onended?: () => void
  constructor(private c: Context) {}
  connect(v: Gain) {
    return (this.volume = v)
  }
  disconnect() {
    this.c.live.delete(this)
  }
  start() {
    assert(this.volume.connected && this.buffer)
    if (!this.loop) this.end = this.c.currentTime + this.buffer.duration / this.playbackRate.value
    this.c.live.add(this)
    this.c.starts.push(this)
  }
  stop() {
    this.end = this.c.currentTime
  }
}
const contexts: Context[] = []
let blocked = false
class Context {
  state = 'suspended'
  currentTime = 0
  live = new Set<Source>()
  starts: Source[] = []
  clips: Clip[] = []
  destination = {}
  constructor() {
    contexts.push(this)
  }
  createBuffer(channels: number, size: number, rate: number) {
    assert.equal(channels, 1)
    const clip = new Clip(size, rate)
    this.clips.push(clip)
    return clip
  }
  createBufferSource() {
    return new Source(this)
  }
  createGain() {
    return new Gain()
  }
  createDynamicsCompressor() {
    const p = () => new Param()
    return Object.assign(new Gain(), { threshold: p(), knee: p(), ratio: p(), attack: p(), release: p() })
  }
  async resume() {
    if (blocked) throw Error('Audio policy')
    this.state = 'running'
  }
  async suspend() {
    this.state = 'suspended'
  }
  async close() {
    this.state = 'closed'
  }
  advance(dt: number) {
    if (this.state !== 'running') return
    this.currentTime += dt
    let peak = 0
    for (const node of this.live) {
      if (node.end < this.currentTime) node.onended?.()
      else peak += node.volume.gain.value
    }
    assert(peak < 0.85)
    assert(this.live.size <= 7)
  }
}

const old = Object.getOwnPropertyDescriptor(globalThis, 'AudioContext')
function install(value: unknown) {
  Object.defineProperty(globalThis, 'AudioContext', { value, configurable: true })
}
function freq(c: Clip, hz: number) {
  const d = c.data
  let x = 0,
    y = 0
  // Ignore the attack. The snack pop glides up to its nominal frequency.
  for (let i = Math.round(0.016 * c.sampleRate); i < d.length; i++) {
    const angle = (2 * Math.PI * hz * i) / c.sampleRate
    x += d[i] * Math.cos(angle)
    y += d[i] * Math.sin(angle)
  }
  assert(Math.hypot(x, y) > d.length * 0.08, 'missing ' + hz + ' Hz')
}

try {
  const sound = new LapSound()
  const race = new Race()
  install(Context)
  race.start()
  sound.event(race.events[0])
  sound.update(race)
  sound.quiet()
  assert.equal(contexts.length, 0, 'muted start should not open audio')
  install(
    class {
      constructor() {
        throw Error('Unsupported device')
      }
    },
  )
  sound.enable()
  sound.event({ event: 'go' })
  sound.update(race)
  install(Context)
  blocked = true
  sound.enable()
  const ctx = contexts[0]
  sound.event(race.events[0])
  sound.event({ event: 'burst' })
  sound.update(race)
  assert.equal(ctx.starts.length, 2, 'only silent loops on blocked unlock')
  sound.quiet()
  blocked = false
  sound.enable()
  sound.enable()
  sound.update(race)
  assert.equal(ctx.starts.length, 2, 'do not replay muted events')
  assert.equal(ctx.clips.length, 10)
  let bytes = 0
  for (const c of ctx.clips) {
    for (const a of c.data) assert(Math.abs(a) <= 1)
    bytes += c.data.byteLength
  }
  assert(bytes < 600 * 1024)
  for (const hz of [360, 920, 580, 750, 880]) {
    if (hz === 360) sound.event(race.events[0])
    else if (hz === 920) sound.event({ event: 'go' })
    else sound.event({ event: 'treat', snack: snacks[[580, 750, 880].indexOf(hz)], set: false })
    freq(ctx.starts.at(-1)!.buffer, hz)
  }
  for (let i = 0; i < 100; i++) sound.event({ event: 'burst' })
  assert.equal(ctx.live.size, 7, 'cap effect polyphony')
  sound.quiet()
  assert.equal(ctx.live.size, 2)
  assert(ctx.starts.every((a) => (a.loop ? a.volume.gain.value === 0 : !a.volume.connected)))
  sound.enable()
  sound.update(race)
  const before = writes
  for (let i = 0; i < 500; i++) {
    ctx.advance(1 / 120)
    sound.update(race)
  }
  assert.equal(writes, before, 'steady state schedules no automation')
  assert.equal(contexts.length, 1)
  assert.equal(ctx.starts.length, 7)

  let maxVoices = 0,
    maxRate = 0
  const initial = ctx.starts.length
  for (let i = 0; i < 4800 && race.parade < 2.55; i++) {
    const p = race.player
    race.advance(1 / 30, {
      steer: clamp((ideal(p.s + p.speed * 0.1) - p.lane) * 0.56, -1, 1),
      brake: false,
      boost: race.canBoost && safeSpeed(p.s) > 43,
    })
    ctx.advance(1 / 30)
    for (const e of race.events) sound.event(e)
    race.events.length = 0
    sound.update(race)
    maxVoices = Math.max(maxVoices, ctx.live.size)
    maxRate = Math.max(maxRate, ctx.starts[0].playbackRate.value)
  }
  assert.equal(race.rank, 1)
  assert(race.finishTime > 0 && race.parade >= 2.55)
  assert(maxRate > 1.5 && maxRate <= 1.6)
  assert.equal(ctx.starts.slice(initial).filter((a) => a.buffer.duration === 1.38).length, 4)
  assert.equal(ctx.starts.slice(initial).filter((a) => a.buffer.duration === 0.09).length, race.food + 5)
  ctx.advance(2)
  assert.equal(ctx.live.size, 2)
  assert.equal(ctx.clips.length, 10)
  sound.dispose()
  sound.dispose()
  sound.enable()
  assert.equal(ctx.state, 'closed')
  assert.equal(ctx.live.size, 0)
  assert(ctx.starts.every((a) => !a.volume.connected))
  assert.equal(contexts.length, 1)
  // Exercise delayed unlock, muted fireworks and a retry at the grid.
  const phone = new LapSound(),
    next = new Race()
  next.start()
  blocked = true
  phone.enable()
  const mobile = contexts[1]
  phone.event(next.events[0])
  phone.update(next)
  blocked = false
  phone.enable()
  phone.update(next)
  phone.update(next)
  assert.equal(mobile.starts.length, 3)
  freq(mobile.starts[2].buffer, 360)
  phone.quiet()
  next.phase = 'parade'
  next.parade = 1.5
  phone.event({ event: 'split', sector: 2, clock: 99, rank: 1 })
  phone.update(next)
  phone.enable()
  phone.update(next)
  assert.equal(mobile.starts.length, 3, 'skip effects missed while muted')
  phone.dispose()
  assert.equal(mobile.live.size, 0)
  assert.equal(mobile.state, 'closed')
  console.log({ bytes, maxVoices, cues: ctx.starts.length - initial, food: race.food, time: race.finishTime })
} finally {
  if (old) Object.defineProperty(globalThis, 'AudioContext', old)
  else Reflect.deleteProperty(globalThis, 'AudioContext')
}
