import { Game } from '../../game'
import { box } from '../../contact'
import { smooth } from '../../geo'
import { makeProp } from '../../items'

export const ring = 76, mouth = 5, lapRadius = 70, tau = 2 * Math.PI
export const lines = [42, 20, -2]
export const colours = [0xf44354, 0xffb31f, 0x0cbaba]
const names = ['red', 'gold', 'jade']
const windowSeconds = 6.8
export const shade = (x: number, z: number) =>
  smooth(71, 80, z) * smooth(94, 87, z) * smooth(6, 4, Math.abs(x))

export class Stadium {
  readonly game = new Game()
  readonly ball = makeProp('kallang-wave/ball', 82, 0, -42.15, 0)
  readonly goal = makeProp('kallang-wave/goal', 84, 0, -53.15, 0)
  readonly snacks = [3, 4, 5, 3].map((kind, i) => makeProp('kallang-wave/snack/' + i, kind, 0, 89 - i * 6))
  readonly starts = [-100, -100, -100]
  hits = 0
  failed = -100
  scored = false
  caught = false
  lap = 0
  paused = false
  tone = (_hz: number) => {}
  private reason = ''

  constructor() {
    const g = this.game
    Object.assign(g, { x: 0, z: 92, yaw: 0, quick: true, outing: true, onDeck: false, footbridges: [] })
    g.items = [this.goal, ...this.snacks]
    g.play.returnMisses = true
    g.play.sound = cue => this.tone({ kick: 155, rim: 240, goal: 1047, bounce: 98 }[cue])
  }

  get lit() { return this.hits === 3 }
  get complete() { return this.caught && Math.abs(this.lap) >= tau }
  get remaining() { return this.starts[this.hits - 1] + windowSeconds - this.game.elapsed }

  // Each tempo buys one third of the bowl. Hold the last bank for the
  // next hit, or let it fold down over one second if the run broke.
  light(section: number, phase: number) {
    if (this.starts[section] < 0) return 0
    const age = this.game.elapsed - this.starts[section]
    const fade = this.hits ? 1 : smooth(1, 0, this.game.elapsed - this.failed)
    if (this.game.steady) return section < this.hits ? 1 : 0
    const travel = age - phase * 5
    return fade * smooth(-0.3, 0, travel) * (0.32 + 0.68 * smooth(1.7, 0.3, travel))
  }

  private miss(reason: string) {
    if (!this.hits) this.starts.fill(-100)
    this.failed = this.game.elapsed
    this.reason = reason
    this.hits = 0
    this.tone(196)
  }

  private wave(oldZ: number, dt: number) {
    const g = this.game
    if (this.hits && this.remaining <= 0) this.miss('Too late')
    const line = lines[this.hits]
    if (oldZ <= line || g.z > line) return
    if (Math.abs(g.x) > 5) return this.miss('Wide')
    if ((oldZ - g.z) / dt < 3.05) return this.miss('Too slow')
    if (!this.hits) this.starts.fill(-100)
    this.starts[this.hits] = g.elapsed
    this.tone([523, 659, 784][this.hits++])
    if (this.lit) g.items = [...g.items, this.ball]
  }

  private walls() {
    const g = this.game, radius = g.d * 0.68
    const push = (distance: number, nx: number, nz: number) => {
      if (distance >= radius) return
      g.x += nx * (radius - distance)
      g.z += nz * (radius - distance)
      const speed = Math.min(0, g.vx * nx + g.vz * nz)
      g.vx -= speed * nx
      g.vz -= speed * nz
      if (speed < -1) g.traction.impact(-speed / g.d)
    }
    // Tunnel runs from the circular wall to the station apron. Keep
    // cargo clear of the rounded jambs even on an oblique approach.
    const r = Math.hypot(g.x, g.z)
    if (g.z < 0 || Math.abs(g.x) >= mouth || g.d > 4.8) {
      if (r > ring - radius) push(ring - r, -g.x / r, -g.z / r)
    } else {
      for (const side of [-1, 1]) {
        const hit = box(g.x, g.z, side * (mouth + 3), 86, 0, 6, 20.4, 7)
        push(hit.distance, hit.nx, hit.nz)
      }
      push(96 - g.z, 0, -1)
    }
  }

  step(dt: number, side = 0, forward = 0, boost = false) {
    if (this.paused || dt <= 0) return
    const g = this.game, n = Math.ceil(dt * 90), h = dt / n
    for (let i = 0; i < n; i++) {
      const x = g.x, z = g.z
      g.step(h, side, forward, boost)
      this.walls()
      if (!this.lit) this.wave(z, h)
      if (!this.scored && g.play.wins.has(this.ball.id)) {
        this.scored = true
        // A scoring bonus grows through the normal bank, never an early catch.
        g.bank += 0.48
      }
      if (!this.caught && g.taken.has(this.ball.id)) {
        this.caught = true
        g.bank += 3
        this.tone(880)
      }
      // Signed winding, not distance. A U-turn unwinds progress and a
      // shortcut across the grass cannot join two unrelated half laps.
      const r = Math.hypot(g.x, g.z)
      if (r >= 63 && r <= ring && Math.hypot(x, z) >= 63) {
        const angle = Math.atan2(g.x * z - g.z * x, x * g.x + z * g.z)
        g.yaw -= angle
        // Bank with the lane: carry tangential momentum around the bend
        // instead of drifting into the front row on a long sideways roll.
        const vx = g.vx, vz = g.vz
        g.vx = vx * Math.cos(angle) + vz * Math.sin(angle)
        g.vz = vz * Math.cos(angle) - vx * Math.sin(angle)
        if (Math.abs(this.lap) < tau) {
          this.lap += angle
          if (Math.abs(this.lap) >= tau) this.tone(1175)
        }
      } else if (Math.abs(this.lap) < tau) this.lap = 0
    }
  }

  get hint() {
    const g = this.game
    const aim = (x: number, z: number, text: string) => {
      const turn = Math.atan2(x - g.x, g.z - z) - g.yaw
      return '↑↗→↘↓↙←↖'[Math.round(turn * 4 / Math.PI) & 7] + ' ' + text
    }
    if (this.complete) return 'Stamp earned!  ·  Kallang Wave'
    if (this.caught) {
      if (Math.hypot(g.x, g.z) < 64) return aim(0, 70, 'Back to the red track')
      if (g.z > ring) return aim(0, 70, 'Join the red track')
      return 'Hold ← or → for a lap'
    }
    if (this.scored && g.play.moving.size) return 'Goal lah!  +500'
    if (this.scored) return aim(0, this.ball.z, 'Catch the return')
    if (this.lit) {
      if (g.play.moving.size) return 'Watch the shot!'
      if (g.z < -41.9 || Math.abs(g.x) > 0.45) return aim(0, -37, 'Line up behind the ball')
      return aim(0, this.ball.z, 'Roll into the ball')
    }
    if (g.z <= lines[this.hits] || (!this.hits && g.z < 46 && this.failed > 0))
      return aim(0, 50, (this.reason || 'Missed') + ' · Back past red')
    if (g.z > 75) return '↑ CC6 · Boost through the tunnel'
    if (!this.hits && g.z > 63 && Math.abs(this.lap) < tau) return '↑ Pitch   ·   ← → Lap'
    return aim(0, lines[this.hits], 'Boost over ' + names[this.hits])
  }
}
