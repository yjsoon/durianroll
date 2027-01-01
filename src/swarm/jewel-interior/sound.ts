import { mixer } from '../../audio'
import { mulberry, smooth } from '../../geo'
import { centre, local, trainX, type Jewel } from './trip'

// One noise loop: a low rumble under the walkways, a brighter wash at
// the pool. The approaching train bends a second, quieter motor tone.
export function ambience(trip: Jewel, ctx: AudioContext) {
  const g = trip.game
  const mix = ctx.createGain(), noise = ctx.createBufferSource(), filter = ctx.createBiquadFilter()
  const hiss = ctx.createGain(), engine = ctx.createOscillator(), motor = ctx.createGain()
  const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
  const data = buffer.getChannelData(0), random = mulberry(11)
  for (let i = 0; i < data.length; i++) data[i] = random() * 2 - 1
  mix.connect(mixer.bus('bed')!)
  noise.buffer = buffer
  noise.loop = true
  noise.connect(filter).connect(hiss).connect(mix)
  engine.type = 'triangle'
  engine.connect(motor).connect(mix)
  mix.gain.value = motor.gain.value = hiss.gain.value = 0
  noise.start()
  engine.start()
  // Notes of one phrase share a mixer voice, `out`.
  function ping(out: AudioNode, note: number, delay = 0, end = note * 1.25) {
    const o = ctx.createOscillator(), envelope = ctx.createGain(), t = ctx.currentTime + delay
    o.frequency.setValueAtTime(note, t).exponentialRampToValueAtTime(end, t + 0.12)
    envelope.gain.setValueAtTime(0, t).linearRampToValueAtTime(0.065, t + 0.008).exponentialRampToValueAtTime(0.0001, t + 0.26)
    o.connect(envelope).connect(out)
    o.start(t)
    o.stop(t + 0.27)
  }
  let count = g.count, goals = trip.goals.size, wet = trip.wet, beat = 0
  return {
    close() {
      noise.stop()
      engine.stop()
      mix.disconnect()
    },
    update(enabled: boolean) {
      const t = ctx.currentTime, wash = smooth(35, 6, Math.hypot(g.x, g.z))
      const [x, z] = local(trainX(g.streetTime), 0)
      const proximity = smooth(34, 7, Math.hypot(g.x - centre[0] - x, g.z - centre[1] - z))
      mix.gain.setTargetAtTime(enabled && !trip.paused ? 0.68 : 0, t, 0.025)
      filter.frequency.setTargetAtTime(360 + wash * 2800 + proximity * 600, t, 0.18)
      hiss.gain.setTargetAtTime(0.08 + wash * 0.18 + (trip.wet ? 0.22 : 0), t, 0.1)
      motor.gain.setTargetAtTime(proximity * 0.083 + (g.z > 32 ? 0.012 : 0), t, 0.075)
      engine.frequency.setTargetAtTime(64 + proximity * 103 - x * 0.38, t, 0.12)
      const on = enabled && !trip.paused
      let out: AudioNode | undefined
      if (trip.goals.size > goals) {
        if (on && (out = mixer.voice('cue', 0.52))) [660, 825, 990, 1320].forEach((v, i) => ping(out!, v, i * 0.084, v))
      } else if (g.count > count) {
        if (on && (out = mixer.voice('cue', 0.27))) ping(out, 410 + (g.count % 6) * 55)
      } else if (g.z > 74 && g.z < 91 && g.streetTime >= beat) {
        if (on && (out = mixer.voice('fx', 0.27))) ping(out, 94, 0, 37)
        beat = g.streetTime + 0.45
      }
      if (trip.wet && !wet && on && (out = mixer.voice('fx', 0.33))) { ping(out, 170, 0, 590); ping(out, 260, 0.06, 740) }
      wet = trip.wet
      goals = trip.goals.size
      count = g.count
    },
  }
}
