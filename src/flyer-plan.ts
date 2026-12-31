import plan from './flyer-decks.json'
import { crossesBox, type Pt } from './geo'
import type { makeProp, Item } from './items'
import { instant, postcard, charm, planter } from './bay-souvenirs'

// Axis and terminal from the same map as the rest of Marina Bay. Local
// positive u follows the rim north-east. v points out along the axle.
// The top of a capsule reaches 165 m. All distances are metres.
export const flyerPlan = {
  x: 793,
  z: -488,
  hub: 90,
  outer: 75,
  rim: 69.8,
  cabin: 72.93,
  halfWidth: 3.1,
  bearing: (52 * Math.PI) / 180,
  // Keep the northwest collar inside the surveyed court.
  column: 13.55,
  post: 1.83,
  halfCabin: 3.94,
  sign: { x: 1.23, z: 35.31, yaw: -0.093, span: 32.04, top: 24.435 },
  vents: [
    [35, 24, -0.3],
    [44, 17, -0.6],
    [49, 7, -1.22],
    [49, -6, -1.47],
    [-22, 30, 0.05],
    [-28, 29, 0.23],
  ],
  // Leave extra space above the playable clearance for spikes and cargo.
  entry: { x: -6, half: 5.6, height: 5.21, soffit: 6 },
  pad: { x: 22.45, z: 16.34, width: 9.58, depth: 8.2, rise: 21 },
  pond: { x: 10, z: 0, r: 7.19, sides: 24 },
  capsules: 28,
  period: 240,
  floors: plan.decks as { h: number; points: Pt[] }[],
  inner: plan.inner as Pt[],
}
export const flyerYaw = Math.PI / 2 - flyerPlan.bearing
const c = Math.cos(flyerYaw),
  s = Math.sin(flyerYaw)
export function terminalPoint(u: number, v: number): Pt {
  return [c * u + s * v, c * v - s * u]
}
export const supports = [-1, 1].map((d) => terminalPoint(0, d * flyerPlan.column))

// Stay sockets on the stepped roof, in the wheel's forward/axle frame.
// Each side fans out from its bearing, clear of passing cabins and doors.
export const stays: Pt[] = [
  [-39, -12],
  [-31, -14],
  [-22, -17],
  [-12, -20],
  [12, -27],
  [22, -29],
  [32, -27],
  [40, -20],
  [-31, 14],
  [-23, 20],
  [-15, 26],
  [-8, 29],
  [9, 37],
  [19, 40],
  [29, 39],
  [39, 31],
]

// Garden planting and the ornamental water are game illustrations.
// Export the same waterline for the shore and the model.
export const courtBeds: [x: number, z: number, r: number][] = [
  [30.3, 10.1, 2.7],
  [35, -3, 2.8],
  [25, -13, 2.5],
  [11, -23, 3.1],
  [-1, -18, 2.15],
  [-18, 9, 2.2],
  [-23, 18, 2.6],
]
const pond = flyerPlan.pond
export const flyerPool: number[] = Array.from({ length: pond.sides }, (_, i) => {
  const a = (i * Math.PI * 2) / pond.sides
  return [flyerPlan.x + pond.x + pond.r * Math.cos(a), flyerPlan.z + pond.z + pond.r * Math.sin(a)]
}).flat()

// Open the same passage in the first-storey mesh and contact outline.
// The surveyed south edges run in opposite directions on the external
// and internal rings. Interpolate each jamb independently.
const entry = flyerPlan.entry
function mouth(ring: Pt[], a: number, b: number) {
  const i = ring.findIndex(([x, z], i) => {
    const [x1, z1] = ring[(i + 1) % ring.length]
    const sign = Math.sign(b - a)
    return z > 20 && z1 > 20 && sign * (a - x) >= 0 && sign * (x1 - b) >= 0
  })
  const [x, z] = ring[i],
    [x1, z1] = ring[(i + 1) % ring.length]
  const cut = (u: number): Pt => [u, z + ((u - x) * (z1 - z)) / (x1 - x)]
  return {
    first: cut(a),
    last: cut(b),
    index: i,
    path: [cut(b), ...ring.slice(i + 1), ...ring.slice(0, i + 1), cut(a)],
  }
}
const left = entry.x - entry.half,
  right = entry.x + entry.half
export const entrance = mouth(flyerPlan.floors[0].points, left, right)
export const exit = mouth(flyerPlan.inner, right, left)
export const passage = entrance.path.concat(exit.path)

const world = ([x, z]: Pt): Pt => [x + flyerPlan.x, z + flyerPlan.z]
export const flyerWalls = passage.map(world)
export const flyerCourt = flyerPlan.inner.map(world)
export const flyerLintel = [entrance.first, entrance.last, exit.first, exit.last].map(world)
export const flyerRoofs = flyerPlan.floors.map(({ h, points }) => ({
  h,
  loop: points.map(world),
}))
const centre = flyerPlan.x + entry.x
const north = flyerPlan.z + Math.min(exit.first[1], exit.last[1])
const south = flyerPlan.z + entrance.first[1]

