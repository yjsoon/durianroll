// Where the lights sit on each hull that sails the harbour routes. Units are
// the metres of `harbourTypes`, the same local frame as `portGeometry`: bow at
// +X, starboard at +Z. The drawn instance matrix adds scale, course and swell.
import { harbourTypes } from '../../harbour'

export const masthead = 0,
  port = 1,
  starboard = 2,
  stern = 3
export type Lamp = [kind: number, x: number, y: number, z: number]
/** A row of equal panes on one flat wall, facing ±X (axis 0) or ±Z (axis 2). */
export type Row = {
  axis: 0 | 2
  side: 1 | -1
  at: number
  y: number
  height: number
  mid: number
  pitch: number
  count: number
  width: number
  color: number
  /** Share of panes with someone at home. */
  share: number
}
export type Fittings = { lamps: Lamp[]; rows: Row[]; size: number }

const bridge = 0xffe0a6,
  cabin = 0xffb45e

function freighter(idx: number): Fittings {
  const { length: l, width: w, height: h } = harbourTypes[idx]
  const deck = h * (idx <= 1 ? 0.23 : 0.3),
    x = -l * 0.322,
    L = l * 0.093,
    H = (h - deck) * 0.814
  const rows: Row[] = []
  for (const side of [-1, 1] as const) {
    // Between the painted mullions of the wheelhouse.
    const y = deck + H * 0.803,
      height = H * 0.1
    rows.push(
      { axis: 0, side, at: x + side * L * 0.525, y, height, mid: 0, pitch: w * 0.119, count: 6, width: w * 0.09, color: bridge, share: 1 },
      { axis: 2, side, at: side * w * 0.475, y, height, mid: x, pitch: L * 0.19, count: 4, width: L * 0.15, color: bridge, share: 1 },
    )
    for (const f of [0.279, 0.479])
      rows.push(
        { axis: 0, side, at: x + side * L * 0.445, y: deck + H * f, height: H * 0.06, mid: 0, pitch: w * 0.115, count: 5, width: w * 0.05, color: cabin, share: 0.6 },
        { axis: 2, side, at: side * w * 0.317, y: deck + H * f, height: H * 0.06, mid: x, pitch: L * 0.21, count: 4, width: L * 0.1, color: cabin, share: 0.6 },
      )
  }
  return {
    size: l > 100 ? 0.42 : 0.3,
    lamps: [
      [masthead, l * 0.427, deck + h * 0.275, 0],
      [masthead, x, deck + H * 1.23, 0],
      [port, x, deck + H * 1.03, -w * 0.47],
      [starboard, x, deck + H * 1.03, w * 0.47],
      [stern, -l * 0.488, deck + 1.6, 0],
    ],
    rows,
  }
}

function carCarrier(): Fittings {
  const { length: l, width: w, height: h } = harbourTypes[5]
  const x = l * 0.296,
    rows: Row[] = []
  for (const side of [-1, 1] as const)
    rows.push(
      { axis: 0, side, at: x + side * l * 0.0425, y: h * 0.934, height: h * 0.024, mid: 0, pitch: w * 0.13, count: 6, width: w * 0.105, color: bridge, share: 1 },
      { axis: 2, side, at: side * w * 0.438, y: h * 0.934, height: h * 0.024, mid: x, pitch: l * 0.02, count: 4, width: l * 0.015, color: bridge, share: 1 },
      { axis: 2, side, at: side * w * 0.485, y: h * 0.77 + 0.59, height: 1.1, mid: 0, pitch: 6, count: 24, width: 2.8, color: cabin, share: 0.4 },
    )
  return {
    size: 0.42,
    lamps: [
      [masthead, x + l * 0.036, h * 0.985, 0],
      [masthead, -l * 0.211, h * 1.02, 0],
      [port, x, h * 0.955, -w * 0.45],
      [starboard, x, h * 0.955, w * 0.45],
      [stern, -l * 0.502, h * 0.55, 0],
    ],
    rows,
  }
}

function tug(): Fittings {
  const { length: l, width: w, height: h } = harbourTypes[7]
  const x = l * 0.132,
    y = h * 0.212 + 5.235,
    rows: Row[] = []
  for (const side of [-1, 1] as const)
    rows.push(
      { axis: 0, side, at: x + side * (l * 0.145 + 0.1), y, height: 1.1, mid: 0, pitch: 1.75, count: 4, width: 1.45, color: bridge, share: 1 },
      { axis: 2, side, at: side * (w * 0.3775 + 0.12), y, height: 1.1, mid: x, pitch: l * 0.058, count: 5, width: 1.25, color: bridge, share: 1 },
    )
  return {
    size: 0.2,
    lamps: [
      [masthead, 3.63, 13.95, 0],
      [port, 4, 10.05, -4],
      [starboard, 4, 10.05, 4],
      [stern, -l * 0.475, h * 0.212 + 1.1, 0],
    ],
    rows,
  }
}

function ferry(): Fittings {
  const { length: l, width: w, height: h } = harbourTypes[8]
  const level = h * 0.235 * 1.099,
    rows: Row[] = []
  for (const side of [-1, 1] as const)
    rows.push(
      { axis: 2, side, at: side * (w * 0.47 + 0.13), y: level + 1.38, height: 0.86, mid: 0, pitch: (l * 0.684) / 12, count: 12, width: 1.85, color: cabin, share: 0.85 },
      { axis: 2, side, at: side * (w * 0.355 + 0.13), y: level + 3.71, height: 0.86, mid: -l * 0.059, pitch: (l * 0.474) / 7, count: 7, width: 2.3, color: cabin, share: 0.7 },
      { axis: 2, side, at: side * (w * 0.335 + 0.04), y: 6.15, height: 0.95, mid: l * 0.193, pitch: 1.9, count: 3, width: 1.6, color: bridge, share: 1 },
    )
  rows.push(
    { axis: 0, side: 1, at: l * 0.263 + 0.04, y: 6.15, height: 0.95, mid: 0, pitch: 1.45, count: 4, width: 1.2, color: bridge, share: 1 },
    // The large aft windows either side of the boarding door.
    { axis: 0, side: -1, at: -l * 0.3455, y: 4.03, height: 1, mid: 0, pitch: 4.7, count: 2, width: 2.5, color: cabin, share: 1 },
  )
  return {
    size: 0.2,
    lamps: [
      [masthead, 3, h + 0.15, 0],
      [port, 7.3, 7.62, -2.95],
      [starboard, 7.3, 7.62, 2.95],
      [stern, -l * 0.45, 3.1, 0],
    ],
    rows,
  }
}

const cache: (Fittings | undefined)[] = []
/** Barges, liners and supply vessels never sail a route, so they carry none. */
export function fittings(idx: number) {
  if (idx < 0 || idx > 8) return
  return (cache[idx] ??= idx === 5 ? carCarrier() : idx === 7 ? tug() : idx === 8 ? ferry() : freighter(idx))
}
