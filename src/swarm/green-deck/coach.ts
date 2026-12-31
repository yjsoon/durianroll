// An open coach body with a cabin inside. Metres, +X nose, -Z kerb, as in
// bus-body.ts. Windows are real openings, so parallax, sunlight and the view
// through to the far pavement come from the geometry. No transparency.
import { side, type Body, type Face, type P, type Section } from '../../coachwork'
import { cabin } from './cabin'

const wide = 1.273
const mask = 0x0c1725,
  jet = 0x121d31,
  steel = 0x9eabb1,
  gold = 0xffbd2e
const sides = [-1, 1] as const

export type Plan = {
  deck: boolean
  ev: boolean
  doors: readonly number[]
  open: boolean
  seed: number
}
// [side, rear, front, sill, head, bays]
type Glass = [side: number, from: number, to: number, lo: number, hi: number, bays: number]
// Straight stairs rise towards the tail behind the driver's cab.
export const stairs = { rear: 0.93, front: 3.24 }

export function glazing({ deck, ev, doors }: Plan): Glass[] {
  const lo = deck ? 1.156 : 1.067,
    hi = deck ? 2.235 : 2.274
  const back = ev ? -5.153 : -4.955,
    exit = doors[1]
  const list: Glass[] = [
    [-1, ev ? -3.846 : back, exit - 0.76, lo, hi, ev ? 2 : 3],
    [-1, exit + 0.76, 4.187, lo, hi, 3],
    [1, 4.47, 5.56, 0.93, 2.2, 1],
  ]
  if (deck) {
    list.push([1, back, stairs.rear - 0.03, lo, hi, 5], [1, stairs.front + 0.03, 4.4, lo, hi, 1])
    // A triangular landing window, masked diagonally below.
    list.push([1, 1.72, 2.72, 1.32, 2.16, 1])
    for (const s of sides) list.push([s, -5.62, 5.44, 2.87, 3.906, 9])
  } else list.push([1, back, 4.4, lo, hi, 8])
  return list
}

// From across the road the cabin is a pale ceiling over a row of blue seats.
export function farGlass(b: Body, f: Face, y: number, h: number, bays: number) {
  b.rect(f, 0x7f9da6, 0, y + h * 0.21, 11.13, h * 0.58, 0.015)
  b.rect(f, 0x34597d, 0, y - h * 0.29, 11.13, h * 0.42, 0.015)
  for (let i = 1; i < bays; i++) b.rect(f, mask, -5.565 + (i * 11.13) / bays, y, 0.07, h, 0.02)
}

function outline([l, r, y, w, d]: Section): P[] {
  return [
    [l + d, y, -w],
    [r - d, y, -w],
    [r, y, -w + d],
    [r, y, w - d],
    [r - d, y, w],
    [l + d, y, w],
    [l, y, w - d],
    [l, y, -w + d],
  ]
}

// Same rings as Body.shell. The two long walls skip any opening, and the nose
// is left out behind each windscreen.
function hull(b: Body, bottom: Section, layers: [Section, number][], roof: number, plan: Plan, panes: Glass[]) {
  const holes: Glass[] = panes.concat(plan.doors.map((x) => [-1, x - 0.634, x + 0.634, 0.306, 2.24, 1]))
  let low = outline(bottom)
  b.face(0x24394c, ...[...low].reverse())
  for (const [top, paint] of layers) {
    const next = outline(top),
      y0 = low[0][1],
      y1 = next[0][1]
    const screen = (y0 > 0.9 && y1 < 2.3) || (plan.deck && y0 > 2.8 && y1 < 4)
    for (let i = 0; i < 8; i++) {
      const j = (i + 1) % 8
      if (screen && i === 2) continue
      const wall = i === 0 ? -1 : i === 4 ? 1 : 0
      if (!wall || y0 < 0.3 || y1 > 4) {
        // Black corner posts join the side glass to the windscreen.
        b.face(screen && (i === 1 || i === 3) ? mask : paint, low[i], next[i], next[j], low[j])
        continue
      }
      const a = wall < 0 ? [low[0], low[1], next[0], next[1]] : [low[5], low[4], next[5], next[4]]
      const end = (k: number, y: number) => a[k][0] + ((a[k + 2][0] - a[k][0]) * (y - y0)) / (y1 - y0)
      const cut = holes.filter((h) => h[0] === wall && h[3] < y1 && h[4] > y0)
      const ys = [y0, y1, ...cut.flatMap((h) => [h[3], h[4]])].filter((y) => y >= y0 && y <= y1)
      ys.sort((m, n) => m - n)
      for (let k = 1; k < ys.length; k++) {
        const u = ys[k - 1],
          v = ys[k]
        if (v - u < 1e-6) continue
        const row = cut.filter((h) => h[3] <= u && h[4] >= v).sort((m, n) => m[1] - n[1])
        let from = [end(0, u), end(0, v)]
        for (const to of [...row.map((h) => [h[1], h[1], h[2]]), [end(1, u), end(1, v), 0]]) {
          if (to[0] > from[0])
            b.face(paint, [from[0], u, wall * wide], [to[0], u, wall * wide], [to[1], v, wall * wide], [from[1], v, wall * wide])
          from = [to[2], to[2]]
        }
      }
    }
    low = next
  }
  b.face(roof, ...low)
}

