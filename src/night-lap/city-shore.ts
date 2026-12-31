import * as T from 'three'
import { mulberry, type Pt } from '../geo'
import type { Overview } from '../game'
import { jetX, jetY, jetWidth, lion } from '../merlion-jet'
import { Batch, Districts, ring, type V } from './city-mesh'
import data from './city-data.json'

const floor = -0.185
const sea = -1.16
const { cos, sin, PI, hypot, max, min } = Math
const tau = PI * 2
const warm = 0xffc678
const cool = 0x8deeff

function park(b: Batch, x: number, z: number, h: number, rand: () => number) {
  const y = h * 0.61
  const radius = min(4.1, h * 0.42)
  const green = rand() < 0.36 ? 0x3a8c81 : rand() < 0.45 ? 0x497f82 : 0x366475
  const base = rand() < 0.5 ? 0x102035 : 0x162846
  const d = rand() * tau
  const point = (i: number, r: number, dx = 0, dz = 0): Pt => [
    x + r * cos((i * tau) / 5 + d) + dx,
    z + r * sin((i * tau) / 5 + d) + dz,
  ]
  const v = (p: Pt, y: number): V => [p[0], y, p[1]]
  for (let i = 0; i < 3; i++) {
    const limb = (k: number): Pt => [x + 0.29 * cos((k * tau) / 3 + d), z + 0.29 * sin((k * tau) / 3 + d)]
    b.strip(limb(i), limb(i + 1), floor, y, 0x584353, base)
  }
  for (let i = 0; i < 5; i++) {
    const p = v(point(i, radius), y),
      q = v(point(i + 1, radius), y)
    const a = v(point(i + 0.4, radius * 0.71), h * 0.85),
      o = v(point(i + 1.4, radius * 0.71), h * 0.85)
    b.tri([x, h * 0.39, z], p, q, base, green)
    b.quad(p, q, o, a, i % 2 === 1 ? base : 0x163846, green)
    b.tri(a, o, [x + 0.2, h, z - 0.31], i % 2 ? 0x2e595b : green, 0x488e83)
  }
  // Split the crown into paired, overlapping sprays. Lit caps and a
  // darker underside keep a rain tree silhouette along floodlit streets.
  for (let side = 0; side < 2; side++) {
    const angle = d + side * 2.81
    const cx = cos(angle) * radius * 0.53,
      cz = sin(angle) * radius * 0.53
    const yh = h * (side ? 0.764 : 0.817),
      radius2 = radius * (side ? 0.64 : 0.56)
    const tint = side ? 0x286258 : 0x376c6d
    for (let i = 0; i < 5; i++) {
      const p = v(point(i + 0.5, radius2, cx, cz), yh),
        q = v(point(i + 1.5, radius2, cx, cz), yh)
      b.tri([x + cx * 0.84, h * 0.51, z + cz * 0.84], p, q, base, tint)
      b.tri(p, q, [x + cx * 1.13, yh + h * 0.129, z + cz * 1.13], i % 2 ? tint : green, 0x699981)
    }
  }
  // A few smaller, off-centre branches break the silhouette of the row.
  if (h > 8) {
    const cx = cos(d) * radius * 0.49,
      cz = sin(d) * radius * 0.49
    const tint = rand() < 0.53 ? 0x43907c : 0x437793
    for (let i = 0; i < 5; i++) {
      const p = v(point(i, radius * 0.76, cx, cz), y * 0.89),
        q = v(point(i + 1, radius * 0.76, cx, cz), y * 0.89)
      b.tri(p, q, [x + cx, h * 0.89, z + cz], i % 2 ? tint : green, tint)
      b.tri(p, q, [x + cx * 0.4, h * 0.46, z + cz * 0.4], base, green)
    }
  }
}

