import { airportAngle, changi, terminalName } from './changi'
import { clamp, hash, smooth, type Pt } from './geo'
import type { Item } from './items'
import airport from './changi.json'
import { Apron } from './swarm/apron-life/schedule'

export const aircraft = [
  {
    name: 'Passenger jet',
    length: 39.5,
    span: 35.9,
    height: 12.3,
    radius: 1.94,
    h: 3.92,
    story:
      'The short, narrow fuselage and two engines are shaped after the 737-8. Look for the split tips of its wings.',
  },
  {
    name: 'Wide-body jet',
    length: 66.8,
    span: 64.8,
    height: 17.1,
    radius: 2.98,
    h: 5.42,
    story: 'A long, twin-aisle jet with swept wings and a dark cockpit mask, inspired by the A350-900.',
  },
  {
    name: 'Superjumbo',
    length: 72.7,
    span: 79.8,
    height: 24.1,
    radius: 3.58,
    h: 6.84,
    story:
      'Four engines and two full decks of tiny windows. Its 79.8 m wingspan sets the pickup size, just like the A380-800.',
  },
]
export const skytrain = {
  name: 'Changi Skytrain',
  length: 11.964,
  span: 2.75,
  height: 3.52,
  story:
    'An automated shuttle between the terminals. One line passes right through Jewel, beside the Rain Vortex.',
}
export const apronTruck = {
  name: 'Baggage tug',
  length: 3.146,
  span: 1.57,
  height: 2.3,
  story: 'Short wheelbase, high torque. This little tractor hauls bags between aircraft and the terminal.',
}
export const types = [...aircraft, skytrain, apronTruck]
export const isAir = (t: Item) => t.k === -9 || t.k === -10 || t.k === -11
export const airSize = (i: number) => Math.max(types[i].length, types[i].span)
type Taken = { has: (id: string) => boolean }
export type Aircraft = Item & {
  idx: number
  lift: number
  roll: number
  pitch: number
  livery: number
  speed: number
  age: number
  parked: boolean
  gear: boolean
  active: boolean
}
const item = (id: string, idx: number, livery = 0): Aircraft => ({
  id: 'air/' + id,
  k: idx < 3 ? -9 : idx === 3 ? -10 : -11,
  x: 0,
  z: 0,
  yaw: 0,
  s: airSize(idx),
  r: airSize(idx) * 0.65,
  idx,
  name: types[idx].name,
  livery,
  lift: 0,
  pitch: 0,
  roll: 0,
  speed: 0,
  age: 0,
  parked: false,
  gear: true,
  active: true,
})
function place(t: Aircraft, u: number, v: number, yaw: number, h = 0) {
  const [x, z] = changi(u, v)
  t.x = x
  t.z = z
  t.yaw = yaw - airportAngle
  t.lift = h
}
// 2025 CAAS reports 373,961 commercial movements and about 54% of
// scheduled movements by local airlines. Compress the interval for play.
// The paths and liveries are fictional. This is not a live flight feed.
const movement = (365 * 86400) / 373961
export const frequency = movement / 4
const paint = (id: string) => (hash(id) % 1000 < 538 ? 0 : 1 + (hash('tail/' + id) % 3))
const twoDeck = new Set('A2 A12 A20 B2 B6 C13 D44 E5 F40'.split(' '))
const homePiers = new Set(['A', 'B'])
function atGate(gate: (typeof airport.stands)[number], idx: number) {
  const t = item('stand/' + gate.ref, idx, idx === 2 ? 0 : paint(gate.ref))
  t.parked = true
  const [u, v] = gate.nose
  const offset = types[idx].length / 2
  place(t, u - offset * Math.cos(gate.yaw), v + offset * Math.sin(gate.yaw), gate.yaw)
  return t
}
// Absolute time interpolation. Derivatives are expressed per second so
// paths and wheel contact are identical across rendering frame rates.
type Knot = [number, number, number, number]
const takeoff: Knot[] = [
  [0, -440, -2180, 0],
  [13, -686, -2180, 0],
  [20, -782, -2104, 0],
  [30, -782, -1900, 0],
  [48, -782, -1000, 0],
  [55, -782, -435, 0],
  [58, -782, -161, 5],
  [71, -782, 1170, 120],
  [92, -782, 3620, 349],
  [119, -1920, 7100, 639],
  [146, -5160, 10500, 815],
  [176, -10050, 14070, 1030],
  [212, -16800, 16520, 1290],
  [285, -31500, 20700, 2230],
  [330, -42500, 26300, 3210],
]
const landing: Knot[] = [
  [0, 1576, -19800, 1060],
  [49, 860, -11200, 577],
  [98, 860, -3750, 196],
  [130, 860, -820, 34],
  [135, 860, -419, 12.5],
  [140, 860, -42, 0],
  [144, 860, 238, 0],
  [155, 860, 890, 0],
  [166, 860, 1290, 0],
  [175, 816, 1492, 0],
  [182, 699, 1596, 0],
  [195, 601, 1787, 0],
  [206, 601, 1980, 0],
  [218, 477, 2142, 0],
]
// Monotonic cubic interpolation avoids a dip below the pavement or a
// sideways overshoot when a taxiing aircraft straightens on the runway.
// Shape-preserving cubic tangents are fixed for each runway. Compute
// them once instead of searching adjacent knots per aircraft per tick.
function tangents(k: Knot[]) {
  return k.map((_, i) => [
    0,
    ...[1, 2, 3].map((axis) => {
      const slope = (j: number) => (k[j + 1][axis] - k[j][axis]) / (k[j + 1][0] - k[j][0])
      if (!i) return slope(0)
      if (i === k.length - 1) return slope(i - 1)
      const a = slope(i - 1),
        b = slope(i)
      return a * b > 0 ? (2 * a * b) / (a + b) : 0
    }),
  ])
}
const departures = tangents(takeoff),
  arrivals = tangents(landing)
