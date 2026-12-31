import { dabao, firstKueh, pastries } from './kueh'
import ways from './tea-ways.json'
import { makeProp, type Item } from './items'
import type { Game } from './game'

export const teaWays = ways as [street: string, x: number, z: number, yaw: number, id: number][]
const [street, teaX, teaZ, bearing, first] = teaWays.find(([name]) => name === 'Joo Chiat Road')!
const sweets = [first, 108550, 108581, 108644]
export const parcelId = 'kueh/' + first + '/0/2'
const sprint = 20
// These are the actual centres of fixtures in the estate tiles, not extra
// balls. The replayable starts are lined up for a first shot on either input.
export const sessions = {
  kueh: { title: 'Kueh run', area: street, k: dabao, x: teaX, z: teaZ, toX: 0, toZ: 0 },
  hoops: {
    title: 'Shoot hoops',
    area: 'Tiong Bahru',
    k: 78,
    x: -3303.5,
    z: -256.5,
    toX: -3297.6,
    toZ: -256.8,
  },
  football: {
    title: 'Goal lah!',
    area: 'Toa Payoh',
    k: 82,
    x: -1723.1,
    z: -5254.5,
    toX: -1719.6,
    toZ: -5245.6,
  },
  slide: { title: 'Down the slide', area: 'Tiong Bahru', k: 72, x: -2829.4, z: 53.1, toX: 0, toZ: 0 },
} as const
export type Session = keyof typeof sessions
export function sessionName(name: string | null): Session | undefined {
  if (name && Object.hasOwn(sessions, name)) return name as Session
}
export class AfterSchool {
  readonly start
  readonly site
  readonly snacks: Item[] = []
  done = false
  missed = false
  completed = -10
  finish = ''
  scored = false
  focus?: Item
  ready = false
  item?: Item
  collected = 0