function windows(b: Body, [s, from, to, lo, hi, bays]: Glass, seed: number) {
  const f = side(s, wide),
    mid = (from + to) / 2,
    span = to - from
  b.rect(f, mask, mid, lo - 0.012, span + 0.06, 0.07, 0.01)
  b.rect(f, mask, mid, hi + 0.012, span + 0.06, 0.07, 0.01)
  // The rubber sill has a little depth when you roll right up to it.
  b.face(0x35515d, f(from, lo, 0), f(to, lo, 0), f(to, lo, -0.07), f(from, lo, -0.07))
  b.rect(f, 0x265471, mid, hi - 0.075, span, 0.105, -0.012)
  const bay = span / bays
  for (let i = 0; i <= bays; i++) {
    const x = from + i * bay
    b.rect(f, mask, x, (lo + hi) / 2, i % bays ? 0.055 : 0.06, hi - lo, 0.008)
    if (i === bays) break
    // One slanting glint says glass. Leave some panes clear.
    const key = (seed + i) % 4
    if (key === 1 || bay < 0.8) continue
    const u = x + bay * [0.3, 0, 0.62, 0.8][key],
      run = bay * 0.24
    b.stroke(f, 0x86b9c5, u, hi - 0.13, u - run, lo + 0.03, 0.035, -0.006)
    if (key === 2) b.stroke(f, 0x5d93a6, u + 0.09, hi - 0.13, u + 0.09 - run, lo + 0.03, 0.075, -0.006)
  }
}

function doorway(b: Body, x: number, entry: boolean) {
  const f = side(-1, wide)
  for (const s of sides) {
    b.rect(f, jet, x + s * 0.678, 1.287, 0.1, 2.198, 0.059)
    b.face(
      0x35454f,
      f(x + s * 0.63, 0.3, 0.059),
      f(x + s * 0.63, 2.24, 0.059),
      f(x + s * 0.63, 2.24, -0.12),
      f(x + s * 0.63, 0.3, -0.12),
    )
  }
  b.rect(f, jet, x, 2.3, 1.454, 0.17, 0.059)
  b.rect(f, steel, x, 0.268, 1.32, 0.128, 0.066)
  // Step tread, then the yellow nosing.
  b.face(steel, f(x - 0.66, 0.332, 0.066), f(x + 0.66, 0.332, 0.066), f(x + 0.66, 0.36, -0.14), f(x - 0.66, 0.36, -0.14))
  b.rect(f, gold, x, 0.32, 1.32, 0.036, 0.068)
  if (!entry) b.rect(f, 0x70b426, x, 0.216, 1.41, 0.027, 0.072)
}

const leafWidth = 0.666
// A glazed leaf in a black frame. BusDoors instances this same mesh.
export function leaf(b: Body, x: number, sgn: number, level: number) {
  const f: Face = (u, v, e = 0) => [x + sgn * u, v, -(e + level)]
  const edge = leafWidth / 2 - 0.0275
  for (const s of sides) b.rect(f, mask, s * edge, 1.295, 0.055, 2.114)
  b.rect(f, mask, 0, 2.302, leafWidth - 0.11, 0.1)
  b.rect(f, mask, 0, 0.383, leafWidth - 0.11, 0.29)
  b.stroke(f, 0x86b9c5, -0.21, 1.62, 0.13, 2.15, 0.05, 0.004)
  b.rect(f, 0x903a44, 0, 2.12, 0.464, 0.075, 0.017)
  b.rect(f, 0xe4c9aa, 0, 2.12, 0.366, 0.018, 0.022)
  b.rect(f, 0xe4bf52, 0.171, 1.14, 0.031, 1.173, 0.024)
  b.stroke(f, gold, 0.171, 1.68, 0.294, 1.748, 0.03, 0.025)
  b.rect(f, steel, 0, 0.322, leafWidth - 0.04, 0.037, 0.026)
}

export function coach(b: Body, bottom: Section, layers: [Section, number][], roof: number, plan: Plan) {
  const panes = glazing(plan)
  hull(b, bottom, layers, roof, plan, panes)
  for (const [i, pane] of panes.entries()) windows(b, pane, plan.seed + i * 3)
  // The pale waist line stops at each doorway.
  const sill = plan.deck ? 1.156 : 1.067
  for (const s of sides) {
    const f = side(s, wide)
    let from = -5.69
    for (const x of s < 0 ? [...plan.doors].reverse().concat(6.4) : [6.4]) {
      const to = Math.min(5.69, x - 0.72)
      b.rect(f, 0xaff03a, (from + to) / 2, sill - 0.123, to - from, 0.055, 0.013)
      b.rect(f, 0xd6e7bb, (from + to) / 2, sill - 0.072, to - from, 0.024, 0.014)
      from = x + 0.72
    }
  }
  if (plan.deck) {
    const f = side(1, wide)
    const rear = stairs.rear - 0.03,
      front = stairs.front + 0.03
    b.rect(f, mask, (rear + front) / 2, 1.24, front - rear, 0.2, 0.006)
    b.rect(f, mask, (rear + front) / 2, 2.2, front - rear, 0.09, 0.006)
    b.rect(f, mask, (rear + 1.72) / 2, 1.74, 1.72 - rear, 0.85, 0.006)
    b.rect(f, mask, (front + 2.72) / 2, 1.74, front - 2.72, 0.85, 0.006)
    b.face(mask, f(1.72, 1.32, 0.012), f(2.72, 1.32, 0.012), f(1.72, 2.16, 0.012))
  }
  for (const [i, x] of plan.doors.entries()) {
    doorway(b, x, !i)
    if (!plan.open) for (const s of sides) leaf(b, x + s * 0.334, s, wide + 0.086)
  }
  cabin(b, plan)
}
