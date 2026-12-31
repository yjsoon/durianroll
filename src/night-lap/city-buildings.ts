import type { Sky } from '../game'
import { cbd, cbdBase, cbdSkip, cbdTower, cbdWings } from '../cbd'
import { malls } from '../malls'
import { frontage } from './city-detail'
import { isLandmarkFootprint, Batch as Letters } from '../landmarks'
import { mulberry, type Pt } from '../geo'
import { Batch, Districts, ring, type V } from './city-mesh'
import data from './city-data.json'

const tau = Math.PI * 2
const { sin, cos, ceil, hypot, max, min, round } = Math
const trims = [0x91e5ff, 0xffc684, 0x52afeb, 0x838bff, 0xffab74, 0xffda9c, 0x64d8dc]
const glass = [0xe7faff, 0xc3e5ff, 0xffefd9, 0xfffdfe, 0xffe4cf, 0xc9dbf4]
const amber = 0xffc565
const dusk = 0x253657
const base = -0.23
function box(s: Sky): Pt[] {
  const [x, z, , , , w, d, a] = s,
    angle = (-a * Math.PI) / 180,
    c = cos(angle) * 0.5,
    l = sin(angle) * 0.5
  return [
    [-w, -d],
    [-w, d],
    [w, d],
    [w, -d],
  ].map(([u, v]) => [x + c * u - l * v, z + l * u + c * v])
}
function ellipse(x: number, z: number, r: number, d: number, n: number): Pt[] {
  return Array.from({ length: n }, (_, i) => [x + r * cos((i * tau) / n), z + d * sin((i * tau) / n)])
}
function scale(path: Pt[], x: number, z: number, k: number): Pt[] {
  return path.map(([u, v]) => [x + k * (u - x), z + k * (v - z)])
}
function between(a: Pt, b: Pt, t: number): Pt {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
}
function band(b: Batch, path: Pt[], y: number, h: number, c: number, d = c) {
  for (let i = 0; i < path.length; i++) b.strip(path[i], path[(i + 1) % path.length], y, y + h, c, d)
}
type Theme = 'hotel' | 'office' | 'mall' | 'distant'
function building(
  cells: Districts,
  id: number,
  x: number,
  z: number,
  path: Pt[],
  low: number,
  h: number,
  theme: Theme,
  glow: number,
  hero = false,
) {
  if (path.length < 3 || h <= low) return
  const far = theme === 'distant'
  const { flat, glass: windows } = cells.at(x, z, far ? 'skyline' : 'district')
  const street = low < 1 && hero ? cells.at(x, z, 'street').flat : flat
  const rand = mulberry(id)
  const hotel = theme === 'hotel',
    arcade = theme === 'mall'
  const n = path.length
  let winding = 0
  for (let i = 0; i < n; i++) {
    const a = path[i],
      b = path[(i + 1) % n]
    winding += a[0] * b[1] - b[0] * a[1]
  }
  const outward = winding > 0 ? 1 : -1
  const cap = hero ? min(1.1, (h - low) * 0.045) : 0
  const from = low + (hero && low < 1 ? min(6, h * 0.27) : 0)
  const floors = round((h - from - cap) / (hotel ? 3.34 : 4.04))
  const runs = far ? 1 : max(1, ceil(floors / 21))
  for (let i = 0; i < n; i++) {
    const a = path[i],
      b = path[(i + 1) % n]
    const len = hypot(a[0] - b[0], a[1] - b[1])
    if (len < 0.01) continue
    const cols = max(1, round(len / (arcade ? 5.2 : 3.91)))
    const walls = far ? 1 : ceil(cols / 16)
    const tint = glass[(id + (i % 3)) % glass.length]
    for (let k = 0; k < walls; k++) {
      const p = between(a, b, k / walls),
        q = between(a, b, (k + 1) / walls)
      for (let j = 0; j < runs; j++) {
        const style = hotel ? (rand() < 0.5 ? 2 : 3) : arcade ? 7 : 8 + Math.floor(rand() * 3)
        // Front faces wind outwards so closed walls reject their far sides.
        windows.panel(
          outward < 0 ? p : q,
          outward < 0 ? q : p,
          from + ((h - from - cap) * j) / runs,
          from + ((h - from - cap) * (j + 1)) / runs,
          style,
          max(1, min(21, round(floors / runs))),
          max(1, min(16, round(cols / walls))),
          tint,
        )
      }
    }
    if (!hero) continue
    // Lit lobbies at street scale. Dim glazing and a continuous eave
    // separate the local glass frontage from the repeating rooms above.
    if (from > low) {
      flat.strip(a, b, low, from - 0.6, arcade ? 0x362851 : 0x0f2141, arcade ? 0x98635a : 0x315483)
      flat.strip(a, b, from - 0.6, from, glow)
      if (len > 3) {
        const p: Pt = [((b[1] - a[1]) * 0.13 * outward) / len, ((a[0] - b[0]) * 0.13 * outward) / len]
        const count = max(1, round(len / 4))
        for (let j = 0; j < count; j++) {
          const u = between(a, b, (j + 0.08) / count),
            v = between(a, b, (j + 0.92) / count)
          const c = rand() < 0.42 ? 0x355b80 : rand() < 0.53 ? 0xef9941 : 0xfcda8b
          street.strip([u[0] + p[0], u[1] + p[1]], [v[0] + p[0], v[1] + p[1]], 0.51, from - 0.87, 0x543640, c)
        }
      }
    }
    if (len > 21 && from > 3 && (arcade || hotel)) {
      // Shadow under the marquee, a narrow fascia and a row of warm fins.
      street.ribbon(a, b, 0.36, from + 0.08, 0x74758d, -0.33 * outward)
      const shift: Pt = [((b[1] - a[1]) * outward * 0.25) / len, ((a[0] - b[0]) * outward * 0.25) / len]
      const step = max(1, round(len / 6))
      for (let j = 0; j < step; j++) {
        const u = between(a, b, j / step),
          v = between(a, b, j / step + 0.49 / len)
        street.strip(
          [u[0] + shift[0], u[1] + shift[1]],
          [v[0] + shift[0], v[1] + shift[1]],
          0.1,
          from - 0.58,
          0xffd585,
          0x906965,
        )
      }
    }
    if (h > 100 && len > 7) {
      const dx = ((b[1] - a[1]) * 0.1 * outward) / len,
        dz = ((a[0] - b[0]) * 0.1 * outward) / len
      const edge = between(a, b, min(0.32, 1.37 / len))
      flat.strip([a[0] + dx, a[1] + dz], [edge[0] + dx, edge[1] + dz], from, h, 0x436a9c, glow)
    }
  }
  // Avoid thousands of hidden roofs; the chase camera lives at 3–6 m.
  if (h < 12 || hero) flat.face([path], h, dusk)
  if (!hero) return
  band(flat, path, h - cap, cap, glow, 0xffe8c3)
  if (h < 36 || arcade) return
  const roof = scale(path, x, z, 0.89)
  const hi = max(2.8, min(8, h * 0.04))
  band(flat, roof, h, hi, 0x162040, 0x486795)
  band(flat, roof, h + hi, 1.05, glow)
  flat.face([roof], h + hi + 1.05, 0x24314f)
}

