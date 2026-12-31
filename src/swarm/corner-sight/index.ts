import type * as T from 'three'
import type { Boom } from '../../boom'
import type { Game } from '../../game'
import { clamp, smooth } from '../../geo'
import { Field } from './field'
import { CameraCells } from './cells'
import { Eased } from './ease'

// Tight corners, without the jump cut. The street camera sits behind the
// heading the player chose, so on a turn in an alley the lens swings into
// the wall. The outline test in Boom answers that by pulling the lens to
// 60 % of its distance within a few frames.
//
// CornerSight asks the same Boom where the outlines are, adds rays against
// the real models for the parts outlines leave out, and answers in this
// order: crane up at full boom length, then come closer. It asks the
// question a third of a second ahead of the turn as well, and eases every
// change, so the fruit keeps its size on screen and the move is over
// before the wall arrives.

/** Elevation of the lens above the fruit at the top of the crane, radians. */
export const craneTop = 1.46
/** Seconds of turn and travel to look ahead. */
export const lead = 0.36
/** Largest diameter that gets rays against building models. */
export const probeLimit = 3
/** Diameters over which the eased boom hands back to the street boom. */
export const handover: [number, number] = [9, 12]
/** Fastest the lens distance may change, in natural-log units per second. */
export const zoomRate = 1.8
/** Fastest the crane may turn, radians per second. */
export const craneRate = 2.7

/** Most the crane rises for a wall ahead, before any turn, radians. */
export const approach = 0.7
/** Seconds to tuck in and to open out again. */
const tuck = 0.1,
  release = 0.32
const boomLengths = [1, 0.82, 0.66]
const liftStep = 0.17
type Pose = { ratio: number; lift: number }

export class CornerSight {
  /** Set while a replay or a street tour is steering. Their paths were
   * framed by hand against the street boom, so it runs untouched. */
  manual = false
  /** True when the returned lift is already eased and needs no second filter. */
  eased = false
  /** Counters for the bench and the tests. */
  readonly stats = { rays: 0, triangles: 0, gathers: 0, calls: 0, cranes: 0, outlines: 0 }
  readonly field = new Field()
  private readonly cells = new CameraCells()
  /** Natural log of the share of the full boom in use. */
  private zoom = new Eased(0)
  private lift = new Eased(0)
  private yaw = NaN
  private spin = 0
  private relax = 0
  private held: Pose = { ratio: 1, lift: 0 }
  private pose: Pose = { ratio: 1, lift: 0 }
  /** Up to two questions, seven numbers each: x, z, sin, cos, room, lift, ratio. */
  private asked = new Float64Array(14)
  private states = 1
  private frame = 0
  /** The outlines have answered for the turn in progress. */
  private fresh = false
  // Pose of the current question.
  private d = 0
  private reach = 0
  private base = 0
  private floor = 0
  private least = 0
  private roofed = false
  private under = [false, false]

  /** `street` keeps Boom's own easing for tours and big fruit. `outline`
   * only ever answers "where would you put the lens right now". */
  constructor(
    private street: Boom,
    private outline: Boom,
  ) {}

  /** Height of the ceiling over the camera arm, as Boom reports it. */
  get shoulder() {
    return (this.passing ? this.street : this.outline).shoulder || 0
  }
  get clearance() {
    return this.passing ? this.street.clearance : this.outline.clearance
  }
  private passing = true

  reset() {
    this.street.reset()
    this.outline.reset()
    this.cells.clear()
    this.field.clear()
    this.fresh = false
    this.zoom.set(0)
    this.lift.set(0)
    this.held.ratio = 1
    this.held.lift = 0
    this.yaw = NaN
    this.spin = 0
    this.relax = 0
    this.known = Infinity
    this.level = false
  }

