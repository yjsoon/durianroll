import type { Game } from './game'
import { smooth } from './geo'

export const streetStarts = {
  shenton: 'at=1.27850,103.84966&heading=30&d=2',
  deck: 'postal=521619',
}
export type StreetName = keyof typeof streetStarts

// Steering is sampled at 30 Hz and played at the same 60 Hz physics step
// as the long replay. Keep the whole game live so the viewer can take over
// anywhere, including halfway across McCallum Street or under the block.
export class StreetTour {
  duration = 0
  done = false
  tilt = 0
  label: string
  private heading: number
  private frame = 0
  private clear = false
  constructor(
    private g: Game,
    public route: StreetName,
  ) {
    this.heading = g.yaw
    this.label = route === 'deck' ? 'Blk 619A' : 'Shenton Way'
    g.quick = g.cinematic = g.countdown = false
    this.controls(0)
  }

  private controls(t: number) {
    const { g, heading } = this
    if (this.route === 'deck') {
      const row = g.housing!.byPostal.get('521619')!
      const progress = (g.x - row[6]) * Math.sin(heading) - (g.z - row[7]) * Math.cos(heading)
      if (progress > row[11]! + 1.5) this.clear = true
      g.yaw = heading + Math.PI * smooth(15.35, 17.08, t)
      this.tilt = -0.195 * (1 - smooth(0.2, 2.2, t)) - 0.125 * smooth(16.1, 17.56, t)
      return [0, Number(!this.clear && t > 0.7 && t < 15.27), true] as const
    }
    // Approach the café, reverse direction, then pick the lane just
    // outside the railings and turn back for a look at the bus stop.
    g.yaw =
      heading -
      (Math.PI / 2) * (smooth(0.66, 2.16, t) + smooth(5.44, 7.14, t)) -
      Math.PI * smooth(20, 22.25, t)
    this.tilt = -0.045 - 0.14 * Math.sin(Math.PI * smooth(2.6, 5.56, t)) - 0.2 * smooth(20.6, 22.7, t)
    const side = (t > 7.75 && t < 9.09) || (t > 11.9 && t < 13.16) ? -1 : t > 9.55 && t < 10.35 ? 1 : 0
    return [side, Number(t > 1.74 && (t < 4.99 || t > 6.87) && t <= 19.86), t < 4.37 || t > 6.9] as const
  }
  tick(dt: number) {
    this.g.step(dt, ...this.controls(Math.floor(this.frame / 2) / 30))
    this.duration = ++this.frame / 60
    this.done = this.duration >= (this.route === 'deck' ? 18 : 24)
  }
}
