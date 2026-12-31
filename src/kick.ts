import { polygon, box } from './contact'
import { clamp } from './geo'
import type { Game } from './game'
import type { Item } from './items'

export const isMatchBall = (k: number) => k === 78 || k === 82
const gravity = 9.81

// Coordinates on the play surface, with lift measured from the bottom of
// each ball. Substeps let even a boosted, low-frame-rate strike meet a rim.
export class Volley {
  readonly x: number
  readonly z: number
  readonly r: number
  readonly basket: boolean
  private readonly walls: Item[]
  readonly target?: Item
  vx = 0
  vy = 0
  vz = 0
  time = 0
  rotation = 0
  spin = 0
  heading = 0
  scored = false
  private banked = false
  private returning = false
  private returnAt = 0
  private floor = 0
  private lastY = 0
  private fromPost = 0
  private lastBounce = -1
  private passed = false
  readonly self: boolean

  constructor(
    readonly item: Item,
    g: Game,
    dx: number,
    dz: number,
    speed: number,
  ) {
    this.x = item.x
    this.z = item.z
    this.walls = g.courtWalls(item.x, item.z)
    this.r = item.s * 0.5
    this.basket = item.k === 78
    this.self = g.afterSchool?.item?.id === item.id
    const pace = clamp(speed / (g.fast ? 1.85 : 1.3875), 0, 1.8)
    const maxRange = this.basket ? 9.6 : 17
    let gap = Infinity,
      offset = 0,
      delta = 0
    // Choose a frame only in front of the shot and on its playing side.
    // A straight run aims for the middle. Glancing contacts stay glancing.
    const height = this.basket ? 3.05 : 1.09
    let aimX = 0,
      aimZ = 0
    if (pace > 0.39)
      for (const t of g.play.frames) {
        if (t.k !== (this.basket ? 75 : 84) || g.taken.has(t.id)) continue
        const sin = Math.sin(t.yaw),
          cos = Math.cos(t.yaw)
        const limit = this.basket ? 0.56 : 0.65
        const x = t.x + sin * limit - this.x,
          z = t.z + cos * limit - this.z
        if (x * sin + z * cos > -0.83) continue
        const d = x * dx + z * dz
        if (d < 1.15 || d > maxRange * clamp(0.38 + pace * 0.69, 0.54, 1.8) || d > gap) continue
        const cross = z * dx - x * dz
        if (Math.abs(cross) > (this.basket ? 1.22 : 3.85) + 0.18 * d) continue
        this.target = t
        offset = cross
        delta = Math.hypot(x, z)
        aimX = x
        aimZ = z
        gap = d
      }
    if (this.target) {
      // Aim assistance has a sweet spot. Once past its edge, angular
      // error carries through to the backboard or a real wide shot.
      const margin = this.basket ? 0.285 + 0.102 * gap : 0.245 + 0.045 * gap
      const miss = Math.sign(offset) * Math.max(0, Math.abs(offset) - margin)
      const x = aimX + dz * miss,
        z = aimZ - dx * miss
      // Flight time picks a descending entry at the hoop, while a
      // harder football strike spends less time in the air.
      const time = this.basket
        ? Math.sqrt((2 * (height - this.r + delta * (0.84 - 0.079 * pace))) / gravity)
        : clamp(delta / (9.65 + pace * 3.54), 0.49, 1.56)
      this.vx = x / time
      this.vz = z / time
      this.vy = (height - this.r) / time + 0.5 * gravity * time
      this.fromPost = this.toFrame()
    } else {
      const v = (this.basket ? 2.25 : 3.84) * pace
      this.vx = dx * v
      this.vz = dz * v
      this.vy = Math.max(0.75, pace * (this.basket ? 3.54 : 1.97))
    }
    this.spin = (this.basket ? -1 : 1) * Math.min(17, Math.hypot(this.vx, this.vz) / this.r)
    this.heading = Math.atan2(this.vx, this.vz)
  }
  private checkWalls(g: Game) {
    const t = this.item
    for (const wall of this.walls) {
      if (
        g.taken.has(wall.id) ||
        wall.height! < (t.lift ?? 0) ||
        Math.abs(t.x - wall.x) > wall.r + this.r ||
        Math.abs(t.z - wall.z) > wall.r + this.r
      )
        continue
      const sky = g.sky[wall.idx!]
      const hit = wall.points
        ? polygon(t.x, t.z, wall.points, wall.s)
        : box(t.x, t.z, wall.x, wall.z, wall.yaw, sky[5] || sky[2], sky[6] || sky[3], wall.s)
      const dot = this.vx * hit.nx + this.vz * hit.nz
      if (hit.distance >= this.r || dot >= 0) continue
      t.x += hit.nx * (this.r - hit.distance)
      t.z += hit.nz * (this.r - hit.distance)
      this.vx -= hit.nx * dot * 1.56
      this.vz -= hit.nz * dot * 1.56
      this.heading = Math.atan2(this.vx, this.vz)
      this.passed = true
      if (dot < -1.6) g.play.sound('bounce')
    }
  }
  private toFrame() {
    const t = this.target!
    const s = Math.sin(t.yaw),
      c = Math.cos(t.yaw)
    return (this.item.x - t.x) * s + (this.item.z - t.z) * c
  }
  private crossFrame(g: Game, y: number) {
    const t = this.target!
    if (g.taken.has(t.id)) return
    const item = this.item
    const s = Math.sin(t.yaw),
      c = Math.cos(t.yaw)
    const w = (item.x - t.x) * c - (item.z - t.z) * s
    const f = this.toFrame()
    const net = this.basket ? 0.56 : 0.65
    const rimGap = Math.hypot(w, f - net)
    if (this.basket) {
      if (this.lastY >= 3.05 && y < 3.05 && this.vy < 0) {
        if (rimGap < 0.112) {
          this.score(g)
          this.vx *= 0.084
          this.vz *= 0.084
          this.vy *= 0.48
        } else if (rimGap < 0.36) {
          const contact = rimGap - 0.225
          // w and f are local to the post. Return the impulse in world space.
          this.vx += ((w * c + (f - net) * s) / rimGap) * contact * 12
          this.vz += (((f - net) * c - w * s) / rimGap) * contact * 12
          this.vy = Math.max(1.87, -this.vy * 0.33)
          this.passed = true
          g.play.sound('rim')
        }
      }
      if (
        this.fromPost > 0.24 + this.r &&
        f <= 0.24 + this.r &&
        Math.abs(w) < 0.96 &&
        y >= 2.76 &&
        y <= 4.02 &&
        !this.banked
      ) {
        const inward = this.vx * s + this.vz * c
        this.vx -= 1.51 * s * inward
        this.vz -= 1.51 * c * inward
        this.banked = true
        g.play.sound('rim')
      }
    } else if (this.fromPost > net && f <= net) {
      if (Math.abs(w) < 3.53 - this.r && y < 2.37 - this.r) {
        this.score(g)
        this.vx *= 0.26
        this.vz *= 0.26
        this.vy *= 0.44
      } else if (
        (Math.abs(Math.abs(w) - 3.595) < 0.172 && y < 2.56) ||
        (Math.abs(w) < 3.661 && Math.abs(y - 2.43) < 0.173)
      ) {
        const inward = this.vx * s + this.vz * c
        this.vx -= s * inward * 1.66
        this.vz -= c * inward * 1.66
        g.play.sound('rim')
      }
      this.passed = true
    }
    this.fromPost = f
  }
  private score(g: Game) {
    this.scored = true
    // Briefly hold in the net and knock back out. A goal can never
    // count as an early pickup or make the game clock jump forward.
    this.returnAt = this.time + (this.basket ? 0.265 : 0.148)
    g.play.success(this, g)
  }
  private backspin() {
    this.returning = true
    this.spin = 0
    const x = this.x - this.item.x,
      z = this.z - this.item.z
    const reach = Math.hypot(x, z)
    const t = clamp(0.41 + reach / 14, 0.46, 1.58)
    this.vx = x / t
    this.vz = z / t
    this.vy = gravity * 0.5 * t - (this.item.lift ?? 0) / t
    this.heading = Math.atan2(this.vx, this.vz)
    this.spin = (0.74 * reach) / t / this.r
    this.returnAt = this.time + t
  }
  advance(g: Game, dt: number) {
    const item = this.item
    const n = Math.ceil(dt * 150)
    for (let i = 0; i < n; i++) {
      const h = dt / n
      this.time += h
      this.lastY = this.r + (item.lift || 0)
      item.x += this.vx * h
      item.z += this.vz * h
      item.lift = (item.lift || 0) + this.vy * h - gravity * h * h * 0.5
      this.vy -= gravity * h
      this.rotation += this.spin * h
      if (this.walls.length && !this.returning) this.checkWalls(g)
      if (this.returning && this.time >= this.returnAt) return true
      if (!this.scored && !this.returning && !this.passed && this.target)
        this.crossFrame(g, item.lift + this.r)
      if (item.lift <= 0 && !this.returning) {
        item.lift = 0
        this.vy = -this.vy * (this.basket ? 0.49 : 0.38)
        this.floor = 1
        if (this.vy < 0.86) this.vy = 0
        if (this.vy > 0.8 && this.time - this.lastBounce > 0.21) {
          g.play.sound('bounce')
          this.lastBounce = this.time
        }
        const drag = this.vy ? 0.68 : Math.exp(-h * 3.5)
        this.vx *= drag
        this.vz *= drag
        this.spin = Math.hypot(this.vx, this.vz) / this.r
        this.heading = Math.atan2(this.vx, this.vz)
      }
      const dist = Math.hypot(item.x - this.x, item.z - this.z)
      if (!this.returning) {
        if (this.scored && this.time > this.returnAt) this.backspin()
        else if (
          !this.scored &&
          (this.self || g.play.returnMisses) &&
          (this.time > 2.2 || (!this.target && dist > 16) || this.passed)
        ) {
          this.backspin()
          if (!g.afterSchool?.scored) g.message('Close! Line up behind the ball.')
        } else if (
          !this.scored &&
          !this.self &&
          !g.play.returnMisses &&
          ((this.time > 2.65 && !item.lift) ||
            (dist > (this.basket ? 18 : 29) && !item.lift) ||
            (this.floor && Math.hypot(this.vx, this.vz) < 0.2))
        )
          return true
      }
    }
    return false
  }
  stop(reset: boolean) {
    if (reset || this.returning || this.self) {
      this.item.x = this.x
      this.item.z = this.z
    }
    this.item.lift = 0
  }
}

