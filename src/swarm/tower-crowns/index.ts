import { type Pt, lerp } from '../../geo'
import type { Lettering } from '../../cbd-atlas'
import { cbdWings } from '../../cbd-plans'
import {
  type Tower, type Band, clockwise, edge, ellipse, frame, inset, rect,
  bronze, cream, dark, ice, steel, white, zinc,
} from '../../cbd-mesh'

const lawn = 0x78ad40
const side = (r: Pt[], i: number) => edge(r[i], r[(i + 1) % r.length])
const vertex = ([x, z]: Pt, y: number): [number, number, number] => [x, y, z]

// Keep the cut ground walls, including their own doorways. Span over the
// opening with a lintel; nothing new hangs into the posted clearance.
function arcade(b: Tower, key: Lettering, face: number, h: number, trim: number) {
  const { base, site } = b
  if (b.far) return b.block(base, 0, h, 'mall', 'service')
  const { dir, along } = side(base, face)
  const y = site.arcade!.clearance
  b.driveway(key, 'mall', dir, trim)
  b.block(base, y, h, 'mall', 'service', 1)
  b.word(base, dir, y + 1.55, key, 16, 2.1, 0.32)
  b.word(base, dir + Math.PI, y + 1.55, key, 15, 2, 0.32)
  b.box(along(0.5, 0.6), 18, 1.4, y + 0.07, y + 0.33, trim, white, dir)
  for (const t of [0.15, 0.85]) b.box(along(t, 0.1), 0.7, 0.44, y, h, trim, white, dir)
}

// Set the lift core back from the planted lip. The soffit shows through
// the gap from street level and the deck stays visible from above.
function terrace(b: Tower, plate: Pt[], y: number, height: number, trim: number) {
  const rim = inset(plate, 1.035)
  b.block(rim, y, y + 1.2, trim, lawn)
  const core = inset(plate, 0.72)
  b.walls(core, core, y + 1.2, y + height, dark)
  b.cap(plate, y + height, steel, true)
  for (let j = 0; j < plate.length; j++) {
    const { along, span } = side(plate, j)
    if (span < 15) continue
    const n = b.far ? 1 : 2
    for (let i = 0; i < n; i++) {
      b.shrub(along((i + 0.5) / n, -0.6), y + 1.15, b.far ? 10 : 5, 2 + b.random() * 1.8,
        i % 2 ? 0x42914a : 0x91bf3b)
    }
  }
}

/** The hexagon's copper jacket ends in a stepped service drum. Below it,
 * fold the river-facing glass around the corners of the podium. */
export function sixBattery(b: Tower) {
  const { ring, base, h, plaza } = b
  b.lobby(base, plaza, 'six', 'mall', 1.15)
  const garden = clockwise(cbdWings(b.site.index)![0].points)
  b.block(garden, plaza, 18, 'garden', 'planted')
  if (!b.far) {
    b.garden(inset(garden, 0.85), 18, 2, 7)
    for (const j of [1, 2, 3]) {
      const { span, along } = side(base, j)
      const count = Math.ceil(span / 6)
      for (let i = 0; i < count; i++) {
        const a = along(i / count, 0.25), c = along((i + 1) / count, 0.25)
        const tip = vertex(along((i + 0.5) / count, 1.5), 9)
        b.triangle(vertex(c, 6.3), vertex(a, 6.3), tip, 0x398b9a)
        b.triangle(vertex(a, 6.3), vertex(a, plaza), tip, 0x87cace)
        b.triangle(vertex(a, plaza), vertex(c, plaza), tip, ice)
        b.triangle(vertex(c, plaza), vertex(c, 6.3), tip, 0x5caebd)
      }
    }
  }
  b.block(ring, plaza, h - 7, j => j % 3 === 0 ? 'granite' : 'dusk', bronze, 39)
  for (let i = 0; i < ring.length; i++) {
    const { span, along, dx, dz } = side(ring, i)
    const n = b.far ? 1 : Math.ceil(span / 5)
    for (let j = 0; j <= n; j++) {
      const p = along(0.04 + 0.92 * j / n, 0.22)
      const w = j && j < n ? 0.34 : 1.3
      b.fin(p, p, plaza, h - 7, dx * w, dz * w, bronze)
    }
  }
  for (const y of [49, 88, 127]) b.stripe(ring, y, 2.3, 0xa05d42, 1.025)
  b.block(inset(ring, 0.96), h - 7, h - 3.1, 0x7e4837, cream)
  b.roofUnits(ring, h - 3.1, -1.48, 24)
  if (b.far) b.block(inset(ring, 0.47), h - 0.7, h, cream, zinc)
  for (const dir of [1.67, -1.48]) b.word(ring, dir, h - 11, 'cap', 27, 6, 0.6)
}

