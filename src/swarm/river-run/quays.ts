import * as T from 'three'
import { Art, cream, white, red, ink, gold, teal, gem, mat } from '../../art'
import { WindWater } from '../../wind-water'
import { facadeAtlas, paintBox, standingBox } from '../../skyline'
import { featuredSpan } from '../../bridge-art'
import { Batch, landmarks } from '../../landmarks'
import { stencil } from '../../stencil'
import { clamp, mulberry } from '../../geo'
import { cavenagh, gap, paving, shift, type Path, type Pose } from './river'
import type { Run } from './run'
import { fleetNames, kinds } from './boats'

const brick = 0xbb614b,
  timber = 0x873e31,
  sea = 0x29b5c0,
  navy = 0x18465a
const paint = [0xff845c, 0x49c9ae, 0xffc744, 0x56b2d4, 0xff86a5, 0x9975cb]
// Four signboards per row above three rows of shutter designs and a row
// of shop interiors. The names are fictional. Each neighbourhood draws
// from a different trade, typography and palette on one shared 1k sheet.
const stalls = [
  'Pepper & Co', 'Bun House', 'River Roast', 'Kaya Toast', 'Gula Melaka', 'The Wharf', 'Kopi Mill', 'Sago Lane',
  'Limau Ice', 'Teh Tarik', 'Chilli Crab', 'Satay Club', 'Pandan', 'Kueh Bar', 'Soda Kelapa', 'Kopi Susu',
  'Silk House', 'Mee Pok', 'Spice Trader', 'Kopi O', 'Fish Head', 'Nasi Lemak', 'Laksa', 'Dim Sum',
]
const enamel = [0x96322c, 0x13615e, 0x203c54, 0x51405c, 0xaf4527, 0x26666e, 0x922f4c, 0x235647]
const shutters = ['#164c5e', '#126862', '#802c2c', '#236a8b', '#237260', '#682f4c', '#19455a', '#854631']
const css = (k: number) => '#' + k.toString(16).padStart(6, '0')

