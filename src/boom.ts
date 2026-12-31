import { flyerPlan, flyerWalls, flyerCeiling, flyerRoofs, flyerCourt, flyerLintel } from './flyer-plan'
import { outsideGate } from './market'
import { nearPart } from './passages'
import { deckLimit } from './void-deck'
import { ionLevels } from './orchard'
import { malls } from './malls'
import { cbd, cbdBase, cbdTower, cbdWings } from './cbd'
import { type Pt, polygonCuts, inPoly, clamp, smooth } from './geo'
import type { Game } from './game'
import type { CameraCells } from './swarm/corner-sight/cells'
import { walkUpStairs } from './frontage'

// Looking up from the street, keep a small positive elevation on
// the camera orbit (the lens sits 0.177 rad above its aim).
export const streetPitch = -0.15
const shoulders = [0, -0.31, 0.31]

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
    for (const offset of shoulders) {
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
  // Keep an approaching bus on the same side of the camera as it is
  // of the fruit. A slight shoulder movement prevents a grazing lens
  // entering the vehicle and seeing the wrong side of its windows.
  // The input heading and all physical contact stay in world space.
  shoulder = 0
  private sidestep(g: Game, floor: number, dt: number, cells?: CameraCells) {
    const { x, z, yaw } = g
    let target = 0
    const arm = this.span
    if (!g.steady && this.d < 4 && arm > 1.1) {
      const u = Math.cos(yaw),
        v = Math.sin(yaw)
      const eyeX = x - v * arm,
        eyeZ = z + u * arm
      const y = floor + this.d * 0.559 + arm * Math.tan(this.pitch)
      for (const it of cells ? cells.passing(g.actors) : g.actors) {
        if (
          it.k !== 19 ||
          it.motion?.highway ||
          Math.abs(eyeX - it.x) > 12 ||
          Math.abs(eyeZ - it.z) > 12 ||
          g.taken.has(it.id) ||
          it.motion!.fade < 0.4
        )
          continue
        const c = Math.cos(it.yaw),
          s = Math.sin(it.yaw)
        const fruit = s * (x - it.x) + c * (z - it.z)
        const side = Math.sign(fruit)
        const eye = side * (s * (eyeX - it.x) + c * (eyeZ - it.z))
        if (Math.abs(fruit) < 1.45 || eye < 0.36 || eye >= 1.92) continue
        const along = c * (eyeX - it.x) - s * (eyeZ - it.z)
        const overlap = smooth(-11.8, -7.1, along) * smooth(8.2, 6, along)
        const tangent = side * (s * u + c * v)
        if (Math.abs(tangent) < 0.47 || !overlap) continue
        const margin = (1.92 - eye) / (tangent * arm)
        const shift =
          -clamp(margin, -0.155, 0.155) * overlap * smooth(0.36, 0.85, eye) * smooth(4.65, 4.3, y)
        if (Math.abs(shift) > Math.abs(target)) target = shift
      }
    }
    const rate = Math.abs(target) > Math.abs(this.shoulder) ? 12 : 5
    this.shoulder = dt ? this.shoulder + (target - this.shoulder) * (1 - Math.exp(-dt * rate)) : target
    if (Math.abs(this.shoulder) < 0.00005) this.shoulder = 0
    return yaw + this.shoulder
  }
  reset() {
    this.shoulder = 0
    this.ratio = 1
  }
  measure(
    g: Game,
    d: number,
    radius: number,
    pitch: number,
    floor: number,
    dt: number,
    portrait: number,
    shoulderDt = dt,
    cells?: CameraCells,
  ) {
    this.goal = 1
    this.lift = 0
    this.clearance = Infinity
    if (!g.sea && !g.indoors && d < 92) {
      const { x, z } = g
      this.pitch = clamp(pitch, streetPitch, 1.285) + 0.177 + portrait * 0.084
      this.min = Math.min(1, ((2.28 - 0.31 * portrait) * d) / radius)
      this.span = radius * Math.cos(this.pitch)
      this.d = d
      const yaw = this.sidestep(g, floor, shoulderDt, cells)
      this.dx = Math.cos(yaw)
      this.dz = Math.sin(yaw)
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
      const building = (i: number) => {
        if (g.taken.buildings[i]) return
        const row = g.sky[i],
          height = row[4]
        if (
          height < this.y ||
          Math.abs(x - row[0]) > reach + row[2] * 0.5 + 2 ||
          Math.abs(z - row[1]) > reach + row[3] * 0.5 + 2
        )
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
            const pad = 0.31 * d
            if (!cells || cells.touches(footprint, x, z, this.end, pad))
              this.test(footprint, mall?.podium ?? height)
            const stairs = walkUpStairs.get(footprint)
            if (stairs)
              for (const loop of stairs)
                if (!cells || cells.touches(loop, x, z, this.end, pad)) this.test(loop, height)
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
      }
      if (cells) cells.visit(g, x, z, reach, building)
      else g.nearby(x, z, reach + 185, building)
      for (const t of cells ? cells.landmarks : g.special)
        if (
          t.points &&
          Math.abs(t.x - x) < reach + t.r &&
          Math.abs(t.z - z) < reach + t.r &&
          !g.taken.has(t.id)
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
    } else this.shoulder = 0
    // Move in quickly and give the road time to open up after a corner.
    this.ratio =
      dt && !g.sea && !g.indoors
        ? this.ratio + (this.goal - this.ratio) * (1 - Math.exp(-dt * (this.goal < this.ratio ? 25 : 4.2)))
        : this.goal
    return { radius: radius * this.ratio, lift: this.lift }
  }
}
