import { streetFind } from '../../crumbs'
import type { Item } from '../../items'

// Survey line index, metre along line, prop kind, east/south metres, yaw.
// Stable line/metre IDs survive tile eviction and unrelated placements.
const sites: Record<string, readonly (readonly [number, number, number, number, number, number])[]> = {
  '-2_0': [
    // Tiong Bahru Road and the Outram Road pavement, behind the rail.
    [736, 1, 127, -2464.08, 2.167, 2.253],
    [736, 6, 24, -2460.671, 5.837, 2.853],
    [736, 10, 3, -2458.361, 9.116, 2.253],
    [755, 6, 127, -2097.206, 268.689, -1.212],
    [755, 9, 2, -2099.908, 267.352, -0.612],
    [755, 12, 3, -2102.292, 265.506, -1.212],
    [755, 17, 3, -2106.53, 262.853, -1.212],
    [755, 21, 24, -2110.08, 260.985, -0.612],
    [755, 25, 127, -2113.311, 258.609, -1.212],
    [755, 29, 2, -2116.861, 256.741, -0.612],
    [755, 33, 3, -2120.093, 254.364, -1.212],
    [741, 1, 3, -2091.427, 272.652, 1.923],
    [741, 5, 2, -2087.864, 274.495, 2.523],
    // Path towards Third Hospital Avenue.
    [851, 140, 3, -2291.431, 528.782, 0.338],
    [851, 143, 27, -2290.153, 526.052, 0.938],
    [851, 145, 127, -2288.871, 524.487, 0.338],
  ],
  '-1_0': [
    // The short Outram Road and Outram Park walking links.
    [18, 34, 127, -2017.671, 369.324, 1.916],
    [18, 38, 27, -2014.095, 371.142, 2.516],
    [58, 71, 24, -1987.49, 324.422, 1.063],
    [58, 75, 127, -1984.477, 322.095, 1.035],
  ],
}

export function snackTrails(key: string, add: (x: number, z: number, make: () => Item[]) => void) {
  for (const [line, metre, kind, x, z, yaw] of sites[key] ?? []) {
    add(x, z, () => [streetFind(`snack-trails/${key}/${line}/${metre}`, kind, x, z, yaw, 0.041)])
  }
}