function frontage(g: Run) {
  const c = document.createElement('canvas')
  c.width = c.height = 1024
  const p = c.getContext('2d')!
  const rect = (k: string, x: number, y: number, w: number, h: number) => {
    p.fillStyle = k
    p.fillRect(x, y, w, h)
  }
  p.textAlign = 'center'
  p.textBaseline = 'middle'
  const cream = '#fff5cd', gold = '#ffcc77'
  const names = [...stalls, ...g.river.bridges.map((b) => b.name + '   ' + b.height + ' m'), 'Jetty']
  for (const [id, name] of names.entries()) {
    p.save()
    p.translate((id % 4) * 256, Math.floor(id / 4) * 64)
    const civic = id >= stalls.length, bold = id % 2 || civic
    rect(civic ? '#183950' : css(enamel[id % 8]), 0, 0, 256, 64)
    const pale = civic || id % 3 ? cream : gold
    if (!civic) {
      p.strokeStyle = id % 2 ? '#ffffdd' : '#ffb24e'
      p.lineWidth = 1.5
      p.strokeRect(6, 5, 244, 54)
      for (const u of [7, 249]) rect(pale, u - 3, 29, 6, 6)
    }
    p.font = bold ? '900 37px sans-serif' : 'bold 37px serif'
    p.fillStyle = pale
    p.fillText(bold ? name.toUpperCase() : name, 128, 34, civic ? 240 : 219)
    p.restore()
  }
  for (let i = 0; i < 8; i++) {
    const trim = shutters[i], glass = i % 2 ? '#5793aa' : '#35788a'
    // Arched warehouse glazing, then pairs of louvred timber leaves.
    for (let row = 0; row < 3; row++) {
      p.save()
      p.translate(128 * i, 512 + row * 128)
      rect(cream, 0, 0, 128, 128)
      rect(trim, 7, 7, 114, 114)
      rect('#123445', 11, 11, 106, 106)
      if (row === 0) {
        p.fillStyle = glass
        p.beginPath()
        p.arc(64, 53, 43, Math.PI, 2 * Math.PI)
        p.fill()
        rect(glass, 21, 52, 86, 59)
        rect('#24495d', 21, 56, 86, 7)
        for (const u of [34, 62, 90]) rect(cream, u, 15, 3, 96)
        for (const v of [51, 82]) rect(cream, 19, v, 90, 3)
      } else {
        const wood = i % 3 === 1 ? cream : trim
        for (const u of [12, 66]) {
          rect(wood, u, 37, 50, 79)
          for (let v = 42; v < 109; v += 8) {
            rect('#1026326b', u + 5, v, 40, 5)
            rect('#fffcf44a', u + 5, v + 5, 40, 2)
          }
        }
        for (let j = 0; j < 4; j++) rect(row === 2 && j % 2 ? gold : glass, 14 + j * 26, 15, 22, 15)
        rect(cream, 5, 33, 118, 3)
      }
      rect('#d9bb8e', 2, 122, 124, 4)
      p.restore()
    }
    p.save()
    p.translate(i * 128, 896)
    rect('#183546', 0, 0, 128, 128)
    rect(trim, 6, 12, 116, 109)
    rect('#173744', 10, 17, 108, 98)
    if (i % 3 === 1) {
      for (const u of [12, 65]) {
        rect(glass, u, 19, 50, 84)
        rect('#abd8d8', u + 3, 21, 44, 4)
        rect(gold, u === 12 ? 54 : 69, 60, 3, 19)
      }
    } else {
      rect(i % 2 ? '#482d31' : '#263e47', 11, 33, 106, 82)
      for (const y of [44, 68]) {
        rect('#ca8e55', 10, y, 108, 4)
        for (let t = 0; t < 8; t++) {
          const h = 7 + ((i + t * 3 + y) % 8)
          rect(css(paint[(t + y + i) % 6]), 14 + t * 13, y - h, 7, h)
          rect(cream, 14 + t * 13, y - 5, 7, 3)
        }
      }
      rect('#884631', 11, 78, 106, 34)
      for (let t = 16; t < 115; t += 9) rect('#dc9857', t, 78, 2, 34)
      rect(cream, 8, 74, 112, 5)
    }
    for (const x of [21, 82]) rect('#ffe8a3', x, 10, 24, 6)
    p.restore()
  }
  const map = new T.CanvasTexture(c)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  return new T.MeshBasicMaterial({ map, side: T.DoubleSide })
}

class Panels {
  position: number[] = []
  uv: number[] = []
  index: number[] = []
  // Corners in reading order, starting at the upper left.
  add(id: number, a: Vertex, b: Vertex, c: Vertex, d: Vertex) {
    const n = this.position.length / 3, sign = id < 32
    const w = sign ? 256 : 128, h = sign ? 64 : 128
    const x = (id % (1024 / w)) * w, y = Math.floor(id / (1024 / w)) * h
    const l = (x + 2) / 1024, r = (x + w - 2) / 1024,
      t = 1 - (y + 2) / 1024, v = 1 - (y + h - 2) / 1024
    this.position.push(...a, ...b, ...c, ...d)
    this.uv.push(l, t, r, t, l, v, r, v)
    this.index.push(n, n + 2, n + 1, n + 2, n + 3, n + 1)
  }
  mesh(material: T.Material) {
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(this.position, 3))
    geo.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2))
    geo.setIndex(this.index)
    const mesh = new T.Mesh(geo, material)
    mesh.name = 'Quay lettering and shutters'
    return mesh
  }
}

type Vertex = [number, number, number]
const point = (p: Pose, x: number, y: number, z: number): Vertex => {
  const q = shift(p, x, z)
  return [q.x, y, q.z]
}

// Bank and ramp meshes join on identical cross-sections, including on the
// hairpin below Ord. Positive lateral distances face the right bank.
function band(b: Batch, a: Pose, c: Pose, u: number, v: number, y: number, h: number, color: number) {
  b.quad(point(a, 0, y, u), point(a, 0, h, v), point(c, 0, h, v), point(c, 0, y, u), color)
}

