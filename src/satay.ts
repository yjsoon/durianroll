import { cream, gold, ink, red, teal, white } from './art'
import { Body, front, side, type P } from './coachwork'
import type { Item, makeProp } from './items'

export const ketupat = 164, peanutSauce = 165, satay = 166, satayCart = 167
export const satayItems = [
  ['Ketupat', 0.16, 'Unwrap the rice!'],
  ['Peanut sauce', 0.18, 'Extra gravy, please!'],
  ['Satay sticks', 0.235, 'Hot off the grill!'],
  ['Satay cart', 2.3, 'Last order!'],
] as const

// Along Boon Tat Street, with Lau Pa Sat on the left. Keep the stalls on
// the forecourt, off the live traffic lanes and the market's main entrance.
export const supperStart = { x: -657.136, z: 509.713, yaw: 2.1122, d: 0.6, hall: false }
export function supperProps(items: Item[], make: typeof makeProp) {
  const { x, z, yaw } = supperStart
  const c = Math.cos(yaw), s = Math.sin(yaw)
  function place(k: number, ahead: number, offset: number, angle = 0) {
    const u = x + s * ahead + c * offset, v = z - c * ahead + s * offset
    const id = `satay/${k}/${Math.round(ahead * 100)}/${Math.round(offset * 100)}`
    items.push(make(id, k, u, v, Math.PI / 2 - yaw + angle))
  }
  for (const f of [6, 14, 31, 38]) place(satayCart, f, 3.1, Math.PI)
  for (const f of [3, 10, 18, 28, 35]) {
    place(satayCart, f, -3.1)
    place(12, f, 3) // hawker table
    for (const end of [-1, 1]) place(8, f + end, 3)
  }

  // Juice gets a 60 cm roll into the rice. Work up to the 94 cm skewers,
  // then build a streak down the aisle to reach the 1.56 m tray.
  for (const end of [-1, 1]) {
    place(27, 2.8 + end * 0.28, end * 0.26)
    place(ketupat, 4.5 + end * 0.25, end * 0.32, end * 0.46)
    place(peanutSauce, 6 + end * 0.3, end * 0.35)
    place(27, 8 + end * 0.24, end * 0.35)
  }
  for (let i = 0; i < 5; i++) {
    for (const end of [-1, 1]) place(satay, 10 + i * 3.5 + end * 0.31, end * 0.43, end * 0.63)
    place(i % 2 ? ketupat : peanutSauce, 11.7 + i * 3.5, i % 2 ? 0.22 : -0.22)
  }
  place(28, 28.5, 0, 0.3)
}