  measure(
    g: Game,
    d: number,
    radius: number,
    pitch: number,
    floor: number,
    dt: number,
    portrait: number,
    models?: { values(): Iterable<T.Object3D>; size: number },
  ) {
    const far = d >= handover[1]
    if (this.manual || g.sea || g.indoors || far) {
      const result = this.street.measure(g, d, radius, pitch, floor, dt, portrait)
      this.zoom.set(Math.log(Math.max(1e-3, result.radius / radius)))
      this.lift.set(result.lift)
      this.held.ratio = result.radius / radius
      this.held.lift = result.lift
      this.yaw = NaN
      this.eased = false
      this.passing = true
      return result
    }
    this.passing = false
    this.stats.calls++
    // Boom's own idea of the pitch and the closest useful boom.
    const base = clamp(pitch, -0.15, 1.285) + 0.177 + portrait * 0.084
    this.d = d
    this.reach = radius
    this.base = base
    this.floor = floor
    this.least = Math.min(1, ((2.28 - 0.31 * portrait) * d) / radius)

    const spin = Number.isNaN(this.yaw) || !dt ? 0 : turn(g.yaw - this.yaw) / dt
    this.spin = dt ? this.spin + (spin - this.spin) * (1 - Math.exp(-dt * 14)) : 0
    this.yaw = g.yaw

    const probing = d <= probeLimit && !!models
    if (probing) {
      const reach = radius + d
      const top = floor + 0.065 + d * 0.559 + radius + d
      if (this.field.stale(g.x, g.z, reach, top, models.size, dt)) {
        this.field.gather(models.values(), models.size, g.x, g.z, reach, floor + 0.14 * d, top)
        this.stats.gathers++
      }
    } else this.field.clear()

    // Where the turn and the roll will have taken the fruit.
    const { x, z, yaw } = g
    const ahead = clamp(this.spin * lead, -0.85, 0.85)
    const speed = Math.hypot(g.vx, g.vz)
    const step = lead * Math.min(1, (2 * d) / Math.max(1e-6, speed * lead))
    this.states = 1
    const moving = dt > 0 && (Math.abs(ahead) > 0.02 || speed * lead > 0.1 * d)
    // The outlines are the dear half of the question about the future,
    // and only a turn changes their answer much. Ask them on every other
    // frame of a turn and keep the answer between.
    const turning = moving && Math.abs(ahead) > 0.06
    if (turning && (!this.fresh || this.frame++ & 1)) {
      g.x = x + g.vx * step
      g.z = z + g.vz * step
      g.yaw = yaw + ahead
      const shoulder = this.outline.shoulder
      const guess = this.outline.measure(g, d, radius, pitch, floor, 0, portrait, 0, this.cells)
      this.stats.outlines++
      this.note(1, g, guess.radius / radius, guess.lift, this.known < 1e6 || this.outline.clearance < 1e6)
      g.x = x
      g.z = z
      g.yaw = yaw
      this.outline.shoulder = shoulder
      this.fresh = true
    }
    // Ask about the present last. The view reads `clearance` afterwards.
    // Keep bus avoidance smooth even though the outline answer must be immediate.
    const here = this.outline.measure(g, d, radius, pitch, floor, 0, portrait, dt, this.cells)
    this.stats.outlines++
    const roofed = this.known < 1e6 || this.outline.clearance < 1e6 || !!g.underLink || !!g.underBlock
    this.note(0, g, here.radius / radius, here.lift, roofed)
    if (turning && this.fresh) this.states = 2
    else if (moving) {
      // Rolling straight on: the same outlines, the place a step ahead.
      g.x = x + g.vx * step
      g.z = z + g.vz * step
      g.yaw = yaw + ahead
      this.note(1, g, here.radius / radius, here.lift, roofed)
      g.x = x
      g.z = z
      g.yaw = yaw
      this.states = 2
      this.fresh = false
    } else this.fresh = false
    this.roofed = this.under[0] || (this.states > 1 && this.under[1])
    this.solve()
    // A wall across the way means a turn is coming. Start the crane on the
    // approach, in proportion to how soon the fruit would meet the wall.
    let early = 0
    if (this.field.count && !this.roofed && speed > 0.25 * d) {
      const look = 2.2 * d + speed * 0.9,
        cy = floor + 0.065 + d * 0.559
      const sin = Math.sin(yaw),
        cos = Math.cos(yaw)
      early = (1 - this.field.first(x, cy, z, x + sin * look, cy, z - cos * look)) * approach
    }
    const ratio = this.pose.ratio,
      lift = Math.min(Math.max(this.pose.lift, early), this.level ? 0.085 : Infinity)

    // Tuck at once. Open up only after the way has stayed clear a moment,
    // so a pier passing the lens does not pump the camera.
    const tighter = ratio < this.held.ratio - 1e-3 || lift > this.held.lift + 1e-3
    if (tighter || !dt) this.relax = 0
    else this.relax += dt
    // A ceiling is not a passing pier: come down from the crane at once.
    if (!dt || this.roofed || this.relax > 0.22) {
      this.held.ratio = ratio
      this.held.lift = lift
    } else {
      this.held.ratio = Math.min(this.held.ratio, ratio)
      this.held.lift = Math.max(this.held.lift, lift)
    }
    if (this.held.lift > here.lift + 0.02) this.stats.cranes++

    // Ease the logarithm, so 2 m to 1 m takes as long as 20 m to 10 m.
    const zoom = Math.log(this.held.ratio)
    if (!dt) {
      this.zoom.set(zoom)
      this.lift.set(this.held.lift)
    } else {
      // A thumb drag whips the whole street round. The crane may keep up
      // with it, up to half as fast again.
      const hurry = 1 + 0.5 * clamp((Math.abs(this.spin) - 2.5) / 2.5, 0, 1)
      this.zoom.step(zoom, zoom < this.zoom.value ? tuck : release, zoomRate, dt)
      this.lift.step(this.held.lift, this.held.lift > this.lift.value ? tuck / hurry : release, craneRate * hurry, dt)
    }
    this.stats.rays += this.field.tally()
    this.stats.triangles = this.field.count

    const mine = { radius: radius * Math.exp(this.zoom.value), lift: this.lift.value }
    this.height = floor + 0.065 + d * 0.559 + mine.radius * Math.sin(base + mine.lift)
    this.eased = d < handover[0]
    if (this.eased) return mine
    // Growing past the last narrow street: fade into Boom's own motion.
    const theirs = this.street.measure(g, d, radius, pitch, floor, dt, portrait)
    const w = smooth(handover[0], handover[1], d)
    mine.radius += (theirs.radius - mine.radius) * w
    mine.lift += (theirs.lift - mine.lift) * w
    return mine
  }

