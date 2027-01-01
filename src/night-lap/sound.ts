import { mixer as shared, type Bus, type Mixer } from '../audio'
import { clamp, mulberry, smooth } from '../geo'
import type { Race, RaceEvent } from './race'

// One small mono bank per context. The motor and the road are continuous;
// the short effects are shared by every lap and need no timers or decoding.
const rate = 24000
const tau = 2 * Math.PI
const shifts = [15, 29, 45, 57]
function samples(ctx: AudioContext) {
  const random = mulberry(34)
  const noise = () => random() * 2 - 1
  const clip = (length: number, fn: (t: number) => number) => {
    const b = ctx.createBuffer(1, Math.round(length * rate), rate)
    const data = b.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = clamp(fn(i / rate), -1, 1)
    return b
  }
  const beep = (hz: number, length: number) =>
    clip(length, (t) => Math.sin(tau * hz * t) * smooth(0, 0.005, t) * smooth(length, length - 0.024, t))
  const pop = (hz: number) =>
    clip(0.09, (t) => {
      const phase = tau * hz * (t - 0.0022 * (1 - Math.exp(-92 * t)))
      return (
        (0.83 * Math.sin(phase) + 0.17 * Math.sin(phase * 1.91)) *
        smooth(0, 0.003, t) *
        smooth(0.09, 0.035, t) *
        Math.exp(-14 * t)
      )
    })
  // An integer number of cycles in one second keeps the seam inaudible.
  const motor = clip(1, (t) => {
    const a = tau * 100 * t
    return (
      0.55 * Math.sin(a) +
      0.23 * Math.sin(tau * 201 * t) +
      0.12 * Math.sin(tau * 299 * t) +
      0.1 * Math.sin(tau * 104 * t)
    )
  })
  let low = 0,
    high = 0
  const air = () => {
    const n = noise()
    low += 0.06 * (n - low)
    high += 0.39 * (n - high)
    return (high - low) * 1.6
  }
  const road = clip(1.5, (t) => air() * smooth(0, 0.01, t) * smooth(1.5, 1.49, t))
  const wind = clip(1.35, (t) => air() * smooth(0, 0.16, t) * smooth(1.35, 0.16, t))
  const bump = clip(0.22, (t) => {
    const pitch = tau * (59 * t + 2.34 * (1 - Math.exp(-47 * t)))
    return (0.85 * Math.sin(pitch) + 0.15 * air()) * smooth(0, 0.004, t) * Math.exp(-24 * t)
  })
  let bass = 0
  const firework = clip(1.38, (t) => {
    bass += 0.028 * (noise() - bass)
    const boom = 2.6 * bass + 0.53 * Math.sin(tau * (88 * t + 2.2 * (1 - Math.exp(-29 * t))))
    const hiss = noise() * (0.12 + 0.18 * random()) * Math.exp(-2.4 * t)
    return (boom * Math.exp(-7 * t) + hiss) * smooth(0, 0.006, t) * smooth(1.38, 1.12, t)
  })
  return {
    motor,
    road,
    wind,
    bump,
    firework,
    red: beep(360, 0.09),
    go: beep(920, 0.3),
    snacks: [pop(580), pop(750), pop(880)],
  }
}

function loops(ctx: AudioContext, out: AudioNode) {
  const bank = samples(ctx)
  function play(buffer: AudioBuffer) {
    const node = ctx.createBufferSource()
    const volume = ctx.createGain()
    node.loop = true
    node.buffer = buffer
    volume.gain.value = 0
    node.connect(volume).connect(out)
    node.playbackRate.value = 0.65
    node.start()
    let lastGain = 0
    let lastSpeed = 0.65
    return {
      set(t: number, gain: number, speed: number) {
        if (Math.abs(gain - lastGain) > 0.0006 || (gain === 0 && lastGain !== 0)) {
          volume.gain.setTargetAtTime(gain, t, 0.035)
          lastGain = gain
        }
        if (Math.abs(speed - lastSpeed) > 0.006) {
          node.playbackRate.setTargetAtTime(speed, t, 0.042)
          lastSpeed = speed
        }
      },
      silence() {
        volume.gain.cancelScheduledValues(0)
        volume.gain.value = lastGain = 0
      },
      close() {
        node.stop()
        node.disconnect()
        volume.disconnect()
      },
    }
  }
  return { bank, motor: play(bank.motor), road: play(bank.road) }
}

export class LapSound {
  private ctx?: AudioContext
  private audio?: ReturnType<typeof loops>
  private active = false
  private disposed = false
  private voices = new Map<AudioBufferSourceNode, GainNode>()
  private next = 0
  private firstLight = false
  private volley = -1
  constructor(private mixer: Mixer = shared) {}

