import { makeProp, type Item } from './items'
import { mulberry } from './geo'
import { theta, world } from './market'

// Each recipe is a small scene in the order a 60 cm durian can take it.
// The first two fit immediately. A bottle, parcel or piece of fruit on
// the same line helps with the next step up. Only a wide path gets the
// last object, placed to one side so the centre line remains playable.
const street = [
  [1, 2, 37, 29],
  [4, 123, 83, 124],
  [3, 24, 126, 8],
  [2, 1, 126, 128],
  [121, 120, 122, 125],
  [123, 127, 83, 124],
  [24, 3, 37, 128],
  [1, 127, 126, 29],
  [4, 121, 83, 125],
  [127, 1, 37, 124],
  [90, 90, 87, 11],
  [24, 3, 5, 30],
]
const hawker = [
  [2, 1, 126, 128],
  [127, 3, 37, 45],
  [24, 27, 37, 128],
  [90, 90, 87, 11],
  [90, 4, 89, 6],
  [27, 1, 5, 29],
  [1, 3, 37, 8],
  [90, 90, 6, 30],
  [90, 27, 87, 30],
  [127, 24, 126, 11],
]
const commute = [
  [123, 1, 126, 124],
  [1, 123, 83, 125],
  [123, 127, 37, 124],
  [24, 1, 126, 11],
  [2, 3, 37, 128],
  [123, 4, 83, 124],
  [127, 1, 126, 125],
]
const estate = [
  [121, 120, 122, 125],
  [79, 121, 83, 125],
  [120, 127, 122, 124],
  [1, 27, 37, 128],
  [90, 1, 87, 29],
  [3, 24, 126, 45],
  [120, 79, 83, 125],
  [2, 1, 37, 128],
]
// Park paths have small windfalls and games rather than road litter.
// Keep the tiny toys within reach and the kite or hamper on the verge.
const park = [
  [130, 131, 132, 140],
  [131, 130, 132, 125],
  [132, 130, 131, 140],
  [133, 133, 138, 139],
  [136, 135, 139, 141],
  [137, 134, 83, 140],
  [135, 136, 137, 141],
  [134, 137, 126, 140],
  [133, 130, 139, 138],
  [130, 132, 134, 141],
  [136, 137, 122, 141],
  [131, 132, 130, 139],
  [134, 135, 139, 140],
  [137, 133, 138, 139],
  [79, 79, 83, 125],
  [121, 79, 122, 83],
  [4, 1, 83, 125],
  [121, 120, 122, 125],
  [120, 79, 83, 124],
  [79, 4, 122, 83],
  [121, 4, 83, 125],
]
const shops = [
  [123, 127, 37, 29],
  [123, 1, 126, 124],
  [27, 24, 83, 124],
  [3, 2, 37, 128],
  [1, 127, 126, 11],
  [2, 24, 37, 128],
  [127, 4, 126, 125],
]
const doorstep = [
  [120, 121, 122],
  [2, 1, 126],
  [127, 24, 37],
  [79, 120, 122],
  [1, 27, 126],
]
// A matching snack, playmate or drink for each kind that can lead
// the wider groups. The carrier and its small items travel together.
const withFirst: Record<number, number> = {
  1: 27,
  2: 3,
  3: 1,
  4: 24,
  24: 127,
  27: 1,
  79: 121,
  90: 90,
  120: 121,
  121: 79,
  123: 127,
  127: 2,
  130: 132,
  131: 130,
  132: 131,
  133: 133,
  134: 137,
  135: 136,
  136: 135,
  137: 134,
}
const choices = [street, hawker, commute, estate, park, shops, doorstep]

// See build_crumbs.py. Each string belongs to a 64 m square within an
// existing street tile. The optional supplement follows that tile's life.
export type Crumbs = Record<number, string>
const digits = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'
const code = new Uint8Array(128)
for (let i = 0; i < digits.length; i++) code[digits.charCodeAt(i)] = i
const floors = [0.041, -0.048, -0.036, -0.029, -0.014, -0.021, -0.026, 0.045]

