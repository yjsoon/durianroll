// Things that live on the detailed Tiong Bahru counters: ribbed plastic cups
// and milk tins at the three drinks stalls, racked chwee kueh in its case.
// Metres, in a stall's own space: X along the counter, +Z towards the aisle.
// hall.ts folds the result into the stall's fine batch, so it is culled, cut
// away for the camera and swapped for the far model along with the stall.
import type * as T from 'three'
import { cream, gold, red, white } from '../../art'
import { Body, type P } from '../../coachwork'

const { PI, cos, sin } = Math
/** Worktop, floor of the display case and top of its upper shelf. */
export const counterTop = 0.9555,
  caseFloor = 1.03,
  caseTop = 1.6855

const tin = 0xc3d0d3,
  foil = 0xe4ecec,
  blue = 0x2466b0,
  leaf = 0x3c8a44,
  steel = 0x97acb1,
  syrup = 0xc91f55
/** Lit and shaded side of each rib. */
const plastics = [
  [0x1fb7b0, 0x0f8586],
  [0xff8a26, 0xcf5c12],
  [0xf2559a, 0xbd2f70],
  [0xffd034, 0xd99a12],
  [0x63bb3f, 0x3f8c2b],
]

type Row = [y: number, r: number, tint?: number | number[]]

class Ware extends Body {
  private ring(n: number, x: number, y: number, z: number, r: number): P[] {
    return Array.from({ length: n }, (_, i): P => {
      const t = (i * 2 * PI) / n
      return [x + r * cos(t), y, z + r * sin(t)]
    })
  }
  /** Turn a section upwards from a surface. A tint paints the wall below its row. */
  turn(n: number, x: number, y: number, z: number, rows: Row[], top: number) {
    let last: P[] | undefined
    for (const [h, r, tint = white] of rows) {
      const next = this.ring(n, x, y + h, z, r)
      if (last) this.connect(last, next, tint)
      last = next
    }
    this.face(top, ...last!.reverse())
  }
  /** Tumblers drying mouth down, 75 mm across and 105 mm tall, 22 mm apart. */
  cups(x: number, y: number, z: number, count: number, colour: number) {
    const ribs = plastics[colour % 5],
      [lit, shade] = ribs,
      rows: Row[] = [[0, 0.0375]]
    for (let k = 1; k < count; k++) rows.push([k * 0.022, 0.0335, ribs], [k * 0.022, 0.0375, shade])
    const h = (count - 1) * 0.022
    rows.push([h + 0.008, 0.0375, lit], [h + 0.008, 0.035, lit], [h + 0.105, 0.0285, ribs])
    this.turn(8, x, y, z, rows, lit)
  }
  /** A 75 × 82 mm milk tin. Its label is a plain cream panel on blue. */
  milk(x: number, y: number, z: number, open = false) {
    // Facets 1 and 2 of eight face the aisle.
    const label = Array.from({ length: 8 }, (_, i) => (i === 1 || i === 2 ? cream : blue))
    this.turn(8, x, y, z, [[0, 0.0375], [0.006, 0.0375, tin], [0.022, 0.037, blue], [0.074, 0.037, label], [0.082, 0.0375, tin]], open ? cream : foil)
    if (!open) return
    // The spoon stands in the milk, and some has run down the label.
    this.tube([x + 0.008, y + 0.08, z], [x + 0.036, y + 0.165, z - 0.018], 0.004, foil, 4, true)
    this.face(white, [x - 0.022, y + 0.083, z + 0.038], [x - 0.012, y + 0.03, z + 0.038], [x - 0.002, y + 0.083, z + 0.038])
  }
  /** A 700 ml bottle of rose syrup. */
  rose(x: number, y: number, z: number) {
    this.turn(10, x, y, z, [[0, 0.036], [0.05, 0.037, syrup], [0.13, 0.037, cream], [0.18, 0.036, syrup], [0.222, 0.014, syrup], [0.25, 0.014, syrup], [0.25, 0.017, white], [0.274, 0.017, white]], white)
  }
  /** A tub of straws. */
  straws(x: number, y: number, z: number) {
    this.turn(10, x, y, z, [[0, 0.04], [0.11, 0.045, 0x2b9d95]], 0x14655f)
    for (let i = 0; i < 9; i++) {
      const t = i * 2.4,
        r = 0.011 * Math.sqrt(i),
        foot: P = [x + r * cos(t), y + 0.1, z + r * sin(t)]
      this.tube(foot, [x + r * 1.7 * cos(t), y + 0.205, z + r * 1.7 * sin(t)], 0.0035, [red, white, gold][i % 3], 4, true)
    }
  }
  /** Empty chwee kueh moulds, mouth down and nested. */
  moulds(x: number, y: number, z: number, count: number) {
    const rows: Row[] = []
    for (let k = 0; k < count; k++) rows.push([k * 0.011, 0.036, steel], [k * 0.011 + 0.011, 0.033, foil])
    rows.push([count * 0.011 + 0.012, 0.026, foil])
    this.turn(8, x, y, z, rows, tin)
  }
  /** A leaf-lined tray, racked at 40° so that a low camera sees into the cups. */
  tray(x: number, topped: boolean) {
    const s = sin(0.7),
      c = cos(0.7),
      half = 0.305,
      deep = 0.302
    const at = (u: number, up: number, out: number): P => [x + u, caseFloor + 0.018 + up * s + out * c, -0.012 - up * c + out * s]
    const down = ([a, , b]: P): P => [a, caseFloor, b]
    const [a, b, d, e] = [at(-half, 0, 0), at(half, 0, 0), at(half, deep, 0), at(-half, deep, 0)]
    this.face(steel, a, b, d, e)
    this.face(foil, down(a), down(b), b, a)
    this.face(steel, down(b), down(d), d, b)
    this.face(steel, down(e), down(a), a, e)
    this.face(steel, down(d), down(e), e, d)
    const edge = 0.008
    this.face(leaf, at(-half + edge, edge, 0.003), at(half - edge, edge, 0.003), at(half - edge, deep - edge, 0.003), at(-half + edge, deep - edge, 0.003))
    for (let row = 0; row < 4; row++)
      for (let col = 0; col < 7; col++) {
        const u = (col - 3) * 0.084,
          v = 0.041 + row * 0.0735
        const ring = (n: number, r: number, out: number, turn = 0) =>
          Array.from({ length: n }, (_, i) => {
            const t = turn - (i * 2 * PI) / n
            return at(u + r * cos(t), v - r * sin(t), out)
          })
        // A 70 mm cup hangs in its hole, so only its rim shows round the set
        // rice cake. Then a spoon of chai poh.
        this.face(foil, ...ring(8, 0.035, 0.006))
        this.face(white, ...ring(8, 0.031, 0.009))
        if (!topped) continue
        const heap = ring(5, 0.021, 0.012, row * 1.3 + col * 2.1),
          peak = at(u, v, 0.023)
        for (let i = 0; i < 5; i++) this.face(i % 2 ? 0xb8621b : 0x8c3512, heap[i], heap[(i + 1) % 5], peak)
      }
  }
  /** Reflections on the case's front pane. The pane itself stays clear. */
  glass() {
    const z = 0.0565
    for (const [x, y, h, w] of [
      [0.56, 1.05, 0.2, 0.034],
      [0.625, 1.05, 0.2, 0.012],
      [1.52, 1.05, 0.2, 0.026],
      [0.545, 1.33, 0.3, 0.034],
      [0.61, 1.33, 0.3, 0.012],
    ]) {
      const lean = h * 0.45
      this.face(0xe9fbf8, [x, y, z], [x + w, y, z], [x + w + lean, y + h, z], [x + lean, y + h, z])
    }
  }
}

