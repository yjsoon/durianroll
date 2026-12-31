import { support } from '../../contact'
import { stampTrip } from '../../day-trips'
import type { Game } from '../../game'
import { makeProp } from '../../items'
import { firstKueh } from '../../kueh'
import type { View } from '../../view'
import {
  bank,
  c,
  diagonal,
  fork,
  half,
  lanes,
  lip,
  origin,
  rise,
  s,
  toe,
  width,
  world,
  yaw,
  type Lane,
} from './course'
import { paint } from './paint'

export const start = { ...world(-4.1, 0), yaw, d: 0.6, hall: false }
export const intro = 'Roll over the kerb. Turn on the diamond, then land in a ring.'

export class Tricks {
  readonly instructions = `<p>Roll straight over the kerb. Keep forward held and steer right at gold for Jade, or left with boost for Coral. Land in a ring. Gold adds 250.</p>
    <p>Roll back past the start to retry. Each colour pays once. The Padang ramps are game props.</p>`
  readonly art = paint()
  readonly snacks = [-1.8, 1.65, 3, 8.4, 8.4].map((at, i) => {
    const p = i < 3 ? world(at, 0) : world(fork + at * diagonal, lanes[i - 3].side * at * diagonal)
    return makeProp('trick-lines/' + i, firstKueh + (i % 4), p.x, p.z, yaw)
  })
  readonly wins = new Set<Lane>()
  tone = (_hz: number) => {}
  status = 'Roll straight over the kerb'
  turnNow = false
  private armed = false
  private entryAngle?: number
  private lane?: Lane
  private flight?: { start: number; speed: number; height: number }
  private launched = false
  private resultAt = -10
  private retry = false

  private finish(g: Game, result: string) {
    this.turnNow = this.armed = this.launched = false
    this.lane = this.entryAngle = this.flight = undefined
    this.retry = true
    this.status = result
    this.resultAt = g.elapsed
  }

  private land(g: Game, lane: Lane, along: number, across: number) {
    const error = Math.hypot(along - lip - lane.reach, across)
    if (error > lane.radius) {
      this.tone(206)
      this.finish(
        g,
        Math.abs(across) > lane.radius
          ? 'Wide! Aim down the arrows'
          : along < lip + lane.reach
            ? 'Short! Boost up the ramp'
            : 'Long! Ease off boost',
      )
      return
    }
    const perfect = error <= 0.21
    const bonus = this.wins.has(lane) ? 0 : lane.prize + (perfect ? 250 : 0)
    if (!this.wins.size) stampTrip('trick-lines')
    this.wins.add(lane)
    g.points += bonus
    this.tone(perfect ? 1568 : 1175)
    this.art.celebrate(lane, g.elapsed)
    this.finish(g, lane.name + (perfect ? ' · Bullseye!' : ' · Landed!') + (bonus ? ` +${bonus}` : ''))
  }

