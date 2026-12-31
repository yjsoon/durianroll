import type { Game } from '../../game'
import type { Item, Path } from '../../items'
import { clamp, lerp, smooth } from '../../geo'
import { position, tau } from '../../motion'
import { mynah, pigeon } from '../../neighbours'
import { macRitchieStart, windfall } from '../../forest'

export const tree = 'rainforest/-2_-4/19260/14630'
const { sin, cos, hypot, PI } = Math

// Trail metres: +along is the roll direction, +across is the right verge.
function trail(p: { x: number; z: number }, along: number, across: number) {
  const { x, z, yaw } = macRitchieStart
  p.x = x + sin(yaw) * along + cos(yaw) * across
  p.z = z - cos(yaw) * along + sin(yaw) * across
}

// Both birds hear the same approach. Delay the heavier bird, then let
// them land apart. A second pass during the quiet period can catch both.
function scatter(pair: Item[], g: Game, dt: number) {
  const [a, b] = pair
  const m = a.motion!, p = m.path, t = g.streetTime
  const x = (p.line[0] + p.line[2]) / 2, z = (p.line[1] + p.line[3]) / 2
  const gap = hypot(g.x - x, g.z - z) - g.d / 2
  if (dt && gap > 3.4 && m.flight !== undefined && t - m.flight > 4.6) m.flight = undefined
  if (dt && m.flight === undefined && g.d < 3 && gap < 2.45) m.flight = t
  for (const bird of pair) {
    if (g.taken.has(bird.id)) continue
    const second = bird === b, motor = bird.motion!
    motor.flight = m.flight
    const age = t - (m.flight ?? -10) - (second ? 0.28 : 0.15)
    const flight = smooth(0, 1.3, age), back = smooth(2.2, 4.3, age)
    const alert = smooth(-0.15, 0, age) - smooth(1.3, 1.7, age)
    const idle = 1 - alert - 4 * back * (1 - back)
    const beat = t * 3 + (second ? 2 : 0)
    position(p, 1.65 + (second ? 0.35 : -0.35) + (second ? 1 : -1) * 1.15 * (flight - back)
      + 0.12 * idle * sin(beat), bird, (second ? 0.16 : -0.16) + 0.36 * (flight - back))
    bird.yaw += (second ? PI : 0) + PI * (smooth(-0.15, 0.15, age) - smooth(1.45, 1.95, age))
    bird.lift = 4 * flight * (1 - flight) * (second ? 1.95 : 2.32)
    motor.peck = idle * Math.max(0, cos(beat * 2.3))
    motor.phase = bird.lift ? age * tau * 2.7 : 0.6 * sin(beat) + back * tau * 5
  }
}

// Stay on the grass side of the crossing footpaths, clear of walkers.
export function restSpot(path: Path, shade: number, out: { x: number; z: number; yaw: number }) {
  position(path, 9 + shade * 1.9, out, 0.86 + shade * 0.49)
}

export class Encounters {
  scout?: Item
  fruit?: Item
  cat?: Item
  dog?: Item
  walker?: Item
  private arrived?: number
  private alert = -7
  private flocks: Item[][] = []

  // Approach, or the dog passing the sun spot, interrupts the long bask.
  private bask(cat: Item, g: Game, dt: number) {
    const { dog } = this, m = cat.motion!, t = g.streetTime
    restSpot(m.path, 0, cat)
    if (dt && t - this.alert > 6.6 && (hypot(cat.x - g.x, cat.z - g.z) < 2.6 + g.d / 2 ||
      (dog && !g.taken.has(dog.id) && hypot(cat.x - dog.x, cat.z - dog.z) < 3.65))) this.alert = t
    const age = t - this.alert
    const shade = smooth(0.28, 1.66, age) - smooth(4, 6, age)
    restSpot(m.path, shade, cat)
    cat.yaw += PI * (smooth(2, 2.8, age) - smooth(6, 6.6, age)) + 0.22 * sin(t * 2.6)
    m.phase = tau * 7.5 * shade + 0.4 * sin(t * 2)
  }

