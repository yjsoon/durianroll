import { Game, makeProp, type Item } from '../../game'
import { box } from '../../contact'
import { keruing } from '../../forest-art'
import { clamp, smooth } from '../../geo'

export const birds = [
  { name: 'Scarlet ibis', cue: 'Red wings', x: -1.82, y: 1.18, z: 2, period: 8, colour: 0xff364c },
  { name: 'Papuan hornbill', cue: 'Gold head', x: 2.75, y: 2.8, z: -11, period: 11, colour: 0xffb628 },
  { name: 'Hyacinth macaw', cue: 'Blue tail', x: -0.7, y: 1.65, z: -22.8, period: 9, colour: 0x3663ff },
]

// The tangent gives the heading even at touchdown. The bird spends the
// rest of its cycle on the branch, which recoils as its weight settles.
export function flight(i: number, clock: number) {
  const b = birds[i],
    age = (clock + [4.4, 1, 3][i]) % b.period
  const duration = b.period - 3.6,
    landed = age - duration
  const u = Math.min(1, age / duration)
  // The hornbill lifts vertically before it crosses the high handrail.
  const a = Math.PI * 2 * (i === 1 ? smooth(0.12, 1, u) : u)
  const span = [2.45, 3.7, 3.1][i],
    reach = [-1.6, 2.4, -2.2][i]
  const wave = i === 2 ? 0.42 * Math.sin(3 * a) : 0
  const spread = smooth(0, 0.3, age) * smooth(0.44, -0.06, landed)
  const sway = landed < 0 ? 0 : -0.11 * Math.sin(landed * 15) * Math.exp(-landed * 3.3)
  const glide = smooth(0.24, 0.38, u) * smooth(0.91, 0.76, u)
  const beat = Math.sin(age * [19, 13, 24][i]) * (1 - glide * [0.72, 1, 0.4][i])
  return {
    x: b.x + span * Math.sin(a),
    z: b.z - reach * (1 - Math.cos(a)),
    y: b.y + [1.85, 2.85, 2.7][i] * Math.sin(u * Math.PI) + wave + sway + 0.035 * beat * spread,
    yaw: Math.atan2(reach * Math.sin(a), span * Math.cos(a)),
    pitch: spread * (0.22 * Math.cos(Math.PI * u) + wave + 0.34 * smooth(0.88, 1, u)),
    bank: -0.38 * Math.sign(reach) * Math.sin(a),
    spread,
    beat,
    sway,
  }
}

// Parallel low paths flank the reed bed. A spur of the upper deck crosses
// the inner path at z = -6. Its floor is never selected just by proximity.
export const height = 3.2
export const level = (z: number) => height * clamp(Math.min((4 - z) / 8, (z + 22) / 7), 0, 1)
const divider = [3.05, -9, 1.9, 26, 0.32]
export const beds = [
  [-3, -6.5, 2.4, 17, 0.24],
  divider,
  [-7.2, -7, 0.4, 36, 0.55],
  [8.2, -7, 0.4, 36, 0.55],
  [0.5, 11.2, 16, 0.4, 0.55],
  [0.5, -25.2, 16, 0.4, 0.55],
  // Solid timber bird hide, with open views at both ends.
  [-3, -5, 0.34, 12, 3.2],
  [-1.24, -22.8, 0.52, 0.52, 1.33],
]
const rails = [
  [-2.12, -6, 0.24, 3],
  [1, -7.5, 6.2, 0.2],
  [1, -4.5, 6.2, 0.2],
]

export class Trail extends Game {
  readonly fruit: Item[] = []
  readonly seen = new Set<number>()
  readonly focus = [0, 0, 0]
  upper = false
  wind = 0
  glides = 0
  reverseWon = false
  missedUntil = 0
  missedRing = 0
  notice = ''
  until = 0
  cue = (_notes: number[]) => {}

  constructor(public stamped = false) {
    super()
    this.outing = this.quick = true
    this.onDeck = false
    this.footbridges = []
    this.items = []
    this.x = this.yaw = 0
    this.z = 9
    this.d = 0.6
    this.message = (text) => {
      this.notice = text
      this.until = this.streetTime + 2
    }
    const add = (x: number, z: number, lift = 0) => {
      const i = this.fruit.length
      this.fruit.push({ ...makeProp('mandai-wings/' + i, keruing, x, z, i * 2.4), lift })
    }
    for (let z = 8; z >= -20; z -= 2) add(0, z)
    for (let z = 4; z >= -22; z -= 2) add(6, z, level(z))
    for (let z = 2; z >= -16; z -= 2) add(-5.5, z)
    for (let x = 0; x <= 3; x++) add(x, -6, height)
  }

