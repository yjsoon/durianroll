import type { Item } from './items'
import type { Pt } from './geo'
import { clamp } from './geo'

// The source is Fly Around SG's working.bin. Lengths and beams are in m.
// Heights describe our miniatures. Heading 0 in the source is due north,
// clockwise. Local +X on each model points towards the bow or crane boom.
export type HarbourData = {
  ships: number[][]
  routes: Pt[][]
  movers: number[][]
  cranes: number[][]
  rows: number[][]
  buoys: number[][]
  yards: number[][]
  quays: number[][]
}
function profile(name: string, length: number, width: number, height: number, story: string) {
  return { name, length, width, height, story }
}
export const harbourTypes = [
  profile(
    'Container ship',
    350,
    48,
    60,
    'The boxes fit together like building blocks. Look for the bridge standing above the stacks.',
  ),
  profile(
    'Feeder ship',
    172,
    27,
    33,
    'These smaller container ships carry boxes between regional ports and the big ocean carriers.',
  ),
  profile(
    'Oil tanker',
    250,
    44,
    46,
    'The red strip down by the water is the bottom paint. A full ship rides lower and shows less red.',
  ),
  profile(
    'Product tanker',
    144,
    23,
    31,
    'See those pipes along the deck? Separate tanks let a ship carry several different liquid cargoes.',
  ),
  profile(
    'Bulk carrier',
    190,
    32,
    38,
    'The big hatch covers open onto holds for loose cargo such as coal or grain.',
  ),
  profile(
    'Car carrier',
    199,
    32,
    44,
    'A floating multi-storey car park. The vehicles drive on and off by ramp.',
  ),
  profile(
    'Bunker tanker',
    78,
    14,
    15,
    'Bunkering is how a ship fills up its tank. Look for this little tanker alongside its customers.',
  ),
  profile(
    'Tugboat',
    30,
    10,
    14,
    'Thick rubber fenders let this powerful little boat push against a much bigger hull.',
  ),
  profile(
    'Fast ferry',
    42,
    9,
    11,
    'Follow the white V on the water between HarbourFront and the Singapore Strait.',
  ),
  profile(
    'Barge',
    84,
    24,
    9,
    'Low, broad and flat. There’s room here for a whole load of construction materials.',
  ),
  profile(
    'Cruise liner',
    330,
    40,
    69,
    'Spot the rows of bright orange lifeboats tucked under the passenger decks.',
  ),
  profile(
    'Supply vessel',
    75,
    17,
    25,
    'The bridge sits up front, leaving the afterdeck free for large offshore supplies.',
  ),
  profile(
    'Quay crane',
    116,
    26,
    87,
    'The long arm reaches across a ship. Some booms fold skywards to leave room at the berth.',
  ),
  profile(
    'Jetty crane',
    48,
    16,
    42,
    'The short lattice boom reaches out over a jetty. Roll between the legs when you’re tiny.',
  ),
  profile(
    'Dock gantry',
    110,
    23,
    75,
    'A shipyard can move whole sections of a ship beneath this huge crossbeam.',
  ),
  profile('Yard crane', 27, 16, 23, 'A gantry straddles a stack of containers and the lane alongside it.'),
  profile(
    'Port buoy',
    3,
    3,
    6,
    'In Singapore waters red marks the port side of a channel in the direction of buoyage.',
  ),
  profile(
    'Starboard buoy',
    3,
    3,
    6,
    'Look for a green cone on top. Lateral marks help vessels stay inside a channel.',
  ),
  profile(
    'Cardinal buoy',
    3,
    3,
    6,
    'Two black cones identify a cardinal mark. On this north mark, both point up and safe water lies to the north.',
  ),
  profile(
    'Special buoy',
    3,
    3,
    6,
    'A yellow cross stands out against the water. Special marks identify areas with a particular use.',
  ),
  profile(
    'Sea marker',
    3,
    3,
    6,
    'Small marks can be hard to spot between anchored hulls. Try following the coastline.',
  ),
  profile(
    'Container stack',
    75,
    15,
    13,
    'Count the bays along the row. Each bay fits a container about twelve metres long.',
  ),
]
export const ship = -12,
  crane = -13,
  buoy = -14,
  stack = -15