// The mesh of a flat card or folded umbrella is much lower than its
// longest side. Don't put a wall in front of the player at shoulder height.
function height(k: number) {
  switch (k) {
    case 130:
      return 0.19
    case 131:
      return 0.25
    case 132:
      return 0.41
    case 134:
      return 0.55
    case 135:
      return 0.541
    case 136:
      return 0.298
    case 137:
      return 0.245
    case 138:
      return 0.28
    case 139:
      return 0.19
    case 140:
      return 0.9
    case 141:
      return 0.161
    case 120:
      return 0.25
    case 123:
      return 0.058
    case 124:
      return 0.21
    case 127:
      return 0.31
    default:
      return 1
  }
}
export function streetFind(id: string, k: number, x: number, z: number, yaw: number, floor: number) {
  const it = makeProp(id, k, x, z, yaw)
  it.pavingY = floor
  if (k >= 120) it.height = height(k) * it.s
  if (k === 122 || k === 128 || k === 133 || k === 139) it.r = it.s * 0.48
  return it
}

function breakfastFinds() {
  const p: Item[] = []
  // Two clear strips beside the breakfast queues. Keep the parking
  // cutout, the exit landing and the mouth of the side road open.
  // The order is independent of both the stall IDs and the produce.
  for (const [i, [f, r, ...row]] of [
    [6.72, -4.5, 1, 2, 127, 126, 37, 29],
    [16.18, -4.46, 123, 24, 127, 124],
    [18.83, -4.74, 90, 90, 5, 6],
    [27.37, -4.51, 1, 3, 27, 126],
    [30.81, -4.88, 127, 3, 37, 45],
    [36.32, -5.7, 90, 24, 5, 87, 29],
    [43.63, -6.77, 1, 24, 126, 127],
    [46.29, -6.79, 5, 90, 87],
    [53.9, -6.82, 1, 127],
    [61.88, -6.69, 3, 27, 126, 37],
    [65.92, -4.32, 127, 1, 126, 37],
    [68.41, -4.35, 24, 3, 27, 29],
    [70.97, -4.36, 123, 1, 124],
    [76.84, -4.43, 120, 121, 122, 125],
    [79.78, -4.53, 27, 24, 37, 1, 126],
    [83.4, -4.44, 1, 3, 127, 126, 37, 128],
    [87.24, -4.35, 123, 2, 124],
    [93.93, -4.56, 127, 2, 126],
    [98.97, -5.04, 1, 24],
    [2.05, 9.28, 2, 1, 127],
    [11.24, 9.16, 27, 3, 37, 128],
    [18.92, 9.24, 3, 24, 2, 29],
    [25.98, 9.21, 1, 127, 126],
    [35.28, 9.08, 4, 1, 83, 124],
    [42.7, 9.4, 2, 3, 126, 45],
    [56.28, 9.2, 24, 27, 127],
    [62.19, 8.99, 123, 127, 126, 124],
    [69.58, 9.38, 2, 3, 1],
    [74.08, 9.12, 120, 121, 122],
    [78.59, 8.97, 127, 24, 37, 128],
    [86.66, 9.14, 3, 1, 37, 45],
    [93.93, 9.21, 24, 27],
    [97.75, 9.05, 1, 2, 126],
  ].entries()) {
    for (const [j, k] of row.entries()) {
      const angle = i * 2.41 + j * 1.13
      const a = world(f + j * 0.406 + (k === 128 ? 0.26 : 0), r + 0.104 * Math.sin(angle))
      p.push(streetFind('breakfast/' + i + '/' + j, k, a.x, a.z, theta + angle, 0.068))
    }
  }
  return p
}

