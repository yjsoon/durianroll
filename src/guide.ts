import { catchBonus, firstLanding, floorCue } from './spill'
import { holdDelay } from './scramble'
import { returnBonus } from './second-helping'
import { neighbourhood, treeName } from './heritage'
import { spots, canTake, requirement, type Game, type Item } from './game'
import { footpathLookahead } from './crumbs'
import { lion } from './merlion-jet'
import { parkName } from './parks'
import { marketLimit, aisle } from './market'
import { marketExit } from './swarm/copy-guide'
import { civicByName, isSite, shortName } from './districts'
import { inPoly } from './geo'
import { bridgeSite } from './bridge-sites'
import { malls } from './malls'
import { isMrt } from './mrt-data'
import { specs } from './props'
import { isLiving } from './neighbours'
import { upcoming } from './road-level'
import { steerDelay } from './swarm/lost-turn/wall-hold'

export function cruiseCue(g: Game) {
  if (!g.cruise || !g.carriage) return
  const { road, at } = g.carriage
  const distance = (metres: number) =>
    metres >= 1000 ? (metres / 1000).toFixed(1) + ' km' : Math.max(1, Math.round(metres)) + ' m'
  const next = upcoming(g)
  if (next) {
    const choice = next.choice
    const name = choice?.name || next.towards[0] || next.name || road.to
    const prefix = next.ref ? 'Exit ' + next.ref + ' · ' : ''
    const armed = !!choice && g.turnOff === choice
    const arrow = !choice ? '' : choice.side > 0 ? '↗ ' : '↖ '
    return {
      text: arrow + prefix + name + ' · ' + distance(next.at - at),
      canTurn: !!choice,
      armed,
    }
  }
  const nextRoad = road.merge?.road ?? road.next
  const target = nextRoad ? 'Join ' + (nextRoad.link?.label ?? nextRoad.code) : 'Free steering'
  return {
    text:
      !road.link && road.length - at > 1000
        ? road.arterial
          ? road.to + 'bound · ' + distance(road.length - at)
          : 'Towards ' + road.to
        : target + ' · ' + distance(road.length - at),
    canTurn: false,
    armed: false,
  }
}

