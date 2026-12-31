import { Game, makeProp } from '../../game'
import { box } from '../../contact'
import { instant } from '../../bay-souvenirs'
import { mynah } from '../../neighbours'
import { firstParkItem } from '../../park-art'
import { clamp, smooth } from '../../geo'

// Local +X runs along 03; look across the fence (-Z) from The Oval.
export const flights = [
  { gate: 'A', x: 0, name: 'Twin prop', colour: 0xff9236, speed: 16, size: 23 },
  { gate: 'B', x: 15, name: 'Trainer', colour: 0xea4148, speed: 13, size: 10 },
  { gate: 'C', x: -15, name: 'Business jet', colour: 0x2963b7, speed: 21, size: 18 },
]
// Seconds from abeam. Accelerate from rest, rotate, then climb away.
export function departure(i: number, time: number) {
  const f = flights[i],
    t = ((time + 33 - i * 11) % 33) - 5.5
  const run = Math.max(0, t + 5.5)
  const x = f.x + f.speed * (run < 4 ? run ** 2 / 8 - 3.5 : t)
  const pitch = smooth(-1.85, -0.55, t) * 0.17
  const y = Math.max(0, t + 1.45) * f.speed * pitch
  return { x, y, pitch, t }
}

export const benches = [-23, -8, 8, 23]
export const trees = [-26, -14, 14, 26]

export class Trail extends Game {
  readonly spots = new Set<number>()
  finished = Infinity
  lastPass = -1
  streakLength = 0
  perfect = false
  visiblePass?: (i: number) => boolean
  inFrame = true
  private focusSeconds = 0
  get sighting() {
    return Math.min(1, this.focusSeconds / 0.18)
  }
  cue = (_sound: 'ding' | 'finish' | 'miss' | 'hit' | 'pick') => {}
  notice = ''
  until = 0
  readonly obstacles = [
    [0, -3.2, 68, 0.4],
    [0, 21.2, 68, 0.4],
    [-32.2, 9, 0.4, 25],
    [32.2, 9, 0.4, 25],
    ...benches.map((x) => [x, 11, 2.5, 0.7]),
    ...trees.map((x) => [x, 16, 0.7, 0.7]),
  ]
  constructor(readonly giant = false) {
    super()
    this.outing = this.quick = true
    this.onDeck = false
    this.footbridges = []
    this.items = []
    this.d = giant ? 12 : 0.6
    this.x = this.yaw = 0
    this.z = giant ? 12 : 7
    // Small rolls fit below the crowns. The giant reaches the foliage at its equator.
    if (giant) for (const x of trees) this.obstacles.push([x, 16, 11, 11])
    this.message = (text) => {
      this.notice = text
      this.until = this.streetTime + 1.7
    }
    const picnic = [instant, 2, firstParkItem + 6, 3, firstParkItem + 4]
    const add = (x: number, z: number, kind = picnic[this.items.length % picnic.length]) => {
      this.items.push(makeProp('seletar/' + this.items.length, kind, x, z, this.items.length * 1.7))
    }
    for (let z = 6; z > 0; z--) add(0, z)
    for (let i = -18; i <= 18; i++) {
      if (i) add(i * 1.45, 0)
      if (i % 2 === 0) add(i * 1.45, 6 + 1.1 * Math.sin(i), i % 4 ? mynah : firstParkItem + 10)
    }
    for (const x of [-19, -5, 5, 19]) add(x, 12, firstParkItem + 11)
    for (const x of [-24, 24]) add(x, 5, 9)
    this.pickup = () => this.cue('pick')
  }
  get pass() {
    return Math.floor((this.streetTime + 4.5) / 11)
  }
  get atGate() {
    return (
      Math.abs(this.x - flights[this.pass % 3].x) <= (this.giant ? 1.6 : 2.2) &&
      this.z <= (this.giant ? 4.6 : 2)
    )
  }
  get facing() {
    return Math.cos(this.yaw) > 0.93
  }
  override step(dt: number, side: number, forward: number, boost = false) {
    super.step(dt, side, forward, boost)
    const r = this.d / 2
    for (const [x, z, w, depth] of this.obstacles) {
      const hit = box(this.x, this.z, x, z, 0, w, depth, 1)
      if (hit.distance >= r) continue
      this.x += hit.nx * (r - hit.distance)
      this.z += hit.nz * (r - hit.distance)
      const impact = Math.max(0, -this.vx * hit.nx - this.vz * hit.nz)
      this.vx += hit.nx * impact
      this.vz += hit.nz * impact
      if (impact > 1 && this.elapsed > this.lastHit + 0.6) {
        this.traction.impact(1)
        this.lastHit = this.elapsed
        this.hitPower = clamp(impact / 4, 0.3, 1)
        this.hitX = hit.nx
        this.hitZ = hit.nz
        this.cue('hit')
      }
    }
    const pass = this.pass,
      i = pass % 3
    if (this.lastPass === pass || this.perfect) return
    const offset = this.streetTime - pass * 11 - 5.5
    const window = this.giant ? 0.38 : 0.85
    const aligned = Math.abs(offset) <= window && this.atGate && this.facing
    this.inFrame = !aligned || !this.visiblePass || this.visiblePass(i)
    this.focusSeconds = aligned && this.inFrame ? this.focusSeconds + Math.min(1 / 30, dt) : 0
    if (offset > window) {
      this.streakLength = 0
      if (!this.spots.has(i)) {
        this.message(`Missed ${flights[i].gate} · back next lap`)
        this.cue('miss')
      }
    } else if (this.sighting >= 1) {
      const fresh = !this.spots.has(i)
      this.spots.add(i)
      this.streakLength++
      this.perfect = this.streakLength === 3
      if (fresh) this.points += 250
      if (this.perfect) this.points += 500
      const finish = this.spots.size === 3 && !isFinite(this.finished)
      if (finish) this.finished = this.streetTime
      this.message(
        this.perfect
          ? 'Three in a row! +500'
          : finish
            ? 'Seletar stamped!'
            : flights[i].name + (fresh ? ' +250' : ' spotted'),
      )
      this.cue(finish || this.perfect ? 'finish' : 'ding')
    } else return
    this.focusSeconds = 0
    this.lastPass = pass
  }
}