/** The city gallery sits inside a rising metal screen, not under a lid. */
export function singLand(b: Tower) {
  const { center, ring, h } = b
  b.lobby(ring, 8, 'land', 'marble', 0.91)
  const shaft = rect(center, 40, 39.8, -0.664, 1.85)
  b.block(shaft, 8, 193, 'black', 'planted', 45)
  for (const i of [0, 2, 4, 6]) {
    const { dx, dz, along } = side(shaft, i)
    const n = b.far ? 2 : 12
    for (let j = 0; j <= n; j++) {
      const p = along(j / n, 0.32), w = j % n ? 0.34 : 1.45
      b.fin(p, p, 8, 193, dx * w, dz * w, ice)
    }
  }
  b.stripe(shaft, 126, 3.6, ice)
  for (const dir of [0.91, -2.23]) b.word(shaft, dir, 187, 'land', 32, 6, 0.6)
  const gallery = ellipse(center, 27, 27, 10)
  b.block(gallery, 193, 200, 'garden', 'planted', 1)
  b.garden(inset(gallery, 0.85), 200, 2.6, 7)
  const rim = ellipse(center, 40, 40, b.far ? 12 : 20, 0.5)
  for (let i = 0; i < rim.length; i++) {
    const a = rim[i], c = rim[(i + 1) % rim.length]
    const low = lerp(196, h, i / rim.length), high = lerp(196, h, (i + 1) / rim.length)
    b.quad(vertex(c, 193), vertex(a, 193), vertex(a, low), vertex(c, high), i % 2 ? zinc : ice)
    b.quad(vertex(a, 193), vertex(c, 193), vertex(c, high), vertex(a, low), steel)
  }
  if (!b.far) {
    const { along, dir } = side(ring, 1)
    const roof = b.block(ellipse(along(0.5), 33, 10, 20, dir), 6.6, 7, ice, white)
    b.cap(roof, 6.6, cream, true)
  }
}

export function frasers(b: Tower) {
  const { center, plaza, h } = b
  arcade(b, 'fraser', 13, plaza, 0xa2dde6)
  const west = frame([-980.4, 662], 0.45)
  for (let j = 0; j < 3; j++) {
    const plinth = j ? rect(west(j * 1.92 - 3, 0), 20.3 - j * 3.5, 25 - j * 3, 0.45, 1)
      : clockwise(cbdWings(b.site.index)![0].points)
    b.block(plinth, plaza + 3 * j, plaza + 3 * j + 3, 'mall', lawn, 1)
    if (!b.far) b.garden(inset(plinth, 0.95), plaza + 3 * j + 3, 1.8, 7)
  }
  const a = 0.534
  const foot = rect(center, 45, 54, a), belly = rect(center, 50, 58, a), top = rect(center, 40, 49, a)
  terrace(b, foot, plaza, 7, white)
  b.walls(foot, belly, 18, 70, 'ice', 10)
  b.walls(belly, top, 70, 220, 'marine', 26)
  b.block(top, 220, 228, dark, 'planted')
  for (const dir of [2.1, -1.04]) b.word(top, dir, 224, 'fraser', 33, 6, 0.55)
  b.garden(inset(top, 0.87), 228, 3, 8)
  b.block(rect(center, 25, 18, a), 228, h, 'silver', 'service')
  for (let i = 0; i < 4; i++) {
    const bottom = side(foot, i), middle = side(belly, i), end = side(top, i)
    const n = b.far ? 2 : 8
    for (let j = 0; j <= n; j++) {
      const t = j / n, w = j === n / 2 ? 1.6 : 0.42
      const p = middle.along(t, 0.28)
      const fan = (i === 3 || i === 2) && j !== n / 2
      b.fin(bottom.along(fan ? (t < 0.5 ? t * 0.44 : 1 - (1 - t) * 0.44) : t, 0.32), p,
        18, 70, w * middle.dx, w * middle.dz, ice)
      b.fin(p, end.along(t, 0.3), 70, 220, w * middle.dx, w * middle.dz, ice)
    }
  }
  if (!b.far) {
    const { along } = side(b.base, 13)
    for (let i = 0; i < 12; i++) {
      const p = along(0.29 + 0.035 * i, 0.3), q = along(0.325 + 0.035 * i, 0.3)
      const tip = along(0.3075 + 0.035 * i, 4.8 - Math.abs(5.5 - i) * 0.34)
      b.triangle(vertex(q, 10), vertex(p, 10), vertex(tip, 7), ice)
      b.triangle(vertex(p, 10), vertex(q, 10), vertex(tip, 7), white)
    }
  }
}