/** A row of stacks along X, `gap` apart: how many cups in each, first colour. */
const row = (w: Ware, x: number, y: number, z: number, gap: number, counts: number[], colour: number) =>
  counts.forEach((n, i) => w.cups(x + i * gap, y, z, n, colour + i))
/** Milk tins two high, the upper ones bridging the joints below. */
function tins(w: Ware, x: number, n: number) {
  for (let i = 0; i < n; i++) w.milk(x + i * 0.079, caseTop, -0.04)
  for (let i = 0; i < n - 1; i++) w.milk(x + 0.0395 + i * 0.079, caseTop + 0.082, -0.04)
}

function kueh(w: Ware) {
  w.tray(0.8, true)
  w.tray(1.44, false)
  w.glass()
  for (const [i, n] of [6, 8, 5, 7, 3].entries()) w.moulds(0.56 + i * 0.082, caseTop, -0.04, n)
  // Open enamel bowls of chai poh and dried-shrimp chilli beside the moulds.
  for (const [x, topping] of [[1.18, 0xb8621b], [1.47, 0xe73310]]) {
    w.turn(10, x, caseTop, -0.1, [
      [0, 0.057], [0.074, 0.094, cream], [0.09, 0.096, red],
      [0.09, 0.084, white], [0.119, 0.05, topping],
    ], topping)
    w.tube([x, caseTop + 0.11, -0.1], [x + 0.09, caseTop + 0.22, -0.1], 0.009, foil, 5, true)
  }
}
function kopi(w: Ware) {
  row(w, -1.76, counterTop, 0.09, 0.086, [6, 9, 7], 0)
  w.milk(-1.46, counterTop, 0.1, true)
  w.milk(-1.37, counterTop, 0.095)
  tins(w, 0.56, 8)
  // Nested porcelain cups with the same jade stripe as the sign.
  for (const [i, count] of [2, 3, 2].entries()) {
    const rows: Row[] = [[0, 0.028]]
    for (let j = 0; j < count; j++) {
      const y = j * 0.055
      rows.push([y + 0.04, 0.04, cream], [y + 0.058, 0.044, 0x008973], [y + 0.069, 0.045, white])
      if (j < count - 1) rows.push([y + 0.069, 0.032, white])
    }
    w.turn(8, 1.34 + i * 0.125, caseTop, -0.06, rows, 0xd5c7aa)
  }
}
function juice(w: Ware) {
  row(w, -1.76, counterTop, 0.09, 0.086, [6, 9, 7, 10], 1)
  w.straws(0.34, counterTop, 0.06)
  row(w, 0.56, caseTop, -0.04, 0.086, [4, 5, 3], 0)
  row(w, 1.42, caseTop, -0.04, 0.086, [5, 3, 4, 5], 3)
}
function bandung(w: Ware) {
  row(w, -1.76, counterTop, 0.09, 0.086, [8, 6, 9], 3)
  for (let i = 0; i < 3; i++) w.rose(-1.46 + i * 0.084, counterTop, 0.09)
  row(w, 0.56, caseTop, -0.04, 0.086, [5, 4, 5], 2)
  tins(w, 1.32, 6)
}

const stalls: Record<number, (w: Ware) => void> = { 0: kueh, 1: kopi, 3: juice, 8: bandung }

/** What stands on stall `i` of menus.ts, or nothing. */
export function counterware(i: number): T.BufferGeometry | undefined {
  if (!stalls[i]) return
  const w = new Ware()
  stalls[i](w)
  const geo = w.geo()
  // Every face points outwards. The open undersides all rest on something.
  geo.userData.closed = true
  return geo
}
