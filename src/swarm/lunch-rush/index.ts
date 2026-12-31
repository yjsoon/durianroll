import { clamp, hash, mulberry, smooth } from '../../geo'
import { makeProp, type Item } from '../../items'
import { patrol, tau } from '../../motion'
import { poles, signalPhase } from '../../wayfinding'
import { crossing } from '../rail-resume'

export type Lunch = {
  site: 'mall' | 'cross' | 'exit'
  slot: number
}

// East/south metres. The mall line runs parallel to the frontage, the
// crossing follows the paint, and the last line starts outside NS22 Exit 7.
function line(x: number, z: number, heading: number) {
  const u = Math.sin(heading), v = -Math.cos(heading)
  return (a: number, b: number) => ({ x: x + u * a - v * b, z: z + v * a + u * b })
}

export function lunchRush(add: (x: number, z: number, make: () => Item[]) => void) {
  const mall = line(-2327.7, -2034, -1.09)
  const road = line(-2495.2, -40.4, Math.atan2(5.9, -7.8))
  const exit = line(-2660.4, -2007.7, Math.PI / 2 - 5.5676)
  function group(site: Lunch['site'], a: ReturnType<typeof mall>, b: typeof a, styles: number[]) {
    const id = 'walk/lunch-rush/' + site + '/'
    add(a.x, a.z, () => {
      const random = mulberry(hash(id))
      const pace = 1.06 + random() * 0.24
      return styles.map((style, slot) => {
        const t = patrol(id + slot, a, b, style, pace, random() * tau, false)
        t.motion!.lunch = { site, slot }
        return t
      })
    })
  }
  group('mall', mall(-11, 6), mall(18, 6), [2, 3, 5, 0, 3, 2, 0, 5, 2, 5, 3, 0, 4])
  group('cross', road(0, 0), road(Math.hypot(5.9, 7.8), 0), [3, 5, 0, 4, 2, 5])
  group('exit', exit(5.5, 0), exit(8.55, 0), [5, 3, 0, 5])

  // Face the posts towards the wall. This is deliberately not a HUD route.
  add(-2327.7, -2034, () => {
    const goods = [3, 2, 3, 1, 2, 3, 24, 37, 3, 2, 3, 37].map((k, i) => {
      const p = mall(-8 + i * 1.9, 9.75)
      return makeProp('lunch-rush/snack/' + i, k, p.x, p.z, 0.48)
    })
    for (let i = 0; i < 3; i++) {
      const p = mall(-5 + i * 8, 10)
      goods.push(makeProp('lunch-rush/shade/' + i, 38, p.x, p.z, 1.09 - Math.PI / 2, 8))
    }
    return goods
  })
}

type Player = { x: number; z: number; d: number; taken?: Set<string> }

