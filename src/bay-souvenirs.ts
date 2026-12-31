import { Body, type Face, type P } from './coachwork'
import { cream, gem, gold, ink, red, white } from './art'

export const cub = 142,
  instant = 143,
  postcard = 144,
  charm = 145,
  planter = 146
export const bayItems = [
  ['Merlion cub', 2.32, 'Found the little one!'],
  ['Instant camera', 0.126, 'Say durian!'],
  ['Marina postcard', 0.148, 'Wish you were here!'],
  ['Merlion keyring', 0.086, 'Pocket-sized roar!'],
  ['Flower planter', 1.19, 'Bougainvillea!'],
] as const
export const bayItem = (k: number) => k >= cub && k < cub + bayItems.length
const { sin, cos, PI } = Math
const navy = 0x17324a,
  blue = 0x2b78b1,
  aqua = 0x70e2dc,
  cloud = 0xe9f5f7,
  pink = 0xff6572,
  orange = 0xff972e
const flat: Face = (x, y, d = 0) => [x, d, -y]
const round = (t: number, r: number, y: number): P => [r * cos(t), y, r * sin(t)]
function cubModel(b: Body, far: boolean) {
  // The small, inland-facing statue, on a dark blue crest of waves.
  b.cyl(ink, 0, 0.041, 0, 0.97, 0.082)
  b.cyl(0x2589a4, 0, 0.097, 0, 0.95, 0.089)
  const n = far ? 8 : 13
  for (let j = 0; j < n; j++) {
    const a = (j * 2 * PI) / n,
      x = 0.363 * cos(a),
      z = 0.32 * sin(a)
    b.add(gem, j % 3 ? aqua : blue, x, 0.145, z, 0.207, 0.2, 0.178)
    if (!far) b.add(gem, cloud, x + 0.019, 0.197, z, 0.156, 0.111, 0.134)
  }
  for (let i = 0; i < 4; i++) {
    const x = -0.124 + 0.091 * sin(i * 0.94),
      y = 0.24 + i * 0.101
    b.add(gem, i % 2 ? cloud : 0xb5dce0, x, y, 0, 0.45 - 0.063 * i, 0.296, 0.403 - 0.04 * i)
    if (!far)
      for (const side of [-1, 1])
        for (let j = 0; j < 3; j++) {
          b.add(
            gem,
            j === 1 ? cream : white,
            x - 0.11 + 0.092 * j,
            y - 0.039,
            side * (0.148 - 0.017 * i),
            0.146,
            0.14,
            0.126,
          )
        }
  }
  b.add(gem, white, -0.004, 0.727, 0, 0.472, 0.522, 0.406)
  for (const side of [-1, 1]) {
    b.add(gem, 0xc9e3e9, -0.104, 0.571, side * 0.154, 0.226, 0.328, 0.155)
    b.add(gem, 0xc9e3e9, -0.179, 0.734, side * 0.125, 0.221, 0.312, 0.175)
    b.add(gem, cloud, -0.115, 0.887, side * 0.087, 0.219, 0.22, 0.19)
    b.add(gem, cream, -0.067, 0.883, side * 0.16, 0.141, 0.165, 0.109)
    b.add(gem, ink, 0.157, 0.798, side * 0.109, 0.092, 0.089, 0.066)
    b.add(gem, cream, 0.203, 0.732, side * 0.065, 0.211, 0.113, 0.153)
    b.add(gem, white, -0.252, 0.349, side * 0.164, 0.208, 0.27, 0.12, side * 0.5, -0.47)
  }
  b.add(gem, navy, 0.265, 0.773, 0, 0.116, 0.062, 0.095)
  b.add(gem, 0x435768, 0.224, 0.666, 0, 0.074, 0.075, 0.125)
  b.add(gem, white, 0.155, 0.624, 0, 0.2, 0.073, 0.214)
}
function garden(b: Body, far: boolean) {
  // A row of separate troughs around the cub. Pick them up individually.
  b.shell(
    [-0.434, 0.434, 0, 0.216, 0.059],
    [
      [[-0.497, 0.497, 0.296, 0.282, 0.074], 0xb07551],
      [[-0.5, 0.5, 0.364, 0.286, 0.067], 0xeab68a],
    ],
    0x6b503d,
  )
  const count = far ? 4 : 7
  for (let j = 0; j < count; j++) {
    const x = 0.68 * (j / (count - 1) - 0.5),
      z = 0.087 * sin(j * 5)
    b.add(gem, [0x578736, 0x87b934, 0x4c963f][j % 3], x, 0.469, z, 0.334, 0.369 + 0.055 * (j % 2), 0.402)
    for (let i = 0; i < (far ? 1 : 3); i++)
      b.add(
        gem,
        i === 0 ? 0xee2965 : 0xff78a3,
        x + 0.059 * sin(j + i),
        0.598 + 0.056 * sin(j * 7 + i),
        z + 0.118 * cos(j + i),
        0.127,
        0.114,
        0.126,
      )
  }
}
function camera(b: Body, far: boolean) {
  const edge = 0x195d68
  b.shell(
    [-0.45, 0.45, 0, 0.15, 0.059],
    [
      [[-0.49, 0.49, 0.061, 0.181, 0.062], edge],
      [[-0.5, 0.5, 0.59, 0.184, 0.063], 0x23bdb8],
      [[-0.445, 0.445, 0.67, 0.172, 0.057], aqua],
    ],
    0x8ee8dd,
  )
  b.box(cloud, 0, 0.51, 0.165, 0.943, 0.221, 0.063)
  b.box(edge, -0.287, 0.553, 0.206, 0.19, 0.121, 0.057)
  b.box(0x7adde9, -0.287, 0.556, 0.238, 0.133, 0.084, 0.019)
  b.box(gold, 0.321, 0.534, 0.215, 0.167, 0.101, 0.041)
  b.cyl(pink, -0.321, 0.7, 0, 0.126, 0.091)
  b.box(ink, 0.036, 0.675, 0, 0.468, 0.026, 0.051)
  b.cyl(ink, 0.04, 0.311, 0.227, 0.48, 0.123, 0.48, PI / 2)
  b.cyl(white, 0.04, 0.311, 0.288, 0.417, 0.038, 0.417, PI / 2)
  b.cyl(navy, 0.04, 0.311, 0.321, 0.35, 0.044, 0.35, PI / 2)
  b.cyl(0x367598, 0.04, 0.311, 0.352, 0.221, 0.041, 0.221, PI / 2)
  b.cyl(white, 0.088, 0.37, 0.378, 0.062, 0.018, 0.062, PI / 2)
  if (far) return
  b.cyl(red, -0.318, 0.3, 0.198, 0.121, 0.047, 0.121, PI / 2)
  b.box(navy, -0.177, 0.42, -0.19, 0.45, 0.284, 0.038)
  b.box(0x9bd6dd, -0.177, 0.42, -0.213, 0.389, 0.217, 0.019)
  for (let j = 0; j < 3; j++)
    b.box([pink, orange, gold][j], 0.322, 0.254 + j * 0.071, -0.19, 0.086, 0.053, 0.032)
  b.tube([0.458, 0.467, 0.001], [0.556, 0.332, 0.012], 0.021, ink)
  b.tube([0.556, 0.332, 0.012], [0.45, 0.083, 0.052], 0.021, ink)
}
function card(b: Body, far: boolean) {
  // Tiny screen print of the three towers and the promenade.
  b.box(cream, 0, 0.019, 0, 1, 0.038, 0.692)
  b.box(0x70d8eb, 0, 0.042, -0.032, 0.937, 0.012, 0.548)
  b.box(blue, 0, 0.051, 0.142, 0.938, 0.011, 0.192)
  b.cyl(0xffd939, 0.241, 0.057, -0.153, 0.21, 0.013)
  for (let j = 0; j < 3; j++) {
    const x = -0.322 + 0.168 * j
    b.box(ink, x, 0.062, 0.022, 0.115, 0.018, 0.232)
    b.box(white, x + 0.007, 0.073, 0.012, 0.076, 0.009, 0.241)
    if (!far) for (let n = 0; n < 4; n++) b.box(blue, x + 0.014, 0.079, -0.06 + n * 0.05, 0.062, 0.007, 0.021)
  }
  b.box(navy, -0.145, 0.088, -0.121, 0.63, 0.016, 0.068, 0.043)
  b.box(white, -0.154, 0.099, -0.146, 0.608, 0.01, 0.034, 0.043)
  for (let j = 0; j < 3; j++) b.box(aqua, 0.196 + 0.048 * j, 0.069, 0.138 + j * 0.045, 0.22, 0.013, 0.021)
  if (!far) b.text(flat, red, 'SG', 0.315, -0.032, 0.186, 0.127, 0.098)
}
function keyring(b: Body, far: boolean) {
  const n = far ? 8 : 15
  for (let j = 0; j < n; j++) {
    const a = (j * 2 * PI) / n,
      c = ((j + 1) * 2 * PI) / n
    b.tube(
      [-0.274 + 0.202 * cos(a), 0.057, 0.202 * sin(a)],
      [-0.274 + 0.202 * cos(c), 0.057, 0.202 * sin(c)],
      0.029,
      gold,
      5,
    )
  }
  b.box(ink, -0.041, 0.053, 0, 0.161, 0.053, 0.115)
  b.cyl(red, 0.217, 0.055, 0, 0.595, 0.109)
  b.cyl(gold, 0.217, 0.113, 0, 0.533, 0.021)
  b.cyl(0x1683a0, 0.217, 0.126, 0, 0.468, 0.015)
  b.add(gem, white, 0.204, 0.145, -0.047, 0.247, 0.113, 0.299)
  b.add(gem, cream, 0.309, 0.146, -0.052, 0.172, 0.092, 0.107)
  b.add(gem, ink, 0.254, 0.197, -0.09, 0.051, 0.033, 0.051)
  b.add(gem, aqua, 0.203, 0.149, 0.111, 0.281, 0.077, 0.121)
  if (!far) b.add(gem, white, 0.121, 0.153, 0.065, 0.126, 0.082, 0.153)
}
export function bayModel(k: number, far = false) {
  const b = new Body()
  switch (k) {
    case cub:
      cubModel(b, far)
      break
    case planter:
      garden(b, far)
      break
    case instant:
      camera(b, far)
      break
    case postcard:
      card(b, far)
      break
    case charm:
      keyring(b, far)
      break
    default:
      throw new Error('Unknown souvenir ' + k)
  }
  const geo = b.geo()
  geo.computeBoundingBox()
  const { min, max } = geo.boundingBox!
  const w = Math.max(max.x - min.x, max.z - min.z, max.y - min.y)
  return geo.translate(-(max.x + min.x) * 0.5, -min.y, -(max.z + min.z) * 0.5).scale(1 / w, 1 / w, 1 / w)
}
