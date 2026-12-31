import { Body, front, plate, reflection, side, wheel, type Face } from '../../coachwork'

// Three silhouettes; the second bank changes only the two-sided LED box.
// Metres until the final normalisation, +X towards the bonnet.
export const fleet = [
  { length: 4.5, height: 1.76, paint: 0x0066de, trim: 0xffcf18, roof: 0x288fff, plate: 'SHD3826K' },
  { length: 4.8, height: 2.06, paint: 0xffb318, trim: 0x173776, roof: 0xffd83d, plate: 'SHA4733C' },
  { length: 5, height: 2.28, paint: 0xfaf8ef, trim: 0x0060c4, roof: 0x0d96bf, plate: 'SHC2659X' },
]
const ink = 0x13263c,
  glass = 0x26547a,
  white = 0xfffdf2

export function cabModel(code: number, far: boolean) {
  const b = new Body()
  const body = (code - 10) % 3,
    hired = code >= 16
  const { length, height, paint, trim, roof } = fleet[body]
  const number = (code - 10) % 6 < 3 ? fleet[body].plate : ['SHD4928T', 'SHA9832E', 'SHC8015Z'][body]
  const l = length / 2,
    r = height - 0.3
  const rear = body ? -l + 0.1 : -1.89,
    back = body ? rear + 0.09 : -0.94
  const brow = [0.44, 0.8, 1.11][body],
    nose = body === 2 ? 1.68 : 1.32
  b.shell(
    [-l + 0.09, l - 0.09, 0.16, 0.82, 0.14],
    [
      [[-l, l, 0.35, 0.92, 0.14], ink],
      [[-l, l, 0.78, 0.92, 0.14], paint],
      [[-l + 0.08, l - 0.12, 0.89, 0.87, 0.14], roof],
    ],
    paint,
  )
  b.shell(
    [rear, nose, 0.88, 0.86, 0.1],
    [
      [
        [back, brow, r - 0.07, 0.73, 0.1],
        [glass, paint],
      ],
      [[back + 0.08, brow - 0.06, r, 0.69, 0.1], roof],
    ],
    roof,
  )
  const lamp = hired ? 0xff3542 : 0x48ff79
  b.box(ink, -0.04, r + 0.14, 0, 0.36, 0.28, 1.06)
  b.box(lamp, -0.04, r + 0.28, 0, 0.37, 0.04, 1.07)
  for (const s of [-1, 1]) {
    const f = side(s, 0.92),
      end = front(s, l)
    const door: Face = (x, y, e) => f(x * s, y, e)
    const sign = front(s, 0.18 - s * 0.04)
    const light = s === 1 ? white : 0xff2846
    b.rect(f, trim, 0, 0.68, length - 0.31, 0.105, 0.003)
    for (const j of [-1, 1]) {
      b.rect(end, light, j * 0.58, 0.655, 0.37, 0.14, 0.006)
      const x = j * l * 0.64
      if (far) b.box(ink, x, 0.32, s * 0.88, 0.58, 0.64, 0.16)
      else wheel(b, x, s, 0.95, 0.34)
    }
    if (far) {
      b.rect(sign, lamp, 0, r + 0.14, 0.94, 0.14, 0.004)
      continue
    }
    b.text(sign, lamp, hired ? 'HIRED' : 'TAXI', 0, r + 0.143, 0.99, 0.19, 0.005)
    b.box(lamp, -0.04, r + 0.16, s * 0.531, 0.27, 0.15, 0.012)
    b.rect(end, ink, 0, 0.54, 0.76, 0.32, 0.005)
    plate(b, front(s, l + 0.01), number, 0.52, 0.55, s === -1)
    b.rect(end, 0xcbe7ed, 0, 0.713, 0.83, 0.031, 0.009)
    if (s === 1) {
      b.rect(end, ink, 0, 0.397, 1.36, 0.084, 0.008)
      for (const j of [-1, 1]) {
        b.rect(end, 0xffae18, j * 0.703, 0.569, 0.11, 0.046, 0.009)
        b.rect(end, white, j * 0.56, 0.396, 0.12, 0.028, 0.011)
      }
    }
    const wind: Face = (u, y, e = 0) => {
      const t = (y - 0.88) / (r - 0.95)
      return [s > 0 ? nose + (brow - nose) * t + e : rear + (back - rear) * t - e, y, -s * u]
    }
    reflection(b, wind, -0.14, (r + 0.81) / 2, 0.89, r - 0.98, 0.009)
    const window: Face = (x, y, e = 0) => [x, y, s * (0.86 - (0.13 * (y - 0.88)) / (r - 0.95) + e)]
    for (const x of body ? [-1.22, -0.03] : [-0.22])
      b.rect(window, ink, x, (r + 0.81) / 2, 0.087, r - 0.95, 0.005)
    for (const x of [-0.6, 0.22]) {
      reflection(b, window, x, (r + 0.81) / 2, 0.51, r - 1, 0.008)
      b.rect(f, ink, x, 0.755, 0.17, 0.03, 0.004)
    }
    b.box(ink, 0.94, 0.96, s * 0.94, 0.15, 0.11, 0.24)
    b.box(paint, 0.97, 0.98, s * 0.98, 0.12, 0.12, 0.2)
    b.rect(f, trim, 0.31, 0.49, 0.78, 0.24, 0.005)
    b.text(door, body === 0 ? ink : white, 'TAXI', 0.31 * s, 0.49, 0.67, 0.15, 0.009)
    b.stroke(f, trim, -l + 0.17, 0.58, -0.71, 0.69, 0.08, 0.006)
    if (body) {
      b.rect(f, ink, -0.02, 0.49, 0.018, 0.5, 0.008)
      b.rect(f, ink, -1.17, 0.749, 1.42, 0.025, 0.009)
      b.rect(f, 0xff3445, -l + 0.21, 0.57, 0.12, 0.36, 0.01)
    }
    if (body === 2) {
      // Low step and a wheelchair roundel on the sliding door.
      b.box(ink, -0.46, 0.17, s * 0.94, 1.34, 0.07, 0.14)
      b.rect(f, trim, -0.51, 0.47, 0.43, 0.42, 0.01)
      for (let j = 0; j < 10; j++) {
        const a = (j * Math.PI) / 5
        b.stroke(
          f,
          white,
          -0.56 + 0.102 * Math.cos(a),
          0.414 + 0.102 * Math.sin(a),
          -0.56 + 0.102 * Math.cos(a + Math.PI / 5),
          0.414 + 0.102 * Math.sin(a + Math.PI / 5),
          0.027,
          0.013,
        )
      }
      b.rect(f, white, -0.555, 0.602, 0.065, 0.066, 0.014)
      b.stroke(f, white, -0.565, 0.55, -0.541, 0.444, 0.037, 0.014)
      b.rect(f, white, -0.479, 0.457, 0.15, 0.033, 0.014)
      b.stroke(f, white, -0.417, 0.463, -0.36, 0.36, 0.034, 0.014)
    }
  }
  return b.geo().scale(1 / length, 1 / length, 1 / length)
}
