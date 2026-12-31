import { mulberry } from '../../geo'
import type { Voice, Sound } from './walk'

// Mono pressure transients, in seconds. The tones are resonances of an
// impact or a motor, not samples. The same seed works in an offline context.
const seconds = {
  fan: 0.3,
  tray: 0.52,
  gate: 0.65,
  tick: 0.09,
  echo: 0.42,
  air: 0.96,
  myna: 0.51,
  bike: 0.69,
  steps: 0.16,
  engine: 0.5,
}
function make(ctx: BaseAudioContext, kind: Sound) {
  const sampleRate = 24000
  const buffer = ctx.createBuffer(1, Math.round(seconds[kind] * sampleRate), sampleRate)
  const data = buffer.getChannelData(0),
    random = mulberry(33)
  let low = 0
  for (let i = 0; i < data.length; i++) {
    const t = i / sampleRate,
      noise = random() * 2 - 1
    low += (noise - low) * 0.095
    const hit = (start: number, decay: number) =>
      t < start ? 0 : Math.min(1, (t - start) * 800) * Math.exp((start - t) * decay)
    const ring = (hz: number) => Math.sin(Math.PI * 2 * t * hz)
    let v = 0
    switch (kind) {
      case 'fan':
        v = (0.24 * ring(91) + low * 0.78 + 0.07 * ring(182)) * Math.sin((Math.PI * t) / 0.3)
        break
      case 'engine':
        v = 0.27 * ring(74) + 0.16 * ring(148) + 0.12 * ring(224) + 0.3 * low
        break
      case 'tray':
        v =
          (hit(0, 11) + 0.68 * hit(0.108, 15)) *
          (0.32 * ring(735) + 0.28 * ring(1412) + 0.21 * ring(2089) + 0.18 * noise)
        break
      case 'gate':
        v =
          (hit(0, 28) + hit(0.08, 32) + hit(0.31, 13)) *
            (0.32 * ring(357) + 0.24 * ring(983) + 0.41 * noise) +
          0.42 * low * hit(0.07, 4)
        break
      case 'tick':
        v = hit(0, 62) * (0.73 * ring(1730) + 0.23 * noise)
        break
      case 'echo':
        v = (hit(0, 29) + 0.65 * hit(0.184, 25)) * (0.55 * ring(431) + 0.25 * ring(672) + 0.19 * noise)
        break
      case 'steps':
        v = hit(0, 34) * (low + 0.5 * ring(128)) + 0.34 * noise * hit(0.057, 44)
        break
      case 'air':
        v = (noise - low) * Math.min(1, t * 18) * hit(0, 4.6) + hit(0.57, 19) * (0.62 * ring(134) + low)
        break
      case 'myna': {
        const u = t < 0.23 ? t : t - 0.23
        const sweep = 2 * Math.PI * u * ((t < 0.23 ? 1680 : 1940) + 2010 * u - 12980 * u * u)
        v = Math.sin(Math.PI * Math.min(1, u * 5.8)) * (0.61 * Math.sin(sweep) + 0.2 * Math.sin(2 * sweep))
        break
      }
      case 'bike': {
        const phase = Math.log(1 + t * 1.8) * 19
        v = Math.exp(-11 * (phase % 1) - t * 2) * (0.68 * noise + 0.31 * ring(2940))
        break
      }
    }
    data[i] = v * Math.min(1, i / 24, (data.length - i - 1) / 96)
  }
  return buffer
}

function channel(ctx: BaseAudioContext, out: AudioNode, room: AudioNode) {
  const gain = ctx.createGain(),
    tone = ctx.createBiquadFilter(),
    pan = ctx.createStereoPanner()
  tone.connect(pan).connect(gain)
  gain.connect(out)
  gain.connect(room)
  gain.gain.value = 0
  return { gain, tone, pan, id: '', beat: -1, source: undefined as AudioBufferSourceNode | undefined }
}

// Reuse the expensive graph. Only the one-shot source nodes are disposable.
// All outputs, including early reflections, go through Ambience.quiet().
export class Mix {
  private clips = new Map<Sound, AudioBuffer>()
  private channels: ReturnType<typeof channel>[]
  private delay: DelayNode
  private wet: GainNode
  constructor(
    private ctx: BaseAudioContext,
    out: AudioNode,
  ) {
    this.delay = ctx.createDelay(0.08)
    this.delay.delayTime.value = 0.048
    this.wet = ctx.createGain()
    this.wet.gain.value = 0
    this.delay.connect(this.wet).connect(out)
    this.channels = Array.from({ length: 6 }, () => channel(ctx, out, this.delay))
  }
  update(voices: Voice[], room: number, duck: boolean, now = this.ctx.currentTime) {
    this.wet.gain.setTargetAtTime(room * 0.36, now, 0.055)
    for (const c of this.channels) {
      if (!c.id || voices.some((v) => v.id === c.id)) continue
      c.gain.gain.setTargetAtTime(0, now, 0.009)
      c.source?.stop(now + 0.04)
      // Keep the fading source until reuse so the next onset can cut it
      // short, rather than panning two sounds through one slot.
      c.id = ''
    }
    for (const v of voices) {
      const c = this.channels.find((c) => c.id === v.id) ?? this.channels.find((c) => !c.id)
      if (!c) continue
      const fresh = !c.id
      c.id = v.id
      c.pan.pan.setTargetAtTime(v.pan, now, fresh ? 0.002 : 0.04)
      c.tone.frequency.setTargetAtTime(v.cutoff * (1 - room * 0.29), now, 0.026)
      c.gain.gain.setTargetAtTime(v.gain * (duck ? 0.46 : 1), now, 0.018)
      if (fresh || (v.beat !== c.beat && v.sound !== 'engine')) {
        c.source?.stop(now)
        const source = (c.source = this.ctx.createBufferSource())
        if (!this.clips.has(v.sound)) this.clips.set(v.sound, make(this.ctx, v.sound))
        source.buffer = this.clips.get(v.sound)!
        source.loop = v.sound === 'engine'
        source.connect(c.tone)
        source.start(now)
        c.beat = v.beat
      }
      c.source?.playbackRate.setTargetAtTime(v.rate, now, 0.08)
    }
  }
  dispose() {
    for (const c of this.channels) {
      c.source?.stop()
      c.gain.disconnect()
      c.pan.disconnect()
      c.tone.disconnect()
    }
    this.delay.disconnect()
    this.wet.disconnect()
    this.clips.clear()
  }
}