function street(
  g: Run,
  bank: Path,
  start: number,
  end: number,
  coarse: Batch,
  detail: Batch,
  trees: Art,
  path: Batch,
  fronts: Panels,
) {
  const sign = bank.side,
    river = g.river
  const section = Math.min(2, river.district(river.course.project(bank.at((start + end) / 2)).s))
  const floor = [0xe7b787, 0xf2d9aa, 0xe6b69f][section]
  const edge = [0xd18761, 0x478f97, 0xcb7153][section]
  for (let at = start; at < end; at += 2) {
    const a = bank.at(at),
      c = bank.at(Math.min(end, at + 2))
    band(path, a, c, 0, sign * 1.8, 0, paving, edge)
    band(path, a, c, sign * 1.8, sign * 13, paving, paving, floor)
    band(path, a, c, sign * 13, sign * 58, 0.4, 0.4, 0x8ebf68)
    band(path, a, c, sign * 1.8, sign * 2.04, paving + 0.008, paving + 0.008, cream)
    band(path, a, c, sign * 4.65, sign * 4.74, paving + 0.006, paving + 0.006, edge)
    band(path, a, bank.at(at + 0.035), sign * 1.8, sign * 9, paving + 0.005, paving + 0.005, edge)
    if (at % 4 === 0)
      band(path, a, bank.at(at + 0.84), sign * 3.25, sign * 3.36, paving + 0.01, paving + 0.01, white)
  }
  // Keep the north civic bank green below Coleman. Place the warehouses
  // and the five-foot ways on the appropriate sides of the trade crossing.
  const first = (start / 48) * (section === 0 ? 4 : section === 1 ? 5 : 9) + (sign > 0 ? 3 : 0)
  for (let at = start, i = first; at < end - 0.01; i++) {
    const [, width, height] = river.survey.shops[i % river.survey.shops.length]
    const w = Math.min(end - at, section === 0 ? 12 : section === 1 ? 9.6 : width)
    const p = bank.at(at + w / 2),
      angle = p.yaw - Math.PI / 2
    at += w
    const xyz = (x: number, y: number, z: number) => point(p, x * sign, y + paving, z * sign)
    const box = (x: number, y: number, z: number, l: number, h: number, d: number, k: number, far = false) =>
      (far ? coarse : detail).box(...xyz(x, y, z), l, h, d, k, angle)
    if (
      gap(p, cavenagh) < 66 ||
      (section === 2 && sign === -1) ||
      (sign === 1 && section === 1 && gap(p, river.read) > 260)
    ) {
      box(0, 0, 10, w + 0.4, 0.71, 2, cream, true)
      const [x, , z] = xyz(0, 0, 10)
      trees.box(timber, x, 2, z, 0.5, 4, 0.5).add(gem, 0x58ab64, x, 4.9, z, 7.7, 5, 6)
      continue
    }
    const id = section * 8 + (i % 8),
      k = paint[(i * 5 + section) % 6],
      signboard = enamel[id % 8],
      h = section === 0 ? 7.6 + (i % 3) * 0.58 : section === 1 ? 8.9 + (i % 4) * 0.44 : height - 2 + (i % 3)
    const wall = section === 0
      ? [brick, 0xe19768, 0xcb6346, 0xe8d6ac, 0xb4533b, 0xe9ad73, brick, 0xdb8b60][i % 8]
      : section === 1 ? k : [0xffe7b9, 0xffbd91, 0x9ee1c8, 0xfff5d8, 0xb6dbef][i % 5]
    box(0, 0, 14, w + 0.25, h, 10, wall, true)
    box(0, h, 13.8, w + 0.3, 0.34, 11, section === 1 ? cream : timber, true)
    if (section === 0) {
      const rise = w * 0.23
      for (const z of [8.93, 19])
        coarse.tri(xyz(-w / 2, h, z), xyz(w / 2, h, z), xyz(0, h + rise, z), wall)
      for (const s of [-1, 1]) {
        coarse.quad(
          xyz((s * w) / 2, h, 8.64), xyz(0, h + rise, 8.64),
          xyz(0, h + rise, 19), xyz((s * w) / 2, h, 19), i % 2 ? 0xa2452e : 0xcc543a,
        )
        coarse.rod(xyz((s * w) / 2, h, 8.61), xyz(0, h + rise, 8.61), 0.11, cream)
      }
      if (w > 6) box(0, h + 0.6, 8.8, w * 0.2, 0.63, 0.2, navy)
    } else if (section === 1) {
      // Curved folds of the shade canopies above the old godowns.
      const tip = xyz(0, 5.8, 5.52)
      for (const s of [-1, 1]) {
        const corner = xyz(s * w * 0.46, 5.18, 5.14)
        coarse.tri(xyz(s * w * 0.5, 6.37, 8.81), xyz(0, 6.06, 8.81), tip, cream)
        coarse.tri(xyz(s * w * 0.5, 6.37, 8.81), tip, corner, i % 3 === 0 ? cream : k)
        detail.rod(xyz(s * w * 0.46, 4.35, 8.9), corner, 0.053, ink)
      }
    } else {
      box(0, h + 0.34, 9, w, 0.58, 0.55, cream, true)
      if (i % 3 === 1) box(0, h + 0.9, 9, 0.6 * w, 0.41, 0.51, wall, true)
    }
    if (w < 3) continue
    // Projecting sills, pilasters and tilted canvas awnings cast the large
    // planes of colour. Print finer glazing and louvres on paired quads.
    const panel = (cell: number, x: number, y: number, z: number, width: number, height: number) => {
      const l = x + width / 2, r = x - width / 2
      fronts.add(cell, xyz(l, y + height, z), xyz(r, y + height, z), xyz(l, y, z), xyz(r, y, z))
    }
    const levels = section === 2 ? 2 + +(h >= 14) : 1,
      lift = (h - 4.38) / levels,
      bays = section === 0 ? 4 : section === 1 ? 3 : 2,
      bay = (w - 0.53) / bays
    for (let level = 0; level < levels; level++) {
      const floor = 4.38 + lift * level
      box(0, floor + lift * 0.12, 8.9, w - 0.12, 0.15, 0.4, cream, true)
      for (let j = 0; j < bays; j++)
        panel(32 + section * 8 + (i % 8), (j - (bays - 1) / 2) * bay, floor + lift * 0.15,
          8.967, bay * (section === 0 ? 0.68 : 0.79), lift * 0.7)
    }
    const shop = (w - 0.6) / bays
    for (let j = 0; j < bays; j++) {
      const x = (j - (bays - 1) / 2) * shop
      panel(56 + (i + j) % 8, x, 0.04, 8.96, shop + 0.01, 3.54)
      if ((j + i) % 3 !== 1) box(x, 1.38, 8.8, shop * 0.89, 0.081, 0.42, cream)
    }
    for (const s of [-1, 1]) {
      const x = s * (w / 2 - 0.18)
      box(x, 0, 8.95, 0.35, h, 0.29, cream)
      box(x, 0, 8.94, 0.46, 0.68, 0.49, signboard)
      box(x, 3.27, 8.89, 0.44, 0.28, 0.38, cream)
    }
    box(0, 3.51, 8.87, w - 0.24, 1.09, 0.5, signboard, true)
    panel(id, 0, 3.56, 8.58, Math.min(w - 0.41, 5.7), 0.98)
    const depth = 7.03 + (i % 4) * 0.29
    if (section !== 1 && i % 5 !== 1) {
      const n = i % 3 === 1 ? 1 : section === 0 ? 11 : 7
      for (let j = 0; j < n; j++) {
        const x = w * (j / n - 0.5), y = x + w / n
        const stripe = j % 2 ? cream : i % 3 === 0 ? red : signboard
        detail.quad(xyz(x, 3.54, 8.79), xyz(y, 3.54, 8.79), xyz(y, 3.16, depth), xyz(x, 3.16, depth), stripe)
        detail.quad(xyz(x, 3.16, depth), xyz(y, 3.16, depth), xyz(y, 2.94, depth), xyz(x, 2.94, depth), stripe)
      }
    }
    if (section === 2 || i % 3 === 0)
      for (const s of [-1, 1]) {
        const x = s * w * 0.37, z = depth + 0.33
        detail.rod(xyz(x, 3.37, 8.84), xyz(x, 3.08, z), 0.044, ink)
        detail.rod(xyz(x, 3.08, z), xyz(x, 2.12, z), 0.053, gold)
        detail.orb(...xyz(x, 2.6, z), 0.28, 0.36, 0.28, section === 2 ? red : 0xffb44e, 7, 3)
        detail.drum(...xyz(x, 2.21, z), 0.12, 0.11, gold, 6)
      }
    // A narrow band in the shadow of the five-foot way. Keep the route
    // and its pickup markers clear of all dressing.
    const shade = section === 1 ? 0xd8b996 : 0xce9379
    detail.quad(xyz(-w / 2, 0.009, 9.05), xyz(w / 2, 0.009, 9.05),
      xyz(w / 2, 0.009, depth - 0.4), xyz(-w / 2, 0.009, depth - 0.4), shade)
  }
  for (const o of g.obstacles) {
    if (gap(bank.at((start + end) / 2), o) > 31) continue
    const near = bank.project(o)
    if (near.distance > 8 || near.s < start || near.s >= end) continue
    if (o.name === 'Tree') {
      trees
        .add(gem, 0x23895f, o.x, 4.7, o.z, 6, 4.6, 5)
        .add(gem, 0x87c742, o.x + 0.65, 6.18, o.z, 4.6, 3.8, 4)
      trees.add(gem, 0x489d44, o.x - 1.7, 5.32, o.z + 1.3, 4, 3.4, 4)
      coarse.drum(o.x, paving, o.z, 0.35, 4.36, timber, 6, 0.24)
    } else if (o.name === 'Bench') {
      const yaw = o.yaw - Math.PI / 2
      const k = [timber, teal, brick][section]
      detail.box(o.x, paving + 0.39, o.z, 2.6, 0.15, 0.8, k, yaw)
      for (const j of [-1, 1]) detail.box(...point(o, j, paving, 0), 0.18, 0.41, 0.69, ink, yaw)
      if (section !== 2) detail.box(...point(o, 0, paving + 0.54, sign * 0.32), 2.6, 0.43, 0.13, k, yaw)
    } else {
      detail.drum(o.x, 0.15, o.z, 0.16, 0.68, ink, 7)
      detail.drum(o.x, 0.83, o.z, 0.2, 0.14, gold, 7)
    }
  }
}