  /** The view passes its ceiling through here before it pins the lens
   * under a void deck, an arcade or a lintel. Remember it for the next
   * question, and hold the pin off while the crane is still coming down,
   * so that the lens glides under the slab. */
  ceiling(limit: number) {
    const fresh = limit < this.known - 1e-3
    this.known = limit
    if (!this.eased || limit > 1e6) return limit
    if (fresh || this.lift.value > this.held.lift + 0.02) return Math.max(limit, this.height + 0.42)
    return limit
  }
  private known = Infinity
  /** The view calls this with the lift it is about to use. Between the
   * piers of a five-foot way it holds the lens almost level, so every bay
   * does not bob the camera. Ease to that limit here instead of cutting. */
  rise(lift: number, fiveFootWay: boolean) {
    this.level = fiveFootWay
    return this.eased || !fiveFootWay ? lift : Math.min(lift, 0.085)
  }
  private level = false
  /** Height of the eased lens. */
  private height = 0

  /** Record one question: a place, a heading and Boom's answer there. */
  private note(i: number, g: Game, ratio: number, lift: number, roofed: boolean) {
    const { base, least } = this
    const o = i * 7,
      q = this.asked
    q[o] = g.x
    q[o + 1] = g.z
    q[o + 2] = Math.sin(g.yaw + this.shoulder)
    q[o + 3] = Math.cos(g.yaw + this.shoulder)
    // How far behind the fruit the outlines let the lens stand, as a share
    // of the full boom. At its shortest Boom reports the rest as lift.
    q[o + 4] = ratio <= least + 1e-4 && lift > 0 ? least * Math.cos(base + lift) : ratio * Math.cos(base)
    q[o + 5] = lift
    q[o + 6] = ratio
    this.under[i] = roofed
  }

