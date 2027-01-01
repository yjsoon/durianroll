import type { Game } from './game'

// One original eight-bar tune in G, written here as notes and played by
// small synthesized instruments. No samples and no audio files. The tune
// never changes; the arrangement around it grows with the durian.
export const market = 0,
  street = 1,
  city = 2,
  sea = 3
// Eighth notes. A phrase is two bars and the tune is four phrases.
export const phrase = 16,
  cycle = 64
export const eighth = 60 / 108 / 2
const swing = 0.14
type Part = 'lead' | 'spoon' | 'bass' | 'thump' | 'block' | 'shaker' | 'horn'
export type Note = { part: Part; step: number; length: number; midi: number; level: number }
type Line = [step: number, length: number, midi: number][]

const hook: Line = [
  [0, 1, 71],
  [1, 1, 74],
  [2, 1, 71],
  [3, 2, 67],
  [5, 1, 69],
  [6, 2, 71],
]
const shift = (line: Line, by: number): Line => line.map(([s, l, m]) => [s + by, l, m])
const tune: Line = [
  ...hook,
  [8, 1, 69],
  [9, 1, 67],
  [10, 2, 64],
  [12, 3, 62],
  ...shift(hook, 16),
  [24, 1, 69],
  [25, 1, 67],
  [26, 1, 69],
  [27, 1, 71],
  [28, 3, 67],
  [32, 2, 76],
  [34, 1, 74],
  [35, 2, 72],
  [37, 1, 69],
  [38, 2, 72],
  [40, 2, 74],
  [42, 1, 71],
  [43, 2, 69],
  [45, 1, 67],
  [46, 2, 69],
  ...shift(hook, 48),
  [56, 1, 74],
  [57, 1, 71],
  [58, 1, 69],
  [59, 4, 67],
]
// At sea the horn answers with the first phrase at half speed, an octave
// down, then joins the last phrase. The pluck keeps the second half.
const answer: Line = [
  ...tune.filter(([s]) => s < phrase).map(([s, l, m]): Line[number] => [s * 2, l * 2, m - 12]),
  ...tune.filter(([s]) => s >= 48).map(([s, l, m]): Line[number] => [s, l, m - 12]),
]
// Bass roots by half bar: G Em G D-G C D G D-G on land, and the first two
// chords held twice as long under the stretched answer.
const land = [43, 43, 40, 40, 43, 43, 38, 43, 36, 36, 38, 38, 43, 43, 38, 43]
const water = [43, 43, 43, 43, 40, 40, 40, 40, 36, 36, 38, 38, 43, 43, 38, 43]
const minor = (root: number) => root === 40
const add = (notes: Note[], part: Part, line: Line, step: number, level: number, lift = 0) => {
  for (const [s, length, midi] of line)
    if (s === step) notes.push({ part, step, length, midi: midi + lift, level })
}

// Everything that starts on one eighth note. `pass` counts whole tunes so
// alternate passes leave the third phrase to the rhythm.
export function score(stage: number, step: number, pass = 0): Note[] {
  const notes: Note[] = [],
    inBar = step % 8,
    half = step >> 2,
    roots = stage === sea ? water : land,
    root = roots[half]
  const rest = pass % 2 === 1 && step >= 32 && step < 48
  const lead = stage === sea ? tune.filter(([s]) => s >= 32) : tune
  if (!rest || stage === sea) add(notes, 'lead', lead, step, inBar === 0 ? 1 : 0.86)
  if (stage === city && !rest) add(notes, 'lead', tune, step, 0.3, 12)
  if (stage === market) {
    const bar = step >> 3
    if (inBar === 2 || inBar === 6) notes.push({ part: 'spoon', step, length: 1, midi: 98, level: 1 })
    if (inBar === 5 || (inBar === 7 && bar % 2 === 1))
      notes.push({ part: 'spoon', step, length: 1, midi: 96, level: 0.55 })
    return notes
  }
  if (stage === sea) {
    add(notes, 'horn', answer, step, 1)
    if (inBar === 0 || (inBar === 4 && roots[half - 1] !== root))
      notes.push({ part: 'bass', step, length: 6, midi: root, level: 0.9 })
    if (step >= 32 && inBar === 0) {
      notes.push({ part: 'horn', step, length: 8, midi: root + 12, level: 0.4 })
      notes.push({ part: 'horn', step, length: 8, midi: root + (minor(root) ? 15 : 16), level: 0.32 })
    }
    if (inBar === 0 || inBar === 5) notes.push({ part: 'thump', step, length: 1, midi: 0, level: 0.8 })
    if (step % 2 === 0) notes.push({ part: 'shaker', step, length: 1, midi: 0, level: inBar === 4 ? 1 : 0.5 })
    return notes
  }
  // Street and city: a three-three-two bass and thump under offbeat blocks.
  if (inBar === 0 || inBar === 3) notes.push({ part: 'bass', step, length: inBar ? 1 : 2, midi: root, level: 1 })
  if (inBar === 6) notes.push({ part: 'bass', step, length: 2, midi: root + 7, level: 0.8 })
  if (inBar === 0 || inBar === 3 || inBar === 6)
    notes.push({ part: 'thump', step, length: 1, midi: 0, level: inBar ? 0.7 : 1 })
  if (inBar === 2 || inBar === 5 || (inBar === 7 && (step >> 3) % 2 === 1))
    notes.push({ part: 'block', step, length: 1, midi: inBar === 5 ? 86 : 84, level: inBar === 7 ? 0.6 : 1 })
  notes.push({ part: 'shaker', step, length: 1, midi: 0, level: step % 2 ? 1 : 0.45 })
  if (stage === city && inBar === 0) {
    notes.push({ part: 'horn', step, length: 8, midi: root + 12, level: 0.36 })
    notes.push({ part: 'horn', step, length: 8, midi: root + 19, level: 0.28 })
  }
  return notes
}

