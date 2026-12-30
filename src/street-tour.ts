import type { Game } from './game'
import { chaseFerry } from './port-run'
import { smooth } from './geo'

export const streetStarts = {
  shenton: 'at=1.27850,103.84966&heading=30&d=2',
  ferry: 'at=1.2616293,103.7944375&heading=163&d=9',
  deck: 'postal=521619',
  bugis: 'at=1.29913299,103.85448147&heading=40.83987&d=2',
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
    this.label =
      route === 'ferry'
        ? 'Pasir Panjang'
        : route === 'deck'
          ? 'Blk 619A'
          : route === 'bugis'
            ? 'Bugis'
            : 'Shenton Way'
    g.quick = g.cinematic = g.countdown = false
    this.controls(0)
  }

  private controls(t: number) {
    const { g, heading } = this
    if (this.route === 'ferry') {
      const { tilt, side, forward } = chaseFerry(g, t)
      this.tilt = tilt
      return [side, forward, true] as const
    }
    if (this.route === 'bugis') {
      // Victoria Street passes underneath the glass link. Brake after
      // clearing the second face and look across both shopping streets.
      const pan = (a: number, b: number) => smooth(a, b, t)
      g.yaw = heading - 1.77 * pan(10.22, 12.65) + 3.13 * pan(14.1, 17.67) - 1.36 * pan(19.18, 21.27)
      this.tilt =
        -0.093 -
        0.086 * pan(0.18, 1.2) +
        0.124 * pan(1.65, 3.12) -
        0.206 * pan(10.2, 12.68) +
        0.153 * pan(14.28, 16.87) +
        0.06 * pan(19.22, 21.38)
      return [0, Number(t > 0.35 && t < 10.04), true] as const
    }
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
    const [side, forward, boost] = this.controls(Math.floor(this.frame / 2) / 30)
    this.g.step(dt, side, forward, boost)
    this.duration = ++this.frame / 60
    this.done = this.duration >= (this.route === 'deck' ? 18 : this.route === 'bugis' ? 22 : 24)
  }
}