export const stages = [
  0.42, 1, 2, 4, 8, 16, 35, 48, 100, 250, 500, 1000, 1600, 4000, 10000, 20000, 38560, 51176, 203024, 210000,
]
export function nextStage(d: number) {
  return stages.find((s) => s > d)
}
export function progress(d: number) {
  const next = stages.findIndex((s) => s > d)
  return next < 1 ? 1 : (d - stages[next - 1]) / (stages[next] - stages[next - 1])
}
const localNames: [string, number, number, number][] = [
  ['Redhill', -4272, -728, 637],
  ['Havelock', -2146, -489, 491],
  ['Outram', -1876, 462, 434],
  ['Maxwell', -1294, 482, 253],
  ['Tanjong Pagar', -1180, 997, 441],
  ['Raffles Place', -583, 121, 259],
  ['Shenton Way', -655, 707, 301],
  ['Bayfront', 165, 372, 385],
  ['Civic District', -621, -675, 465],
  ['Clarke Quay', -1234, -443, 427],
  ['Marina South', 373, 1363, 800],
  ['Gardens by the Bay', 730, 660, 516],
]
export function place(g: Game) {
  if (g.won) return 'Singapore'
  // Local station coordinates share an origin with the city centre.
  if (g.orchard?.inside) {
    const { ride, away } = g.orchard
    if (ride) return 'MRT to ' + (away ? 'Orchard' : ride.stop.next)
    return (away?.stop.next ?? 'Orchard') + ' MRT'
  }
  if (!g.sea && g.underLink?.source.startsWith('five/')) {
    const home = g.rows?.byIndex.get(Number(g.underLink.source.slice(5)))
    if (home?.street) return home.street
  }
  if (!g.sea && g.underBlock) return 'Blk ' + g.underBlock.home[1] + ' · Void deck'
  if (g.sea) {
    const nearest = g.islands.find(
      (i) =>
        i.idx !== 0 &&
        !g.taken.has(i.id) &&
        Math.hypot(g.x - i.x, g.z - i.z) < Math.min(2700, i.s * 0.68 + 1100),
    )
    if (nearest) return nearest.name
    const main = g.islands.at(-1)
    if (!main || !inPoly(g.x, g.z, main.points)) return g.z < -8200 ? 'Straits of Johor' : 'Singapore Strait'
  }
  if (!g.sea && g.port && g.x > -8550 && g.x < -6490 && g.z > 1630 && g.z < 3490) return 'Pasir Panjang'
  if (g.indoors) return 'Tiong Bahru Market'
  if (g.carriage && g.d <= 6.3) {
    const { road, at } = g.carriage
    if (road.link)
      return road.link.ref ? road.code + ' Exit ' + road.link.ref + ' · ' + road.link.label : road.link.label
    if (road.arterial) return road.data.crossing || road.name
    const section = road.span(at)
    const label = section.name || (section.grade < 0 ? 'Tunnel' : road.to)
    return road.code + ' · ' + label
  }
  if (g.showcase > 0) return 'Marina Bay'
  const { x, z } = g
  if (g.d < 40) {
    if (Math.hypot(x + 5100, z - 3210) < 62) return 'Siloso Beach'
    if (Math.hypot(x - 7700, z + 2060) < 52) return 'East Coast Park'
    if (Math.hypot(x - lion.x, z - lion.z) < 38) return 'Merlion Park'
    if (Math.hypot(x - 793, z + 488) < 85) return 'Singapore Flyer'
    const dragon = civicByName.get('Toa Payoh Dragon Playground')
    if (dragon && Math.hypot(x - dragon.x, z - dragon.z) < 18) return dragon.short
    const trail = g.pavements.forest.place(x, z)
    if (trail) return trail
    const park = parkName(x, z)
    if (park) return park
  }
  // A radius around Jewel spills into residential Tampines and Pasir Ris.
  // Use the URA subzone for the airport before choosing a street label.
  if (!g.sea && g.x > 10500 && g.z < -3000 && neighbourhood(g.x, g.z)?.name === 'Changi Airport')
    return 'Changi Airport'
  if (g.traffic && g.d < 55) {
    const point = g.express?.nearest(x, z, 14, (r, at) => r.span(at).grade === 0)
    if (point && Math.abs(point.lateral) < point.road.width(point.at)) return point.road.code
    const street = g.traffic.nearest(x, z, Math.min(25, Math.max(16, g.d)))
    if (street && street.length < 25) return street
    for (const [u, v, s] of g.traffic.data.centres)
      if (s.length < 25 && Math.hypot(u - x, v - z) < 50) return s
  }
  for (const [s, x1, z1, r] of localNames) if (Math.hypot(x - x1, z - z1) < r) return s
  const zone = neighbourhood(x, z)
  if (zone) {
    const name = zone.name.replace(/ Subzone$/, '')
    return g.sea || g.d >= 430 || name.length > 24 ? zone.area : name
  }
  let dist = Infinity,
    name = 'Singapore'
  for (const [s, u, v] of spots) {
    const r = Math.hypot(u - x, v - z)
    if (r < dist) {
      name = s
      dist = r
    }
  }
  return name
}
// Advertise a nearby vehicle by its actual destination display. Stay
// quiet inside the market, at city scale and when the bus is behind us.
export function nearbyBus(g: Game) {
  if (g.indoors || g.d > 46 || g.showcase > 0) return
  const s = Math.sin(g.yaw),
    c = Math.cos(g.yaw)
  let found: Item | undefined,
    minimum = Math.max(36, Math.min(66, g.d * 3.1))
  for (const it of g.actors) {
    if (it.motion?.highway && !g.reachable(it)) continue
    if (it.k !== 19 || !it.route || g.taken.has(it.id) || !it.motion || it.motion.fade < 0.6) continue
    const dx = it.x - g.x,
      dz = it.z - g.z
    const distance = Math.hypot(dx, dz)
    if (distance < minimum && dx * s - dz * c > -0.3 * g.d - 4) {
      minimum = distance
      found = it
    }
  }
  return found
}
export function label(t: Item) {
  if (t.k === 63 && t.stop) return t.stop + ' sign'
  if (t.k === 64 && t.stop) return t.stop
  if (t.k === 76 && t.stop) return 'Car park ' + t.stop + ' sign'
  if (t.k === 62) return treeName(t) ?? t.name
  if (t.k === 19 && t.route) return 'Bus ' + t.route + ' · ' + t.dest
  if (t.k === 35 && t.stop) return 'Bus stop ' + t.stop
  return t.name
}
export function pickupTone(t: Item, g: Game) {
  // Give larger things more weight without turning repeated pickups
  // into a tune. The slight variation is stable across replays.
  const variation = ((g.count * 137) % 167) / 167
  if (t.k === 91 || t.k === 92) return (t.k === 91 ? 880 : 1090) + Math.min(10, g.cableRide?.streak ?? 0) * 32
  if (g.second.scored(g, t)) return 1560
  if (g.delivery.scored(g, t)) return 1295
  if (t.k === 58) return 1340
  if (t === g.streak.item && g.chain >= 2 && t.k !== -3 && !isSite(t)) return 474 + g.streak.multiplier * 59
  if (t.k === -8) return 410
  if (t.k === -7) return 336
  if (isSite(t)) return t.id === 'LMarina Bay Sands' ? 1175 : 920 + variation * 161
  if (t.k === -3) return 540 + variation * 187
  if (t.k === 19) return 283
  if (t.k === -1) return 204 + variation * 128
  if (t.k === 2 || t.k === 24 || t.k === 27) return 657 + variation * 130
  return 575 + variation * 184 - Math.min(337, Math.log2(t.s + 1) * 95)
}
export function caption(t: Item) {
  if (t.k === 61) return bridgeSite(t)?.caption ?? specs[t.k][2]
  if (t.id === 'i0') return 'Win liao lor!'
  if (t.id === 'LMarina Bay Sands') return 'Got the whole SkyPark!'
  if (t.k === -12) return t.name === 'Fast ferry' ? 'Last boat to Batam!' : 'All aboard, lah!'
  if (t.k === -13) return 'Who’s lifting who?'
  if (t.k === -14) return 'Steady, buoy!'
  if (t.k === -16) return t.idx === 1 ? 'Got the round one!' : 'No queue for Sentosa!'
  if (t.k === -15) return 'Special delivery!'
  if (t.k === -9) return 'Last call for boarding!'
  if (t.k === -10) return 'Next stop, Jewel!'
  if (t.k === -11) return 'Where’s my luggage?'
  if (t.k === -8) return 'Next stop, durian!'
  if (t.k === -7) return 'Track works today!'
  if (t.k === -5) return 'Exit here, lah!'
  if (t.k === -6) return 'Platform coming along!'
  if (t.k === -1 && malls.has(t.idx!))
    return t.idx === 60539
      ? 'Dabao Tangs!'
      : t.idx === 74109
        ? 'Whole street also can!'
        : t.idx === 60677
          ? 'Taka in the bag!'
          : 'Whole mall, one bag!'
  if (t.k === -1 && isSite(t)) return 'CBD in the bag!'
  if (t.k === -1 && t.address) return t.address
  if (t.id === 'LMerlion') return 'Shiok, free shower!'
  if (t.id === 'LEsplanade') return 'Family reunion!'
  if (t.id === '58' || t.id === '71') return 'Seng Poh Road · 1938'
  if (t.id === 'market') return 'Dabao the whole market!'
  if (t.id === 'LSingapore Flyer') return 'One more spin!'
  if (t.id === 'i1') return 'Book out, lor!'
  return t.k >= 0
    ? specs[t.k][2]
    : t.k === -3
      ? 'Island hopping!'
      : t.k === -2
        ? 'Wah, landmark!'
        : 'Can fit lah!'
}
// Don't let a flurry of tiny objects immediately overwrite the bus or
// landmark the player just collected.
export type HitNotice = {
  text: string
  kind: 'hit' | 'ready' | 'bonus' | 'climb' | 'size'
  age: number
  duration: number
  turn?: number
}
export function notice(g: Game, allowSteer = true): HitNotice | undefined {
  if (g.sea || g.won || g.showcase > 0) return
  const { target, ready, won, loot } = g.second
  if (loot && g.elapsed - won < 2.05)
    return {
      text: 'Got it! ' + shortName(loot) + '  +' + returnBonus,
      kind: 'bonus',
      age: g.elapsed - won,
      duration: 2.05,
    }
  const { caught, lastCatch } = g.delivery
  if (caught && g.elapsed - lastCatch < 1.59)
    return {
      text: shortName(caught) + ' catch!  +' + catchBonus,
      kind: 'bonus',
      age: g.elapsed - lastCatch,
      duration: 1.59,
    }
  const held = g.elapsed - g.rearSince
  if (held > 0.35 && g.indoors)
    return {
      text: 'Back wall · Roll down the aisle',
      turn: Math.atan2(aisle(6, 0).x - g.x, g.z - aisle(6, 0).z) - g.yaw,
      age: held - 0.35,
      duration: 8,
      kind: 'ready',
    }
  const cup = g.delivery.up
  if (cup && cup.toss && !g.taken.has(cup.id)) {
    const age = g.elapsed - cup.toss.start
    const duration = cup.toss.duration * firstLanding
    if (age < duration)
      return {
        text: 'Catch the ' + cup.name.toLowerCase() + '!',
        turn: Math.atan2(cup.toss.x - g.x, g.z - cup.toss.z) - g.yaw,
        kind: 'ready',
        age,
        duration,
      }
  }
  const dropped = g.delivery.dropped(g)
  if (dropped) {
    const landing = dropped.toss ?? dropped
    return {
      text: shortName(dropped) + ' landed · Roll over it!',
      turn: Math.atan2(landing.x - g.x, g.z - landing.z) - g.yaw,
      kind: 'ready',
      age: g.elapsed - g.delivery.landed,
      duration: floorCue,
    }
  }
  const ledge = g.scramble.ledge
  const hold = g.elapsed - g.scramble.since
  if (ledge && hold > 0.18 && hold < 1.35 && !g.taken.has(ledge.id))
    return {
      text: hold < holdDelay ? 'Keep pushing to climb' : 'Up we go!',
      kind: 'climb',
      age: hold,
      duration: 1.35,
    }
  if (target && g.elapsed - ready < 2.8)
    return {
      text:
        shortName(target) +
        ((target.x - g.x) * Math.sin(g.yaw) - (target.z - g.z) * Math.cos(g.yaw) < 0
          ? ' · Double back!'
          : ' · Can take now!'),
      kind: 'ready',
      age: g.elapsed - ready,
      duration: 2.8,
      turn: Math.atan2(target.x - g.x, g.z - target.z) - g.yaw,
    }
  if (allowSteer && !ledge && !g.result && g.wallHold.held >= steerDelay)
    return { text: 'Wall ahead · Steer to the side', kind: 'hit', age: g.wallHold.held - steerDelay, duration: Infinity }
  const t = g.lastImpact
  const age = g.elapsed - g.lastHit
  if (!t || age < 0 || g.hitPower < 0.29 || g.taken.has(t.id) || t.toss?.airborne) return
  // Keep one chip. A bump near a spilled drink gets extra time so the
  // catch and landing directions can finish before the bump is forgotten.
  const { landed } = g.delivery
  const nearSpill = g.indoors && g.lastHit >= landed - 1.2 && g.lastHit < landed + floorCue
  const duration = nearSpill ? 3.7 : 2.2
  if (age >= duration) return
  const climb = g.scramble.ledge?.id === t.id && t.k < 0
  const hint =
    g.indoors && t.s * 4 > marketLimit
      ? 'Go around'
      : climb
        ? 'Boost to climb'
        : canTake(g.d, t.s)
          ? 'Missed · Change angle'
          : 'Too big · fits at ' + requirement(t.s * 4)
  return { text: shortName(t) + ' · ' + hint, kind: 'hit', age, duration }
}
export const knockTone = (power: number) => 165 - Math.min(72, power * 55)
export class Ticker {
  item?: Item
  until = -1
  priority = 0
  add(t: Item, g: Game) {
    if (g.sea && t.k !== -3 && t.k !== -9) return false
    const landmark = isSite(t) || t.k <= -9 || t.k === -3 || t.k === -8 || t.k === -6
    const score =
      t.id === 'LMarina Bay Sands' || t.k === -3 || t.k === 58
        ? 8
        : t.k === -9 || t.k === -8
          ? 7
          : t.k === -2 || (isLiving(t.k) && g.walk?.lastId === t.id)
            ? 6
            : landmark || isLiving(t.k)
              ? 5
              : t.k === 19 || isMrt(t) || t.k >= 45
                ? 4
                : t.k === -1
                  ? 1
                  : 2
    const remaining = this.until - g.elapsed
    if (!landmark && !isMrt(t) && t.k < 45 && t.s / g.visual < 0.032) return false
    // Successive cars have the same name but a different progress caption.
    if (remaining > 0 && score < 8 && !(t.k === -8 && this.item?.k === -8)) {
      if (
        score < this.priority ||
        (score === this.priority && (remaining > (score >= 5 ? 1.1 : 0.94) || this.item?.name === t.name))
      )
        return false
    }
    this.priority = score
    this.item = t
    this.until = g.elapsed + (score === 8 ? 3.19 : landmark ? 2.78 : 1.94)
    return true
  }
}
export type GoalPoint = { name: string; x: number; z: number; id?: string }
export function objective(g: Game, last: number): GoalPoint | undefined {
  if (g.sea) return g.targetIsland
  const visit = g.roar?.target(g) ?? g.walk?.target(g) ?? g.afterSchool?.target(g)
  if (visit) return visit
  if (g.portRun) {
    const it = g.portRun.objective(g)
    if (it) return it
  }
  if (g.spotting && g.air) {
    const control = g.special.find((t) => t.name === 'Changi Control Tower')
    const jewel = g.special.find((t) => t.name === 'Jewel Changi Airport')
    if (g.jetCount === 3) {
      if (control && g.eligible(control)) return control
      if (jewel && g.eligible(jewel)) return jewel
    }
    // Keep the hunt moving between size gates. A duplicate is worth
    // taking when no new type is within reach. Parked aircraft stay put.
    if (
      g.jetCount < 3 ||
      (jewel && !g.taken.has(jewel.id) && Math.hypot(g.x - jewel.x, g.z - jewel.z) < 5500)
    ) {
      let nearest: Item | undefined,
        distance = Infinity
      for (const t of g.air.byId.values()) {
        if (t.k !== -9 || !t.active || !g.eligible(t) || t.lift > g.visual * 0.68) continue
        const seen = g.hasFind(t)
        const measure = Math.hypot(g.x - t.x, g.z - t.z) + (t.parked ? 0 : 1800) + (seen ? 4400 : 0)
        if (measure < distance) {
          nearest = t
          distance = measure
        }
      }
      if (nearest) return nearest
    }
  }
  const hotel = g.special.find((i) => i.id === 'LMarina Bay Sands')
  if (hotel && !g.taken.has(hotel.id) && canTake(g.d, hotel.s)) return hotel
  if (g.elapsed - last < 5) return
  if (g.indoors && g.d >= 2.45) return marketExit
  if (g.bank > 0 || g.highwayOnly) return
  let best: GoalPoint | undefined,
    score = Infinity
  const consider = (item: Item) => {
    if (item.toss?.airborne || g.taken.has(item.id) || !canTake(g.d, item.s)) return
    if ((item.lift && item.lift > g.d + 0.042) || (item.table && g.taken.has(item.table))) return
    const worth = Math.min(1, (4 * item.s) / g.d)
    // Let the tiny finds guide an empty stretch, without continually
    // steering the player away from the next substantial pickup.
    if (item.pavingY !== undefined && worth < 0.14) return
    const s = Math.hypot(g.x - item.x, g.z - item.z) / (0.4 + worth) + (item.pavingY !== undefined ? 4 : 0)
    if (s < score) {
      best = item
      score = s
    }
  }
  for (const it of g.items) {
    if (it.k < 0 || !!it.indoor !== g.indoors || (it.motion && !it.motion.turn)) continue
    consider(it)
  }
  if (g.indoors) return best ?? marketExit
  for (const site of g.special) consider(site)
  if (g.air) for (const t of g.air.parked) consider(t)
  if (g.mrt && g.d > 12)
    for (const rail of g.mrt.near(g.x, g.z, Math.max(200, g.d * 1.25), false)) {
      if (rail.active && rail.k !== -8) consider(rail)
    }
  // Above street scale, static props disappear. The skyline is always
  // available, so the compass can point to a genuinely eligible building
  // even if the player has rolled out to sea or through a cleared area.
  if (g.d >= 12) {
    let radius = Math.max(280, g.d * 1.8)
    const search = (i: number) => {
      const [x, z, w, l, h] = g.sky[i]
      const size = g.buildingSize(i)
      if (!canTake(g.d, size) || g.taken.buildings[i]) return
      const rank = Math.hypot(x - g.x, z - g.z) / (0.4 + (4 * size) / g.d)
      if (rank < score) {
        best = { x, z, name: g.names.get(i) || (h > 35 ? 'Tower block' : 'Building') }
        score = rank
      }
    }
    g.nearby(g.x, g.z, radius, search)
    if (!best && g.d >= 35) {
      while (!best && radius < 7000) {
        radius *= 2
        g.nearby(g.x, g.z, radius, search)
      }
    }
  } else if (!g.trial && score > footpathLookahead) {
    // The market stays in the street list across Singapore, but small
    // footpath finds only enter it up close. Check the loaded paths
    // before sending a small durian back across the island.
    for (const it of g.pavements.crumbs.around(g.x, g.z, g.d, footpathLookahead)) consider(it)
  }
  if (!best && g.traffic) {
    for (const site of g.traffic.visits) {
      for (const it of site.items) if (it.k >= 0) consider(it)
    }
  }
  return best
}