export type Whistle = 'kick' | 'rim' | 'bounce' | 'goal'
export class Play {
  returnMisses = false
  readonly balls: Item[] = []
  readonly frames: Item[] = []
  readonly moving = new Map<string, Volley>()
  readonly wins = new Set<string>()
  private coolDown = new Map<string, number>()
  last?: Volley
  goal?: Item
  kicked = -10
  scored = -10
  revision = 0
  sound = (_cue: Whistle) => {}

  refresh(items: Item[]) {
    this.balls.length = this.frames.length = 0
    for (const t of items) {
      if (isMatchBall(t.k)) this.balls.push(t)
      else if (t.k === 75 || t.k === 84) this.frames.push(t)
    }
  }
  clear() {
    this.kicked = this.scored = -10
    this.last = this.goal = undefined
    this.coolDown.clear()
    for (const shot of this.moving.values()) shot.stop(true)
    this.moving.clear()
  }
  kick(t: Item, g: Game, dist: number) {
    const now = g.elapsed
    if (this.moving.has(t.id) || (this.coolDown.get(t.id) ?? -1) > now) return
    this.coolDown.delete(t.id)
    const r = g.d * 0.5,
      b = t.s * 0.5
    // The durian grazes low balls with its bottom half. Use the horizontal
    // chord between their centres, so riding overhead cannot shoot a ball.
    const height = r + g.roof - b
    if (dist * dist + height * height > (r + b + 0.044) ** 2) return
    const speed = Math.hypot(g.vx, g.vz)
    if (speed < 0.042) return
    const sx = g.vx / speed,
      sz = g.vz / speed
    const nx = dist < 0.01 ? sx : (t.x - g.x) / dist,
      nz = dist < 0.01 ? sz : (t.z - g.z) / dist
    const direct = sx * nx + sz * nz
    if (direct < 0.043) return
    // A small off-centre strike still follows the run-up. The outside
    // of a spiky husk makes a useful sideways pass.
    const bevel = clamp(1 - 0.81 * direct, 0.18, 0.86)
    const dx = sx + (nx - sx) * bevel,
      dz = sz + (nz - sz) * bevel
    const unit = Math.hypot(dx, dz)
    const shot = (this.last = new Volley(t, g, dx / unit, dz / unit, speed * direct))
    this.moving.set(t.id, shot)
    this.sound('kick')
    this.kicked = now
    g.vx -= nx * speed * direct * 0.28
    g.vz -= nz * speed * direct * 0.28
  }
  step(g: Game, dt: number) {
    if (!this.moving.size) return
    for (const [id, shot] of this.moving) {
      if (g.taken.has(id)) {
        this.moving.delete(id)
        continue
      }
      if (shot.advance(g, dt)) {
        shot.stop(false)
        this.coolDown.set(id, g.elapsed + 0.25)
        this.moving.delete(id)
      }
    }
  }
  success(shot: Volley, g: Game) {
    this.goal = shot.target
    this.scored = g.elapsed
    this.sound('goal')
    const first = !this.wins.has(shot.item.id)
    if (first) {
      this.wins.add(shot.item.id)
      g.points += 500
    }
    if (shot.self && first) {
      g.afterSchool?.award(g, shot.item)
      this.revision++
    } else g.message((shot.basket ? 'Swish!' : 'Goal lah!') + (first ? ' +500' : ''))
  }
}