  flavours = 0
  boxed = false
  private turned = false
  private tries = -1
  private bites: Item[] = []
  constructor(readonly name: Session) {
    const s = (this.site = sessions[name])
    if (name === 'kueh') {
      this.start = { x: s.x, z: s.z, d: 0.6, yaw: bearing, hall: false }
      return
    }
    const yaw = s.k === 72 ? Math.PI / 2 + 1.537 : Math.atan2(s.toX - s.x, s.z - s.toZ)
    const d = s.k === 72 ? 3.48 : 2.58
    this.start = { x: s.x - d * Math.sin(yaw), z: s.z + d * Math.cos(yaw), d: 0.6, yaw, hall: false }
  }
  bind(g: Game) {
    if (this.name === 'kueh') {
      this.item = g.items.find((t) => t.id === parcelId)
      this.bites = sweets.map((id) => g.items.find((t) => t.id === 'kueh/' + id + '/0/0')!).filter(Boolean)
      this.focus = this.bites[0]
      return !!this.item && this.bites.length === pastries.length
    }
    const s = this.site
    this.focus = this.item = g.items.find((t) => t.k === s.k && Math.hypot(t.x - s.x, t.z - s.z) < 0.15)
    return (
      !!this.item &&
      (s.k === 72 ||
        g.items.some((t) => t.k === (s.k === 78 ? 75 : 84) && Math.hypot(t.x - s.toX, t.z - s.toZ) < 0.15))
    )
  }
  refresh(items: Item[]) {
    // Returning to an unloaded tile can rebuild its item objects. Resolve
    // the original id again, preserving the snack trail and the score.
    const before = this.item
    if (!before || this.done || items.includes(before)) return
    const fresh = items.find((it) => before.id === it.id)
    if (!fresh) return
    this.item = fresh
    if (this.focus === before) this.focus = fresh
  }
  get intro() {
    if (this.name === 'kueh') return 'Roll up four kinds of kueh, then come back for the box!'
    return this.name === 'slide'
      ? 'Roll up the steps. Let go at the top of the chute!'
      : 'Roll straight into the ball to shoot. Then grab the snacks!'
  }
  get brief() {
    if (this.name === 'kueh' && !this.done)
      return 'Roll straight down the tiled path for all four kinds of kueh. Turn back to collect the pink box by the first shop for 500 points. Finish in 20 seconds for 250 more.'
    if (this.missed) return 'You outgrew the ball. Try again for a chance to score!'
    if (this.done) return 'Nice one! Keep exploring or try another outing.'
    if (this.name === 'slide') return 'Roll up the steps. The rails guide you down the slide.'
    return (
      'Score once, collect the sideline snacks, then come back for the same ball at ' +
      (this.name === 'football' ? '88' : '98') +
      ' cm.'
    )
  }
  get status() {
    if (this.name === 'kueh')
      return this.done
        ? 'Dabao! · ' + this.completed.toFixed(1) + 's'
        : this.ready
          ? 'Get the box!'
          : 'Kueh · ' + this.collected + '/4'
    return (
      this.site.title +
      ' · ' +
      (this.missed
        ? 'Try again'
        : this.done
          ? 'Complete ✓'
          : this.name === 'slide'
            ? 'Up the steps'
            : !this.scored
              ? '1/3 · Shoot'
              : this.ready
                ? '3/3 · Take the ball'
                : '2/3 · Snacks')
    )
  }
  award(g: Game, t: Item) {
    if (this.scored || this.done || this.item?.id !== t.id) return
    this.scored = true
    // Two lines off the shooting lane guide the player around and back.
    // A few extra drinks make room for wide turns and missed pickups.
    const yaw = this.start.yaw,
      c = Math.cos(yaw),
      s = Math.sin(yaw)
    const x = this.site.x,
      z = this.site.z
    const treats = [27, 2, 24, 4, 3, 27, 42, 24, 2, 27, 4, 2]
    const dots = [
      [2.9, 0.57],
      [3.48, 1.17],
      [3.65, 2],
      [3.36, 2.78],
      [2.63, 3.03],
      [1.82, 3.09],
      [1.03, 3.09],
      [0.24, 3.09],
      [-0.52, 2.9],
      [-0.98, 2.31],
      [-0.94, 1.57],
      [-0.56, 0.89],
    ]
    for (const [i, [u, v]] of dots.entries()) {
      this.snacks.push(
        makeProp(
          'sideline/' + this.name + '/' + i,
          treats[i],
          x + s * u + c * v,
          z - c * u + s * v,
          -yaw + 0.9 * i,
        ),
      )
    }
    g.stock.push(...this.snacks)
    if (g.items !== g.stock) g.items.push(...this.snacks)
    g.message('Shiok! +500 · Snacks on the sideline')
  }
  private pack(g: Game, t: Item) {
    if (this.tries === g.count) return
    this.tries = g.count
    let missing: Item | undefined
    for (const food of this.bites) {
      const bit = 1 << (food.k - firstKueh)
      if (g.book.has(food.name)) {
        if (!(this.flavours & bit)) this.collected++
        this.flavours |= bit
      } else if (!missing) missing = food
    }
    this.boxed = g.taken.has(t.id)
    this.ready = !missing
    this.focus = missing ?? t
    if (!missing && this.boxed) {
      this.done = true
      this.completed = g.elapsed
      this.focus = undefined
      const score = 500 + (g.elapsed <= sprint + 1e-7 ? 250 : 0)
      g.points += score
      this.finish = 'Dabao! +' + score
      g.message((score > 500 ? 'Under 20s! ' : '') + this.finish)
    } else if (!missing && !this.turned) {
      this.turned = true
      g.message('Turn back for the pink box!')
    }
  }
  update(g: Game) {
    if (this.done) {
      this.focus = undefined
      return
    }
    const t = this.item
    if (!t) return
    if (this.name === 'kueh') return this.pack(g, t)
    if (this.name === 'slide') {
      if (g.slide.thrill > 0 && g.slide.riding?.id === t.id) {
        this.done = true
        this.completed = g.elapsed
        this.finish = 'Wheee! +250'
        this.focus = undefined
        g.points += 250
        g.message('Wheee! +250 · One more time?')
      } else this.focus = t
      return
    }
    if (g.taken.has(t.id)) {
      this.focus = undefined
      this.done = true
      this.completed = g.elapsed
      if (this.scored) {
        g.points += 500
        this.finish = 'Got the match ball! +500'
        g.message(this.finish)
      } else {
        this.missed = true
        this.finish = 'Try shooting first.'
        g.message(this.finish)
      }
      return
    }
    this.focus = t
    if (!this.scored) return
    if (g.eligible(t)) {
      if (!this.ready) g.message('Big enough! Go get your ball.')
      this.ready = true
      return
    }
    while (this.snacks[this.collected] && g.taken.has(this.snacks[this.collected].id)) this.collected++
    this.focus = this.snacks[this.collected] ?? t
  }
  target(g: Game) {
    const t = this.focus
    if (!t || this.done || Math.hypot(g.x - this.start.x, g.z - this.start.z) > 65) return
    return {
      x: t.x,
      z: t.z,
      id: t.id,
      name:
        this.name === 'kueh'
          ? t.name
          : this.name === 'slide'
            ? 'Steps'
            : !this.scored
              ? 'Shoot'
              : this.ready
                ? 'Match ball'
                : t.name,
    }
  }
}
