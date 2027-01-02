import { pail, ball, ring, castle } from './beach-finds'
import { bookOut, messTray, canteen, kitbag } from './tekong'
import { recessStart, gasing, kuti, zeroPoint } from './recess'
import { supperStart, ketupat, peanutSauce, satay } from './satay'
import type { Game } from './game'
import type { Item } from './items'
import type { GoalPoint } from './guide'
import { instant, postcard, charm } from './bay-souvenirs'
import { macRitchieStart } from './forest'
import { world, theta } from './market'
import {
  isRider,
  firstRider,
  macaque,
  seal,
  tuxedo,
  calico,
  silver,
  villageDog,
  corgi,
  rooster,
  hen,
  pigeon,
  mynah,
} from './neighbours'

// Viewpoints on existing streets and trails. A visit changes only the
// start, framing and objective. The people, animals and snacks live here
// during a regular roll too.
const street = (x: number, z: number, d: number, yaw: number) => ({ x, z, d, yaw, hall: false })
type Visit = {
  title: string
  area: string
  intro: string
  task: string
  cheers: string
  start: ReturnType<typeof street>
  pitch: number
  kinds: number[]
  souvenirs?: boolean
  icon: number
}
export const walks = {
  macritchie: {
    title: 'Monkey trail',
    area: 'MacRitchie',
    intro: 'Watch the branch on the right! Catch the durian and roll up three macaques.',
    task: '3 macaques',
    cheers: 'The whole troop!',
    start: macRitchieStart,
    pitch: 0.162,
    kinds: [macaque, macaque, macaque],
    icon: macaque,
  },
  cats: {
    title: 'Community cats',
    area: 'Seng Poh Road',
    intro: 'Find five cats with different coats along the market.',
    task: '5 coats',
    cheers: 'All five coats!',
    start: { ...world(-18, -4.9), d: 2.53, yaw: Math.PI / 2 - theta, hall: false },
    pitch: 0.257,
    kinds: [9, seal, tuxedo, calico, silver],
    icon: calico,
  },
  orchard: {
    title: 'Shopping spree',
    area: 'Orchard Road',
    intro: 'Roll along the pavement. The first shoppers fit at 6.24 m.',
    task: '8 shoppers',
    cheers: 'Eight aboard!',
    start: street(-2321.38, -2029.5, 6.02, -0.98684),
    pitch: 0.137,
    kinds: Array<number>(8).fill(firstRider),
    icon: firstRider + 2,
  },
  dogs: {
    title: 'Dog run',
    area: 'Bishan–Ang Mo Kio Park',
    intro: 'Pick up a corgi and a Singapore Special in the park.',
    task: '2 breeds',
    cheers: 'Both good dogs!',
    start: street(-891.27, -8534.58, 3.88, 2.005),
    pitch: 0.244,
    kinds: [corgi, villageDog],
    icon: villageDog,
  },
  birds: {
    title: 'Birdwatching',
    area: 'Bukit Ho Swee',
    intro: 'Find a pigeon and a Javan myna between the blocks.',
    task: '2 birds',
    cheers: 'Birds of a feather!',
    start: street(-3218.5, -357.48, 1.39, 1.976),
    pitch: 0.16,
    kinds: [pigeon, mynah],
    icon: mynah,
  },
  chickens: {
    title: 'Junglefowl',
    area: 'Outram',
    intro: 'Look for a rooster and hen pecking in the grass.',
    task: 'A pair',
    cheers: 'Hen and rooster!',
    start: street(-1923.3, 72.2, 2.95, -1.264),
    pitch: 0.24,
    kinds: [rooster, hen],
    icon: rooster,
  },
  otters: {
    title: 'Otter family',
    area: 'Bayfront',
    intro: 'Follow the water towards the Helix Bridge. Roll up four otters.',
    task: '4 otters',
    cheers: 'Family outing!',
    start: street(369.83, -195.32, 3.45, 1.625),
    pitch: 0.176,
    kinds: [10, 10, 10, 10],
    icon: 10,
  },
  merlion: {
    title: 'Holiday snaps',
    area: 'Merlion Park',
    intro: 'Look for a camera, a postcard and a tiny lion on the way to the fountain.',
    task: '3 souvenirs',
    cheers: 'Wish you were here!',
    start: street(-174.1, -174, 0.6, 0.24),
    pitch: 0.092,
    kinds: [instant, postcard, charm],
    souvenirs: true,
    icon: instant,
  },
  siloso: {
    title: 'Across the lagoon',
    area: 'Siloso Beach',
    intro: 'Follow the beach balls to the swim ring. Roll up the sandcastle on the far side.',
    task: '4 beach finds',
    cheers: 'High tide!',
    start: street(-5100, 3183, 2.76, Math.PI),
    pitch: 0.16,
    kinds: [pail, ball, ring, castle],
    souvenirs: true,
    icon: ball,
  },
  tekong: {
    title: 'Book out',
    area: 'Pulau Tekong',
    intro: 'Follow the waterfront to collect a mess tray, field bottle and kitbag. Come back at 96 m for the ferry.',
    task: '3 camp finds',
    cheers: 'Ready to book out!',
    start: bookOut,
    pitch: 0.16,
    kinds: [messTray, canteen, kitbag],
    souvenirs: true,
    icon: kitbag,
  },
  dragon: {
    title: 'Recess at the dragon',
    area: 'Toa Payoh',
    intro: 'Follow the rainbow hoops to the dragon’s head. Find a gasing, kuti-kuti and a zero point rope.',
    task: '3 toys',
    cheers: 'Spin, flip, skip!',
    start: recessStart,
    pitch: 0.2,
    kinds: [gasing, kuti, zeroPoint],
    souvenirs: true,
    icon: gasing,
  },
  satay: {
    title: 'Satay Street supper',
    area: 'Lau Pa Sat',
    intro: 'Follow the sugarcane juice to the ketupat, peanut sauce and satay. Grow to 1.56 m for the tray.',
    task: '5 supper finds',
    cheers: 'Tray returned!',
    start: supperStart,
    pitch: 0.2,
    kinds: [27, ketupat, peanutSauce, satay, 28],
    souvenirs: true,
    icon: satay,
  },
} satisfies Record<string, Visit>