  // Aim for a clear observation spot before turning to the branch.
  // Walking straight at a perch can strand players against the reed bed,
  // under the deck, or too close to see past their own cargo.
  sightline(next: number) {
    const { x, z, upper } = this
    const go = (x: number, z: number, cue = '', perch = false) => ({ x, z, cue, perch })
    if (x < -3 && z > -16.5 && z < 3.5)
      return go(-5.5, next === 0 ? 5.6 : -19, 'Go around the reeds')
    if (upper && x < 4.3) {
      if (next === 1 && x < 1.4) return go(birds[1].x, birds[1].z, '', true)
      return go(6, -6, 'Rejoin the high path')
    }
    if (next < 0) {
      if (x < 4.5 && z > -22.9) return go(0, -23.6, 'Head to the falls')
      if (x < 4.5) return go(6, -23.6, 'Turn onto the high path')
      if (z > -14) return go(6, -16, 'Go past pink, then turn')
      return go(6, -14, 'Centre on the pink gust')
    }
    if (upper && next === 1 && z > -7.2) {
      if (Math.abs(z + 6) > 0.5) return go(6, -6, 'Turn at the bridge')
      return go(0, -6, 'Look from the bridge')
    }
    if (upper) return go(6, -23.6, z > -8 ? 'Aim for the gold gust' : 'Down to the falls')
    if (x > 2 && z < -22) return go(0, -23.6, 'Cross below the falls')
    if (x > 2 && z >= 4) return go(0, 5.6, 'Join the low loop')
    const stop = [5.6, -8, -19][next], bird = birds[next]
    if (Math.hypot(x, z - stop) < 1.6) return go(bird.x, bird.z, '', true)
    return go(0, stop)
  }

  observe(i: number, visible: boolean, dt: number) {
    if (this.seen.has(i)) return
    this.focus[i] = visible ? this.focus[i] + Math.min(dt, 0.1) : 0
    if (this.focus[i] < 0.42) return
    this.seen.add(i)
    this.points += 250
    const done = this.seen.size === 3
    if (done) this.stamped = true
    this.message(birds[i].name + (done ? ' · Mandai stamped!' : ' · +250'))
    this.cue(done ? [523, 659, 784, 1047] : [659, 880])
  }

  private wall([x, z, width, depth]: number[]) {
    const hit = box(this.x, this.z, x, z, 0, width, depth, 1)
    const overlap = this.d / 2 - hit.distance
    if (overlap <= 0) return
    this.x += overlap * hit.nx
    this.z += overlap * hit.nz
    const impact = Math.max(0, -this.vx * hit.nx - this.vz * hit.nz)
    this.vx += impact * hit.nx
    this.vz += impact * hit.nz
    if (impact > 1) this.traction.impact(0.5)
  }

  override step(dt: number, side: number, forward: number, boost = false) {
    const z = this.z
    super.step(dt, side, forward, boost)
    // A crosswind carries the fruit along the deck. Keep normal lateral
    // steering so the player can bank into the narrower return hoop.
    if (this.wind) {
      this.vz = this.wind * 3.5
      this.z = z + dt * this.vz
      if (this.wind > 0 && z < -11 && this.z >= -11 && !this.reverseWon) {
        this.reverseWon = Math.abs(this.x - 5.15) < 0.55
        if (this.reverseWon) this.points += 750
        this.message(this.reverseWon ? 'Reverse glide! +750' : 'Missed! Try again from the falls')
        this.cue(this.reverseWon ? [784, 988, 1175] : [392, 330])
      }
      if (this.wind > 0 ? this.z >= -8 : this.z <= -14) {
        this.glides++
        this.wind = 0
      }
    }
    if (this.x > 4 && this.z < 4 && this.z > -22) this.upper = true
    if (this.z >= 4 || this.z <= -22) this.upper = false
    for (const bed of beds) {
      if (this.upper && bed === divider && Math.abs(this.z + 6) <= 1.4) continue
      this.wall(bed)
    }
    if (this.upper) {
      for (const rail of rails) this.wall(rail)
      const outbound = z > -8 && this.z <= -8
      const returning = this.stamped && z < -14 && this.z >= -14
      if (!this.wind && (outbound || returning)) {
        if (Math.abs(this.x - 6) < (outbound ? 0.9 : 0.48)) {
          this.wind = outbound ? -1 : 1
          this.missedUntil = 0
        } else {
          this.missedRing = outbound ? -8 : -14
          this.missedUntil = this.streetTime + 3
        }
      }
    }
    this.roof = this.upper ? level(this.z) : 0
    if (this.wind) this.roof += 3 * Math.sin(Math.PI * clamp((-8 - this.z) / 6, 0, 1))
    for (const t of this.fruit) {
      if (
        Math.abs(this.roof - t.lift!) < 0.16 &&
        Math.hypot(t.x - this.x, t.z - this.z) < this.d * 0.53 + t.r
      )
        this.take(t)
    }
  }
}
