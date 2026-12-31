import { box, inPoly, lerp, offsetLine, type Pt } from './geo'

// Marina Reservoir r9542146 and floating pontoon w1169523072, from
// public/map/0_-1.bin. North of ArtScience Museum, +z is the land side.
// The pier's outer corners have their own edge, not a diagonal shortcut.
export const shore: Pt[] = [
  [300.2, -121.1],
  [301.7, -134.8],
  [306.5, -148.3],
  [314.2, -163],
  [322.9, -173],
  [333.6, -183.3],
  [347.2, -190.6],
  [359.8, -196.4],
  [375.7, -199.5],
  [389.5, -200.1],
  [404.4, -197.1],
  [428, -189.1],
  [467.8, -176],
  [466.3, -171.2],
  [480.1, -166.9],
]
export const pier: Pt[] = [shore[11], [429.5, -193.5], [469.3, -180.3], shore[12]]
export const east: Pt[] = [...shore.slice(12), [515.8, -155.9]]

// Timber walk w620580650. Flare the western entrance towards the
// garden, then narrow the last span past the shelter by the pontoon.
export const outside = shore.slice(2, 13)
export const inside = offsetLine(outside, 6.9)
inside[0] = [318, -149.8]
inside[1] = [323, -158.4]
inside[3] = [337, -178.6]
inside[4] = [349, -185.3]
inside[5] = [361, -189.3]
inside[9] = [426.2, -183.4]
inside[10] = [447.9, -177.37]
outside[10] = [lerp(shore[11][0], shore[12][0], 0.56), lerp(shore[11][1], shore[12][1], 0.56)]
// Turn inland around the ramp, then carry the boards under the bridge.
outside.push([461.25, -170.46], [515.45, -152.6])
inside.push([458.57, -165.88], [513.9, -147.93])

// Close the deck inland of the rail, following the timber as it turns
// underneath the bridge. Include the pier as a single continuous edge.
export const quayApron: Pt[] = [
  ...shore.slice(0, 11),
  ...pier.slice(0, -1),
  ...east,
  ...inside.slice().reverse(),
  [307.1, -133.8],
  [305, -120.6],
]

// The western deck follows the game's Marina Reservoir waterline.
// Its north, east and south faces form a viewing balcony. Leave an
// unrailed stretch at the spout so a small durian can enter the bay.
export const photoDeck: Pt[] = [
  [-148, -230],
  [-130, -214],
  [-138, -207],
  [-154, -220],
  [-164, -217],
]
export const photoShore: Pt[] = [
  [-164, -217],
  [-160, -185],
  [-152, -179],
  [-168, -146],
]
export const photoApron: Pt[] = [
  [-181, -215],
  [-171, -221],
  ...photoDeck,
  photoShore[1],
  photoShore[2],
  [-160, -162],
  [-172, -156],
  [-193, -170],
  [-203, -184],
  [-203, -202],
  [-189, -208.5],
]

// Keep a continuous deck across the narrow gaps between the two
// carriageways and the pavements on each bridge. Follow the surveyed
// outside rails in streets/0_-1 (235, 225 and 226), and -1_-1 (513
// and 512), including the continuation alongside paths 2167 and 2146.
// Leave open water to the separate Helix and Jubilee pedestrian spans.
export const bayfrontSlab: Pt[] = [
  [525.9, -410],
  [562, -410],
  [557.1, -239.6],
  [554.2, -140],
  [518, -140],
  [521.1, -244.5],
]
export const esplanadeSlab: Pt[] = [
  [-209.8, -445],
  [-168.3, -445],
  [-196.2, -285],
  [-209.4, -204],
  [-252.6, -204],
  [-237.9, -286.2],
]

// The island outline rounds off these two quays by several metres.
// Check only nearby positions, with no allocations on a physics tick.
function footprint(ring: Pt[]) {
  const { x0, x1, z0, z1 } = box(ring)
  return (x: number, z: number) => x >= x0 && x <= x1 && z >= z0 && z <= z1 && inPoly(x, z, ring)
}
const bay = footprint(quayApron)
const park = footprint(photoApron)
const eastBridge = footprint(bayfrontSlab)
const westBridge = footprint(esplanadeSlab)

export function boardwalk(x: number, z: number) {
  return x < 0 ? park(x, z) || westBridge(x, z) : bay(x, z) || eastBridge(x, z)
}
