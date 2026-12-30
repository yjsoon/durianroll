import * as T from 'three'
import { Art, cream, white, ink, gold } from './art'
import type { Passage } from './passages'
import { inPoly, type Pt } from './geo'
import { bayWalls, coveredBay } from './covered-bays'
import { DeckView } from './deck-art'

// Segments run clockwise around the floor, with +z facing outside in
// edge-local space. Keep both the model and the collision in survey metres.
const sheet = new T.PlaneGeometry()
export function edge(a: Art, x: number, z: number, u: number, v: number, face = 1) {
  const yaw = Math.atan2(z - v, u - x),
    w = Math.hypot(u - x, v - z),
    c = Math.cos(yaw),
    s = Math.sin(yaw)
  function strip(ink: number, left: number, y: number, width: number, h: number, out = 0) {
    if (width <= 0.002 || h <= 0.002) return
    const d = left + width / 2
    a.add(sheet, ink, x + c * d + s * face * out, y + h / 2, z - s * d + c * face * out, width, h, 1, yaw)
  }
  function bar(
    ink: number,
    left: number,
    y: number,
    width: number,
    h: number,
    depth: number,
    out = 0,
    roll = 0,
  ) {
    const d = left + width / 2
    a.box(ink, x + c * d + s * face * out, y + h / 2, z - s * d + c * face * out, width, h, depth, yaw, roll)
  }
  return { x, z, yaw, w, c, s, bar, strip }
}
export type Edge = ReturnType<typeof edge>
const graphite = 0x384953
const ice = 0xc3e7e7
const shade = 0x5b797e

/** A short posts-and-slab canopy and a glass walkway need different
 * elevations even when their ground footprints are very similar. */
export function upperTrim(
  a: Art,
  plan: Passage,
  ax: number,
  az: number,
  bx: number,
  bz: number,
  h: number,
  face: number,
  tint: number,
) {
  const { bar, w, strip } = edge(a, ax, az, bx, bz, face)
  if (w < 0.25) return
  const y = plan.clearance
  if (plan.kind === 'glass') {
    // A continuous blue ribbon, silver mullions and angled reflections.
    const n = Math.max(1, Math.round(w / 1.68)),
      bay = w / n
    for (let i = 0; i < n; i++) {
      const x = i * bay
      strip(i % 3 ? 0x278497 : 0x377993, x, y, bay, h - y, 0.03)
      strip(i % 4 < 2 ? 0x82c9d8 : 0x60b2c9, x, y + 1.33, bay, h - y - 1.45, 0.047)
      strip(0x194963, x, y + 0.58, bay, 0.32, 0.052)
      strip(0x33788f, x, y + 0.9, bay, 0.16, 0.052)
      bar(ice, x - 0.041, y, 0.082, h - y, 0.134, 0.084)
      if (i % 4 === 1) bar(0xa8e4e7, x + bay * 0.45, y + 1.91, 0.26, 1.19, 0.02, 0.063, -0.43)
    }
    bar(0xe3dfcb, 0, h - 0.14, w, 0.18, 0.67, 0.035)
    bar(white, 0, h - 0.31, w, 0.064, 0.34, 0.06)
    bar(0xe4f5e8, 0, y + 0.46, w, 0.089, 0.42, 0.046)
    bar(ice, 0, y + 1.3, w, 0.065, 0.16, 0.091)
    bar(0x213a50, 0, y, w, 0.42, 0.34, 0.055)
    bar(0xe2b357, 0, y + 0.045, w, 0.063, 0.38, 0.058)
    return
  }
  if (w < 1.65) return
  const canopy = plan.kind === 'shelter' || plan.kind === 'canopy'
  bar(canopy ? shade : cream, 0, y, w, Math.min(0.23, h - y), 0.31)
  if (canopy) return
  bar(tint, 0, h - 0.14, w, 0.18, 0.36)
  if (h - y > 1.3) bar(0x6a838d, 0, y + 0.24, w, 0.18, 0.15, 0.055)
}