  /** Cheapest single pose that the outlines and the models leave clear,
   * both here and where the fruit is about to be. */
  private solve() {
    const { base, least, asked: q, states, pose } = this
    let ratio = q[6],
      lift = q[5]
    if (states > 1) {
      ratio = Math.min(ratio, q[13])
      lift = Math.max(lift, q[12])
    }
    pose.ratio = ratio
    pose.lift = lift
    // Under a ceiling the view pins the lens below the slab and keeps its
    // own framing. A crane would only push the lens into the concrete.
    if (this.roofed) return
    const room = states > 1 ? Math.min(q[4], q[11]) : q[4]
    const ceiling = Math.max(lift, craneTop - base)
    const probing = this.field.count > 0
    if (probing) {
      // Changing boom length or elevation keeps all four rays in the
      // same strip of the street. Shortlist building faces once per pose.
      const side = 0.4 * this.d
      const edge = Math.min(0.14, 0.22 * this.d)
      const reach = Math.max(side, this.reach + 0.1 + 0.05 * this.d)
      const level = this.floor + 0.065 + this.d * 0.559
      const near = base + ceiling > Math.PI / 2 ? reach : 0
      for (let i = 0; i < states; i++) {
        const k = i * 7
        this.field.select(i * 3, q[k], q[k + 1], q[k + 2], q[k + 3], reach, side, edge, near, level)
      }
    }
    // Find the cheapest clear pose, giving up on each at its first blocked
    // ray. If none is clear, settle for the cheapest that still shows the
    // middle of the fruit, and failing that for Boom's own answer.
    let best = Infinity,
      spare = Infinity,
      spareRatio = ratio,
      spareLift = lift,
      longer = Infinity
    let aheadBlocked = false
    for (let n = 0; n < boomLengths.length; n++) {
      const last = n === boomLengths.length - 1
      const length = last ? Math.min(least, boomLengths[n]) : Math.max(least, boomLengths[n])
      if (length >= longer - 1e-6) continue
      longer = length
      // Changing length is what reads as a zoom. Stay on the length in
      // use unless another is clearly better.
      const swap = Math.abs(length - this.held.ratio) > 0.02 ? 0.3 : 0
      // The crane that brings a boom of this length inside the room.
      const first = Math.max(lift, Math.acos(clamp(room / length, 0, 1)) - base)
      if (first > ceiling + 1e-6 && !last) continue
      for (let rise = Math.min(first, ceiling), top = false; !top; rise += liftStep) {
        // Always try the top of the crane before giving up on a length.
        if (rise >= ceiling - 1e-6) {
          rise = ceiling
          top = true
        }
        // Looking straight down costs a little more than leaning over.
        const steep = Math.max(0, base + rise - 1.2)
        const cost = 4 * (1 - length) + rise + 3 * steep * steep + swap
        if (cost >= best) break
        if (!probing) {
          best = cost
          pose.ratio = length
          pose.lift = rise
          break
        }
        // A wall ahead often blocks a whole sweep of the crane. Once
        // this candidate cannot improve the fallback for the present,
        // try that wall first. Always cast fresh rays at the new angle.
        const aheadFirst = aheadBlocked && cost >= spare
        if (aheadFirst && this.hits(7, length, rise)) continue
        const now = this.hits(0, length, rise)
        if (!now && (states < 2 || aheadFirst || !this.hits(7, length, rise))) {
          best = cost
          pose.ratio = length
          pose.lift = rise
          break
        }
        aheadBlocked = !now
        if (now < 2 && cost < spare) {
          spare = cost
          spareRatio = length
          spareLift = rise
        }
      }
    }
    if (best < Infinity) return
    if (spare < Infinity) {
      pose.ratio = spareRatio
      pose.lift = spareLift
      return
    }
    // The middle is covered from everywhere, as when the fruit itself
    // stands in a fin. Stay put if the outlines allow it, so the camera
    // does not hunt while the fruit rolls clear.
    const { ratio: was, lift: stay } = this.held
    if (stay >= lift - 1e-6 && was * Math.cos(base + stay) <= room + 1e-6) {
      pose.ratio = was
      pose.lift = stay
    }
  }

  /** Rays from one lens pose to the middle, both shoulders and the crown,
   * stopping at the first that is blocked. */
  private hits(o: number, ratio: number, lift: number) {
    const { d, field, asked: q } = this
    const x = q[o],
      z = q[o + 1],
      sin = q[o + 2],
      cos = q[o + 3]
    const a = this.base + lift,
      boom = this.reach * ratio
    const back = boom * Math.cos(a),
      up = boom * Math.sin(a)
    const cy = this.floor + 0.065 + d * 0.559
    // Start a little behind the lens to keep its near plane out of a wall.
    const margin = 1 + (0.1 + 0.05 * d) / boom
    const lx = x - sin * back * margin,
      ly = cy + up * margin,
      lz = z + cos * back * margin
    const side = 0.4 * d,
      edge = Math.min(0.14, 0.22 * d)
    // 2: the middle is covered. 1: only an edge is. 0: all four are clear.
    const which = o === 0 ? 0 : 3
    if (field.blocked(lx, ly, lz, x, cy, z, which)) return 2
    if (field.blocked(lx + cos * edge, ly, lz + sin * edge, x + cos * side, cy, z + sin * side, which + 1)) return 1
    if (field.blocked(lx - cos * edge, ly, lz - sin * edge, x - cos * side, cy, z - sin * side, which + 2)) return 1
    return field.blocked(lx, ly, lz, x, cy + 0.4 * d, z, which) ? 1 : 0
  }
}

const turn = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))