/** Keep the honeycomb legible on the far shell with fewer, broader cells. */
export function fiveShenton(b: Tower) {
  const { ring, base, plaza, h } = b
  arcade(b, 'vfive', 4, 7.3, 0xe1c887)
  b.block(base, 7.3, plaza, 'jade', 'planted', 5)
  const office = clockwise(cbdWings(b.site.index)![0].points)
  b.block(office, plaza, 119, 'garden', zinc, 22)
  b.block(inset(office, 0.83), 119, 123, 'black', 'service')
  b.word(office, -1.02, 112, 'uic', 30, 6)
  b.block(rect([-751, 844], 19, 6, -1.02, 1), plaza, plaza + 0.4, cream, 0x48cdd7)
  b.block(ring, plaza, 96, 'sail', dark, 16)
  terrace(b, ring, 96, 8, cream)
  b.block(ring, 104, 140, 'sail', dark, 9)
  terrace(b, ring, 140, 8, cream)
  b.block(ring, 148, 224, 'sail', 'planted', 18)
  b.word(ring, -1.015, 219, 'vfive', 25, 5, 1.7)
  const at = frame(b.center, -1.02)
  for (const s of [-1, 1]) {
    b.block(rect(at(14 * s, 0), 22, 19, -1.02, 3), 224, s < 0 ? h : h - 4, 'silver', 'solar')
    b.shrub(at(0, s * 7), 224, 6, 4, lawn)
  }
  for (const i of [0, 4]) {
    const { along, dx, dz } = side(ring, i)
    const n = b.far ? 4 : 6, rows = b.far ? 12 : 16
    for (let k = 0; k <= n; k++) {
      const w = b.far ? 1.25 : 0.61
      const p = (step: number) => {
        const offset = (k + Math.floor((step + 1) / 2)) % 2 ? 0.34 : -0.34
        return along((k + (k === 0 || k === n ? 0 : offset)) / n, 0.8)
      }
      for (let j = 0; j < rows; j++) {
        b.fin(p(j), p(j + 1), lerp(plaza, 224, j / rows), lerp(plaza, 224, (j + 1) / rows),
          w * dx, w * dz, k % 2 ? white : cream)
      }
    }
  }
  if (!b.far) {
    const { along, dir, dx, dz } = side(base, 4)
    b.box(along(0.65, 0.24), 13, 0.6, 4.45, 6.75, dark, cream, dir)
    b.plaque(base[4], base[5], 5.6, 'uic', 12.5, 2.1, 0.6, 0.65)
    for (let j = 0; j < 26; j++) {
      const p = along(j / 26, 0.3), q = along((j + 0.5) / 26, 1.3)
      b.fin(p, q, 7.3, 15, dx * 0.42, dz * 0.42, cream)
      b.fin(q, p, 15, plaza, dx * 0.42, dz * 0.42, white)
    }
    for (const y of [56, 89]) b.stripe(office, y, 1.3, ice)
    for (let i = -2; i <= 2; i++) b.shrub(at(41 + 4 * i, -10), plaza, 5, 3, lawn)
  }
}

/** The bent slab faces the water; the slimmer Suites have a dark vertical
 * spine. Different refuge floors and penthouse profiles survive on cargo. */
export function marinaHomes(b: Tower) {
  const { ring, h } = b
  const home = b.site.index === 74495
  if (home) arcade(b, 'beds', 0, 7.2, 0x79d4cf)
  else b.lobby(ring, 7.2, 'suites', 'black', 1.29)
  const trim = home ? ice : 0xdeb889
  const slab = inset(ring, 0.98)
  const skin: Band = j => home ? (j === 3 || j === 4 ? 'reef' : 'marine') : j === 2 ? 'electric' : 'black'
  const gardens = home ? [25, 102, 181] : [21, 87, 151]
  let lo = 7.2
  for (const y of gardens) {
    b.block(slab, lo, y, skin, steel, Math.round((y - lo) / (home ? 4 : 3.25)))
    terrace(b, slab, y, 7, trim)
    lo = y + 7
  }
  b.block(slab, lo, 203, skin, zinc)
  const heights = home ? [211, 209, 216, 221, 218, h] : [213, 218, 222, h, 224, 215]
  const bevel = inset(ring, home ? 0.93 : 0.8)
  b.walls(slab, bevel, 203, heights, home ? 'silver' : 'cobalt', 4)
  b.cap(bevel, heights, home ? 'silver' : 'solar')
  for (const j of home ? [3, 4, 0, 1] : [2, 5]) {
    const { along, dx, dz, span } = side(ring, j)
    const w = home ? 0.7 : 1.25
    const post = along(0.045, 0.22)
    b.fin(post, post, 7.2, heights[j] - 1, dx * w, dz * w, trim)
    const rows = b.far ? 8 : home ? 21 : 26
    for (let k = 0; k < rows; k++) {
      const y = 33 + k * 169 / rows
      if (gardens.some(floor => y >= floor - 2 && y <= floor + 8)) continue
      const p = along(home ? 0.52 : k % 3 === 0 ? 0.37 : 0.63, 0.37)
      const width = span * (home ? 0.43 : 0.29)
      b.fin(p, p, y, y + (b.far ? 2.2 : 0.93), dx * width, dz * width, ice)
    }
  }
  if (!b.far && home) {
    const [a, c] = b.site.arcade!.parts[0].wall.slice(4, 6)
    b.plaque(c, a, 2.27, 'beds', 6.9, 0.96, 0.12)
  }
}