function tiledWall({ strip, bar, w }: Edge, h: number, kind: Passage['kind'], tone: number) {
  const mall = kind === 'glass' || kind === 'link' || kind === 'station'
  // The sill and kick plate also mark the collision plane when a short
  // wall is viewed from a very low lens.
  strip(tone, 0, -0.095, w, h + 0.095)
  if (w < 0.55) return
  strip(graphite, 0, 0, w, 0.32, 0.018)
  strip(mall ? 0xc3a474 : 0x708389, 0, 0.32, w, 0.08, 0.02)
  if (w < 2 || h < 2.3) return
  strip(mall ? 0x8a9ca0 : 0x67767a, 0, h - 0.25, w, 0.25, 0.024)
  if (!mall) {
    // Expansion joints on long retaining walls.
    for (let j = 3.8; j < w - 0.2 && j < 100; j += 3.8) strip(0xb2b6b0, j, 0.4, 0.042, h - 0.65, 0.014)
    return
  }
  const n = Math.ceil(w / 3.3),
    step = w / n
  for (let j = 0; j < n; j++) {
    const x = j * step
    bar(0xf3e8d3, x, 0.05, 0.168, h - 0.05, 0.14)
    if (kind === 'glass') {
      strip(0x245263, x + 0.16, 0.46, step - 0.18, h - 0.83, 0.035)
      strip(0x547d8a, x + 0.17, 1.7, step - 0.2, h - 2.19, 0.052)
      strip(0xb0d2d3, x + 0.17, 1.5, step - 0.23, 0.13, 0.061)
      strip(0x95babb, x + step * 0.53, 0.45, 0.063, h - 0.83, 0.07)
      strip(white, x + 0.19, h - 0.82, step - 0.23, 0.09, 0.06)
    } else {
      strip(0xbbc7be, x + 0.18, 0.42, step - 0.25, 0.73, 0.026)
      strip(0x7a9ca0, x + 0.18, 1.14, step - 0.25, 0.095, 0.033)
      if (j % 3 === 1) {
        strip(0x5a7175, x + 0.32, h - 0.91, step - 0.65, 0.45, 0.036)
        for (let k = 0; k < 3; k++) strip(0xadc2bc, x + 0.32, h - 0.86 + k * 0.13, step - 0.65, 0.046, 0.042)
      }
    }
  }
}

function portalPlate(g: T.Group, e: Edge, h: number, limit: number, bugis: boolean, at: number) {
  const c = document.createElement('canvas')
  c.width = bugis ? 960 : 384
  c.height = 192
  const p = c.getContext('2d')!
  const height = bugis ? 1.22 : 0.94
  p.fillStyle = '#192f40'
  p.fillRect(0, 0, c.width, 192)
  p.fillStyle = '#fffaf3'
  p.fillRect(6, 6, 372, 180)
  p.fillStyle = '#fac744'
  for (const x of [9, 308]) {
    p.fillRect(x, 8, 67, 176)
    p.fillStyle = '#242e38'
    for (let j = 0; j < 3; j++) {
      const y = 11 + j * 58
      p.beginPath()
      p.moveTo(x, y)
      p.lineTo(x + 67, y + 22)
      p.lineTo(x + 67, y + 47)
      p.lineTo(x, y + 25)
      p.fill()
    }
    p.fillStyle = '#fac744'
  }
  p.fillStyle = '#d63238'
  p.beginPath()
  p.arc(192, 96, 86, 0, Math.PI * 2)
  p.fill()
  p.fillStyle = 'white'
  p.beginPath()
  p.arc(192, 96, 72, 0, Math.PI * 2)
  p.fill()
  p.fillStyle = '#142537'
  for (const v of [-1, 1]) {
    p.beginPath()
    p.moveTo(173, 96 + v * 69)
    p.lineTo(211, 96 + v * 69)
    p.lineTo(192, 96 + v * 36)
    p.fill()
  }
  p.textAlign = 'center'
  p.textBaseline = 'middle'
  p.font = '900 49px Nunito, sans-serif'
  p.fillText(limit.toFixed(1) + 'm', 192, 98, 128)
  if (bugis) {
    p.fillStyle = '#12586b'
    p.fillRect(384, 6, 570, 180)
    p.fillStyle = '#efffff'
    p.font = '900 100px Nunito, sans-serif'
    p.fillText('Bugis', 617, 92, 382)
    p.fillStyle = '#ffbf30'
    p.font = '900 120px Nunito, sans-serif'
    p.fillText('+', 822, 93, 80)
    p.fillRect(426, 155, 488, 6)
  }
  const map = new T.CanvasTexture(c)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  const mesh = new T.Mesh(
    new T.PlaneGeometry((c.width / c.height) * height, height),
    new T.MeshBasicMaterial({ map }),
  )
  mesh.rotation.y = e.yaw
  mesh.position.set(e.x + e.c * at + e.s * 0.349, h + height * 0.5 - 0.088, e.z - e.s * at + e.c * 0.349)
  mesh.name = 'Height limit ' + limit + ' m'
  mesh.userData.passagePlate = true
  g.add(mesh)
}