function crowns(cells: Districts, id: number, x: number, z: number, h: number, path: Pt[]) {
  const flat = cells.at(x, z, 'district').flat
  if (id === 77627) {
    // Millenia Tower has a lantern-shaped pyramidal crown.
    const tip: V = [x, h, z]
    for (let i = 0; i < path.length; i++) {
      const a = path[i],
        b = path[(i + 1) % path.length]
      flat.tri([a[0], h - 28, a[1]], [b[0], h - 28, b[1]], tip, i % 2 ? 0xd56a3c : 0xffb03e, 0xfff2bf)
    }
  } else if (id === 77630 || id === 77629) {
    // Centennial Tower and Pan Pacific's glowing hotel crown.
    const rim = ellipse(x, z, id === 77630 ? 22 : 19, id === 77630 ? 16 : 19, 18)
    band(flat, rim, h - 6.5, 5.12, 0xffba6b, 0xffeaad)
    band(flat, rim, h - 1.4, 1.4, 0x3a4b7a)
    flat.face([rim], h, 0x202642)
  } else if (id === 71018 || id === 70764 || id === 71088 || id === 71092 || id === 71383) {
    for (let j = 0; j < 3; j++) {
      const ring = scale(path, x, z, 0.88 - j * 0.19)
      const y = h - 11 + j * 4
      band(flat, ring, y, 3, 0x202e56, 0x5b699a)
      band(flat, ring, y + 3, 1.1, id === 71383 ? 0x50d6b5 : 0xffdc8b)
    }
  }
}