  // Called AFTER all ordinary contacts. Never write position, velocity,
  // diameter or pickup state. Return only additional support for gravity.
  support(g: Game, oldX: number, oldZ: number, dt: number, other: number) {
    if (dt <= 0) return 0
    const x = g.x - origin.x,
      z = g.z - origin.z
    const f = x * c + z * s,
      r = z * c - x * s
    if (g.d > 2 || f < -8 || f > 18 || Math.abs(r) > 14 || g.carriage || g.underBlock || g.underLink) {
      if (this.armed) this.finish(g, 'Line broken')
      return 0
    }
    const df = (g.x - oldX) * c + (g.z - oldZ) * s
    const dr = (g.z - oldZ) * c - (g.x - oldX) * s
    const speed = Math.hypot(df, dr) / dt
    const radius = g.d * 0.49
    const power = g.traction.momentum
    if (this.armed && (power < 0.12 || g.lastHit === g.elapsed || other > 0.01 || df < 0))
      this.finish(g, 'Line broken · Keep rolling')
    if (this.retry && f < -1.7) {
      this.retry = false
      this.status = 'Face the kerb · Roll straight'
    }
    // The existing 187 mm survey strip tops out at 95 mm above map
    // zero. The ordinary support plane already supplies the first 39 mm.
    let floor = support(Math.abs(f) - 0.0935, radius, 0.056)
    if (f >= 0.0935 && f - df < 0.0935 && !this.retry) {
      if (Math.abs(r) > 1.2) this.finish(g, 'Missed kerb · Cross the stripes')
      else if (power >= 0.25 && df > dt * 1.18 && g.roof >= 0.055 && !other) {
        this.armed = true
        this.flight = { start: g.elapsed, height: 0.056, speed: Math.min(0.89, (0.38 * df) / dt) }
        this.status = 'Kerb pop · Turn at gold'
        this.tone(523)
      } else this.finish(g, 'Too slow · Take a run-up')
    }

    const height = bank(f, r)
    floor = Math.max(floor, height)
    if (this.armed && !this.lane) {
      if (height > 0 && speed > 1 && df > 0) {
        // The shell hides the centre just before the apex. Lead the turn
        // by a reaction beat plus the normal steering response time.
        if (!this.turnNow && f + speed * 0.4 >= fork) {
          this.turnNow = true
          this.status = 'Turn now!'
          this.tone(587)
        }
        const angle = Math.atan2(dr, df)
        this.entryAngle ??= angle
        const bend = angle - this.entryAngle
        if (Math.abs(bend) > 0.46 && Math.abs(angle) < 1.1 && bend * r > 0 && power > 0.35) {
          this.lane = lanes[bend > 0 ? 0 : 1]
          this.turnNow = false
          this.status = this.lane.name + ' bank · ' + (bend > 0 ? 'Hold diagonal' : 'Boost now!')
          this.tone(659)
        }
      }
      if (f > fork + half || Math.abs(r) > half) this.finish(g, 'Missed turn · Bank on the diamond')
    }

    // Project both the previous and current centre onto the chosen lip.
    // Only a run UP the slope launches; side entry and reverse stay solid.
    const lane = lanes[r > 0 ? 0 : 1]
    const a = (f - fork + lane.side * r) * diagonal
    const b = (f - fork - lane.side * r) * diagonal
    const da = (df + lane.side * dr) * diagonal
    const db = (df - lane.side * dr) * diagonal
    if (a > toe - radius && Math.abs(b) < width + radius) {
      const grade = rise / (lip - toe)
      const contact = Math.min(lip, a + (radius * grade) / Math.hypot(1, grade))
      const distance = Math.hypot(a - contact, Math.max(0, Math.abs(b) - width))
      floor = Math.max(floor, support(distance, radius, Math.max(0, contact - toe) * grade))
      if (
        this.lane === lane &&
        !this.launched &&
        a >= lip &&
        a - da < lip &&
        Math.abs(b) < width &&
        da > 1.25 * dt &&
        g.roof >= rise - 0.01
      ) {
        this.launched = true
        this.flight = { start: g.elapsed, height: rise, speed: Math.min(1.45, (0.52 * da) / dt) }
        this.status = 'Air · Aim for gold'
        this.tone(880)
      }
    }
    if (this.lane && !this.launched && (a > lip || lane !== this.lane)) this.finish(g, 'Missed ramp')
    if (this.flight) {
      const age = g.elapsed - this.flight.start
      const air = this.flight.height + age * (this.flight.speed - 4.9 * age)
      floor = Math.max(floor, air)
      // The game's normal descent limiter may hold us up longer than
      // the arc. Judge the first actual ground sample, never a flyover.
      if (air <= 0 && g.roof === 0) {
        this.flight = undefined
        if (this.launched && this.lane) this.land(g, this.lane, a - da, b - db)
      }
    }
    return floor
  }

  panel(g: Game, board: HTMLElement, target: HTMLElement) {
    board.classList.add('fixture')
    board.classList.toggle('won', this.turnNow || (!!this.wins.size && !this.armed))
    board.textContent = g.d > 2 ? 'Outgrown · Pause to retry' : this.status
    target.hidden = g.d > 2
    if (this.retry) {
      const dx = start.x - g.x,
        dz = start.z - g.z
      target.innerHTML =
        `<i style="transform:rotate(${Math.atan2(dx, -dz) - g.yaw}rad)">▲</i>` +
        (this.wins.size === 2 ? 'Both lines ✓' : this.wins.size ? 'Stamp ✓ · Return' : 'Back to start') +
        ' · ' +
        Math.round(Math.hypot(dx, dz)) +
        ' m'
      if (g.elapsed - this.resultAt > 5 && this.wins.size)
        board.textContent = `Trick lines · ${this.wins.size}/2`
    } else
      target.textContent = this.lane
        ? 'Stay on the arrows'
        : this.armed
          ? '↖ Boost left · Roll right ↗'
          : 'Aim for the stripes'
  }
}

export function enter(g: Game, view: View) {
  view.tilt = 0.14
  const line = (g.tricks = new Tricks())
  g.stock.push(...line.snacks)
  view.map.dirty = true
  view.scene.add(line.art.track)
  return line
}

export function leave(g: Game, view: View) {
  const line = g.tricks
  if (!line) return
  line.art.dispose()
  g.stock.splice(g.stock.indexOf(line.snacks[0]), line.snacks.length)
  g.tricks = undefined
  view.map.dirty = true
}