function portal(a: Art, g: T.Group, plan: Passage, x: number, z: number) {
  const h = plan.clearance
  // Source mouths may be split over several straight edges. Put one
  // height board on the widest panel of each approach.
  const edges = plan.mouths.map(([[u, v], [p, q]]) => edge(a, p - x, q - z, u - x, v - z))
  const plates: Pt[] = []
  for (const e of edges.sort((a, b) => b.w - a.w)) {
    const { w, bar } = e
    if (w < 0.6) continue
    bar(graphite, 0, h, w, 0.35, 0.38)
    const count = Math.ceil(w / 1.8)
    for (let j = 0; j < count; j++)
      bar(gold, ((j + 0.16) * w) / count, h + 0.018, (w / count) * 0.61, 0.32, 0.04, 0.217, -0.16)
    bar(0xd2d6cd, 0, h + 0.37, w, 0.054, 0.39)
    for (let u = 1.47; u < w; u += 3.6) {
      bar(0x727573, u - 0.63, h - 0.098, 1.29, 0.1, 0.42, -1.24)
      bar(0xfffddd, u - 0.57, h - 0.116, 1.15, 0.025, 0.34, -1.24)
    }
    if (w < 3.3) continue
    const at = w / 2
    const px = e.x + e.c * at,
      pz = e.z - e.s * at
    if (
      plates.some(
        ([u, v]) =>
          Math.hypot(px - u, pz - v) < (plan.kind === 'glass' ? 22 : 8) &&
          Math.abs((px - u) * e.s + (pz - v) * e.c) < 6,
      )
    )
      continue
    plates.push([px, pz])
    portalPlate(g, e, h, plan.limit, plan.kind === 'glass', at)
  }
}

