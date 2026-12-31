import { flyerPlan, flyerWalls, flyerCeiling, flyerRoofs, flyerCourt, flyerLintel } from './flyer-plan'
import { outsideGate } from './market'
import { nearPart } from './passages'
import { deckLimit } from './void-deck'
import { ionLevels } from './orchard'
import { malls } from './malls'
import { cbd, cbdBase, cbdTower, cbdWings } from './cbd'
import { type Pt, polygonCuts, inPoly, clamp } from './geo'
import type { Game } from './game'

// Looking up from the street, keep a small positive elevation on
// the camera orbit (the lens sits 0.177 rad above its aim).
export const streetPitch = -0.15

/** Cast a centre ray and two shoulder rays for a third-person camera.
 * Keep looking towards the road, even when the player backs up to a
 * skyscraper. A low obstruction can clear the lens by lifting the boom.
 * A tall wall calls for a shorter boom. Guard the minimum distance so
 * a rapid turn cannot pull the viewer into the rolling cargo. */
export class Boom {
  clearance = Infinity
  private cuts: number[] = []
  private goal = 0
  private lift = 0
  private ratio = 1
  private origin: Pt = [0, 0]
  private end: Pt = [0, 0]
  private span = 0
  private d = 0
  private min = 0
  private y = 0
  private pitch = 0
  private dx = 0
  private dz = 0
  private test(points: Pt[], height: number) {
    const above = height - this.y
    if (above < 0 || inPoly(this.origin[0], this.origin[1], points)) return
    const { cuts, end, origin, span, d, dx, dz } = this
    const x = origin[0],
      z = origin[1]
    for (const offset of [0, -0.31, 0.31]) {
      origin[0] = x + offset * d * dx
      origin[1] = z + offset * d * dz
      cuts.length = 0
      polygonCuts(origin, end, points, cuts)
      for (const q of cuts) {
        const range = Math.max(0.001, q * span)
        const wanted = Math.atan2(above + Math.min(0.6, d * 0.11), range) - this.pitch + 0.035
        if (wanted <= 0) continue
        if (wanted < 0.51) {
          this.lift = Math.max(this.lift, wanted)
          continue
        }
        // Leave a narrow gap between the lens and a planter or column.
        const avail = Math.max(0.02, range - 0.14 * d - Math.min(0.74, d * 0.28))
        const free = avail / span
        this.goal = Math.min(this.goal, Math.max(this.min, free))
        if (free < this.min) {
          const over = Math.acos(clamp(avail / (this.min * span), 0, 1)) - this.pitch
          this.lift = Math.max(this.lift, Math.min(0.71, over))
        }
      }
    }
    origin[0] = x
    origin[1] = z
  }
  reset() {
    this.ratio = 1
  }
  measure(g: Game, d: number, radius: number, pitch: number, floor: number, dt: number, portrait: number) {
    this.goal = 1
    this.lift = 0
    this.clearance = Infinity
    if (!g.sea && !g.indoors && d < 92) {
      const { x, z, yaw } = g
      this.dx = Math.cos(yaw)
      this.dz = Math.sin(yaw)
      this.pitch = clamp(pitch, streetPitch, 1.285) + 0.177 + portrait * 0.084
      this.min = Math.min(1, ((2.28 - 0.31 * portrait) * d) / radius)
      this.span = radius * Math.cos(this.pitch)
      this.d = d
      this.origin[0] = x
      this.origin[1] = z
      this.end[0] = x - this.dz * this.span
      this.end[1] = z + this.dx * this.span
      this.y = floor + 0.065 + d * 0.26
      const reach = this.span + d * 0.37
      // Stay below the soffit until the whole camera arm leaves the
      // terminal. The circular garden and open arcade share one outline.
      if (
        this.y < 21 &&
        Math.abs(x - flyerPlan.x) < radius + 83 &&
        Math.abs(z - flyerPlan.z) < radius + 54 &&
        !g.taken.has('LSingapore Flyer')
      ) {
        const through = g.d + g.roof <= flyerPlan.entry.height
        // A growing player can clear the north threshold before the lens.
        const emerging = g.d < 7.2 && g.roof < 0.1 && z < flyerPlan.z + 23
        if (through || emerging) {
          this.clearance = flyerCeiling(x, z, x - this.dz * radius, z + this.dx * radius, d)
          this.test(flyerWalls, 21)
        } else if (inPoly(x, z, flyerCourt)) {
          this.test(flyerWalls, 21)
          this.test(flyerLintel, 21)
        } else {
          // Keep the descending camera clear of each terrace in turn.
          for (const { h, loop } of flyerRoofs) this.test(loop, h)
        }
      }
      g.nearby(x, z, reach + 185, (i) => {
        if (g.taken.buildings[i]) return
        const [u, v, w, b, height] = g.sky[i]
        if (height < this.y || Math.abs(x - u) > reach + w * 0.5 + 2 || Math.abs(z - v) > reach + b * 0.5 + 2)
          return
        const site = cbd.get(i)
        const plan = g.opening(i)
        const under = plan && g.d + g.roof <= plan.limit + 1e-7
        if (site && !under) {
          this.test(cbdTower(i)!, height)
          if (site.podiumHeight) this.test(cbdBase(i)!, site.podiumHeight)
          for (const wing of cbdWings(i) ?? []) this.test(wing.points, wing.height)
        } else {
          const mall = malls.get(i)
          const footprint = cbdBase(i) ?? mall?.points ?? g.footprints.get(i)
          if (!footprint || (g.d <= deckLimit && g.deck(i))) return
          if (!under) {
            this.test(footprint, mall?.podium ?? height)
            if (mall) for (const part of mall.sections) this.test(part.points, part.height)
            return
          }
          // A low lintel above an empty driveway should lower the eye
          // without shortening the whole boom. Piers still need a sweep.
          if (this.clearance > plan.clearance) {
            this.cuts.length = 0
            polygonCuts(this.origin, this.end, footprint, this.cuts)
            if (this.cuts.length || inPoly(x, z, footprint)) this.clearance = plan.clearance
          }
          for (const part of plan.parts) if (nearPart(part, x, z, reach)) this.test(part.wall, plan.clearance)
        }
      })
      for (const t of g.special)
        if (
          t.points &&
          !g.taken.has(t.id) &&
          Math.abs(t.x - x) < reach + t.r &&
          Math.abs(t.z - z) < reach + t.r
        ) {
          if (t.id === 'market' && outsideGate(g.x, g.z, g.yaw, d)) continue
          if (t.id === 'LION Orchard') {
            for (const level of ionLevels) {
              if (this.y < level.low && this.y + this.span * Math.tan(this.pitch) < level.low) {
                if (inPoly(x, z, level.points)) this.clearance = Math.min(this.clearance, level.low)
                continue
              }
              this.test(level.points, level.high)
            }
          } else this.test(t.points, t.height ?? 11)
        }
    }
    // Move in quickly and give the road time to open up after a corner.
    this.ratio =
      dt && !g.sea && !g.indoors
        ? this.ratio + (this.goal - this.ratio) * (1 - Math.exp(-dt * (this.goal < this.ratio ? 25 : 4.2)))
        : this.goal
    return { radius: radius * this.ratio, lift: this.lift }
  }
}