// Bay East Garden opposite the final turn. Its trees are hundreds of metres
// away, so use a broken silhouette, lit edges and promenade lights instead
// of hundreds of individual meshes. The river bank fixes the alignment.
function eastGarden(cells: Districts, a: Pt, b: Pt) {
  const [x, z] = a
  if (x < 1120 || x > 1750 || z < -1150 || z > 80 || b[1] <= z || b[0] <= x) return
  const step = hypot(x - b[0], z - b[1]),
    count = Math.floor(step / 18)
  if (count < 4) return
  const batch = cells.at(x, z, 'district').flat
  const rand = mulberry(Math.round(z) + 1443)
  for (let i = 0; i < count; i++) {
    const crown = (u: number, dx: number): Pt => [
      x + ((b[0] - x) * u) / count + dx,
      z + ((b[1] - z) * u) / count,
    ]
    for (const depth of [57, 21]) {
      const h = (depth > 29 ? 10 : 6) + rand() * 13
      const j = i + rand() * 0.7
      const c = crown(j, depth)
      const base = depth > 29 ? 0x12213b : 0x173142
      const top = rand() < 0.5 ? 0x286879 : 0x368385
      batch.strip(crown(j - 0.05, depth), crown(j + 0.05, depth), floor, h * 0.64, base)
      const v = (off: number, y: number): V => [c[0], y, c[1] + off]
      batch.quad(v(-2, h * 0.32), v(2, h * 0.32), v(12, h * 0.78), v(-12, h * 0.78), base, base)
      batch.quad(v(-12, h * 0.78), v(12, h * 0.78), v(6, h), v(-3, h), base, top)
    }
    const light = i % 5 ? 0xffc47b : 0x9fffff
    batch.strip(crown(i + 0.48, 5), crown(i + 0.52, 5), floor, 4.2, 0x63749a)
    batch.strip(crown(i + 0.4, 5), crown(i + 0.6, 5), 4.2, 5.16, light)
    batch.strip(crown(i + 0.05, 3), crown(i + 0.83, 3), 0.1, 0.65, 0x43a1ba, 0x64cef0)
  }
}

