// How much of the fruit, and of the frame, is covered in the opening seconds.
//   node --import tsx tools/swarm/close-focus/measure.ts [--plays demo,weave] [--size 320x180]
//     [--seconds 15] [--out file.json] [--frames dir] [--at 4.3,7.4] [--fix] [--lite]
// Without --fix this measures the base, with it the fix, on a base or patched checkout.
import { createCanvas } from '@napi-rs/canvas'
import { mkdirSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { mulberry } from '../../../src/geo'
import { Meter } from './meter'
import { colours, open, plays, run, type Play, type Sample, type World } from './stage'

/** Overhead structure fills the top of an indoor frame without being in the way. */
const overhead = new Set(['canopy'])
export type Summary = {
  play: string
  size: string
  frames: number
  indoors: number
  /** Fruit disc: mean and worst share hidden, and frames past each threshold. */
  hiddenMean: number
  hiddenMax: number
  hiddenAt: number
  hidden10: number
  hidden25: number
  hidden50: number
  /** Longest unbroken spell with at least a quarter of the fruit hidden, seconds. */
  spell25: number
  /** Mean share of the disc hidden by each kind of thing. */
  by: Record<string, number>
  /** Worst single frame for each kind of thing. */
  worst: Record<string, number>
  /** Frames where one upright object nearer than the fruit fills 15% of the frame. */
  crowded: number
  crowdedBy: Record<string, number>
}

/** Seeded stick noise: a new push, strafe and camera turn every 0.5 to 1.4 s. */
export function wander(seed: number): Play {
  const r = mulberry(seed * 7919 + 13)
  const keys: { until: number; forward: number; side: number; turn: number }[] = []
  for (let t = 0.4; t < 40; ) {
    t += 0.5 + r() * 0.9
    keys.push({
      until: t,
      forward: [1, 1, 1, 0.7, 0, -0.8][Math.floor(r() * 6)],
      side: r() < 0.35 ? 0 : r() * 2 - 1,
      turn: r() < 0.5 ? 0 : r() * 1.6 - 0.8,
    })
  }
  return {
    name: 'wander' + seed,
    controls: (t) => (t < 0.4 ? {} : (keys.find((k) => t < k.until) ?? keys[keys.length - 1])),
  }
}
export const playNamed = (name: string) =>
  plays.find((p) => p.name === name) ?? (name.startsWith('wander') ? wander(Number(name.slice(6))) : undefined)

export function summarise(play: string, size: string, samples: Sample[]): Summary {
  const by: Record<string, number> = {},
    worst: Record<string, number> = {},
    crowdedBy: Record<string, number> = {}
  let sum = 0,
    max = 0,
    at = 0,
    h10 = 0,
    h25 = 0,
    h50 = 0,
    spell = 0,
    longest = 0,
    crowded = 0,
    seen = 0
  for (const s of samples) {
    if (s.disc) {
      seen++
      sum += s.hiddenTotal
      for (const k in s.hidden) {
        by[k] = (by[k] ?? 0) + s.hidden[k]
        worst[k] = Math.max(worst[k] ?? 0, s.hidden[k])
      }
    }
    if (s.hiddenTotal > max) {
      max = s.hiddenTotal
      at = s.time
    }
    if (s.hiddenTotal >= 0.1) h10++
    if (s.hiddenTotal >= 0.25) h25++
    if (s.hiddenTotal >= 0.5) h50++
    spell = s.hiddenTotal >= 0.25 ? spell + 1 : 0
    longest = Math.max(longest, spell)
    if (s.largest.share >= 0.15 && !overhead.has(s.largest.tag)) {
      crowded++
      crowdedBy[s.largest.tag] = (crowdedBy[s.largest.tag] ?? 0) + 1
    }
  }
  for (const k in by) by[k] /= seen || 1
  return {
    play,
    size,
    frames: samples.length,
    indoors: samples.filter((s) => s.indoors).length,
    hiddenMean: sum / (seen || 1),
    hiddenMax: max,
    hiddenAt: at,
    hidden10: h10,
    hidden25: h25,
    hidden50: h50,
    spell25: longest / 30,
    by,
    worst,
    crowded,
    crowdedBy,
  }
}

export type Options = {
  wire?: (world: World) => void
  /** Directory for ID pictures. */
  frames?: string
  /** Use the CPU renderer's path through View and its sightline rule. */
  lite?: boolean
  /** Moments to picture, instead of every second and each badly covered frame. */
  at?: number[]
  each?: (sample: Sample, world: World) => void
}
export async function measure(name: string, [w, h]: [number, number], seconds: number, o: Options = {}) {
  const play = playNamed(name)
  if (!play) throw new Error('Unknown play ' + name)
  // The viewport sets the lens and aspect. The meter samples it on a fixed grid.
  const world = await open(w * 4, h * 4, o.wire, o.lite)
  const meter = new Meter(w, h)
  meter.lite = !!o.lite
  if (o.frames) mkdirSync(o.frames, { recursive: true })
  const samples = await run(world, play, seconds, meter, (s, m) => {
    o.each?.(s, world)
    const wanted = o.at
      ? o.at.some((t) => Math.abs(t - s.time) < 1 / 60)
      : s.hiddenTotal >= 0.25 || Math.round(s.time * 30) % 30 === 0
    if (!o.frames || !wanted) return
    const c = createCanvas(w, h),
      ctx = c.getContext('2d'),
      img = ctx.createImageData(w, h)
    img.data.set(m.picture((t) => colours[t] ?? [130, 130, 140]))
    ctx.putImageData(img, 0, 0)
    writeFileSync(`${o.frames}/${name}-${w}x${h}-${s.time.toFixed(2)}.png`, c.toBuffer('image/png'))
  })
  return { samples, summary: summarise(name, w + 'x' + h, samples), world }
}

const pct = (n: number) => (n * 100).toFixed(1)
export function row(s: Summary) {
  const top = (o: Record<string, number>, f: (n: number) => string) =>
    Object.entries(o)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([k, n]) => k + ' ' + f(n))
      .join(', ')
  return [
    s.play.padEnd(9),
    s.size.padEnd(8),
    String(s.frames).padStart(4),
    pct(s.hiddenMean).padStart(5),
    pct(s.hiddenMax).padStart(5) + '@' + s.hiddenAt.toFixed(1).padEnd(4),
    String(s.hidden10).padStart(3),
    String(s.hidden25).padStart(3),
    String(s.hidden50).padStart(3),
    s.spell25.toFixed(2).padStart(5),
    String(s.crowded).padStart(4),
    '| worst: ' + top(s.worst, pct) + ' | crowd: ' + top(s.crowdedBy, String),
  ].join(' ')
}
export const header =
  'play      size     n     mean% max%@s     >=10 >=25 >=50 spell crowd | worst frame by kind %, frames crowded by'

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const option = (flag: string, def: string) =>
    process.argv.includes(flag) ? process.argv[process.argv.indexOf(flag) + 1] : def
  const size = option('--size', '320x180').split('x').map(Number) as [number, number]
  const names = option('--plays', plays.map((p) => p.name).join(',')).split(',')
  const seconds = Number(option('--seconds', '15'))
  const wire = (await import('./wire')).build(process.argv.includes('--fix'))
  const out: Summary[] = []
  console.log(header)
  for (const name of names) {
    const { summary } = await measure(name, size, seconds, {
      wire,
      frames: option('--frames', '') || undefined,
      lite: process.argv.includes('--lite'),
      at: option('--at', '') ? option('--at', '').split(',').map(Number) : undefined,
    })
    console.log(row(summary))
    out.push(summary)
  }
  const file = option('--out', '')
  if (file) writeFileSync(file, JSON.stringify(out, null, 1))
}
