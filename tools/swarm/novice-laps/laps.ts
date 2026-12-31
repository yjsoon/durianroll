import { Game } from '../../../src/game'
import { notice, Ticker } from '../../../src/guide'
import { hallLocal } from '../../../src/market'

export const rates = [20, 30, 60] as const
type Beat = readonly [until: number, keys: string]
type Profile = { id: string; opening: Beat[]; second?: boolean; lateRamp?: boolean }
export const profiles = [
  { id: 'straight', opening: [[0, '']] },
  { id: 'hesitate', opening: [[0.9, ''], [1.6, 'W'], [2.15, '']] },
  { id: 'counter-glance', opening: [[0.55, 'WA'], [1.6, 'W'], [2.1, 'WD']] },
  { id: 'counter-overshoot', opening: [[2.9, 'WA'], [3.55, 'S'], [4.65, 'D']] },
  { id: 'seats-glance', opening: [[0.55, 'WD'], [1.4, 'W'], [2.05, 'WA']] },
  { id: 'seats-overshoot', opening: [[2.8, 'WD'], [3.55, 'S'], [4.65, 'A']] },
  { id: 'wrong-way', opening: [[7.4, 'S'], [7.85, '']] },
  { id: 'boost-then-lift', opening: [[2.65, 'W+'], [3.2, ''], [3.75, 'WA']] },
  { id: 'late-ramp-turn', opening: [[0, '']], lateRamp: true },
  { id: 'second-helping', opening: [[0, '']], second: true },
] satisfies Profile[]
const r = (n: number) => +n.toFixed(3)

/** A pilot makes at most five steering decisions per second. It keeps the
 * spawn camera and uses digital keys, including for reversing and recovery.
 * Pose and pickup readiness are observations, never writes to the roll. */
export function lap(profile: Profile, hz: (typeof rates)[number]) {
  const g = new Game()
  // Match the normal fresh URL's mode; this is pre-play configuration.
  g.countdown = g.quick = true
  const ticker = new Ticker()
  const inputs: { frame: number; keys: string }[] = []
  const pickups: { time: number; id: string; name: string; announced: boolean; bonus: boolean }[] = []
  const hud: { time: number; kind: string; text: string }[] = []
  const stalls: { start: number; end: number; u: number; v: number; last: string | null }[] = []
  const hits: { time: number; id: string; name: string; u: number; v: number }[] = []
  let time = 0, firstMove: number | null = null, ramp: number | null = null
  let keys = '', lastHud = '', lastHudAt = 0, lastHit = g.lastHit
  let anchor = { x: g.x, z: g.z, since: 0 }, stalling = false
  const tosses = new Map<string, { id: string; name: string; time: number; caught: boolean }>()
  let minV = 0, maxV = 0
  let returning = false, returned = false, lateUntil = 0, recoverUntil = 0, progressAt = 0, progress = 0
  g.pickup = (item) => {
    pickups.push({ time: r(time), id: item.id, name: item.name, announced: ticker.add(item, g), bonus: g.second.scored(g, item) })
  }
  for (let frame = 0; frame < hz * 65 && g.indoors; frame++) {
    const start = frame / hz
    const before = hallLocal(g.x, g.z)
    if (frame % (hz / 5) === 0) {
      const { u, v } = before
      const opening = profile.opening.find(([until]) => start < until)
      if (opening || returning || u > progress + 0.24) {
        progress = u
        progressAt = start
      }
      if (profile.second && !returned && g.second.target?.id === 'kopistool' && Number.isFinite(g.second.ready)) returning = true
      if (returning && (g.taken.has('kopistool') || u < 1.55)) {
        returning = false
        returned = true
        progressAt = start
      }
      if (profile.lateRamp && !lateUntil && u > 30) lateUntil = start + 2.2
      const late = start < lateUntil
      const goal = late ? -2.9 : returning ? 0.24 : 0
      const deadzone = returning ? 0.21 : u >= 30 ? 0.22 : 0.4
      const side = v > goal + deadzone ? 'A' : v < goal - deadzone ? 'D' : ''
      if (!opening && !returning && !late && start - progressAt > 1.8 && u < 34) {
        recoverUntil = start + 1.2
        progressAt = start
      }
      const next = opening ? opening[1]
        : start < recoverUntil ? (recoverUntil - start > 0.65 ? 'S' : side || 'A')
        : (returning ? 'S' : 'W') + side
      if (next !== keys || !inputs.length) inputs.push({ frame, keys: next })
      keys = next
      if (keys && firstMove === null) firstMove = start
    }
    time = (frame + 1) / hz
    const n = Math.ceil(90 / hz)
    for (let i = 0; i < n; i++) {
      const side = Number(keys.includes('D')) - Number(keys.includes('A'))
      const forward = Number(keys.includes('W')) - Number(keys.includes('S'))
      g.step(1 / (hz * n), side, forward, keys.includes('+'))
      const cup = g.delivery.up
      if (cup && !tosses.has(cup.id)) tosses.set(cup.id, { id: cup.id, name: cup.name, time: r(time), caught: false })
      const caught = g.delivery.caught
      if (caught && tosses.has(caught.id)) tosses.get(caught.id)!.caught = true
      if (g.lastHit !== lastHit && g.lastImpact) {
        const { u, v } = hallLocal(g.x, g.z)
        hits.push({ time: r(time), id: g.lastImpact.id, name: g.lastImpact.name, u: r(u), v: r(v) })
        lastHit = g.lastHit
      }
    }
    const { u, v } = hallLocal(g.x, g.z)
    if (u < 9) {
      minV = Math.min(v, minV)
      maxV = Math.max(v, maxV)
    }
    if (u >= 35 && ramp === null) ramp = r(time)
    if (!keys || Math.hypot(g.x - anchor.x, g.z - anchor.z) >= 0.2) {
      if (stalling) stalls.at(-1)!.end = r(time)
      anchor = { x: g.x, z: g.z, since: time }
      stalling = false
    } else if (keys && time - anchor.since >= 1) {
      if (!stalling) stalls.push({ start: r(anchor.since), end: r(time), u: r(u), v: r(v), last: g.lastImpact?.name ?? null })
      else stalls.at(-1)!.end = r(time)
      stalling = true
    }
    if (time - lastHudAt >= 0.08) {
      lastHudAt = time
      const cue = notice(g)
      const label = cue ? `${cue.kind}:${cue.text}` : ''
      if (label !== lastHud && cue) hud.push({ time: r(time), kind: cue.kind, text: cue.text })
      lastHud = label
    }
  }
  const end = hallLocal(g.x, g.z)
  return {
    id: profile.id, hz, firstMove, ramp, openingV: [r(minV), r(maxV)],
    end: { time: r(time), u: r(end.u), v: r(end.v), d: r(g.d), exited: !g.indoors },
    inputs, pickups, hud, hits, stalls, tosses: [...tosses.values()],
  }
}