export function moveLunch(it: Item, t: number, player: Player) {
  const m = it.motion!, { site, slot } = m.lunch!
  const p = m.path, len = p.length, pair = Math.floor(slot / 2), side = slot % 2 ? 1 : -1
  const u = (p.line[2] - p.line[0]) / len, v = (p.line[3] - p.line[1]) / len
  const dx = player.x - p.line[0], dz = player.z - p.line[1]
  const x = dx * u + dz * v, z = dz * u - dx * v
  let a: number, b: number, turn = 0, speed = m.speed, distance = speed * t
  let left: number, right: number
  if (site === 'cross') {
    // Wait for turning vehicles to clear. Commit the whole file once,
    // never strand the last row in the road if a durian arrives mid-green.
    // The trip belongs to the roll, so walkers streamed back in or rebuilt
    // by a reload rejoin it instead of reconstructing the timetable.
    const phase = signalPhase(poles('-2_-1')[219].yaw, t), cycle = Math.floor(t / 28)
    const trip = crossing(player)
    if (trip.cycle !== cycle) {
      if (trip.cycle !== cycle - 1) trip.reverse = !!(cycle % 2)
      else if (!trip.held) trip.reverse = !trip.reverse
      trip.cycle = cycle
      trip.held = undefined
    }
    if (phase >= 1.55 && trip.held === undefined)
      trip.held = phase < 1.7 && player.d >= 3 && Math.hypot(x - clamp(x, 0, len), z) < player.d / 2 + 0.7
    const row = trip.reverse ? 2 - pair : pair
    // Spread out on arrival, then close up from the front during red.
    const travel = len + 3.5, extra = 1.35 + (2 - row) * 0.48
    const join = clamp(phase - 13 - (2 - row) * 2.2, 0, extra)
    const out = trip.held ? 0 : clamp((phase - 1.55) * 2.28, 0, travel + extra)
    distance = out + (trip.held ? 0 : join)
    speed = out > 0 && out < travel + extra ? 2.28 : !trip.held && join > 0 && join < extra ? 1 : 0
    a = -0.75 - row + out - (trip.held ? 0 : join)
    if (trip.reverse) a = len - a
    turn = (trip.reverse ? Math.PI : 0) + Math.PI * smooth(9, 10.4, phase) * (trip.held ? 0 : 1)
    b = 0.35 + side * 0.4
    const open = smooth(0, 1.6, Math.min(a, len - a))
    left = -0.1 - open * 1.1
    right = 0.82 + open * 0.55
  } else if (site === 'exit') {
    // Two colleagues leave abreast, then turn along the covered link.
    // The middle of the landing stays open in both directions.
    const leg = len + 5, at = distance % (2 * leg)
    const f = Math.min(at, 2 * leg - at) + 0.62
    const bend = Math.PI / 2 * smooth(len - 1, len + 1, f)
    const row = pair ? 0.57 : -0.57
    a = Math.min(f, len) + row * Math.cos(bend) + side * 0.43 * Math.sin(bend)
    b = -1.51 - Math.max(0, f - len) - row * Math.sin(bend) + side * 0.43 * Math.cos(bend)
    turn = bend + Math.PI * (smooth(leg - 0.6, leg + 0.6, at) + smooth(2 * leg - 0.6, 2 * leg, at))
    left = -7.95
    right = -0.75
  } else {
    // A shared pace keeps lunch partners together. One faster runner
    // checks only the six pairs on this loop, never the global actor list.
    const runner = slot === 12, circuit = 2 * len
    if (runner) speed = 2.32
    distance = speed * t + (runner ? 3 : pair * circuit / 6 + 6)
    const at = distance % circuit
    let lane = 1.14 + side * 0.43
    if (runner) {
      let nearest = 5
      for (let i = 0; i < 6; i++) {
        const gap = Math.abs(at - (m.speed * t + i * circuit / 6 + 6) % circuit)
        if (gap < 5 || circuit - gap < 5) {
          const id = 'walk/lunch-rush/mall/'
          if (!player.taken?.has(id + (2 * i)) || !player.taken.has(id + (2 * i + 1)))
            nearest = Math.min(nearest, gap, circuit - gap)
        }
      }
      lane = 1.13 * smooth(1.5, 4, nearest)
    }
    const f = Math.min(at, circuit - at), edge = Math.min(f, len - f)
    const angle = Math.max(0, 1 - edge / 1.8) * Math.PI / 2
    const arc = 1.8 - lane * Math.sin(angle)
    a = angle ? (f < len / 2 ? arc : len - arc) : f
    b = (at < len ? -1 : 1) * lane * Math.cos(angle)
    turn = (at < len ? 0 : Math.PI) + (at < len ? 1 : -1) * (f < len / 2 ? 1 : -1) * angle
    left = -1.92
    right = 2.08
  }

  // Stay inside each surveyed strip. At catch size turn to look but do
  // not dodge the contact, which still belongs to Game.contact.
  const range = player.d / 2, gap = Math.hypot(a - x, b - z)
  const yieldBy = 1 - smooth(range + 0.15, range + 1.65, gap)
  const eligible = it.s * 4 <= player.d + 1e-7
  const sign = clamp((b - z) * 3 + side * 0.4, -1, 1)
  if (!eligible) b = clamp(b + sign * yieldBy * Math.min(1.18, range + 0.47), left, right)
  it.x = p.line[0] + a * u - b * v
  it.z = p.line[1] + a * v + b * u
  it.yaw = Math.atan2(-v, u) + turn + sign * yieldBy * (eligible ? 0.7 : -0.42) * Math.cos(turn)
  m.velocity = speed
  m.phase = m.offset + tau * distance / m.pace
  m.fade = eligible ? 1 : clamp((Math.hypot(a - x, b - z) - range + 0.34) / 0.4, 0, 1)
}