export type WalkName = keyof typeof walks
export const walkNames = Object.keys(walks) as WalkName[]
export const walkName = (name: string | null) =>
  name && Object.hasOwn(walks, name) ? (name as WalkName) : undefined
export const walkKey = (name: WalkName) => 'sgWalk_' + name
export const walkAward = 500
export const walkRadius = 147

export class Walk {
  readonly site: Visit
  readonly pictures: boolean
  readonly f: number
  readonly c: number
  mask = 0
  count = 0
  completed = -Infinity
  latest?: string
  lastId?: string
  private tracking?: string
  private held?: { id: string; near: number; since: number }
  // Finds the player has pressed towards without getting any closer.
  private blocked = new Map<string, number>()
  constructor(readonly name: WalkName) {
    this.site = walks[name]
    this.pictures = new Set(this.site.kinds).size > 1
    this.f = Math.sin(this.site.start.yaw)
    this.c = Math.cos(this.site.start.yaw)
  }
  get done() {
    return this.count === this.site.kinds.length
  }
  get status() {
    if (this.done) return this.site.cheers + ' +' + walkAward
    return (this.pictures ? '' : this.site.title + ' · ') + this.count + '/' + this.site.kinds.length
  }
  private inRange(x: number, z: number) {
    const { start } = this.site
    return Math.hypot(x - start.x, z - start.z) < walkRadius
  }
  nearby(g: Game) {
    return g.d < 22 && !g.indoors && this.inRange(g.x, g.z)
  }
  private onRoute(t: Item) {
    // The same drinks and trays also turn up on neighbouring streets.
    return this.name !== 'satay' || t.id.startsWith('satay/')
  }
  private slot(k: number, mask = this.mask) {
    if (k === -4 || isRider(k)) k = firstRider
    const kinds = this.site.kinds
    for (let i = 0; i < kinds.length; i++) if (kinds[i] === k && !(mask & (1 << i))) return i
    return -1
  }
  // Optional map layers can supply the whole walk. Include starting
  // finds the player still needs to grow for without awarding them.
  // The street lists reach about 69 m. Walkers stream in as the player
  // moves, so a short count also looks along the whole route.
  hasFinds(g: Game, far = false) {
    let loaded = 0
    const { start, souvenirs } = this.site
    const live = souvenirs ? g.items : g.actors
    const found = far
      ? live.concat(
          g.pavements.within(start.x, start.z, walkRadius).filter((t) => souvenirs || t.motion),
        )
      : live
    for (const t of found) {
      const i = this.slot(t.k, loaded)
      // A walker returns to an end of its short route.
      const line = t.motion?.path.line
      if (i < 0 || t.indoor || !this.onRoute(t)) continue
      if (far && line) {
        if (!this.inRange(line[0], line[1]) && !this.inRange(line.at(-2)!, line.at(-1)!)) continue
      } else if (!this.inRange(t.x, t.z)) continue
      loaded |= 1 << i
      if (loaded === (1 << this.site.kinds.length) - 1) return true
    }
    return false
  }
  // Called only for real contacts, after the global taken-ID check.
  pick(g: Game, t: Item) {
    if (this.done || !this.nearby(g) || !this.onRoute(t)) return
    const i = this.slot(t.k)
    if (i < 0) return
    this.mask |= 1 << i
    this.count++
    this.latest = t.id
    if (this.done) {
      this.lastId = t.id
      this.completed = g.elapsed
      g.points += walkAward
    }
  }
  target(g: Game): GoalPoint | undefined {
    if (this.done || !this.nearby(g)) return
    const { start, souvenirs } = this.site
    // A sideways approach can clear the end of the opening line without
    // growing enough for the first macaque or shopper. Aim for what's left.
    const trail = this.name === 'macritchie'
    const gate = trail ? 3.76 : this.name === 'orchard' ? 6.24 : 0
    if (g.d < gate) {
      const name = trail ? 'Fallen fruit' : 'Past Paragon'
      const lead = trail ? 10 : 14
      // Stay on course while the last pickup is still growing the roll.
      const growing = g.d + g.bank >= gate
      const along = (g.x - start.x) * this.f - (g.z - start.z) * this.c
      const ahead = growing ? Math.max(lead, along + g.d) : lead
      const x = start.x + this.f * ahead,
        z = start.z - this.c * ahead
      if (growing) {
        if (this.inRange(x, z)) return { name, x, z }
      } else {
        let prop: Item | undefined,
          nearest = Infinity
        for (const t of g.items) {
          const gap = (t.x - x) ** 2 + (t.z - z) ** 2
          if (gap < nearest && t.k >= 0 && !t.indoor && !t.motion && g.eligible(t) && this.inRange(t.x, t.z)) {
            prop = t
            nearest = gap
          }
        }
        if (prop) return { name: nearest < lead * lead ? name : prop.name, x: prop.x, z: prop.z, id: prop.id }
      }
    }
    // Aim down the path before considering a U-turn. Keep the same
    // moving individual in view when two walkers cross.
    let best: Item | undefined,
      extra: Item | undefined,
      extraScore = Infinity,
      score = Infinity
    for (const t of souvenirs ? g.items : g.actors) {
      if (!this.onRoute(t)) continue
      // Spare finds can grow the roll to the next size gate. Only
      // suggest them when no missing item is within reach yet.
      const repeat = this.slot(t.k) < 0
      if (
        (repeat && (!souvenirs || !this.site.kinds.includes(t.k))) ||
        (!souvenirs && (!t.motion || t.motion.fade < 0.65)) ||
        t.indoor ||
        !g.eligible(t)
      )
        continue
      const dx = t.x - g.x,
        dz = t.z - g.z
      if (Math.abs(dx) > 130 || Math.abs(dz) > 130 || !this.inRange(t.x, t.z)) continue
      // A palm or a parasol can stand in the way. Leave that find to contact.
      if ((this.blocked.get(t.id) ?? -Infinity) > g.elapsed) continue
      // Point across the lagoon for the last find. The picnic castles still count.
      if (
        !repeat &&
        t.k === castle &&
        this.count + 1 === this.site.kinds.length &&
        t.id.startsWith('siloso/fort/')
      ) {
        best = t
        break
      }
      const forward = dx * this.f - dz * this.c
      const side = Math.abs(dx * this.c + dz * this.f)
      const rank =
        Math.hypot(dx, dz) +
        side * 1.15 +
        (forward < -0.5 ? 32 : 0) +
        (t.id === 'troop/4' || t.id === 'troop/5' ? 21 : 0) -
        (this.tracking === t.id ? 3 : 0)
      if (repeat && rank < extraScore) {
        extra = t
        extraScore = rank
      } else if (!repeat && rank < score) {
        best = t
        score = rank
      }
    }
    best ??= extra
    // Pressing for four seconds without coming any closer to a find means
    // something stands in the way. Point at another find for a while, if there
    // is one. Resting never counts, and rolling away starts the count again.
    const held = this.held
    this.held = undefined
    if (best && !best.motion) {
      const gap = Math.hypot(best.x - g.x, best.z - g.z)
      const fresh = { id: best.id, near: gap, since: g.pressed }
      let watch = held?.id === best.id ? held : fresh
      if (gap < watch.near - 0.3 || gap > watch.near + 3) watch = fresh
      else if (g.pressed - watch.since > 4) {
        this.blocked.set(best.id, g.elapsed + 15)
        const other = this.target(g)
        if (other?.id) return other
        this.blocked.delete(best.id)
        watch = fresh
      }
      this.held = watch
    }
    this.tracking = best?.id
    if (best)
      return {
        x: best.x,
        z: best.z,
        id: best.id,
        name: best.k === -4 ? 'Shopper' : best.k === macaque ? 'Macaque' : best.name,
      }
    // A detour can unload all the pickups before the walk ends.
    const name =
      this.name === 'dragon' ? 'Dragon Playground' : this.name === 'satay' ? 'Satay Street' : 'Back to start'
    return { x: start.x, z: start.z, name }
  }
}