  // Bind only local actors, after pavement streaming. No second roster,
  // timeout or saved pose. Releasing a cell drops its item references.
  bind(g: Game) {
    const { x, z } = g
    this.scout = this.fruit = this.cat = this.walker = this.dog = undefined
    if (hypot(x - macRitchieStart.x, z - macRitchieStart.z) < 50) {
      this.scout = g.actors.find(a => a.id === 'troop/4')
      this.fruit = g.items.find(a => a.id === windfall)
    }
    if (hypot(x - 8514, z + 8200) < 50) {
      this.cat = g.actors.find(a => a.id === 'walk/170287/-163949/a0')
      this.dog = g.actors.find(a => a.id === 'walk/170285/-164040/a0')
      this.walker = g.actors.find(a => a.id === 'walk/170285/-164040/0')
      // Bring the first pass into view without separating the pair or
      // moving them off their own screened, parallel patrol lanes.
      if (this.dog && this.walker) this.dog.motion!.offset = this.walker.motion!.offset = 10.3
    }
    if (!this.flocks.length && !g.indoors && hypot(x + 2600, z - 50) < 100) {
      const birds = g.stock.filter(a => a.k === pigeon || a.k === mynah)
      for (let i = 0; i < 2; i++) {
        const a = birds[i], b = birds[i + 2]
        if (a && b) this.flocks.push([a, b])
      }
    }
  }

  update(g: Game, dt: number) {
    if (g.indoors) return
    if (this.flocks.length && hypot(g.x + 2600, g.z - 50) < 95)
      for (const pair of this.flocks) scatter(pair, g, dt)
    if (this.cat && !g.taken.has(this.cat.id)) this.bask(this.cat, g, dt)
    const { scout, fruit } = this
    if (!scout || !fruit) return
    if (g.taken.has(scout.id) || g.taken.has(tree)) {
      fruit.lift = scout.lift = 0
      return
    }
    // Repeat with the same fruit until someone claims it. The scout
    // retrieves it on the return leg rather than spawning another.
    this.arrived ??= g.streetTime
    const t = (g.streetTime - this.arrived) % 14
    const out = smooth(0.9, 2.35, t), back = smooth(8.3, 10.25, t)
    const up = out - back
    const fetch = smooth(6, 7.4, t) - smooth(8.3, 9.35, t)
    const turn = smooth(2.35, 2.7, t) - smooth(7.45, 8, t)
    const reverse = smooth(7.45, 8, t) - smooth(9.95, 10.3, t)
    trail(scout, 4.1 + 4.65 * up + 2.45 * fetch, 3.15 + 0.55 * up - 2.2 * fetch)
    const climb = up * (1 - fetch)
    scout.lift = 2.28 * climb + 3.4 * climb * (1 - climb)
    scout.yaw = PI / 2 - macRitchieStart.yaw + turn * 0.72 + reverse * PI + 0.15 * sin(t * 4)
    scout.motion!.phase = (out + back + 2 * fetch) * tau * 4 + 0.38 * sin(t * 3)
    if (g.taken.has(fruit.id)) return
    const drop = clamp((t - 2.7) / 0.78, 0, 1)
    const hold = smooth(0.55, 0.9, t) - drop + smooth(7.95, 8.3, t) - smooth(10.3, 10.6, t)
    const far = t >= 2.7 && t < 8.3 ? 1 : 0
    const hand = 0.41 * hold
    trail(fruit, 4.51 + 6.97 * far, 3.15 - 1.84 * far)
    fruit.x = lerp(fruit.x, scout.x, hold) + hand * cos(scout.yaw)
    fruit.z = lerp(fruit.z, scout.z, hold) - hand * sin(scout.yaw)
    const bounce = clamp((t - 3.48) / 0.44, 0, 1)
    fruit.lift = hold * (scout.lift + 0.17) + 3.2 * drop * (1 - drop) + 1.28 * bounce * (1 - bounce)
    fruit.yaw = tau * drop + 0.24 * sin(6 * t) * hold
  }
}