export function decodeCrumbs(i: number, j: number, packed: string) {
  const items: Item[] = []
  for (let at = 0; at + 4 < packed.length; at += 5) {
    let v = 0
    for (let n = 4; n >= 0; n--) v = (v << 6) | code[packed.charCodeAt(at + n)]
    const u = (v & 511) + 512 * i,
      w = ((v >> 9) & 511) + 512 * j
    const a = (((v >> 18) & 15) * Math.PI) / 16
    const floor = (v >> 22) & 7,
      theme = (v >> 25) & 7,
      room = v >> 28
    const rand = mulberry(Math.imul(u, 49781993) ^ Math.imul(w, 2891336453))
    const pool = choices[theme]
    const row = pool[Math.floor(rand() * pool.length)]
    // Stable per location, independent of tile order and neighbouring finds.
    const key = 'crumb/' + ((u + 262144) * 524288 + w + 262144).toString(36) + '/'
    const reverse = rand() > 0.5 ? 1 : -1
    const c = reverse * Math.cos(a),
      s = reverse * Math.sin(a)
    function add(slot: number, f: number, r: number, k = row[slot]) {
      items.push(
        streetFind(
          key + slot,
          k,
          u * 0.125 + c * f - s * r,
          w * 0.125 + s * f + c * r,
          rand() * Math.PI * 2,
          floors[floor],
        ),
      )
    }
    if (!room) add(0, 0, 0)
    else if (room === 1) {
      add(0, -0.189, -0.058)
      add(1, 0.189, 0.058)
    } else {
      const offset = 0.619 + rand() * 0.173
      add(0, -offset, rand() * 0.29 - 0.145)
      add(1, 0, 0)
      add(2, offset, rand() * 0.29 - 0.145)
      // Keep the two mouths of a through block clear even at 60 cm.
      const carrier = theme !== 6 && rand() < (theme === 4 ? 0.38 : theme === 1 ? 0.87 : 0.63)
      const side = rand() < 0.5 ? -1 : 1
      if (carrier) add(3, 0, side * (row[3] === 11 ? 0.561 : 0.59))
      // At street height a straight line disappears behind the husk.
      // Stagger the next two within a 60 cm durian's reach. In a busy
      // group they sit on the free side of the bags and fruit crates.
      if (theme === 6 || rand() < (theme === 4 ? 0.47 : 0.8)) {
        add(4, 0.37, -side * 0.565, withFirst[row[0]])
        if (theme === 6 || rand() < 0.52) add(5, -0.385, (carrier ? -side : side) * 0.51, row[1])
      }
    }
  }
  return items
}

// A stationary compass search must fit in the cache, including both
// 1 m fringes and any partial 64 m squares at the edges.
export const footpathLookahead = 160
const cacheSize = (1 + Math.ceil((2 * (footpathLookahead + 1)) / 64)) ** 2

// A refresh crosses a few square boundaries at most. Materialise just
// those squares, not all the potential objects on a 2 km survey tile.
export class FootpathFinds {
  private breakfast?: Item[]
  private tiles = new Map<string, Crumbs>()
  private ready = new Map<number, Item[]>()
  add(key: string, data: Crumbs) {
    this.tiles.set(key, data)
  }
  remove(key: string) {
    this.tiles.delete(key)
    const [x, z] = key.split('_').map(Number)
    for (const id of this.ready.keys()) {
      const i = Math.floor((id + 1024) / 2048),
        j = id - i * 2048
      if (Math.floor(i / 32) === x && Math.floor(j / 32) === z) this.ready.delete(id)
    }
  }
  private cell(i: number, j: number) {
    const id = i * 2048 + j
    const old = this.ready.get(id)
    if (old) return old
    const key = Math.floor(i / 32) + '_' + Math.floor(j / 32)
    const packed = this.tiles.get(key)?.[(i & 31) + 32 * (j & 31)]
    if (!packed) return
    const batch = decodeCrumbs(i, j, packed)
    if (this.ready.size >= cacheSize) this.ready.delete(this.ready.keys().next().value!)
    this.ready.set(id, batch)
    return batch
  }
  // The tile at the market entrance spans both sides of the breakfast
  // queue. Decode a square at a time before stepping onto the pavement.
  *warmExit(x: number, z: number) {
    if (!this.breakfast) {
      this.breakfast = breakfastFinds()
      yield
    }
    for (let i = Math.floor((x - 42) / 64); i <= Math.floor((x + 42) / 64); i++)
      for (let j = Math.floor((z - 42) / 64); j <= Math.floor((z + 42) / 64); j++) {
        if (!this.ready.has(i * 2048 + j) && this.cell(i, j)) yield
      }
  }
  around(x: number, z: number, d: number, r = Math.min(66, Math.max(24, d * 5.6))) {
    const items: Item[] = []
    if (d > 36) return items
    const include = (cell: Item[]) => {
      for (const item of cell) {
        if (item.s < 0.021 * d) continue
        if ((item.x - x) ** 2 + (item.z - z) ** 2 <= r * r) items.push(item)
      }
    }
    // Keep the queue available even if the regional download fails.
    if (Math.abs(x + 2603) < 50 + r && Math.abs(z - 43) < 45 + r)
      include((this.breakfast ??= breakfastFinds()))
    if (!this.tiles.size) return items
    for (let i = Math.floor((x - r - 1) / 64); i <= Math.floor((x + r + 1) / 64); i++) {
      for (let j = Math.floor((z - r - 1) / 64); j <= Math.floor((z + r + 1) / 64); j++) {
        const cell = this.cell(i, j)
        if (cell) include(cell)
      }
    }
    return items
  }
}
