import { saves } from './saves'

// Every sound on a page goes through one AudioContext, one volume and one
// mute. Loops play on `bed`, bumps and trip effects on `fx`, catches,
// growth and milestones on `cue`, and the tune on `music`. A cue briefly
// lowers the other buses so it cuts through, and a limiter keeps a burst of
// pickups from clipping.
export type Bus = 'bed' | 'fx' | 'cue' | 'music'
const buses: Bus[] = ['bed', 'fx', 'cue', 'music']
// Concurrent one-shot phrases per bus. More are dropped, not queued.
const caps: Record<Bus, number> = { bed: 4, fx: 6, cue: 3, music: 0 }
const dips: Record<Bus, number> = { bed: 0.42, fx: 0.6, cue: 1, music: 0.4 }

const level = (v: string | null) => {
  const n = v === null ? 1 : Number(v)
  return Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : 1
}

export class Mixer {
  ctx?: AudioContext
  on = saves.getItem('sgSound') !== 'off'
  volume = level(saves.getItem('sgVolume'))
  // The tune has its own switch. Off keeps every effect.
  music = saves.getItem('sgMusic') !== 'off'
  private master?: GainNode
  private out?: Record<Bus, GainNode>
  private ends: Record<Bus, number[]> = { bed: [], fx: [], cue: [], music: [] }

  // Call from a tap, click or key press. Phones only start audio inside a
  // gesture, so a blocked resume retries on the next one. A muted game
  // never creates a context.
  unlock() {
    if (!this.on) return
    try {
      if (!this.ctx || this.ctx.state === 'closed') this.build(new AudioContext())
      if (this.ctx!.state !== 'running') void this.ctx!.resume().catch(() => {})
    } catch {
      /* Play silently where the browser denies audio. */
    }
    return this.ctx
  }
  get running() {
    return this.on && this.ctx?.state === 'running'
  }
  // A destination for a loop. Loops follow the master volume and mute.
  bus(bus: Bus) {
    return this.out?.[bus]
  }
  // A destination for one phrase of `seconds`, starting after `delay`, or
  // nothing when the bus is full or muted. Connect all its notes to it.
  voice(bus: Bus, seconds: number, delay = 0) {
    const c = this.ctx,
      out = this.out?.[bus]
    if (!c || !out || !this.on) return
    const at = c.currentTime + delay,
      live = this.ends[bus].filter((end) => end > at)
    if (live.length >= caps[bus]) return
    live.push(at + seconds)
    this.ends[bus] = live
    if (bus === 'cue') this.duck(at, seconds)
    return out
  }
  // Callers unlock after turning sound on, unless a menu holds play.
  setOn(on: boolean, save = true) {
    this.on = on
    if (save) saves.setItem('sgSound', on ? 'on' : 'off')
    this.apply()
    if (!on) this.suspend()
  }
  setVolume(volume: number) {
    this.volume = level(String(volume))
    saves.setItem('sgVolume', String(Math.round(this.volume * 100) / 100))
    this.apply()
  }
  setMusic(on: boolean) {
    this.music = on
    saves.setItem('sgMusic', on ? 'on' : 'off')
  }
  // Pause: stop the audio clock without losing loops or decoded clips.
  suspend() {
    if (this.ctx?.state === 'running') void this.ctx.suspend().catch(() => {})
  }
  close() {
    if (this.ctx && this.ctx.state !== 'closed') void this.ctx.close().catch(() => {})
    this.ctx = this.master = this.out = undefined
    this.ends = { bed: [], fx: [], cue: [], music: [] }
  }
  private build(c: AudioContext) {
    const master = c.createGain(),
      limit = c.createDynamicsCompressor(),
      trim = c.createGain()
    // Catch only peaks near full scale. The compressor adds a fixed makeup
    // gain, about 0.57 dB for these settings; the trim removes it so a
    // single sound plays at its old level.
    limit.threshold.value = -1
    limit.knee.value = 0
    limit.ratio.value = 20
    limit.attack.value = 0.002
    limit.release.value = 0.16
    trim.gain.value = 0.936
    master.connect(limit)
    limit.connect(trim)
    trim.connect(c.destination)
    const out = {} as Record<Bus, GainNode>
    for (const bus of buses) {
      out[bus] = c.createGain()
      out[bus].connect(master)
    }
    this.ctx = c
    this.master = master
    this.out = out
    this.ends = { bed: [], fx: [], cue: [], music: [] }
    master.gain.value = this.gain()
  }
  private gain() {
    // Squared for an even loudness step across the slider.
    return this.on ? this.volume * this.volume : 0
  }
  private apply() {
    if (this.ctx && this.master) this.master.gain.setTargetAtTime(this.gain(), this.ctx.currentTime, 0.02)
  }
  private duck(at: number, seconds: number) {
    for (const bus of buses) {
      if (bus === 'cue') continue
      const g = this.out![bus].gain
      g.cancelScheduledValues(at)
      g.setTargetAtTime(dips[bus], at, 0.012)
      g.setTargetAtTime(1, at + Math.min(0.22, seconds), 0.14)
    }
  }
}
export const mixer = new Mixer()
