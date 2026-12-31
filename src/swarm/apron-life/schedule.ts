import type { Aircraft } from '../../aviation'
import { airportAngle, changi } from '../../changi'
import { clamp, smooth } from '../../geo'

// West strip, interleaved with the existing departures. All turns below
// describe the main axle, not the nose. Local +X points out of the cockpit.
const halfPi = Math.PI / 2
const exit = 52 + 220 * halfPi / 16
export const stand = { u: -475, v: 1390 }
const [standX, standZ] = changi(stand.u, stand.v)
const reverse = 23 + 85 * halfPi
const pivot = (a: Aircraft) => a.s * 0.061

// The same centre lines feed the pavement mesh and the main gear.
const inbound = (angle: number) => [-562 - 220 * Math.cos(angle), 1170 + 220 * Math.sin(angle)] as const
const outbound = (angle: number) => [-498 - 85 * Math.sin(angle), 1475 - 85 * Math.cos(angle)] as const
export function serviceLanes() {
  const arc = (curve: typeof inbound) => Array.from({ length: 25 }, (_, i) => [...curve(i * halfPi / 24)])
  return [arc(inbound).concat([[stand.u, stand.v]]), arc(outbound).concat([[-583, -2090]])]
}

function onAxle(a: Aircraft, u: number, v: number, angle: number, speed: number) {
  const offset = pivot(a)
  const [x, z] = changi(u + offset * Math.cos(angle), v - offset * Math.sin(angle))
  a.x = x
  a.z = z
  a.speed = speed
  a.yaw = angle - airportAngle
  a.lift = a.pitch = a.roll = 0
  a.gear = true
}

function taxi(a: Aircraft, t: number, join: number) {
  if (t < 52) {
    // 76 m/s at touchdown, brake to 16 before turning off the runway.
    const brake = Math.max(0, t - 15.6)
    onAxle(a, -782, -1690 + 76 * t - 30 / 36.4 * brake ** 2, -halfPi, 76 - 60 / 36.4 * brake)
    a.lift = 3.8 * Math.max(0, -t)
    a.gear = a.lift < 75
    a.pitch = 0.062 * (1 - smooth(0, 4, t))
  } else if (t < exit) {
    const turn = (t - 52) * 16 / 220
    onAxle(a, ...inbound(turn), turn - halfPi, 16)
  } else if (t < 116) {
    const left = Math.max(0, 1 - (t - exit) * 8 / 87)
    onAxle(a, stand.u - 87 * left ** 2, stand.v, 0, 16 * left)
  } else if (t < 155) {
    const f = clamp((t - 116) / 30, 0, 1)
    const travel = reverse * f * f * (3 - 2 * f)
    const turn = Math.max(0, travel - 23) / 85
    const [u, v] = outbound(turn)
    onAxle(a, u + Math.max(0, 23 - travel), v, turn, reverse * f * (1 - f) / 5)
  } else {
    // Ease away, arc onto the northern hold line and join the shared
    // take-off curve at its second knot, heading west.
    const distance = 3565 + 90 * halfPi + 13 - pivot(a)
    const speed = distance / (join - 155 - 7)
    const dt = t - 155
    const travel = speed * (dt < 14 ? dt ** 2 / 28 : dt - 7)
    const turn = clamp((travel - 3565) / 90, 0, halfPi)
    onAxle(a, -673 + 90 * Math.cos(turn) - Math.max(0, travel - 3565 - 90 * halfPi),
      1475 - Math.min(3565, travel) - 90 * Math.sin(turn), halfPi + turn, speed * Math.min(1, dt / 14))
  }
}

export class Apron {
  readonly flights: Aircraft[]
  readonly train: Aircraft
  gate!: Aircraft
  incoming?: Aircraft
  watching?: Aircraft
  service = 0
  attendance = 0
  private recalled = 0
  constructor(make: (id: string, idx: number, paint?: number) => Aircraft, private interval: number) {
    this.flights = Array.from({ length: 6 }, (_, i) => make('apron-life/' + i, i % 2, 1 + i % 3))
    this.train = make('apron-life/bags', 4)
  }

  // Keep the boundary fixed while the baggage tug shuttles in and out.
  nearby(x: number, z: number, diameter: number) {
    return diameter < 240 && Math.hypot(x - standX, z - standZ) < 490
  }

  update(time: number, taken: { has(id: string): boolean }, open: boolean,
    depart: (jet: Aircraft, departing: boolean, age: number) => void) {
    const p = this.interval
    this.incoming = undefined
    for (let i = 0; i < this.flights.length; i++) {
      const a = this.flights[i]
      const t = (time + (20 - 3 * i) * p + 90) % (18 * p) - 90
      a.active = open && !taken.has(a.id) && t < 8 * p + 330
      if (t >= 29 && t < 29 + 3 * p) this.gate = a
      if (t >= -90 && t < 29) this.incoming = a
      a.age = t
      if (!a.active) continue
      if (t >= 8 * p + 13) depart(a, true, t - 8 * p)
      else taxi(a, t, 8 * p + 13)
    }
    const jet = this.gate
    // A collected jet releases the crew. Back away from the actual
    // docking position rather than jumping straight back to the depot.
    if (jet.active) {
      this.service = jet.age
      this.recalled = time
    }
    this.attendance = 1 - smooth(0, 4, time - this.recalled)
    const tug = this.train
    tug.active = open && !taken.has(tug.id)
    const travel = this.dock(94, 100, 105, 111)
    const [x, z] = changi(-440 - (29 - jet.idx * 10) * travel, 1403)
    tug.x = x
    tug.z = z
    tug.yaw = Math.PI - airportAngle
  }

  dock(start: number, stop: number, leave: number, end: number) {
    return this.attendance * (smooth(start, stop, this.service) - smooth(leave, end, this.service))
  }
}