// Reuse the island's roof and facade atlas without allocating a 135k-slot
// instanced skyline. Two/three tiers keep real storey heights on tall towers.
function skyline(g: Run) {
  const bases = new Art(), uv: number[] = []
  const box = standingBox(), patch = new Float32Array(48)
  for (const [i, [x, z, w, d, h]] of g.river.survey.towers.entries()) {
    const near = g.river.nearest({ x, z })
    if (near.right * near.path.side < Math.hypot(w, d) * 0.5 + 18 || gap({ x, z }, { x: -326, z: -134 }) < 75)
      continue
    const k = h > 72 ? 8 + (i % 3) : [0, 4, 6, 7, 11, 12, 13][i % 7],
      n = Math.ceil(h / 78), lift = h / n
    for (let j = 0; j < n; j++) {
      const setback = j === n - 1 && i % 4 === 0 ? Math.min(j * 2, 4) : 0
      bases.add(box, 0xffffff, x, (j + 0.5) * lift, z, w - setback, lift, d - setback)
      paintBox(
        box, k, clamp(Math.round(lift / (h > 72 ? 3.8 : 3.3)), 1, 21),
        clamp(Math.round((w - setback) / 3.8), 1, 16),
        clamp(Math.round((d - setback) / 3.8), 1, 16), patch,
      )
      uv.push(...patch)
    }
  }
  const geometry = bases.geo()
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  return new T.Mesh(geometry, new T.MeshLambertMaterial({ map: facadeAtlas() }))
}