// Growth outside the arcade is unchanged. While crossing either jamb,
// keep any excess in the usual bank for the other side of the doorway.
export function flyerHeadroom(x: number, z: number, d: number, floor: number) {
  if (d + floor > entry.height || Math.abs(x - centre) > entry.half) return Infinity
  const margin = d * 0.5 + 0.16
  return z >= north - margin && z <= south + margin ? entry.height - floor : Infinity
}

// Include the awning and lens as well as the fruit. Ease the eye back
// up once the whole boom has emerged into the garden or onto the path.
export function flyerCeiling(x: number, z: number, cx: number, cz: number, d: number) {
  const end = south + 1.66
  const side = Math.max(centre - Math.max(x, cx), Math.min(x, cx) - centre) - entry.half
  const gap = Math.max(side, north - Math.max(z, cz), Math.min(z, cz) - end) - d * 0.56
  if (
    gap > d * 3 ||
    !crossesBox(x, z, cx, cz, centre, (north + end) * 0.5, 0, entry.half * 2, end - north, d * 3.56)
  )
    return Infinity
  return entry.height - 0.18 * d + Math.max(0, gap) ** 2 / d
}

// Let an oversized player leave the courtyard across the roof. The
// marked pad ends against the inner wall. Keep the platform supporting
// the player until the terrace itself can take their weight.
const pad = flyerPlan.pad
export function flyerLift(x: number, z: number, d: number, floor: number, dt: number) {
  if (
    d <= entry.height ||
    d >= 26 ||
    Math.abs(x - (flyerPlan.x + pad.x)) > pad.width * 0.5 ||
    z < flyerPlan.z + pad.z - pad.depth * 0.5 - Math.max(0, d * 0.5 - 8) ||
    z > flyerPlan.z + pad.z + pad.depth * 0.5 + 2.03
  )
    return 0
  return Math.min(pad.rise, floor + dt * Math.min(14, d * 1.92))
}

// The promenade and terminal share a streamed pavement tile. A line of
// little souvenirs leads through the arcade, then forks around the pool.
export function flyerItems(add: (x: number, z: number, make: () => Item[]) => void, make: typeof makeProp) {
  function place(id: string, k: number, x: number, z: number, yaw: number, floor: number, size?: number) {
    add(x, z, () => {
      const item = make('flyer/' + id, k, x, z, yaw, size)
      item.pavingY = floor
      return [item]
    })
  }
  const trail = [
    134,
    instant,
    2,
    0,
    postcard,
    3,
    24,
    136,
    charm,
    2,
    1,
    134,
    postcard,
    29,
    0,
    137,
    instant,
    136,
    2,
    1,
    29,
    postcard,
    134,
    4,
    charm,
    6,
    130,
    141,
  ]
  for (const [i, k] of trail.entries()) {
    const x = centre + 0.23 * Math.sin(i * 1.53) + 0.08 * Math.sin(i * 4.2)
    const z = south + 7.42 - i * 1.57
    place('entry/' + i, k, x, z, i * 1.87, z < north ? -0.049 : 0.003)
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const z = south + (i ? 2.25 - 7.79 * i : 3.43)
      // Keep the corridor pots small enough to collect before a ride
      // over one would lift the player into the overhead storey.
      const pot = i ? 1.07 : undefined
      place(
        'flower/' + side + '/' + i,
        planter,
        centre + side * (i ? 4.82 : 7.36),
        z,
        Math.PI / 2,
        0.013,
        pot,
      )
    }
  }
  // Follow the western bank between the bearing posts, then round the
  // northern shore. Keep the trunks and both pond edges unobstructed.
  for (const [i, [k, x, z]] of [
    [2, -4.61, 13.1],
    [137, -3, 11.34],
    [135, -1.06, 9.5],
    [140, -0.42, 7.26],
    [130, 0.47, 5.02],
    [29, -0.34, 2.69],
    [instant, -0.69, 0.23],
    [141, 0.43, -2.1],
    [130, 1.25, -4.3],
    [135, 2.44, -6.39],
    [136, 4.31, -8.07],
    [140, 6.58, -9.1],
    [2, 8.82, -9.42],
    [charm, 11.03, -9.55],
    [135, 13.28, -9.34],
    [postcard, 15.07, -8.32],
    [136, 16.8, -6.86],
    [141, 18.08, -5.24],
    [134, 19.06, -3.36],
    [130, 19.64, -1.28],
    [135, 19.69, 0.92],
    [140, 19.28, 3.16],
    [2, 18.51, 4.84],
    [instant, 17.16, 6.51],
    [136, 15.53, 7.92],
    [130, 13.77, 9.03],
    [134, 12.58, 11.36],
    [29, 11.56, 13.61],
    [130, 10.45, 15.43],
    [141, 8.26, 16.87],
    [140, 6.23, 17.46],
    [135, 3.6, 17.58],
    [134, 1.18, 17.29],
    [postcard, -1.3, 16.52],
    [2, -3.38, 15.58],
  ].entries())
    place('pond/' + i, k, flyerPlan.x + x, flyerPlan.z + z, i * 2.62, -0.049)
}