export function coast(cells: Districts, overview: Overview) {
  const land = new Batch()
  const water = new Batch()
  const rand = mulberry(1996)
  water.face(
    [
      [
        [-3000, -3480],
        [-3000, 2340],
        [3430, 2340],
        [3430, -3480],
      ],
    ],
    sea,
    0x122140,
  )
  // True shoreline and river holes. Every visible strip is a little
  // below pit asphalt, which itself sits beneath the track proper.
  for (const island of data.land) {
    const shape = island.map((v) => ring(v))
    land.face(shape, floor, 0x222e4a)
    for (const poly of shape)
      for (let i = 0; i < poly.length; i++) {
        const a = poly[i],
          b = poly[(i + 1) % poly.length]
        if (poly === shape[0]) eastGarden(cells, a, b)
        land.strip(a, b, sea - 0.1, floor, 0x12213e, 0x344863)
        if (a[0] < -975 || a[0] > 1510 || a[1] < -1540 || a[1] > 640) continue
        const length = hypot(a[0] - b[0], a[1] - b[1])
        const n = Math.floor(length / 21)
        const street = cells.at(a[0], a[1], 'district').flat
        const shade = rand() < 0.74 ? warm : cool
        // Low quay lamps, with a second blue return just below the stone.
        for (let j = 0; j < n; j++) {
          const point = (s: number): Pt => [a[0] + ((b[0] - a[0]) * s) / n, a[1] + ((b[1] - a[1]) * s) / n]
          street.strip(point(j + 0.26), point(j + 0.74), -0.77, -0.41, 0x287bb0, shade)
          street.strip(point(j + 0.44), point(j + 0.56), -0.41, -0.15, shade)
        }
      }
  }
  // Only small local parks, from the same overview the player explores.
  // The Padang is treated as a field rather than an empty development.
  for (const polygon of overview.green) {
    const [x, z] = polygon
    if (polygon.length < 6 || x < -1100 || x > 1350 || z < -1470 || z > 610) continue
    const path: Pt[] = []
    for (let i = 0; i < polygon.length; i += 2) path.push([polygon[i], polygon[i + 1]])
    if (path.every(([u, v]) => hypot(x - u, z - v) < 430)) land.face([path], floor + 0.022, 0x1b3e45)
  }
  land.face(
    [
      [
        [-389, -433],
        [-429, -471],
        [-312, -681],
        [-210, -624],
        [-337, -413],
      ],
    ],
    -0.151,
    0x1c414b,
  )
  for (const [w, ...points] of data.roads) {
    const path = ring(points)
    const r = w * 0.05
    for (let i = 1; i < path.length; i++) {
      const a = path[i - 1],
        b = path[i]
      const draw = cells.at(a[0], a[1], 'street').flat
      draw.ribbon(a, b, r, -0.124, 0x37415e)
      if (r < 3) continue
      draw.ribbon(a, b, 0.19, -0.099, 0x817974, r - 0.2)
      draw.ribbon(a, b, 0.19, -0.099, 0x817974, 0.2 - r)
      const len = hypot(a[0] - b[0], a[1] - b[1])
      if (len > 15) draw.ribbon(a, b, 0.1, -0.098, 0x9398b1)
      if (len > 23) {
        const k = min(0.86, 0.5 + r / len)
        const side = rand() < 0.5 ? r : -r
        const at = (v: number, y: number): V => [
          a[0] + (b[0] - a[0]) * v - ((b[1] - a[1]) * side) / len,
          y,
          a[1] + (b[1] - a[1]) * v + ((b[0] - a[0]) * side) / len,
        ]
        draw.quad(
          at(k - 0.092 / len, -0.12),
          at(k + 0.092 / len, -0.12),
          at(k + 0.092 / len, 6.3),
          at(k - 0.092 / len, 6.3),
          0x516587,
        )
        draw.quad(
          at(k - 0.61 / len, 6.3),
          at(k + 0.61 / len, 6.3),
          at(k + 0.61 / len, 6.87),
          at(k - 0.61 / len, 6.87),
          rand() < 0.66 ? warm : cool,
        )
      }
    }
  }
  for (const [x, z, h] of data.trees) park(cells.at(x, z, 'street').flat, x, z, h, rand)
  // A luminous stream along the ordinary map's Merlion arc. Continue the
  // last metre to the lower reservoir and use two thin crossing strips
  // so the stream still reads when seen almost edge-on from the bridge.
  const jet = cells.at(lion.x, lion.z, 'street').flat
  const sample = (k: number, w: number, h: number): V => {
    const t = k / 16
    const width = jetWidth(t) * 1.45
    return [lion.x + jetX(t), jetY(t) + h * width, lion.z + w * width]
  }
  for (let k = 0; k < 17; k++) {
    jet.quad(sample(k, -1, 0), sample(k, 1, 0), sample(k + 1, 1, 0), sample(k + 1, -1, 0), 0x7bdeff)
    jet.quad(sample(k, 0, -1), sample(k, 0, 1), sample(k + 1, 0, 1), sample(k + 1, 0, -1), 0xf3ffff)
  }
  return { land, water }
}

