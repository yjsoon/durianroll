import * as T from 'three'
import { Art, cream, gold, red } from '../../art'
import {
  back, bank, banks, bar, blue, deck, facing, floor, half, lamplit, panel, pitch, portals, rise, rows, seat, seats, tread, yellow,
  type P,
} from './plan'

const scrim = 0x18243a,
  steel = 0x9fb2c8,
  plank = 0x71849c,
  riser = 0x35465f,
  top = floor(rows - 1),
  aqua = 0x18b7b0
const lampY = 11.7
const lamps = Array.from({ length: 20 }, (_, i) => -28.5 + i * 3)

// Blue and yellow bucket seats laid in waves instead of the real stand's lettering.
const dye = (b: number, c: number, row: number) =>
  Math.sin((b * seats + c) * 0.42 + row * 0.75) + Math.sin(row * 0.9 - (b * seats + c) * 0.17) > 0.15 ? yellow : blue

export function structure(far: boolean, empty: (b: number, column: number, row: number) => boolean) {
  const a = new Art()
  for (let r = 0; r < rows; r++) {
    const x = r * tread,
      y = floor(r),
      end = r === rows - 1 ? back : x + tread
    panel(a, plank, [x + (r ? 0 : 0.1), y, -half + 0.1], [x + (r ? 0 : 0.1), y, half - 0.1], [end, y, half - 0.1], [end, y, -half + 0.1])
    if (r) facing(a, riser, x, -half + 0.1, y - rise, half - 0.1, y)
    for (let b = 0; b < banks; b++) {
      // Near seats are separate backs. The distant ones join into colour runs.
      for (let c = 0; c < seats; ) {
        const start = c++,
          colour = dye(b, start, r),
          gap = far ? 0 : 0.07
        while (far && c < seats && dye(b, c, r) === colour) c++
        facing(a, colour, x + 0.9, bank(b) + start * pitch + gap, y + 0.36, bank(b) + c * pitch - gap, y + 0.86)
      }
      if (far) continue
      for (let c = 0; c < seats; c++) {
        if (!empty(b, c, r)) continue
        const z = seat(b, c),
          w = pitch * 0.39
        panel(a, dye(b, c, r), [x + 0.42, y + 0.42, z - w], [x + 0.42, y + 0.42, z + w], [x + 0.88, y + 0.38, z + w], [x + 0.88, y + 0.38, z - w])
        facing(a, riser, x + 0.42, z - w, y + 0.3, z + w, y + 0.42)
      }
      // Stair aisles carry an intermediate step and a pale nosing.
      if (b && r) {
        const z = bank(b) - 0.95,
          z1 = z + 0.9
        facing(a, 0x5c6f88, x - 0.45, z, y - rise, z1, y - rise / 2)
        panel(a, steel, [x - 0.45, y - rise / 2, z], [x - 0.45, y - rise / 2, z1], [x, y - rise / 2, z1], [x, y - rise / 2, z])
      }
    }
  }
  // Solid kick board and rail in front. Spiky bunting is painted on the board.
  facing(a, scrim, 0.06, -half, 0, half, deck + 0.55)
  const spikes = far ? 20 : 40,
    step = (half * 2) / spikes,
    painted = a.p.length / 3
  for (let i = 0; i < spikes; i++) {
    const z = -half + i * step
    panel(a, [red, gold, aqua, 0xff7a2f][i % 4], [0.03, 0.2, z], [0.03, 0.2, z + step], [0.03, 1.36, z + step / 2])
    if (!far) panel(a, cream, [0.015, 0.2, z + step * 0.3], [0.015, 0.2, z + step * 0.7], [0.015, 0.66, z + step / 2])
  }
  lamplit(a, painted)
  bar(a, steel, [0.09, deck + 1.1, -half + 0.04], [0.09, deck + 1.1, half - 0.04], 0.08)
  if (!far) for (let i = 0; i <= 20; i++) bar(a, steel, [0.09, deck + 0.5, -29.9 + i * 2.99], [0.09, deck + 1.1, -29.9 + i * 2.99], 0.06)

  // Black mesh sides show the scaffold behind them, with a bright raked edge.
  const lip = (x: number) => deck + 0.55 + (x / back) * (top + 1.2 - deck - 0.55)
  for (const s of [-1, 1]) {
    const z = s * (half - 0.08),
      art = s * (half - 0.04)
    const side = (colour: number, depth: number, points: [number, number][]) => {
      const p = points.map(([x, y]) => [x, y, depth] as P)
      panel(a, colour, ...(s > 0 ? p : p.reverse()))
    }
    side(scrim, z, [[0.06, 0], [back, 0], [back, lip(back)], [0.06, lip(0)]])
    // Long parallel shards rise with the seats.
    for (const [j, colour] of [red, gold, aqua].entries()) {
      const x = 1.6 + j * 3.1
      side(colour, art, [[x, 0.25], [x + 1.25, 0.25], [x + 4.1, lip(x + 4.1) - 0.45], [x + 2.85, lip(x + 2.85) - 0.45]])
    }
    bar(a, steel, [0.09, lip(0) + 0.55, z], [back, lip(back) + 0.55, z], 0.07)
    if (far) continue
    for (let x = 0.09; x < back; x += 2.02) bar(a, steel, [x, lip(x) - 0.1, z], [x, lip(x) + 0.55, z], 0.06)
  }
  // The rear remains credible when the circuit doubles back behind it.
  panel(a, scrim, [back, 0, half - 0.08], [back, 0, -half + 0.08], [back, lip(back), -half + 0.08], [back, lip(back), half - 0.08])
  for (let i = 0; i < (far ? 0 : 10); i++) {
    const z = -half + 0.1 + i * 5.98
    bar(a, steel, [back + 0.06, 0, z], [back + 0.06, lip(back), z], 0.09)
    bar(a, steel, [back + 0.06, i % 2 ? 0.2 : 7.4, z], [back + 0.06, i % 2 ? 7.4 : 0.2, z + 5.98], 0.07)
  }
  for (const y of far ? [] : [2.6, 5.2]) bar(a, steel, [back + 0.06, y, -29.9], [back + 0.06, y, 29.9], 0.07)

  for (const p of portals) {
    const x = p.row * tread + 0.05,
      y = floor(p.row),
      z = seat(p.bank, p.side * 5) - 0.35,
      z1 = z + 4.3,
      h = y + 1.95
    // Open mouth, roof and two cheeks. Its lit back wall is in `lights`.
    for (const wall of [z, z1]) panel(a, 0x46597a, [x, y, wall], [x + 2.6, y, wall], [x + 2.6, h, wall], [x, h, wall])
    panel(a, 0x5a6f92, [x, h, z], [x, h, z1], [x + 2.6, h, z1], [x + 2.6, h, z])
    facing(a, 0xfffdf1, x - 0.02, z, h - 0.3, z1, h + 0.12)
  }

  // Four scaffold towers carry a continuous box truss behind the last row.
  const x0 = 12.75,
    x1 = 13.75
  for (const z of [-27, -9, 9, 27]) {
    for (const x of [x0, x1]) for (const dz of far ? [0] : [-0.45, 0.45]) bar(a, steel, [x, 0, z + dz], [x, lampY + 0.8, z + dz], far ? 0.18 : 0.11)
    for (let j = 0; j < (far ? 0 : 6); j++) {
      const s = j % 2 ? 0.45 : -0.45
      bar(a, steel, [x0, j * 2, z + s], [x0, j * 2 + 2, z - s], 0.07)
    }
  }
  for (const y of [lampY, lampY + 0.8]) for (const x of far ? [x0] : [x0, x1]) bar(a, steel, [x, y, -29.5], [x, y, 29.5], 0.12)
  for (let i = 0; i < (far ? 0 : 38); i++) {
    const z = -29.45 + i * 1.55
    bar(a, steel, [x0, lampY + (i % 2) * 0.8, z], [x0, lampY + ((i + 1) % 2) * 0.8, z + 1.55], 0.06)
  }
  if (!far) for (const z of lamps) a.box(0x2a3850, 12.62, lampY - 0.42, z, 0.24, 0.72, 1.1, 0, 0.48)
  return a.geo()
}