function curve(k: Knot[], time: number) {
  let i = 0
  while (i + 2 < k.length && time > k[i + 1][0]) i++
  const a = k[i],
    b = k[i + 1],
    dur = b[0] - a[0],
    p = clamp((time - a[0]) / dur, 0, 1)
  const slopes = k === takeoff ? departures : arrivals
  const sample = (axis: number) => {
    const d1 = dur * slopes[i][axis],
      d2 = dur * slopes[i + 1][axis]
    return (
      a[axis] +
      p * (d1 + p * (3 * (b[axis] - a[axis]) - 2 * d1 - d2 + p * (d1 + d2 - 2 * (b[axis] - a[axis]))))
    )
  }
  return { x: sample(1), z: sample(2), h: sample(3) }
}
// Evaluate the same curved track behind the jet even after a camera
// jump. A short painted wake makes distant aircraft visible over town.
export function previousPosition(a: Aircraft, seconds: number) {
  if (a.age < 0) return { x: a.x - 76 * seconds * Math.cos(a.yaw), z: a.z + 76 * seconds * Math.sin(a.yaw), h: a.lift + 3.8 * seconds }
  const p = curve(a.id.startsWith('air/arrive/') ? landing : takeoff, Math.max(0, a.age - seconds))
  const [x, z] = changi(p.x, p.z)
  return { x, z, h: p.h }
}
const pattern = (a: Aircraft, depart: boolean, age: number) => {
  const k = depart ? takeoff : landing
  const p = curve(k, age),
    q = curve(k, age + 0.15)
  place(a, p.x, p.z, Math.atan2(p.z - q.z, q.x - p.x), p.h)
  a.age = age
  a.speed = Math.hypot(q.x - p.x, q.z - p.z) / 0.15
  a.gear = p.h < 75
  a.pitch = depart
    ? 0.124 * smooth(53, 58, age) * (1 - 0.81 * smooth(80, 131, age))
    : 0.065 * smooth(95, 137, age) * (1 - smooth(141, 145, age))
  a.roll = depart ? -0.255 * smooth(86, 105, age) * (1 - smooth(138, 193, age)) : 0
}
export const shuttleRoutes: Pt[][] = [
  [
    [-165, 282],
    [-165, 37],
    [-152, 14],
    [-128, -1],
    [-106, -14],
    [95, -14],
    [129, 1],
    [150, 15],
    [158, 37],
    [158, 338],
  ],
  [
    [-175, 789],
    [-166, 945],
    [-158, 964],
    [-141, 980],
    [-116, 986],
    [119, 986],
    [153, 967],
    [166, 939],
    [166, 767],
  ],
]
const tugs: Pt[][] = [
  [
    [-270, 308],
    [-276, 124],
    [-279, -185],
    [-260, -414],
  ],
  [
    [-261, 864],
    [-263, 1198],
    [-286, 1286],
    [-359, 1359],
  ],
  [
    [276, 750],
    [276, 1041],
    [267, 1228],
  ],
  [
    [465, 2125],
    [460, 2237],
    [465, 2784],
  ],
  [
    [-60, -310],
    [45, -310],
    [45, -483],
  ],
]
type Shuttle = { a: Aircraft; path: Pt[]; offset: number; speed: number; len: number[]; total: number }
function along({ a: t, path, offset, speed, len, total: l }: Shuttle, time: number) {
  const train = t.idx === 3,
    end = l / speed + 5
  const p = (time + offset) % (2 * end)
  let m = clamp((p < end ? p : 2 * end - p) * speed, 0, l)
  for (let j = 0; j < len.length; j++) {
    if (m > len[j] && j < len.length - 1) {
      m -= len[j]
      continue
    }
    const [u, v] = path[j],
      [x, z] = path[j + 1]
    const yaw = Math.atan2(v - z, x - u) + (!train && p > end ? Math.PI : 0)
    place(t, u + ((x - u) * m) / len[j], v + ((z - v) * m) / len[j], yaw, train ? 10.6 : 0.18)
    break
  }
}
const terminalIds = [1, 2, 3, 4].map((n) => 'L' + terminalName(n))
export class AirTraffic {
  focus?: string
  open = true
  readonly apron = new Apron(item, 2 * frequency)
  readonly byId = new Map<string, Aircraft>()
  readonly parked: Aircraft[] = []
  readonly moving: Aircraft[] = []
  private flight: { a: Aircraft; dep: boolean; offset: number; cycle: number }[] = []
  private shuttle: Shuttle[] = []
  constructor() {
    for (const s of airport.stands) {
      const n = hash(s.ref)
      // Keep some gates free for arrivals. Wide aircraft reserve more
      // apron, and no two parked wings may share the same space.
      if (n % 10 < 3 && !twoDeck.has(s.ref) && !['A9', 'A10', 'B8', 'G7'].includes(s.ref)) continue
      const idx = twoDeck.has(s.ref) ? 2 : s.ref[0] === 'G' || n % 3 === 0 ? 0 : 1
      const t = atGate(s, idx)
      if (this.parked.some((o) => Math.hypot(t.x - o.x, t.z - o.z) < (o.s + t.s) * 0.54)) continue
      if (homePiers.has(s.ref[0]) && n % 4) t.livery = 0
      this.parked.push(t)
    }
    for (const dep of [true, false]) {
      const span = dep ? 330 : 218
      const n = Math.ceil(span / (2 * frequency))
      for (let j = 0; j < n; j++) {
        const id = (dep ? 'depart/' : 'arrive/') + j
        const idx = [1, 0, 1, 2, 0, 1, 0, 1][j % 8],
          a = item(id, idx, idx === 2 ? 0 : paint(id))
        this.flight.push({ a, dep, offset: j * frequency * 2 + (dep ? 18 : 11), cycle: n * frequency * 2 })
        this.moving.push(a)
      }
    }
    for (const [i, path] of [...shuttleRoutes, ...tugs].entries()) {
      const train = i < shuttleRoutes.length
      const a = item((train ? 'shuttle/' : 'tug/') + i, train ? 3 : 4)
      const len = path.slice(1).map(([u, v], j) => Math.hypot(u - path[j][0], v - path[j][1]))
      this.shuttle.push({
        a,
        path,
        len,
        total: len.reduce((s, v) => s + v, 0),
        offset: i * 8 + 32,
        speed: train ? 13.6 : 6.2,
      })
      this.moving.push(a)
    }
    this.moving.push(...this.apron.flights, this.apron.train)
    for (const a of [...this.parked, ...this.moving]) this.byId.set(a.id, a)
    this.update(0, new Set())
  }
  update(time: number, taken: Taken) {
    this.open = !terminalIds.every((id) => taken.has(id))
    this.apron.update(time, taken, this.open, pattern)
    // Removing one terminal must not ground every flight at Changi.
    for (const a of this.parked) a.active = this.open && !taken.has(a.id)
    for (const { a, dep, offset, cycle } of this.flight) {
      const age = (time + offset) % cycle
      a.active = age < (dep ? 330 : 218) && this.open && !taken.has(a.id)
      if (a.active) pattern(a, dep, age)
    }
    for (const track of this.shuttle) {
      const a = track.a
      a.active = this.open && !taken.has(a.id)
      if (a.active) along(track, time)
    }
  }
  // Schedule one pass at a time, with a lead matching the effect's peak.
  // The path is tangent-linear for this short prediction. Ground traffic
  // and jets already flying away are silent.
  flyby(x: number, z: number, diameter: number, taken: Taken) {
    let strongest = 0
    for (const a of this.moving) {
      if (!a.active || a.k !== -9 || a.lift < 10 || a.speed < 60 || taken.has(a.id)) continue
      const dx = x - a.x,
        dz = z - a.z,
        c = Math.cos(a.yaw),
        s = Math.sin(a.yaw)
      const until = (dx * c - dz * s) / a.speed
      if (until < 1.8 || until > 3.16) continue
      const distance = Math.hypot(dx * s + dz * c, Math.max(0, a.lift - diameter * 0.42))
      if (distance < 1700) strongest = Math.max(strongest, 0.22 * (1 - smooth(85, 1760, distance)))
    }
    return strongest
  }
  near(x: number, z: number, r: number, f: (a: Aircraft) => void) {
    for (const a of this.moving) if (a.active && Math.abs(x - a.x) < r && Math.abs(z - a.z) < r) f(a)
    if (Math.abs(x - 14893) < r + 2250 && Math.abs(z + 8314) < r + 3500)
      for (const a of this.parked) if (a.active && Math.abs(x - a.x) < r && Math.abs(z - a.z) < r) f(a)
  }
}