// Which arrangement the roll has earned, or none on trips that are led by
// their own sound.
export function arrangement(g: Game) {
  if (g.soundwalk || g.orchard || g.tricks || g.tekka || g.counter || g.rally || g.cableRide) return
  if (g.sea || g.won) return sea
  if (g.indoors) return market
  return g.d >= 100 ? city : street
}

const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12)
// How far ahead of the audio clock notes are placed. The HUD updates about
// twelve times a second, so a slow frame cannot leave a gap.
const ahead = 0.5

export class Music {
  stage?: number
  step = 0
  pass = 0
  private next = 0
  private active = false
  private master: GainNode
  private warm: BiquadFilterNode
  private low: BiquadFilterNode
  private air: BiquadFilterNode
  private hiss: AudioBuffer
  constructor(
    private ctx: BaseAudioContext,
    out: AudioNode,
  ) {
    const filter = (type: BiquadFilterType, at: number) => {
      const f = ctx.createBiquadFilter()
      f.type = type
      f.frequency.value = at
      f.connect(this.master)
      return f
    }
    this.master = ctx.createGain()
    this.master.gain.value = 0
    this.master.connect(out)
    this.warm = filter('lowpass', 1500)
    this.low = filter('lowpass', 520)
    this.air = filter('highpass', 6200)
    this.hiss = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.25), ctx.sampleRate)
    const data = this.hiss.getChannelData(0)
    let seed = 7
    for (let i = 0; i < data.length; i++) {
      seed = (seed * 16807) % 2147483647
      data[i] = seed / 1073741823.5 - 1
    }
  }
  quiet() {
    this.state(false)
  }
  // Call on the HUD's sound tick. `want` is undefined where music stays
  // out. A new arrangement waits for the next two-bar phrase, and the tune
  // carries on from the same note.
  update(want: number | undefined, on: boolean) {
    this.state(on && want !== undefined)
    if (!this.active) return
    const now = this.ctx.currentTime
    // After a slow frame, skip what was missed and stay on the beat.
    while (this.next < now + 0.02) this.advance()
    while (this.next < now + ahead) {
      if (this.stage === undefined || this.step % phrase === 0) this.stage = want
      const late = this.step % 2 ? swing * eighth : 0
      for (const note of score(this.stage!, this.step, this.pass)) this.play(note, this.next + late)
      this.advance()
    }
  }
  private advance() {
    this.next += eighth
    if (++this.step === cycle) {
      this.step = 0
      this.pass++
    }
  }
  // Starting, or resuming after a pause, picks up on the next note.
  private state(on: boolean) {
    if (this.active === on) return
    this.active = on
    const now = this.ctx.currentTime
    if (on) this.next = now + 0.06
    this.master.gain.setTargetAtTime(on ? 1 : 0, now, on ? 0.12 : 0.03)
  }
  // Rise to `peak`, stay there until `hold`, then fade by `ends`.
  private tone(
    type: OscillatorType,
    f: number,
    t: number,
    peak: number,
    attack: number,
    ends: number,
    out: AudioNode,
    hold = attack,
  ) {
    const o = this.ctx.createOscillator(),
      a = this.ctx.createGain()
    o.type = type
    o.frequency.setValueAtTime(f, t)
    a.gain.setValueAtTime(0.0001, t)
    a.gain.exponentialRampToValueAtTime(peak, t + attack)
    if (hold > attack) a.gain.setValueAtTime(peak, t + hold)
    a.gain.exponentialRampToValueAtTime(0.0001, t + ends)
    o.connect(a).connect(out)
    o.start(t)
    o.stop(t + ends + 0.02)
    return o
  }
  private play({ part, length, midi, level }: Note, t: number) {
    const f = hz(midi),
      held = length * eighth
    if (part === 'lead') {
      // A pluck: a soft body and a brighter octave that dies first.
      this.tone('triangle', f, t, 0.085 * level, 0.006, 0.34 + held * 0.55, this.master)
      this.tone('sine', f * 2, t, 0.03 * level, 0.004, 0.16, this.master)
    } else if (part === 'spoon') {
      // A teaspoon on a kopi glass: two partials that do not line up.
      this.tone('sine', f, t, 0.03 * level, 0.002, 0.2, this.master)
      this.tone('sine', f * 2.71, t, 0.011 * level, 0.002, 0.07, this.master)
    } else if (part === 'bass') {
      this.tone('sawtooth', f, t, 0.12 * level, 0.012, held * 0.92 + 0.08, this.low)
    } else if (part === 'block') {
      this.tone('triangle', f, t, 0.03 * level, 0.002, 0.055, this.master)
    } else if (part === 'thump') {
      this.tone('sine', 128, t, 0.1 * level, 0.004, 0.15, this.master).frequency.exponentialRampToValueAtTime(
        52,
        t + 0.1,
      )
    } else if (part === 'shaker') {
      const s = this.ctx.createBufferSource(),
        a = this.ctx.createGain()
      s.buffer = this.hiss
      a.gain.setValueAtTime(0.0001, t)
      a.gain.exponentialRampToValueAtTime(0.03 * level, t + 0.006)
      a.gain.exponentialRampToValueAtTime(0.0001, t + 0.05)
      s.connect(a).connect(this.air)
      s.start(t, (this.step % 8) * 0.02, 0.07)
    } else {
      // A broad horn: two saws a few cents apart behind a low-pass.
      const ends = held + 0.14,
        attack = Math.min(0.09, held * 0.3)
      for (const bend of [1.003, 0.997])
        this.tone('sawtooth', f * bend, t, 0.05 * level, attack, ends, this.warm, held * 0.8)
    }
  }
}