export const isPort = (it: Item) => it.k <= ship && it.k >= stack
export type PortItem = Item & {
  length: number
  width: number
  height: number
  idx: number
  paint: number
  coast?: string
  raised?: boolean
  moving?: boolean
}
export type Berth = {
  x: number
  z: number
  items: PortItem[]
  rows: PortItem[]
  floats: PortItem[]
  r: number
}

const heading = (tenths: number) => Math.PI * (0.5 - tenths / 1800)
function piece(
  id: string,
  k: number,
  idx: number,
  x: number,
  z: number,
  yaw: number,
  seed: number,
  l = 1,
  w = l,
  h = l,
): PortItem {
  const p = harbourTypes[idx],
    length = p.length * l,
    width = p.width * w,
    height = p.height * h
  return {
    id,
    k,
    x,
    z,
    idx,
    yaw,
    name: p.name,
    paint: seed,
    length,
    width,
    height,
    r: 0.5 * Math.hypot(length, width),
    s: Math.max(length, width, height),
  }
}

type Leg = { x: number; z: number; dx: number; dz: number; start: number }
function route(path: Pt[]) {
  const legs: Leg[] = []
  let length = 0
  for (let i = 1; i < path.length; i++) {
    const [x, z] = path[i - 1],
      dx = path[i][0] - x,
      dz = path[i][1] - z,
      d = Math.hypot(dx, dz)
    if (d === 0) continue
    legs.push({ x, z, dx: dx / d, dz: dz / d, start: length })
    length += d
  }
  return { legs, length }
}
type Route = ReturnType<typeof route>
type Passage = { it: PortItem; path: Route; offset: number; speed: number }
function along(path: Route, s: number, p: Pt) {
  s = clamp(s, 0, path.length)
  // Only 9 to 29 points. Random access lets a save resume at any time,
  // with no integration and no sudden sweep across the route's end.
  const line = path.legs
  let i = 0
  while (i + 1 < line.length && line[i + 1].start < s) i++
  const leg = line[i]
  p[0] = leg.x + (s - leg.start) * leg.dx
  p[1] = leg.z + (s - leg.start) * leg.dz
}
const cell = 640
const key = (i: number, j: number) => i * 100003 + j
export class Harbour {
  readonly byId = new Map<string, PortItem>()
  readonly underway: Passage[] = []
  readonly cells = new Map<number, Berth>()
  private edge = 0
  private time = -1
  private a: Pt = [0, 0]
  private b: Pt = [0, 0]
  private c: Pt = [0, 0]
  constructor(source: HarbourData) {
    const paths = source.routes.map(route)
    source.movers.forEach(([idx, line, part, speed, k, paint], i) => {
      const path = paths[line],
        l = k / 100
      const it = piece('hm' + i, ship, idx, 0, 0, 0, paint, l, l ** 0.8, l ** 0.6)
      it.moving = true
      this.byId.set(it.id, it)
      this.underway.push({ it, path, offset: (path.length * part) / 1000, speed: speed / 10 })
    })
    source.ships.forEach(([idx, x, z, h, k, paint], i) => {
      const l = k / 100
      this.add(piece('hs' + i, ship, idx, x / 10, z / 10, heading(h), paint, l, l ** 0.8, l ** 0.6))
    })
    source.cranes.forEach(([kind, x, z, h, paint, span, coast], i) => {
      const it = piece(
        'hc' + i,
        crane,
        12 + kind,
        x / 10,
        z / 10,
        heading(h),
        paint,
        kind === 2 ? span / 110 : 1,
        1,
        1,
      )
      // The upper part of a parked boom is 65 m above the working position.
      if (kind === 0 && span) {
        it.raised = true
        it.height = 118
        it.s = Math.max(it.height, it.s)
      }
      if (kind === 0) it.r = 82
      this.add(it, coast)
    })
    source.buoys.forEach(([x, z, type], i) => this.add(piece('hu' + i, buoy, 16 + type, x, z, 0, i)))
    source.rows.forEach(([x, z, h, bays, tiers, paint, coast], i) => {
      const yaw = heading(h),
        dx = 12.6 * Math.cos(yaw),
        dz = -12.6 * Math.sin(yaw)
      // Playable chunks no longer than six bays. A short end piece can
      // often be rolled up well before a complete row fits.
      for (let start = 0; start < bays; start += 6) {
        const n = Math.min(6, bays - start),
          s = start + (n - bays) / 2
        this.add(
          piece(
            'hf' + i + '-' + start,
            stack,
            21,
            x / 10 + dx * s,
            z / 10 + dz * s,
            yaw,
            paint + start / 6,
            (12.6 * n - 0.6) / 75,
            1,
            tiers / 5,
          ),
          coast,
        )
      }
    })
    this.update(0)
  }
  private add(it: PortItem, coast = 0) {
    if (coast) it.coast = 'i' + coast
    this.byId.set(it.id, it)
    const i = Math.floor(it.x / cell),
      j = Math.floor(it.z / cell),
      k = key(i, j)
    let entry = this.cells.get(k)
    if (!entry) {
      entry = { x: (i + 0.5) * cell, z: (j + 0.5) * cell, items: [], rows: [], floats: [], r: 0 }
      this.cells.set(k, entry)
    }
    const list = it.k === stack ? entry.rows : it.k === buoy ? entry.floats : entry.items
    list.push(it)
    entry.r = Math.max(entry.r, Math.hypot(it.x - entry.x, it.z - entry.z) + it.r)
    this.edge = Math.max(this.edge, it.r)
  }
  update(time: number) {
    if (this.time === time) return
    this.time = time
    const { a, b, c } = this
    for (const { it, path, offset, speed } of this.underway) {
      const s = (offset + time * speed) % path.length
      const ease = Math.min(425, it.length * 1.6)
      along(path, s - ease, a)
      along(path, s, b)
      along(path, s + ease, c)
      // Keep a short turn through each waypoint and look ahead down the
      // next leg. Never blend the two ends of an open shipping lane.
      const weight = Math.min(1, s / ease, (path.length - s) / ease) * 0.24
      it.x = b[0] + (a[0] + c[0] - 2 * b[0]) * weight
      it.z = b[1] + (a[1] + c[1] - 2 * b[1]) * weight
      it.yaw = Math.atan2(a[1] - c[1], c[0] - a[0])
    }
  }
  nearMoving(
    x: number,
    z: number,
    reach: number,
    removed: ReadonlySet<string>,
    visit: (a: PortItem) => void,
  ) {
    for (const { it } of this.underway)
      if (Math.abs(it.x - x) <= reach + it.r && Math.abs(it.z - z) <= reach + it.r && !removed.has(it.id))
        visit(it)
  }
  near(x: number, z: number, reach: number, removed: ReadonlySet<string>, visit: (a: PortItem) => void) {
    const extent = reach + this.edge
    for (let u = Math.floor((x - extent) / cell); u <= Math.floor((x + extent) / cell); u++)
      for (let v = Math.floor((z - extent) / cell); v <= Math.floor((z + extent) / cell); v++) {
        const group = this.cells.get(key(u, v))
        if (!group) continue
        for (const list of [group.items, group.rows, group.floats]) {
          for (const t of list) {
            const r = reach + t.r,
              dx = t.x - x,
              dz = t.z - z
            if (dx * dx + dz * dz <= r * r && !removed.has(t.id) && (!t.coast || !removed.has(t.coast)))
              visit(t)
          }
        }
      }
  }
}
