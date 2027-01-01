import { Art, cream, gold, ink, white, gem } from './art'
import type { makeProp, Item } from './items'
import { portGeometry } from './ships'

export const messTray = 156, canteen = 157, kitbag = 158, bunk = 159, bookOutFerry = 160
export const tekongItems = [
  ['Mess tray', 0.4, 'Rice, veg and one more scoop of gravy.'],
  ['Field bottle', 0.32, 'Water parade!'],
  ['Kitbag', 0.65, 'Everything packed?'],
  ['Double bunk', 2, 'Top or bottom?'],
  ['Book-out ferry', 24, 'Next stop, the mainland!'],
] as const

// A fictional trail on the grass beside the water, shared by free play
// and the walk. The ferry outlasts the pavement layer (63 m).
export const bookOut = { x: 19277, z: -13400, yaw: Math.PI - 0.19, d: 2, hall: false }
export function tekongProps(items: Item[], make: typeof makeProp) {
  const { x, z, yaw } = bookOut
  const c = Math.cos(yaw), s = Math.sin(yaw)
  function place(k: number, ahead: number, side: number, angle = 0, size?: number) {
    const u = x + s * ahead + c * side, v = z - c * ahead + s * side
    items.push(make(`tekong/${k}/${ahead}/${side}`, k, u, v, yaw + angle, size))
  }
  for (let i = 0; i < 12; i++) {
    place(i % 3 === 1 ? canteen : messTray, 3 + i * 1.25, (i % 2 ? 1 : -1) * 0.32, i * 0.47)
  }
  for (let i = 0; i < 14; i++) {
    place(kitbag, 19 + i * 2, i % 2 ? 0.62 : -0.62, i * 0.27)
    place(canteen, 19 + i * 2, i % 2 ? -0.45 : 0.45)
  }
  // Water points and tray carts bridge the gap from kitbags to bunks.
  // Leave the centre open for smaller rolls to double back.
  for (let i = 0; i < 6; i++) {
    place(70, 47 + i * 3, 0.86)
    place(31, 47 + i * 3, -0.86)
    for (const side of [-3.2, 3.2]) place(bunk, 48 + i * 3.2, side, Math.PI / 2)
  }
  for (let i = 0; i < 5; i++) {
    place(74, 20 + i * 4.5, 3.3, Math.PI / 2)
    place(81, [3, 9, 15, 23, 28][i], -5.8)
  }
  // Young palms between the picnic tables and the shore let the player
  // work up to the full-sized trees on the return trip.
  for (let i = 0; i < 10; i++) place(17, 1 + i * 4, 7, i, 3.5 + i * 0.24)
  const ferry = make('tekong/ferry', bookOutFerry, 19262, -13370, 1.31)
  ferry.pavingY = 0
  items.push(ferry)
}

export function tekongModel(k: number) {
  // Reuse the twin-hull passenger boat, leaving the harbour mesh untouched.
  if (k === bookOutFerry) return portGeometry(8, 0).clone().scale(1 / 42, 1 / 42, 1 / 42)
  const a = new Art(), olive = 0x647533, webbing = 0x36492e
  if (k === messTray) {
    a.box(0x9aabbc, 0, 0.05, 0, 1, 0.1, 0.72)
    a.box(0xe1eff5, 0, 0.11, 0, 1, 0.04, 0.72)
    a.box(ink, -0.2, 0.133, 0, 0.5, 0.01, 0.6)
    a.add(gem, white, -0.2, 0.14, 0, 0.48, 0.26, 0.52)
    for (const side of [-1, 1]) {
      a.box(ink, 0.28, 0.133, side * 0.165, 0.34, 0.01, 0.27)
      a.add(gem, side > 0 ? 0x7db339 : 0xd76225, 0.28, 0.15, side * 0.165, 0.32, 0.2, 0.25)
    }
  } else if (k === canteen) {
    a.cyl(olive, 0, 0.38, 0, 0.67, 0.76, 0.47)
    a.cyl(webbing, 0, 0.42, 0, 0.7, 0.21, 0.49)
    a.cyl(olive, 0, 0.79, 0, 0.43, 0.12)
    a.cyl(ink, 0, 0.925, 0, 0.32, 0.15)
    a.box(gold, 0, 0.42, 0, 0.12, 0.14, 0.51)
  } else if (k === kitbag) {
    a.box(olive, 0, 0.25, 0, 0.93, 0.5, 0.49)
    a.box(webbing, 0, 0.14, 0, 1, 0.24, 0.52)
    for (const side of [-1, 1]) {
      a.box(gold, side * 0.24, 0.27, 0, 0.066, 0.54, 0.54)
      a.box(webbing, side * 0.15, 0.58, 0, 0.045, 0.16, 0.06)
    }
    a.box(webbing, 0, 0.66, 0, 0.34, 0.05, 0.06)
  } else {
    for (const side of [-1, 1]) {
      for (const end of [-1, 1]) a.box(ink, end * 0.48, 0.46, side * 0.22, 0.04, 0.92, 0.04)
      a.box(ink, 0, 0.88, side * 0.22, 0.96, 0.03, 0.03)
    }
    for (const y of [0.18, 0.71]) {
      a.box(ink, 0, y, 0, 1, 0.05, 0.48)
      a.box(olive, 0, y + 0.06, 0, 0.94, 0.08, 0.44)
      a.box(cream, -0.34, y + 0.13, 0, 0.2, 0.06, 0.38)
      a.box(webbing, 0.31, y + 0.12, 0, 0.26, 0.04, 0.43)
    }
  }
  return a.geo()
}
