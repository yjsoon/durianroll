import { clamp, lerp } from '../geo'
import { finish } from './course'
import { start } from './line'
import type { Race } from './race'

// One independent, replaceable lap. Never put replay bytes in either roll.
// 20 samples per second, 4 bytes per sample. Roughly 11 KB per 100s in JSON.
export const bestKey = 'sgMarinaLap1'
const hz = 20
const scale = 65535 / (finish - start)
const maxTime = 780
const maxSamples = maxTime * hz + 2
export type Lap = { time: number; splits: number[]; trace: Uint8Array }
type Store = Pick<Storage, 'getItem' | 'setItem'>
let session: Lap | undefined

export class Recorder {
  private bytes = new Uint8Array(512 * 4)
  private count = 0
  capture = (race: Race) => {
    if (this.count >= maxSamples || (!race.finishTime && race.time * hz + 1e-6 < this.count)) return
    // Do not add the same sample twice if the finish was on a 50 ms tick.
    const off = this.count++ * 4
    if (off === this.bytes.length) {
      const bigger = new Uint8Array(off * 2)
      bigger.set(this.bytes)
      this.bytes = bigger
    }
    const p = race.player
    const s = race.finishTime
      ? 65535
      : clamp(
          Math.round((p.s - start) * scale),
          off ? this.bytes[off - 4] + 256 * this.bytes[off - 3] : 0,
          65534,
        )
    this.bytes[off] = s
    this.bytes[off + 1] = s >>> 8
    this.bytes[off + 2] = Math.round(128 + p.lane * 20)
    this.bytes[off + 3] = race.food
  }
  finish(race: Race): Lap | undefined {
    if (!race.finishTime || race.finishTime > maxTime || this.count < 2) return
    return { time: race.finishTime, splits: race.sectors.slice(), trace: this.bytes.slice(0, this.count * 4) }
  }
}

export function pack(record: Lap) {
  let raw = ''
  for (const v of record.trace) raw += String.fromCharCode(v)
  return JSON.stringify([Number(record.time.toFixed(6)), record.splits, btoa(raw)])
}
function stationAt(l: Lap, i: number) {
  return l.trace[4 * i] + 256 * l.trace[4 * i + 1]
}
export function unpack(s: string | null): Lap | undefined {
  if (!s || s.length > 88000) return
  try {
    const [time, splits, data] = JSON.parse(s)
    if (
      !Number.isFinite(time) ||
      time < 48 ||
      time > maxTime ||
      typeof data !== 'string' ||
      !Array.isArray(splits) ||
      splits.length !== 3
    )
      return
    if (
      splits.some((a: number, i: number) => !Number.isFinite(a) || a <= (i === 0 ? 0 : splits[i - 1])) ||
      Math.abs(splits[2] - time) > 0.00001
    )
      return
    const raw = atob(data)
    const count = raw.length / 4
    if (!Number.isInteger(count) || Math.abs(count - 1 - time * hz) > 1.001) return
    const trace = new Uint8Array(raw.length)
    for (let i = 0; i < raw.length; i++) trace[i] = raw.charCodeAt(i)
    const lap = { time, splits, trace }
    if (stationAt(lap, 0) !== 0 || stationAt(lap, count - 1) !== 65535) return
    let last = 0,
      food = 0
    for (let i = 0; i < count; i++) {
      const p = stationAt(lap, i)
      if (
        p < last ||
        p - last > 132 ||
        trace[4 * i + 3] < food ||
        trace[4 * i + 3] > 102 ||
        Math.abs(trace[4 * i + 2] - 128) > 124
      )
        return
      last = p
      food = trace[4 * i + 3]
    }
    return lap
  } catch {
    return
  }
}

export function sample(l: Lap, time: number) {
  const end = (l.trace.length >> 2) - 1
  const i = clamp(Math.floor(time * hz), 0, end - 1)
  const mix = clamp((time - i / hz) / Math.max(0.000001, i === end - 1 ? l.time - i / hz : 1 / hz), 0, 1)
  return {
    s: start + lerp(stationAt(l, i), stationAt(l, i + 1), mix) / scale,
    lane: (lerp(l.trace[4 * i + 2], l.trace[4 * i + 6], mix) - 128) / 20,
    radius: Math.cbrt(0.95 ** 3 + l.trace[4 * i + 3] * 0.0135),
  }
}

// Compare time at the same stretch of road, even at a very tight hairpin.
export function gap(l: Lap, s: number, current: number) {
  if (s >= finish) return current - l.time
  const value = (s - start) * scale
  const end = l.trace.length / 4 - 1
  let lo = 0,
    hi = end
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1
    if (stationAt(l, mid) >= value) hi = mid
    else lo = mid
  }
  const mix = clamp((value - stationAt(l, lo)) / Math.max(1, stationAt(l, hi) - stationAt(l, lo)), 0, 1)
  return current - lerp(lo / hz, hi === end ? l.time : hi / hz, mix)
}
export function best(storage?: Store) {
  let prior: Lap | undefined
  try {
    prior = unpack((storage ?? window.localStorage).getItem(bestKey))
  } catch {}
  return !session || (prior && prior.time < session.time) ? prior : session
}
export function saveBest(lap: Lap, storage?: Store): 'saved' | 'session' | 'slower' {
  const prior = best(storage)
  if (prior && prior.time <= lap.time + 0.000001) return 'slower'
  session = lap
  try {
    const safe = pack(lap)
    if (!unpack(safe)) return 'session'
    const store = storage ?? window.localStorage
    store.setItem(bestKey, safe)
    return 'saved'
  } catch {
    return 'session'
  }
}