  // Only the start, unmute and resume gestures call this. Loading a muted
  // game never looks up AudioContext. Failed unlocks can retry on a gesture.
  enable() {
    if (this.disposed || (this.active && this.ctx?.state === 'running')) return
    // Also resumes if a suspend from a quick toggle is still in flight.
    const ctx = this.mixer.unlock()
    if (!ctx) return this.reset()
    if (ctx !== this.ctx) {
      this.reset()
      this.ctx = ctx
      this.audio = loops(ctx, this.mixer.bus('bed')!)
    }
    this.active = true
    this.next = 0
  }

  private once(buffer: AudioBuffer, gain: number, speed = 1, bus: Bus = 'fx') {
    const ctx = this.ctx!
    // Five voices at <= 0.14 each, plus <= 0.12 of engine and road,
    // leave headroom even on a frame that delivers several physics ticks.
    if (this.voices.size >= 5) return
    const out = this.mixer.voice(bus, buffer.duration / speed)
    if (!out) return
    const node = ctx.createBufferSource()
    const volume = ctx.createGain()
    node.buffer = buffer
    node.playbackRate.value = speed
    volume.gain.value = Math.min(0.14, gain)
    node.connect(volume).connect(out)
    node.onended = () => {
      this.voices.delete(node)
      node.disconnect()
      volume.disconnect()
    }
    this.voices.set(node, volume)
    node.start()
  }

  event(e: RaceEvent) {
    if (!this.active || !this.audio) return
    // A phone may take a render quantum to unlock. Only the first red light
    // may be recovered, and only while that very light is still on screen.
    if (this.ctx?.state !== 'running') {
      this.firstLight = e.event === 'light' && e.red === 1
      return
    }
    const b = this.audio.bank
    switch (e.event) {
      case 'light':
        this.firstLight = false
        this.once(b.red, 0.091)
        break
      case 'go':
        this.once(b.go, 0.08)
        break
      case 'treat':
        this.once(b.snacks[e.snack.kind], e.set ? 0.14 : 0.12, 1, 'cue')
        break
      case 'bump':
        this.once(b.bump, 0.066 + 0.074 * e.power)
        break
      case 'pass':
        this.once(b.wind, 0.048, 2.25)
        break
      case 'burst':
        this.once(b.wind, 0.098)
        break
      case 'split':
        if (e.sector === 2) this.once(b.firework, 0.13)
        break
    }
  }

  update(r: Race) {
    // Consume even muted volleys so unmuting never replays a missed burst.
    const volley =
      r.phase === 'parade'
        ? 2 + Number(r.parade >= 1.33) + Number(r.parade >= 2.66)
        : r.remaining < 111
          ? 1
          : r.remaining < 198
            ? 0
            : -1
    const fresh = volley > this.volley
    this.volley = volley
    if (!this.active || !this.audio || this.ctx?.state !== 'running') return
    const { bank, motor, road } = this.audio
    if (this.firstLight) {
      this.firstLight = false
      if (r.phase === 'lights' && r.lights === 1) this.once(bank.red, 0.091)
    }
    // The finish itself already plays from the split event.
    if (fresh && volley !== 2) this.once(bank.firework, volley < 2 ? 0.041 : 0.1)
    const t = this.ctx.currentTime
    if (t < this.next) return
    this.next = t + 1 / 35
    const v = clamp(r.player.speed, 0, 80)
    const pace = smooth(0, 73, v)
    let hz = 65 + 1.32 * v
    for (const shift of shifts) hz += 8 * (smooth(shift - 9, shift, v) - smooth(shift, shift + 2.2, v))
    const level = r.phase === 'grid' ? 0 : smooth(1.2, 0, r.parade)
    const rush = 0.006 + 0.028 * pace + 0.015 * r.drafting + (r.surge > 0 ? 0.011 : 0)
    motor.set(t, level * (0.031 + 0.025 * pace), Math.min(160, hz) / 100)
    road.set(t, level * rush, 0.63 + 0.62 * pace)
  }

  quiet() {
    if (!this.active) return
    this.active = false
    this.firstLight = false
    for (const [node, volume] of this.voices) {
      node.onended = null
      node.stop()
      node.disconnect()
      volume.disconnect()
    }
    this.voices.clear()
    if (this.audio && this.ctx && this.ctx.state !== 'closed') {
      this.audio.motor.silence()
      this.audio.road.silence()
      this.mixer.suspend()
    }
  }

  private reset() {
    this.quiet()
    this.audio?.motor.close()
    this.audio?.road.close()
    this.audio = undefined
    this.ctx = undefined
  }

  dispose() {
    if (this.disposed) return
    this.disposed = true
    this.reset()
    this.mixer.close()
  }
}
