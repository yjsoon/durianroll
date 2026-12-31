import type { Game } from '../../game'
import type { Carriageway, Expressways, RoadJoin } from '../../expressways'
import { makeProp } from '../../items'
import { exitPin } from '../../road-directory'
import { level } from '../../road-level'

// Order matters. The two ECP forks are only 345 m apart. An exit number
// by itself isn't a checkpoint: it must lead onto this directed ramp.
const exits = {
  marina: 2521023071, kallang: 6064305393, rochor: 6749812859,
  pie: 626489000, paya: 370784564, coastal: 1315917316, shenton: 1539835341, cte: 139642645,
}
export function approach(data: Expressways) {
  const road = data.roads.find(r => r.code === 'ECP' && r.to === 'City')!
  const exit = road.exits.find(e => e.node === exits.marina)!
  return { road, at: exitPin(road, exit).metres! }
}

const kopi = 2, puff = 3, bandung = 24
export const menu = [kopi, puff, bandung]
export const finish = 60

function trail(road: Carriageway, start: number, end: number) {
  const drops = []
  // Alternate a centre trail with side runs. No randomly placed props in
  // traffic or invisible pickup volumes on a parallel road or deck.
  for (let at = start + 7, i = 0; at < end; at += i % 3 === 2 ? 46 : 12, i++) {
    const side = [0, -1, 0, 1][Math.floor(i / 3) % 4]
    const lateral = side * Math.min(1.85, road.width(at) - 0.65)
    const { x, z, yaw } = road.point(at, lateral)
    const item = makeProp(`junction-rally/${road.id}/${Math.round(at)}`, menu[i % 3], x, z, -yaw)
    drops.push({ at, item, y: level(road, at, lateral) })
  }
  return drops
}

export class Rally {
  readonly brief = 'Follow KPE, then PIE. Tap an exit or press Z to choose it, again to cancel. X toggles Cruise. Steer for snacks and hold Shift to boost. A missed turn opens a rescue route.'
  readonly turns: string[] = []
  snacks = 0
  won = false
  bonus = false
  over = false
  goal = 'KPE → PIE'
  badge = 'Junction Rally'
  sound = (_hz: number) => {}
  private last: RoadJoin
  private fork = exits.marina
  private gate = 0
  drops: ReturnType<typeof trail> = []
  first = 0

  constructor(game: Game, private stamp: () => void) {
    this.last = approach(game.express!)
    this.layTrail(this.last)
  }

  private layTrail({ road, at }: RoadJoin) {
    const end = road.exits.find(e => e.node === this.fork)?.at ?? road.length
    this.drops = trail(road, at, Math.min(road.length, end))
    this.first = 0
  }

  private stop() {
    this.over = true
    this.drops = []
    this.first = 0
    this.goal = this.won ? 'Keep exploring' : 'Off course · Try again'
    if (!this.won) this.sound(196)
  }

  private turn(node: number) {
    switch (node) {
      case exits.marina:
        this.badge = 'Early exit · Rescue'
        this.goal = 'Take Marina Coastal Dr'
        this.fork = exits.coastal
        break
      case exits.kallang:
        this.badge = 'KPE ✓'
        this.goal = 'Find PIE'
        this.fork = exits.pie
        break
      case exits.pie:
        this.fork = exits.cte
        this.gate = node
        break
      default:
        this.gate = node
    }
    this.sound(node === exits.marina ? 294 : 784)
  }

  private pass() {
    switch (this.fork) {
      case exits.marina:
        this.fork = exits.kallang
        return
      case exits.kallang:
        this.goal = 'Take Rochor Rd + 6 snacks'
        this.fork = exits.rochor
        break
      case exits.pie:
        this.goal = 'Take Upper Paya Lebar Rd'
        this.fork = exits.paya
        break
      case exits.coastal:
        this.goal = 'Take Shenton Way'
        this.fork = exits.shenton
        break
      default:
        return this.stop()
    }
    this.badge = 'Missed turn · Rescue'
    this.sound(294)
  }

  private cross() {
    const node = this.gate
    this.gate = 0
    if (node === exits.rochor && this.snacks < 6) return this.stop()
    if (node === exits.cte) {
      this.bonus = true
      this.badge = 'Triple crown ✓'
    } else {
      this.won = true
      this.badge = node === exits.pie ? 'PIE · Stamped ✓' : 'Rescue · Stamped ✓'
      this.stamp()
    }
    this.sound(this.bonus ? 1568 : 1175)
    if (node === exits.pie) this.goal = 'Bonus: CTE (City)'
    else this.stop()
  }

  update(g: Game) {
    if (this.over) return
    const p = g.carriage
    if (!p || g.d > 3.9) return this.stop()
    const { road, at } = this.last
    const exit = road.exits.find(e => e.node === this.fork)
    if (p.road !== road) {
      if (exit && exit.choice?.road === p.road && Math.abs(exit.at - at) < 2 && p.at < 2) {
        this.turns.push(exit.ref)
        this.turn(exit.node)
      } else if (road.merge?.road !== p.road || road.length - at > 2 || Math.abs(p.at - road.merge.at) > 2) {
        return this.stop()
      }
      this.layTrail(p)
    } else if (Math.abs(p.at - at) > 2) return this.stop()
    else if (exit && p.at >= exit.at) {
      this.pass()
      if (this.over) return
      this.layTrail(p)
    }
    this.last = p
    if (this.gate && p.at >= finish) this.cross()
    // Step with the shell, not the display clock. At 20 Hz with boost a
    // 60 cm durian can pass completely over a drink between two frames.
    while (this.first && this.drops[this.first - 1].at >= p.at - 4) this.first--
    while (this.first < this.drops.length && this.drops[this.first].at < p.at - 4) this.first++
    for (let i = this.first; i < this.drops.length && this.drops[i].at <= p.at + 4; i++) {
      const { item, y } = this.drops[i]
      if (g.taken.has(item.id) || Math.abs(y - g.highwayY) > g.d / 2) continue
      g.contact(item)
      if (g.taken.has(item.id)) this.snacks++
    }
  }

  get finishLine() {
    return this.gate && !this.over ? this.last.road : undefined
  }
}