// A broken vertical reflection points from the viewer towards each actual
// bank light. Its width increases with wave distance. The higher ground mesh
// and retaining walls occlude the strips on land, without a screen pass.
const beacons = [
  [446, 243, 0xf8ad59],
  [463, 215, 0xa4775b],
  [495, 145, 0xffcc78],
  [512, 116, 0x7465b1],
  [537, 56, 0xffcf84],
  [523, 35, 0xbe8756],
  [353, -121, 0x83aaff],
  [385, -105, 0x59aeef],
  [793, -488, 0xff5899],
  [765, -436, 0xff9b54],
  [820, -412, 0x79b2f0],
  [880, 335, 0xbb5cfc],
  [-91, -484, 0xffac48],
  [-51, -577, 0xffba57],
  [-165, -197, 0x89d9f0],
  [-326, -134, 0xffc370],
  [-360, -107, 0xffb930],
  [-412, 23, 0x82aff8],
  [-386, 143, 0x62bbf9],
  [-364, 265, 0xa9eeff],
  [-295, 410, 0xf2d6b3],
  [-549, -76, 0xffce7c],
  [-764, -314, 0x9fcdf6],
  [138, -459, 0xff9d62],
  [259, -446, 0xeb66a6],
  [480, -402, 0x809aff],
  [622, -398, 0x77cdef],
  [1040, -895, 0x97c1ef],
  [1503, -995, 0xffbc75],
  [1370, -570, 0x8bcfec],
  [1160, -290, 0xea71d7],
]
export class Ripples {
  readonly mesh: T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>
  private readonly pos: T.BufferAttribute
  private readonly seed: number[] = []
  private readonly offsets: number[] = []
  private readonly steps = 39
  private readonly viewer = new T.Vector3()
  constructor(mat: T.MeshBasicMaterial) {
    const pastel = new T.Color(),
      water = new T.Color(0x132643)
    const rand = mulberry(30)
    const parts = beacons.length * this.steps
    const colours = new Float32Array(parts * 12)
    const faces = []
    for (let j = 0; j < parts; j++) {
      const i = j % this.steps
      const hue = beacons[Math.floor(j / this.steps)][2]
      const phase = rand() * tau
      this.seed.push(phase)
      this.offsets.push((rand() - 0.5) * 0.037)
      const glow = (1 - (0.58 * i) / this.steps) * (0.08 + 0.47 * rand())
      pastel.setHex(hue).lerp(water, 1 - glow)
      for (let k = 0; k < 4; k++) pastel.toArray(colours, j * 12 + k * 3)
      const a = j * 4
      faces.push(a, a + 1, a + 2, a, a + 2, a + 3)
    }
    const geo = new T.BufferGeometry()
    this.pos = new T.BufferAttribute(new Float32Array(parts * 12), 3).setUsage(T.DynamicDrawUsage)
    geo.setAttribute('position', this.pos)
    geo.setAttribute('color', new T.BufferAttribute(colours, 3))
    geo.setIndex(faces)
    geo.index!.setUsage(T.DynamicDrawUsage)
    geo.boundingSphere = new T.Sphere(new T.Vector3(200, 0, -519), 2600)
    this.mesh = new T.Mesh(geo, mat)
    this.mesh.name = 'Ripples'
  }
  update(camera: T.PerspectiveCamera, time: number, lite: boolean) {
    const pos = this.pos
    const eye = camera.position
    camera.getWorldDirection(this.viewer)
    const { x: cx, z: cz } = eye
    const y = sea + 0.065
    let index = 0
    for (let i = 0; i < beacons.length; i++) {
      const ox = beacons[i][0] - cx,
        oz = beacons[i][1] - cz,
        dst = hypot(ox, oz)
      if (dst > 1050 || dst < 16 || ox * this.viewer.x + oz * this.viewer.z < -0.1 * dst) continue
      // Perspective samples closer together near the viewer, maintaining
      // a narrow wavering column at the actual bearing of each light.
      const span = min(1, dst / 90)
      for (let k = 0; k < this.steps; k += lite ? 2 : 1) {
        const id = i * this.steps + k
        const shift = sin(time * 1.91 + this.seed[id] + k * 0.7)
        const t = (0.982 / (1 + k * 0.294)) * (1 + shift * 0.02)
        const sway = (this.offsets[id] + shift * 0.003) * t
        const x = cx + ox * t + oz * sway,
          z = cz + oz * t - ox * sway
        const width = (1.15 + 0.54 * shift) * span * max(0.36, dst * t * 0.0115)
        const vx = (oz * width) / dst,
          vz = (-ox * width) / dst
        const depth = (0.12 + 0.048 * cos(time * 1.42 + id)) * t * t
        const ux = ox * depth,
          uz = oz * depth
        const j = id * 4
        pos.setXYZ(j, x - vx, y, z - vz)
        pos.setXYZ(j + 1, x + vx, y, z + vz)
        pos.setXYZ(j + 2, x + vx + ux, y, z + vz + uz)
        pos.setXYZ(j + 3, x - vx + ux, y, z - vz + uz)
        const arr = this.mesh.geometry.index!.array
        arr[index++] = j
        arr[index++] = j + 1
        arr[index++] = j + 2
        arr[index++] = j
        arr[index++] = j + 2
        arr[index++] = j + 3
      }
    }
    pos.needsUpdate = true
    this.mesh.geometry.index!.needsUpdate = true
    this.mesh.geometry.setDrawRange(0, index)
  }
}