export function satayModel(k: number, far: boolean) {
  const b = new Body()
  const leaf = 0x478533, lime = 0xa7da42, roast = 0xb2491d, ember = 0xff7022
  if (k === ketupat) {
    // A woven palm-leaf parcel balanced on its edge, with two free ends.
    const n = far ? 2 : 4
    const point = (u: number, v: number, z: number): P => [0.46 * (u + v - 1), 0.46 * (1 + u - v), z]
    for (const sign of [-1, 1]) {
      const z = sign * 0.21
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
        const u = i / n, v = j / n, step = 1 / n
        const patch = [point(u, v, z), point(u, v + step, z), point(u + step, v + step, z), point(u + step, v, z)]
        b.face((i + j) % 2 ? lime : leaf, ...(sign === 1 ? patch : patch.reverse()))
      }
      b.box(sign === 1 ? lime : leaf, 0.135 * sign, 0.92, 0, 0.27, 0.08, 0.08, 0, sign * 0.45)
    }
    const rim = (z: number) => [point(0, 0, z), point(1, 0, z), point(1, 1, z), point(0, 1, z)]
    b.connect(rim(-0.21), rim(0.21), [0x78ac30, 0xd0e65a])
  } else if (k === peanutSauce) {
    // Shallow green melamine bowl, crushed peanuts and a swirl of chilli oil.
    const n = far ? 8 : 16
    const ring = (r: number, y: number) => Array.from({ length: n }, (_, i): P => {
      const angle = i * Math.PI * 2 / n
      return [r * Math.cos(angle), y, r * Math.sin(angle)]
    })
    const foot = ring(0.3, 0), lip = ring(0.5, 0.4), sauce = ring(0.45, 0.38)
    b.face(leaf, ...foot)
    b.connect(foot, lip, leaf)
    b.connect(lip, sauce, lime)
    b.face(roast, ...sauce.reverse())
    if (!far) for (let i = 0; i < 18; i++) {
      const a = i * 0.72, r = 0.1 + i * 0.016
      b.box(i % 3 ? gold : ember, r * Math.cos(a), 0.39, r * Math.sin(a), 0.07, 0.028, 0.045, -a)
    }
  } else if (k === satay) {
    b.box(leaf, 0, 0.025, 0, 1, 0.05, 0.72)
    for (const i of [-1, 0, 1]) {
      const z = i * 0.17
      b.box(cream, 0, 0.115, z, 0.96, 0.035, 0.035)
      if (far) b.box(ember, 0.12, 0.12, z, 0.61, 0.14, 0.14)
      else for (let j = 0; j < 4; j++) {
        const x = -0.12 + j * 0.153
        b.box(j % 2 ? 0xe98922 : roast, x, 0.122, z, 0.16, 0.134, 0.145, (j - 1) * 0.06, 0.12)
        b.ground(0x69321e, x + 0.02, 0.196, z, 0.025, 0.117, -0.12)
      }
    }
    if (!far) for (const x of [-0.33, 0.17]) {
      b.cyl(leaf, x, 0.086, 0.259, 0.19, 0.07)
      b.cyl(lime, x, 0.125, 0.259, 0.153, 0.012)
    }
  } else {
    // One instanced pushcart. Cook over charcoal on the left, serve on the right.
    b.box(teal, 0, 0.237, 0, 0.86, 0.306, 0.38)
    b.box(cream, 0, 0.4, 0, 0.92, 0.04, 0.44)
    for (const x of [-0.37, 0.37]) {
      b.box(ink, x, 0.66, -0.11, 0.026, 0.48, 0.026)
      for (const z of [-0.16, 0.16]) b.tube([x, 0.073, z - 0.03], [x, 0.073, z + 0.03], 0.073, ink, 8, true)
    }
    b.box(red, 0, 0.90, 0, 1, 0.2, 0.49)
    b.box(gold, 0, 0.80, 0, 1, 0.026, 0.49)
    b.box(ink, -0.13, 0.45, 0, 0.51, 0.06, 0.31)
    b.ground(ember, -0.13, 0.482, 0, 0.476, 0.28)
    if (!far) {
      const board = side(1, 0.245)
      b.text(board, cream, 'SATAY', 0, 0.91, 0.69, 0.114, 0.002)
      b.text(front(1, 0.5), gold, 'SATAY', 0, 0.91, 0.43, 0.09, 0.002)
      const end = front(-1, 0.5), panel = side(1, 0.19)
      // Three bamboo skewers painted on the awning and service hatch.
      for (const i of [-1, 0, 1]) {
        const y = 0.91 + i * 0.053
        b.rect(end, cream, 0, y, 0.37, 0.012, 0.002)
        b.stroke(panel, cream, -0.11 + i * 0.1, 0.15, 0.04 + i * 0.1, 0.325, 0.013, 0.002)
        for (let j = 0; j < 3; j++) {
          b.rect(end, gold, -0.035 + j * 0.081, y, 0.07, 0.039, 0.004)
          b.stroke(panel, gold, -0.053 + i * 0.1 + j * 0.03, 0.217 + j * 0.035,
            -0.03 + i * 0.1 + j * 0.03, 0.244 + j * 0.035, 0.048, 0.004)
        }
      }
      for (const sign of [-1, 1]) {
        b.rect(panel, cream, sign * 0.315, 0.267, 0.14, 0.016, 0.002)
        b.rect(panel, gold, sign * 0.315, 0.218, 0.14, 0.029, 0.002)
        for (let i = 0; i < 4; i++) b.rect(board, gold, sign * 0.42, 0.837 + i * 0.046, 0.038, 0.024, 0.002)
      }
      for (let i = 0; i < 8; i++) {
        const x = -0.34 + i * 0.06
        b.box(cream, x, 0.5, 0.05, 0.013, 0.013, 0.36)
        b.box(i % 2 ? roast : gold, x, 0.5, -0.04, 0.046, 0.042, 0.19)
      }
      for (const i of [-1, 1]) {
        b.cyl(i < 0 ? red : gold, 0.275 + i * 0.054, 0.48, 0, 0.072, 0.12)
        b.cyl(white, 0.275 + i * 0.054, 0.55, 0, 0.026, 0.04)
      }
    }
  }
  return b.geo()
}
