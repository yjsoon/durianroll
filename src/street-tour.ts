import type { Game } from './game'
import { chaseFerry } from './port-run'
import { smooth } from './geo'

export const streetStarts = {
  lunch: 'at=1.28537124,103.83352337&heading=111.15381&d=1.4',
  rank: 'at=1.30106065,103.83983750&heading=299.26647&d=1.3',
  train: 'at=1.2982038,103.8031658&heading=133&d=96',
  troop: 'at=1.34572597,103.83655828&heading=309.57971&d=3.45',
  shenton: 'at=1.27850,103.84966&heading=30&d=2',
  ferry: 'at=1.2616293,103.7944375&heading=163&d=9',
  deck: 'postal=521619',
  bugis: 'at=1.29913299,103.85448147&heading=40.83987&d=2',
}
export type StreetName = keyof typeof streetStarts
export const isStreetTour = (name: string | null): name is StreetName =>
  !!name && Object.hasOwn(streetStarts, name)

export const stops = {
  train: ['Queenstown', 'Last carriage', 'Catch the train from the back, one car at a time.', 7],
  lunch: ['Tiong Bahru', 'Lunch rush', 'Cross with the crowd as the 33 pulls in.', 9],
  troop: ['MacRitchie', 'Monkey business', 'Watch the tree on the right. Who dropped that durian?', 10],
  rank: ['Orchard', 'Taxi, please!', 'Spot the HIRED sign. Who gets the next fare?', 9],
  bugis: ['Bugis', 'Under the link', 'Look for the blue signs pointing to the MRT.', 22],
  deck: ['Blk 619A', 'Through the void deck', 'Duck under the flats in Tampines.', 18],
  shenton: ['Shenton Way', 'Kopi break', 'Squeeze past the railings on the way to the bus stop.', 24],
  ferry: ['Pasir Panjang', 'Catch the ferry', 'Follow the wake between the container cranes.', 24],
} as const satisfies Record<StreetName, readonly [string, string, string, number]>
export const streetTours = Object.keys(stops) as StreetName[]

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
    this.label = stops[route][0]
    g.quick = g.cinematic = g.countdown = false
    this.controls(0)
  }

  private controls(t: number) {
    const { g, heading } = this
    // Use the same stick axes as a player. Street time keeps running even
    // when we pause for the cab, the crossing light or the falling fruit.
    if (this.route === 'lunch') {
      this.tilt = 0.13
      g.yaw = heading - Math.max(0, Math.min(t - 2.15, 3.1)) * 0.12
      return [0, t >= 2.15 && t < 5.25 ? 0.45 : 0, false] as const
    }
    if (this.route === 'rank') {
      this.tilt = 0.04
      return [0, t < 2 ? 0.63 : 0, false] as const
    }
    if (this.route === 'train') {
      this.tilt = 0
      return [0, 1, false] as const
    }
    if (this.route === 'troop') {
      this.tilt = 0.162
      return [0, Number(t >= 4), false] as const
    }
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
    this.done = this.duration >= stops[this.route][3]
  }
}
