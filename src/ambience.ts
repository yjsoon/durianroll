import type { Game } from './game'
import { hallLocal } from './market'
import { clamp, smooth } from './geo'

const beds = ['market', 'street', 'waves'] as const
type Bed = (typeof beds)[number]
const effects = ['brake', 'flight', 'pop', 'flyby', 'plunge'] as const
type Effect = (typeof effects)[number]
export const audioFiles = [...beds, ...effects] as const
export function levels(g: Game) {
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
  private splash = -100
  sample(g: Game, now: number, play: (id: Effect, gain: number) => void) {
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
  private tracks = new Map<Bed, GainNode>()
  private fx = new Map<Effect, AudioBuffer>()
  private master: GainNode
  private cues = new Cues()
  private active = false
  private target = { market: 0, street: 0, waves: 0 }
  constructor(private ctx: AudioContext) {
    const master = (this.master = ctx.createGain())
    master.gain.value = 0
    master.connect(ctx.destination)
    for (const id of audioFiles) {
      void this.read(id).catch(() => {})
    }
  }
  private async read(id: Bed | Effect) {
    const response = await fetch('/sounds/' + id + '.mp3')
    if (!response.ok) return
    const clip = await this.ctx.decodeAudioData(await response.arrayBuffer())
    if (id === 'brake' || id === 'flight' || id === 'pop' || id === 'flyby' || id === 'plunge') {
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
    for (const id of beds) {
      if (Math.abs(next[id] - this.target[id]) > 0.001 || (next[id] === 0 && this.target[id] !== 0)) {
        this.tracks.get(id)?.gain.setTargetAtTime(next[id], now, 0.44)
        this.target[id] = next[id]
      }
    }
    this.cues.sample(g, now, (id, gain) => this.once(id, gain))
  }
}