export function waterfront(g: Run, scene: T.Scene, lite = false) {
  const { river } = g,
    seed = mulberry(451),
    atlas = frontage(g),
    fronts = new Panels(),
    blocks: { p: Pose; far: T.Group; near: T.Group }[] = []
  for (const bank of river.banks)
    for (let start = 0; start < bank.length; start += 48) {
      const coarse = new Batch(),
        detail = new Batch(),
        trees = new Art(),
        path = new Batch()
      street(g, bank, start, Math.min(start + 48, bank.length), coarse, detail, trees, path, fronts)
      const far = coarse.build('Quay'),
        near = detail.build('Five-foot way')
      far.add(path.build('Paving'))
      if (trees.i.length) far.add(trees.mesh(false))
      blocks.push({ p: bank.at(start + 24), far, near })
      scene.add(far, near)
    }
  const town = new Art()
  for (let x = -2640; x < 380; x += 80)
    for (let z = -1400; z < 620; z += 80) town.ground(0x91c875, x, -0.09, z, 80, 80)
  const [left, right] = river.banks
  const banks = [
    ...left.points,
    [-214, -350],
    [-182, -256],
    ...right.points.slice().reverse(),
    [-2220, -478],
    [-2220, -534],
  ]
  const surface = new Batch()
  const xyz = (i: number): Vertex => [banks[i][0], 0, banks[i][1]]
  for (const [a, b, c] of T.ShapeUtils.triangulateShape(
    banks.map(([x, z]) => new T.Vector2(x, z)),
    [],
  ))
    surface.tri(xyz(a), xyz(c), xyz(b), sea)
  const wind = new WindWater(), water = surface.build('River')
  const paintWater = new T.MeshBasicMaterial({ side: T.DoubleSide, vertexColors: true })
  wind.use(paintWater, true)
  ;(water.children[0] as T.Mesh).material = paintWater
  scene.add(water, town.mesh(false), skyline(g))
  // No fragment shader on the CPU path. Let glints slide past each other
  // in two planes at different rates, with the same clock as the GPU.
  const ripples: T.Mesh[] = []
  if (lite)
    for (let j = 0; j < 2; j++) {
      const waves = new Art()
      for (let i = 0; i < 1280; i++) {
        const p = river.course.at(seed() * river.course.length, seed() * 46 - 23)
        waves.ground(
          j ? seed() < 0.2 ? 0x9fe7de : 0x4fcecf : 0x229eae, p.x, 0.013 + 0.005 * j, p.z,
          0.47 + seed() * 2.4, 0.06 + seed() * 0.21, Math.PI / 2 - p.yaw,
        )
      }
      ripples.push(waves.mesh(false))
    }
  if (ripples.length) scene.add(...ripples)
  const hotel = landmarks.find((l) => l.name === 'The Fullerton Hotel')!,
    post = hotel.make()
  post.position.set(hotel.x, 0, hotel.z)
  scene.add(post)
  for (const d of river.docks) {
    const jetty = new Batch(),
      s = d.bank.side
    for (let i = 0; i < 5; i++) {
      const h = ((i + 1) * paving) / 5
      jetty.box(-5, 0, (i * 1.36 - 4.32) * s, 4, h, 1.36, cream)
      jetty.box(-5, h - 0.03, (i * 1.36 - 4.94) * s, 4, 0.045, 0.12, gold)
    }
    for (let i = 0; i < 20; i++) {
      const a = i * 0.34 - 5,
        c = a + 0.34
      jetty.quad(
        [-3, (i * paving) / 20, a * s],
        [7, (i * paving) / 20, a * s],
        [7, ((i + 1) * paving) / 20, c * s],
        [-3, ((i + 1) * paving) / 20, c * s],
        i % 2 ? 0xd89554 : 0xb47540,
      )
    }
    jetty.box(6.65, 0.05, 0, 0.16, 2.8, 0.16, teal)
    jetty.box(6.65, 2.08, 0, 0.16, 1, 2.52, ink)
    for (const sign of [-1, 1]) {
      const at = (x: number, y: number) => point(d, 6.65 + sign * 0.095, y, -sign * x)
      fronts.add(31, at(-1.23, 3.01), at(1.23, 3.01), at(-1.23, 2.15), at(1.23, 2.15))
    }
    const mesh = jetty.build('Landing')
    mesh.position.set(d.x, 0, d.z)
    mesh.rotation.y = Math.PI / 2 - d.yaw
    scene.add(mesh)
  }
  for (const [i, b] of river.bridges.entries()) {
    if (b.name === 'Cavenagh') {
      const mesh = new T.Mesh(featuredSpan(cavenagh), mat)
      mesh.position.set(b.x, 0, b.z)
      scene.add(mesh)
      continue
    }
    const span = new Batch(),
      h = b.height,
      L = b.length / 2,
      k = [red, cream, 0x327a57, 0xa4c4a1, navy, white][i]
    span.box(0, h, 0, b.length, 0.51, b.width, i === 2 ? teal : cream)
    for (const sign of [-1, 1]) {
      const z = (sign * b.width) / 2
      span.drum(sign * (L - 6), 0, 0, 0.63, h, 0xbbab8c, 9)
      // The two Read ramps meet opposite corners of the deck.
      const opening = b === river.read ? 10 : 0
      span.box((sign * opening) / 2, h + 0.5, z, b.length - opening, 0.88, 0.2, k)
      span.box((sign * opening) / 2, h + 1.38, z, b.length - opening, 0.12, 0.29, white)
      span.box(0, h + 0.11, z, 12, 1.24, 0.24, ink)
      const at = (x: number, y: number) => point(b, sign * x, h + y, z + sign * 0.16)
      fronts.add(24 + i, at(-4.13, 1.29), at(4.13, 1.29), at(-4.13, 0.15), at(4.13, 0.15))
      for (let j = 0; j <= 22; j++) {
        const x = (j / 11 - 1) * L
        const arch = (t: number): Vertex => [
          t,
          h + (i === 0 ? 4.7 : i === 5 ? 7 : 3.3) - (t / L) ** 2 * (i === 5 ? 6 : 2.4),
          z,
        ]
        if (j !== 22 && (i === 0 || i === 5 || i === 2)) {
          span.rod(arch(x), arch(x + L / 11), 0.2, i === 0 ? paint[j % 6] : k)
          span.rod(arch(x), [x + (i === 2 ? L / 11 : 0), h + 1, z], 0.096, i === 0 ? paint[(j + 1) % 6] : k)
        }
        if (j % 5 === 0 && sign * x >= opening - L) {
          span.drum(x, h + 1.46, z, 0.061, 1.52, ink, 5)
          span.drum(x, h + 2.98, z, 0.22, 0.45, gold, 6, 0.29)
        }
      }
    }
    const mesh = span.build(b.name)
    mesh.position.set(b.x, 0, b.z)
    mesh.rotation.y = Math.PI / 2 - b.yaw
    scene.add(mesh)
  }
  scene.add(fronts.mesh(atlas))
  const road = new Batch()
  for (let s = river.ramps[0]; s < river.ramps[1]; s += 0.5) {
    const a = river.trade.at(s),
      c = river.trade.at(s + 0.5),
      h = river.tradeHeight(s),
      v = river.tradeHeight(s + 0.5)
    road.quad(
      point(a, 0, h + 0.015, -2.65),
      point(a, 0, h + 0.015, 2.65),
      point(c, 0, v + 0.015, 2.65),
      point(c, 0, v + 0.015, -2.65),
      0xc58150,
    )
    for (const j of [-1, 1]) {
      road.quad(
        point(a, 0, h - 0.2, 2.65 * j),
        point(a, 0, h + 0.05, 2.65 * j),
        point(c, 0, v + 0.05, 2.65 * j),
        point(c, 0, v - 0.2, 2.65 * j),
        timber,
      )
      road.rod(point(a, 0, h + 0.04, 2.48 * j), point(c, 0, v + 0.04, 2.48 * j), 0.07, gold)
    }
  }
  const gate = river.course.at(river.bridges[2].s)
  for (const j of [-1, 1]) {
    road.drum(...point(gate, 0, 0.01, j * 2.1), 0.29, 0.54, gold, 8, 0.14)
    road.drum(...point(gate, 0, 0.55, j * 2.1), 0.07, 1.23, white, 5)
    road.tri(point(gate, 0, 1.8, j * 2.1), point(gate, 0, 1.4, j * 2.1), point(gate, 0, 1.6, j * 1.57), red)
  }
  scene.add(road.build('Read crossing and Ord sprint'))
  return () => {
    for (const { p, far, near } of blocks) {
      const distance = gap(p, g)
      far.visible = distance < (g.giant ? 570 : 285)
      near.visible = distance < (g.giant ? 0 : 88)
    }
    wind.update(g.x, g.z, g.d, g.streetTime)
    for (const [j, m] of ripples.entries()) {
      m.position.x = Math.sin(g.streetTime * (j ? 0.66 : 0.47)) * 0.58
      m.position.z = Math.cos(g.streetTime * (j ? 0.91 : 0.52)) * 0.29
    }
  }
}