// Unlit faces stay bright in both renderers and never flash.
export function lights(far: boolean) {
  const a = new Art()
  facing(a, 0xbfeaff, 0, -half, deck + 0.47, half, deck + 0.6)
  for (const z of lamps) {
    // LED banks tip down towards the crowd and the road.
    const w = far ? 0.8 : 0.48
    panel(a, 0xf1f8ff, [12.63, lampY - 0.84, z - w], [12.63, lampY - 0.84, z + w], [12.3, lampY - 0.2, z + w], [12.3, lampY - 0.2, z - w])
  }
  for (const s of [-1, 1]) {
    const z = s * (half - 0.01),
      y0 = deck + 0.55,
      y1 = top + 1.2
    const p: P[] = [[0.06, y0 - 0.2, z], [back, y1 - 0.2, z], [back, y1, z], [0.06, y0, z]]
    panel(a, 0xbfeaff, ...(s > 0 ? p : p.reverse()))
  }
  for (const p of portals) {
    const x = p.row * tread + 1.5,
      y = floor(p.row),
      z = seat(p.bank, p.side * 5) - 0.33
    facing(a, 0xffc873, x, z, y, z + 4.26, y + 1.94)
  }
  if (!far)
    for (let b = 1; b < banks; b++)
      for (let r = 1; r < rows; r++) facing(a, 0xffe8a8, r * tread - 0.01, bank(b) - 0.93, floor(r) - 0.09, bank(b) - 0.07, floor(r) - 0.03)
  return a.geo()
}

// Two stepped rings per lamp. The CPU renderer uses one alpha per triangle,
// so a hard edged cel halo looks the same there as on the GPU.
export function halo() {
  const p: number[] = [],
    c: number[] = [],
    index: number[] = []
  for (const z of lamps)
    for (const [r, alpha] of [[1.35, 0.1], [0.85, 0.2]]) {
      const base = p.length / 3
      for (let j = 0; j < 10; j++) {
        const t = (j * Math.PI) / 5
        p.push(12.28 - r * 0.02, lampY - 0.52 + Math.cos(t) * r * 0.82, z + Math.sin(t) * r)
        c.push(0.62, 0.82, 1, alpha)
        if (j > 1) index.push(base, base + j, base + j - 1)
      }
    }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(c, 4))
  g.setIndex(index)
  return g
}
