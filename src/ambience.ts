import type { Game } from './game'
import { hallLocal } from './market'
import { clamp, smooth } from './geo'

const beds = ['market', 'street', 'waves'] as const
type Bed = (typeof beds)[number]
const effects = ['brake', 'flight', 'pop', 'flyby', 'plunge', 'landing'] as const
type Effect = (typeof effects)[number]
export const audioFiles = [...beds, ...effects, 'husk'] as const
// The rolling bed follows the speed measured after resolving contact,
// while the pace of each click follows angular velocity.
export function rolling(g: Game) {
  if (g.cableRide) {
    const { velocity, lift } = g.cableRide
    return {
      gain: 0.041 * smooth(2, 25, velocity) * (1 - smooth(0, 0.34, lift)),
      rate: 0.59 + velocity * 0.021,
    }
  }
  const { speed, skid, falling } = g.traction
  const pace = smooth(0.014, 1.9, speed)
  const rate = clamp(0.55 + 0.52 * speed + 0.24 * skid + 1.23 * g.flick.fill, 0.55, 1.98)
  const air = g.waterContact || g.sea || g.won || !g.moving || g.showcase > 0
  const gain = air
    ? 0
    : (0.026 + 0.028 * pace + 0.028 * skid) *
      smooth(0.035, 0.34, speed) *
      (1 - falling * 0.9) *
      (1 - 0.86 * smooth(50, 600, g.d))
  return { gain: air ? 0 : Math.max(gain, 0.048 * g.flick.fill), rate }
}
export function levels(g: Game) {
  if (g.cableRide) {
    const { s, line } = g.cableRide
    const water =
      line.id === 'faber' ? smooth(778, 930, s) * (1 - smooth(1248, 1400, s)) : smooth(555, 876, s) * 0.58
    return { market: 0, street: 0.052 * (1 - water), waves: 0.023 + 0.105 * water }
  }
  const hall = g.indoors ? 1 - smooth(27, 47, hallLocal(g.x, g.z).u) : 0
  const far = smooth(62, 520, g.d)
  const shore = g.waterContact ? 0.56 + 0.44 * g.waterSpeed : 0
  return {
    market: 0.127 * hall,
    street: g.sea || g.waterContact ? 0 : 0.157 * (1 - hall) * (1 - 0.83 * far),
    waves: 0.143 * shore,
  }
}
// Trigger each event once, using game time for reveals and a real-time
// cooldown for brakes. Shared by the game and the recording utility.
export class Cues {
  private swoop = false
  private landed = false
  private winner = false
  private lastBus = -100
  private lastJet = -100
  private lastPlunge = -100
  private dropped = -10
  private lastHit = -10
  private lastThud = -10
  private splash = -100
  sample(g: Game, now: number, play: (id: Effect, gain: number) => void) {
    if (this.dropped !== g.traction.landing || this.lastHit !== g.lastHit) {
      const landed = this.dropped !== g.traction.landing && g.elapsed - g.traction.landing < 0.115
      const hit = this.lastHit !== g.lastHit && g.elapsed - g.lastHit < 0.115 && g.hitPower > 0.44
      this.dropped = g.traction.landing
      this.lastHit = g.lastHit
      if ((landed || hit) && now - this.lastThud > 0.32 && !g.waterContact && !g.won && !g.sea) {
        this.lastThud = now
        play('landing', landed ? 0.035 + 0.159 * g.traction.power : 0.029 + 0.077 * Math.min(1, g.hitPower))
      }
    }
    if (this.splash !== g.lastSplash) {
      this.splash = g.lastSplash
      if (
        !g.won &&
        g.streetTime - g.lastSplash < 0.23 &&
        g.streetTime >= g.lastSplash &&
        now - this.lastPlunge > 0.4
      ) {
        play('plunge', 0.115 + 0.177 * clamp(g.splashPower, 0, 1))
        this.lastPlunge = now
      }
    }
    if (g.showcase > 0) {
      const t = 6.4 - g.showcase
      if (t >= 1.78 && !this.swoop) {
        if (t < 2.27) play('flight', 0.32)
        this.swoop = true
      }
      if (t >= 4.22 && !this.landed) {
        if (t < 4.7) play('pop', 0.176)
        this.landed = true
      }
    }
    if (!g.cinematic && g.lastSands >= 0) {
      const t = g.elapsed - g.lastSands
      if (!this.swoop && t < 0.46) {
        play('flight', 0.255)
        this.swoop = true
      }
      if (!this.landed && t >= 0.84 && t < 1.36) {
        play('pop', 0.178)
        this.landed = true
      }
    }
    if (g.won && g.winTime >= 1.55 && !this.winner) {
      if (g.winTime < 2.1) play('pop', 0.19)
      this.winner = true
    }
    if (g.air && !g.indoors && !g.won && !g.sea && now - this.lastJet > 12) {
      const gain = g.air.flyby(g.x, g.z, g.visual, g.taken)
      if (gain > 0.015) {
        play('flyby', gain)
        this.lastJet = now
      }
    }
    if (g.indoors || g.d > 43 || now - this.lastBus < 2.5) return
    for (const it of g.actors) {
      const halt = it.motion?.boarding
      if (it.k !== 19 || halt === undefined || halt > 0.102 || g.taken.has(it.id)) continue
      const distance = Math.hypot(g.x - it.x, g.z - it.z)
      if (distance > 38) continue
      play('brake', 0.29 * clamp((41 - distance) / 28, 0.11, 1))
      this.lastBus = now
      break
    }
  }
}
// Decode the short loops once, after a user gesture. An unavailable
// sound asset must never delay startup or prevent the game from running.
export class Ambience {
  private roll?: { gain: AudioParam; pitch: AudioParam }
  private sound = 0
  private rate = 1
  private tracks = new Map<Bed, GainNode>()
  private fx = new Map<Effect, AudioBuffer>()
  readonly master: GainNode
  private cues = new Cues()
  private active = false
  private target = { market: 0, street: 0, waves: 0 }
  constructor(
    private ctx: AudioContext,
    out: AudioNode = ctx.destination,
  ) {
    const master = (this.master = ctx.createGain())
    master.gain.value = 0
    master.connect(out)
    for (const id of audioFiles) {
      void this.read(id).catch(() => {})
    }
  }
  private async read(id: Bed | Effect | 'husk') {
    const response = await fetch('/sounds/' + id + '.mp3')
    if (!response.ok) return
    const clip = await this.ctx.decodeAudioData(await response.arrayBuffer())
    if (
      id === 'brake' ||
      id === 'flight' ||
      id === 'pop' ||
      id === 'flyby' ||
      id === 'plunge' ||
      id === 'landing'
    ) {
      this.fx.set(id, clip)
      return
    }
    const volume = this.ctx.createGain()
    volume.gain.value = 0
    volume.connect(this.master)
    const source = this.ctx.createBufferSource()
    source.buffer = clip
    source.loop = true
    source.connect(volume)
    source.start()
    if (id === 'husk') {
      this.roll = { gain: volume.gain, pitch: source.playbackRate }
      source.playbackRate.value = this.rate
      volume.gain.setTargetAtTime(this.sound, this.ctx.currentTime, 0.054)
      return
    }
    this.tracks.set(id, volume)
    volume.gain.setTargetAtTime(this.target[id], this.ctx.currentTime, 0.45)
  }
  private once(id: Effect, gain: number) {
    const clip = this.fx.get(id)
    if (!clip) return
    const src = this.ctx.createBufferSource()
    src.buffer = clip
    const volume = this.ctx.createGain()
    volume.gain.value = gain
    src.connect(volume).connect(this.master)
    src.start()
  }
  private state(on: boolean) {
    if (this.active === on) return
    this.active = on
    this.master.gain.setTargetAtTime(on ? 1 : 0, this.ctx.currentTime, on ? 0.14 : 0.028)
  }
  quiet() {
    this.state(false)
  }
  update(g: Game, on: boolean) {
    this.state(on)
    if (!this.active) return
    const next = levels(g),
      now = this.ctx.currentTime
    if (g.soundwalk) {
      next.market *= 0.32
      next.street *= 0.32
    }
    for (const id of beds) {
      if (Math.abs(next[id] - this.target[id]) > 0.001 || (next[id] === 0 && this.target[id] !== 0)) {
        this.tracks.get(id)?.gain.setTargetAtTime(next[id], now, 0.44)
        this.target[id] = next[id]
      }
    }
    const loop = rolling(g)
    if (Math.abs(loop.rate - this.rate) > 0.035) {
      this.roll?.pitch.setTargetAtTime(loop.rate, now, 0.043)
      this.rate = loop.rate
    }
    if (Math.abs(loop.gain - this.sound) > 0.002 || (loop.gain === 0 && this.sound !== 0)) {
      this.roll?.gain.setTargetAtTime(loop.gain, now, 0.046)
      this.sound = loop.gain
    }
    this.cues.sample(g, now, (id, gain) => {
      if (!g.soundwalk || id !== 'brake') this.once(id, gain)
    })
  }
}