export function bumboat(i: number) {
  const b = new Batch(),
    k = paint[i % 6]
  const hull = (y: number, f: number): Vertex[] => [
    [-5.8 * f, y, -1.32 * f],
    [3.7 * f, y, -1.75 * f],
    [6 * f, y, 0],
    [3.7 * f, y, 1.75 * f],
    [-5.8 * f, y, 1.32 * f],
  ]
  b.skin(hull(-0.2, 0.89), hull(0.68, 1), timber)
  b.skin(hull(0.68, 1), hull(0.81, 1), gold)
  b.cap(hull(0.81, 1), 0x9a4d35)
  b.box(3.14, 0.8, 0, 2.04, 1.88, 2.6, cream)
  b.box(3.14, 1.55, 0, 2.09, 0.92, 2.68, navy)
  b.box(3.14, 2.68, 0, 2.34, 0.14, 3.2, k)
  b.box(-1.54, 2.57, 0, 7.45, 0.19, 3.46, k)
  b.box(-1.54, 2.77, 0, 6.6, 0.08, 2.74, navy)
  for (const j of [-1, 1]) {
    for (let n = 0; n < 5; n++) {
      const x = -4.86 + n * 1.65
      b.drum(x, 0.82, j * 1.42, 0.065, 1.84, cream, 5)
      b.drum(x + 0.38, 0.86, j * 0.98, 0.27, 0.69, paint[(i + n) % 6], 6, 0.18)
      b.orb(x + 0.38, 1.78, j * 0.98, 0.21, 0.25, 0.22, 0xf8ab7a, 6, 3)
      b.drum(x + 0.38, 1.88, j * 0.98, 0.24, 0.19, n % 2 ? ink : gold, 7, 0.16)
      b.orb(x, 0.49, j * 1.6, 0.32, 0.31, 0.12, ink, 7, 3)
    }
    b.box(-1.58, 0.79, j * 1.56, 7.4, 0.51, 0.12, teal)
    stencil(b, fleetNames[i], (x, y) => [-1.58 + j * x, 1.06 + y, j * 1.64], 3.23, 0.35, white)
    b.orb(4.57, 0.76, j * 1.08, 0.27, 0.19, 0.13, white, 6, 3)
  }
  return b.build(fleetNames[i])
}

export function parcel(k: number) {
  const a = new Art()
  if (k === kinds.pepper) a.add(gem, 0xb87939, 0, 0.4, 0, 0.85, 0.86, 0.82).cyl(gold, 0, 0.76, 0, 0.32, 0.22)
  if (k === kinds.tea) a.box(teal, 0, 0.42, 0, 0.93, 0.83, 0.76).box(gold, 0, 0.61, 0, 0.96, 0.09, 0.79)
  if (k === kinds.silk)
    a.cyl(red, 0, 0.35, 0, 0.62, 0.96, 0.62, Math.PI / 2).box(gold, 0, 0.34, 0, 0.64, 0.58, 0.2)
  if (k === kinds.letter) a.box(cream, 0, 0.13, 0, 1, 0.22, 0.68).cyl(red, 0, 0.26, 0, 0.24, 0.08)
  return a.geo()
}