// Lights sit in rows between the two openings. Clip each row to the
// building and omit the sections that would have to go through a wall.
function ceiling(a: Art, plan: Passage, footprint: Pt[], x: number, z: number) {
  const h = plan.clearance
  const [from, to] = plan.mouths.reduce((best, q) => {
    const dist = ([[x, z], [u, v]]: [Pt, Pt]) => Math.hypot(u - x, v - z)
    return dist(q) > dist(best) ? q : best
  })
  const angle = Math.atan2(from[1] - to[1], to[0] - from[0])
  const c = Math.cos(angle),
    s = Math.sin(angle)
  const local = (u: number, v: number): Pt => [u * c + v * s + x, -u * s + v * c + z]
  const bounds = plan.mouths.flat().map(([u, v]) => [(u - x) * c - (v - z) * s, (u - x) * s + (v - z) * c])
  const us = bounds.map((t) => t[0]),
    vs = bounds.map((t) => t[1])
  const ok = ([px, pz]: Pt) =>
    inPoly(px, pz, footprint) && !plan.parts.some(({ wall }) => inPoly(px, pz, wall))
  for (let i = Math.min(...us) + 0.75; i < Math.max(...us); i += 1.85) {
    for (let j = Math.min(...vs) + 1.36; j < Math.max(...vs); j += 3.8) {
      if (!ok(local(i - 0.58, j)) || !ok(local(i + 0.58, j))) continue
      const [u, v] = local(i, j)
      a.box(0xa4a69d, u - x, h - 0.012, v - z, 1.84, 0.03, 0.07, angle)
      if (Math.floor(i / 1.85) % 2 === 0) {
        a.box(0x475864, u - x, h - 0.056, v - z, 1.35, 0.102, 0.34, angle)
        a.box(0xfff9bb, u - x, h - 0.116, v - z, 1.22, 0.033, 0.279, angle)
      }
    }
  }
}
export function lowerFloor(
  g: T.Group,
  a: Art,
  plan: Passage,
  x: number,
  z: number,
  tint: number,
  offset: number,
  footprint: Pt[],
  retail = false,
) {
  const kind = bayWalls(plan.source)
  if (kind === 'retail') retail = true
  const view = new DeckView(offset)
  g.userData.passage = plan
  const h = plan.clearance
  const tone = plan.kind === 'glass' ? cream : plan.kind === 'link' ? 0xebe6d6 : tint
  for (const part of plan.parts) {
    const first = a.i.length
    const w = part.x1 - part.x0,
      l = part.z1 - part.z0
    if (plan.kind === 'canopy' || plan.kind === 'shelter') {
      const u = (part.x0 + part.x1) / 2 - x,
        v = (part.z0 + part.z1) / 2 - z
      a.box(0xdfdfcf, u, h / 2 - 0.04, v, w, h + 0.09, l)
      a.box(0x556b72, u, 0.249, v, w + 0.038, 0.51, l + 0.038)
      a.box(0xb5bfb1, u, h - 0.17, v, w + 0.115, 0.34, l + 0.115)
      view.record({ x: u + x, z: v + z, a: 0, w, d: l, lift: false }, first, a.i.length)
      continue
    }
    const pier = w * l < 4
    const r = part.wall
    for (let i = 0; i < r.length; i++) {
      const [u, v] = r[i],
        [p, q] = r[(i + 1) % r.length]
      const e = edge(a, u - x, v - z, p - x, q - z)
      if (pier) {
        e.strip(cream, 0, -0.05, e.w, h + 0.05)
        e.strip(ink, 0, 0, e.w, 0.33, 0.018)
        for (let k = 0; k < 5; k++) e.strip(k % 2 ? ink : gold, 0, 0.33 + k * 0.264, e.w, 0.264, 0.021)
      } else if (retail && e.w > 1.24) {
        // Alternating lit windows and sliding doors. Keep the sill flush
        // with the contact plane, including on both sides of a driveway.
        const { w, strip, bar } = e
        strip(0x1d3c4d, 0, -0.06, w, h + 0.06)
        const bays = Math.ceil(w / 3.95),
          span = w / bays
        for (let j = 0; j < bays; j++) {
          const off = j * span,
            door = j % 5 === 1 || j % 5 === 2
          const lit = j % 7 === 4 || j % 7 === 0
          strip(door ? 0x325d70 : lit ? 0x9d7555 : 0x325568, off + 0.061, 0.04, span - 0.13, h - 0.5, 0.04)
          strip(door ? 0x4f93ab : lit ? 0xf9ce89 : 0x74a9b6, off + 0.084, 1.22, span - 0.17, h - 1.71, 0.056)
          strip(door ? 0xa2d6db : lit ? 0xffedbb : 0x9cdadb, off + 0.083, h - 1.17, span - 0.17, 0.25, 0.067)
          strip(0xe5ddd0, off + 0.09, 1.26, span - 0.17, 0.072, 0.078)
          strip(0xd2cec1, off, 0, 0.12, h, 0.051)
          if (door) {
            strip(0xc0d6db, off + span * 0.5 - 0.051, 0, 0.102, h - 0.53, 0.084)
            strip(0x283f43, off + 0.08, 2.81, span - 0.14, 0.14, 0.084)
            for (const v of [-0.17, 0.17])
              bar(0xffeaaf, off + span * 0.5 + v - 0.022, 0.93, 0.052, 0.68, 0.07, 0.107)
          } else {
            strip(0x263647, off, 0, span, 0.31, 0.07)
            strip(0xffc171, off + 0.29, h - 0.79, span - 0.58, 0.078, 0.079)
          }
          if (j % 5 === 0) bar(tone, off - 0.06, 0, 0.23, h, 0.22)
        }
        strip(0x304d5e, 0, h - 0.46, w, 0.45, 0.09)
        strip(0xffda93, 0, h - 0.17, w, 0.084, 0.1)
      } else if (kind === 'terminal' || kind === 'works') {
        const works = kind === 'works'
        tiledWall(e, h, works ? 'station' : 'glass', works ? 0xe9ddbd : 0x77959b)
        // Glazed drop-off hall or painted construction hoarding.
        const { strip, w } = e
        strip(works ? 0x427e87 : 0x3b8198, 0, h - 0.71, w, 0.305, 0.095)
        strip(works ? gold : cream, 0, h - 0.39, w, 0.083, 0.097)
        if (works) {
          strip(0x629b92, 0, 0.36, w, 0.158, 0.098)
          for (let i = 1.55; i + 2.66 < w; i += 5.2) {
            strip(0x568985, i, 1.415, 2.57, 1.596, 0.058)
            strip(0x94cdd1, i + 0.063, 1.49, 2.44, 1.444, 0.066)
            strip(0x71a782, i + 0.063, 1.49, 2.44, 0.356, 0.078)
            for (let j = 0; j < 6; j++) {
              const high = 0.47 + 0.144 * ((j + Math.floor(i)) % 4)
              strip(j % 2 === 0 ? 0xe7dac1 : 0xc0cdb6, i + 0.072 + j * 0.39, 1.642, 0.348, high, 0.088)
              strip(0x5b8489, i + 0.104 + j * 0.39, 1.816, 0.29, 0.088, 0.092)
            }
          }
        }
      } else tiledWall(e, h, plan.kind, tone)
    }
    if (pier)
      view.record({ x: part.x0 + w / 2, z: part.z0 + l / 2, a: 0, w, d: l, lift: false }, first, a.i.length)
  }
  if (kind) coveredBay(a, plan, x, z, footprint)
  if (plan.mouths.length) {
    portal(a, g, plan, x, z)
    ceiling(a, plan, footprint, x, z)
  }
  return view
}