export function skyline(cells: Districts, sky: Sky[]) {
  const letters = new Letters()
  const near = new Map<number, Pt[]>()
  for (const raw of data.buildings) near.set(raw[0], ring(raw, 1))
  const omit = new Set(data.omit)
  for (let id = 0; id < sky.length; id++) {
    const row = sky[id]
    if (!row) continue
    const [x, z, , , h, w, d] = row
    if (x < -2250 || x > 2610 || z < -2700 || z > 1580 || w <= 0 || d <= 0 || h < 2.8) continue
    if (omit.has(id) || cbdSkip.has(id) || isLandmarkFootprint(x, z)) continue
    if (near.has(id)) {
      frontage(letters, cells.at(x, z, 'district').flat, id, near.get(id)!)
    }
    const landmark = cbd.get(id)
    const local = near.get(id)
    if (landmark) {
      const path = cbdTower(id)!,
        podium = cbdBase(id)!,
        high = landmark.height
      const low = landmark.podiumHeight
      if (low) building(cells, id, x, z, podium, base, low, 'mall', amber, false)
      const top = [71018, 70764, 71088, 71092, 71383].includes(id) ? high - 15 : high - 6
      building(
        cells,
        id,
        x,
        z,
        path,
        low || base,
        top,
        'office',
        id === 74438 ? 0xffbd27 : trims[id % trims.length],
        true,
      )
      crowns(cells, id, x, z, high, path)
      for (const wing of cbdWings(id) ?? [])
        building(cells, id, x, z, wing.points, low, wing.height, 'office', amber)
    } else if (local) {
      const arc = h < 50
      const hotel = id === 77625 || id === 77629 || id === 77624 || id === 77626 || id === 70644
      const high = h - (id === 77627 ? 32 : id === 77630 || id === 77629 ? 12 : h >= 60 ? 5 : 0)
      building(
        cells,
        id,
        x,
        z,
        local,
        base,
        high,
        hotel ? 'hotel' : arc ? 'mall' : 'office',
        id >= 77543 && id <= 77549 ? 0x63ddff : trims[id % trims.length],
        h > 14,
      )
      crowns(cells, id, x, z, h, local)
    } else {
      if (h < 38 && (x < -790 || x > 1200 || z < -1330 || z > 370 || h < 12)) continue
      if (h < 80 && (x < -1470 || x > 1890 || z < -2100 || z > 1080)) continue
      building(cells, id, x, z, box(row), base, h, 'distant', 0x87c3f6)
    }
  }
  // Surveyed Raffles City building parts include the round Stamford tower.
  for (const { key, points, height, low } of malls.get(74411)!.sections) {
    const x = points.reduce((sum, p) => sum + p[0], 0) / points.length
    const z = points.reduce((sum, p) => sum + p[1], 0) / points.length
    const round = key === 'w172364975'
    const path = round ? ellipse(x, z, 23.5, 23.5, 24) : points
    building(cells, 74411, x, z, path, low, height - 6, round ? 'hotel' : 'office', amber, true)
    if (!round) continue
    const flat = cells.at(x, z, 'district').flat
    const rim = scale(path, x, z, 1.028)
    for (let y = 33; y < height - 6; y += 6.3) band(flat, rim, y, 0.61, 0xcbab90)
    band(flat, rim, height - 7, 1.31, 0xffe5a1)
  }
  return letters.build('Illuminated shop signs')
}
