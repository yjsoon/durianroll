import * as T from 'three'
import { Art, cream, gem, gold, ink, red, teal, white } from './art'
import { court } from './market-shape.json'
import wings from './market-wings.json'
import { mulberry } from './geo'

// NEA's 83 food bays include the ten detailed stalls on the playable
// bridge. The rest of the plan dresses the cutaway. The bridge and the
// layout inside the surveyed perimeter are interpretations for the game.
const colours = [0xc63e29, 0x197f69, 0x258e79, 0xe99135, 0x2b658d, 0xce4c39, 0x8fa636, 0xb74539]
const shade = 0x314d50,
  stone = 0xbeb39e,
  rail = 0x6ab5a3,
  soot = 0x808285
const food = [
  '鱼丸面  FISHBALL NOODLES',
  '炒粿条  CHAR KWAY TEOW',
  'NASI PADANG',
  '咖啡  KOPI & TEH',
  '酿豆腐  YONG TAU FOO',
  'SATAY',
  '牛肉面  BEEF NOODLES',
  'ROTI PRATA',
  '豆花  SOYA BEAN',
  'FRIED CARROT CAKE',
  '云吞面  WANTON MEE',
  '叻沙  LAKSA',
  'MEE REBUS',
  '鸭饭  DUCK RICE',
  'ROJAK',
  '豆浆  SOYA MILK',
]
function plates(a: Art, polygons: number[][][][], y: number, color: number, thickness: number) {
  const path = (p: number[][]) => p.map(([x, z]) => new T.Vector2(x, -z))
  for (const [outer, ...holes] of polygons) {
    const shape = new T.Shape(path(outer))
    for (const hole of holes) shape.holes.push(new T.Path(path(hole)))
    const geo = new T.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false }).rotateX(-Math.PI / 2)
    a.add(geo, color, 0, y - thickness, 0)
    geo.dispose()
  }
}
function signs() {
  const p = document.createElement('canvas')
  p.width = p.height = 1024
  const c = p.getContext('2d')!
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  for (let i = 0; i < food.length; i++) {
    const u = (i % 2) * 512,
      y = Math.floor(i / 2) * 128
    c.fillStyle = '#fff3cd'
    c.fillRect(u, y, 512, 128)
    c.fillStyle = '#' + colours[i % 8].toString(16).padStart(6, '0')
    c.fillRect(u + 6, y + 6, 500, 116)
    c.fillStyle = '#ffcd55'
    c.fillRect(u + 16, y + 18, 480, 4)
    c.fillRect(u + 16, y + 106, 480, 4)
    c.fillStyle = '#fff9e3'
    c.font = '900 43px "Nunito","Noto Sans CJK SC",sans-serif'
    c.fillText(food[i], u + 256, y + 66, 448)
  }
  const positions: number[] = [],
    uv: number[] = [],
    ix: number[] = []
  for (const [i, [x, z, s]] of wings.food.entries()) {
    const j = (i * 7) % 16
    const u = (j % 2) * 0.5,
      v = 1 - Math.floor(j / 2) / 8,
      base = positions.length / 3
    for (const k of [-1, 1])
      for (const side of [-1, 1]) {
        positions.push(x + side * 1.736 * s, 2.49 - k * 0.377, z + 1.485 * s)
        uv.push(u + (side > 0 ? 0.495 : 0.005), v - (k > 0 ? 0.121 : 0.004))
      }
    ix.push(base, base + 2, base + 1, base + 1, base + 2, base + 3)
  }
  const map = new T.CanvasTexture(p)
  map.colorSpace = T.SRGBColorSpace
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.setIndex(ix)
  geo.computeVertexNormals()
  return new T.Mesh(geo, new T.MeshBasicMaterial({ map, side: T.DoubleSide }))
}
const tube = new T.CylinderGeometry(0.5, 0.5, 1, 7, 1, true)
const disc = new T.CircleGeometry(0.5, 8).rotateX(-Math.PI / 2)
function dining(main: Art, sides: Art[]) {
  const a = main
  for (const [i, [x, z, s]] of wings.food.entries()) {
    const color = colours[((i * 7) % 16) % 8]
    // Open shutters and terrazzo counters. No per-stall object or texture.
    a.ground(stone, x, -0.027, z + 0.64 * s, 3.69, 4.35)
    a.box(shade, x, 1.66, z - 0.251 * s, 3.67, 3.32, 2.15)
    a.box(0xafe1ce, x, 0.43, z + 1.14 * s, 3.59, 0.89, 0.63)
    a.box(white, x, 0.929, z + 1.17 * s, 3.62, 0.097, 0.81)
    a.box(cream, x - 1.81, 1.7, z, 0.119, 3.4, 2.84)
    a.box(color, x, 2.46, z + 0.99 * s, 3.64, 0.96, 0.96)
    a.box(0x839293, x, 3.264, z + 0.4 * s, 3.58, 0.47, 1.67)
    a.ground(0x505b60, x, 3.506, z + 0.4 * s, 3.12, 0.83)
    for (let j = 0; j < 3; j++)
      a.box(
        [0xf6be40, 0xeb6b43, cream][(i + j) % 3],
        x - 0.88 + 0.84 * j,
        1.064,
        z + 1.16 * s,
        0.62,
        0.206,
        0.34,
      )
  }
  for (const [i, [x, z]] of wings.tables.entries()) {
    const a = x > 31 && Math.abs(z) < 11 ? sides[z > 0 ? 0 : 1] : main
    a.add(disc, stone, x, -0.03, z, 2.1, 1, 2.1)
    a.add(tube, shade, x, 0.36, z, 0.18, 0.72)
    a.add(tube, white, x, 0.743, z, 1.13, 0.095)
    a.add(disc, i % 7 ? 0x88d7c9 : 0xffcc74, x, 0.792, z, 1.126, 1, 1.126)
    for (let k = 0; k < 4; k++) {
      const t = i * 0.218 + (k * Math.PI) / 2,
        u = x + Math.cos(t) * 0.86,
        v = z + Math.sin(t) * 0.86
      a.add(tube, shade, u, 0.19, v, 0.087, 0.415)
      a.add(tube, 0xc44930, u, 0.404, v, 0.41, 0.101)
      a.add(disc, red, u, 0.458, v, 0.409, 1, 0.409)
    }
    if (i % 3) {
      // Tiny seated diners as single-colour silhouettes at this distance.
      const body = colours[i % colours.length],
        x0 = x + Math.cos(i * 0.218) * 0.91,
        z0 = z + Math.sin(i * 0.218) * 0.91
      a.box(body, x0, 0.773, z0, 0.338, 0.56, 0.39, i * 0.218)
      a.add(gem, i % 2 ? 0xe59359 : 0xba6f46, x0, 1.273, z0, 0.415, 0.52, 0.415)
      a.add(gem, ink, x0, 1.41, z0, 0.46, 0.309, 0.45)
      a.add(disc, white, x, 0.8, z, 0.35, 1, 0.35)
      a.add(disc, 0xd37727, x, 0.812, z, 0.25, 1, 0.25)
    }
  }
}
function garden(a: Art, deck: number, trees: Art) {
  const rand = mulberry(436)
  const garden = [court.map(([x, z]) => [z + 55, 50 - x])]
  plates(a, [garden], -deck + 0.09, 0x90c75a, 0.13)
  for (const line of wings.edges)
    for (let i = 1; i < line.length; i++) {
      const [p, q] = line[i - 1],
        [u, v] = line[i]
      const yaw = Math.atan2(q - v, u - p),
        len = Math.hypot(u - p, v - q)
      for (const [y, h, c, w] of [
        [-2.18, 4.27, 0xc7b596, 0.299],
        [0.172, 0.48, cream, 0.366],
        [0.638, 0.45, rail, 0.235],
        [0.913, 0.104, cream, 0.264],
      ]) {
        a.box(c, (p + u) / 2, y, (q + v) / 2, len + 0.08, h, w, yaw)
      }
      const count = Math.max(1, Math.round(len / 4.6))
      for (let j = 0; j < count; j++) {
        const t = (j + 0.1) / count,
          x = p + (u - p) * t,
          z = q + (v - q) * t
        a.box(cream, x, 2.12, z, 0.38, 4.32, 0.38, yaw)
        a.box(teal, x, 4.19, z, 0.59, 0.28, 0.59, yaw)
      }
    }
  const trunk = a
  for (let i = 0; i < 27; i++) {
    const x = 1.6 + rand() * 21.9
    const z = (i % 2 ? 11.21 + x * 0.28 : -8.7 - x * 0.34) + (rand() - 0.5) * 3.5
    const y = -1.04 + rand() * 2.85
    const a = i % 2 ? trees : trunk
    a.box(0x664934, x, -2.38, z, 0.198, 4.43, 0.21)
    a.add(gem, 0x3a8157, x, y - 0.883, z, 3.16, 2.79, 3.05)
    a.add(gem, [0x85c64e, 0x6abb58, 0x56a950][i % 3], x, y + 0.298, z, 2.86, 2.59, 2.819)
    if (i % 4 === 1) a.add(gem, 0xf47978, x - 0.5, y + 1.09, z, 1.93, 1.241, 1.73)
  }
}

function shadeRoof(a: Art) {
  plates(a, wings.roof, 4.891, 0xc9bfae, 0.42)
  for (const [line] of wings.roof)
    for (let i = 0; i < line.length; i++) {
      const [p, q] = line[i],
        [u, v] = line[(i + 1) % line.length]
      const yaw = Math.atan2(q - v, u - p),
        len = Math.hypot(u - p, v - q)
      const x = (p + u) / 2,
        z = (q + v) / 2
      a.box(cream, x, 5.18, z, len + 0.17, 0.689, 0.18, yaw)
      a.box(rail, x, 5.57, z, len + 0.21, 0.12, 0.22, yaw)
      a.box(0xb55235, x, 4.57, z, len + 0.19, 0.39, 0.26, yaw)
      const count = Math.ceil(len / 4.35)
      for (let j = 0; j < count; j++) {
        a.box(cream, p + ((u - p) * j) / count, 2.288, q + ((v - q) * j) / count, 0.324, 4.56, 0.324, yaw)
      }
    }
}
// A second very light ground sheet fills the horizon in the cutaway instead
// of submitting the whole coastline. The full city returns before the ramp.
export function marketWings(deck: number) {
  const a = new Art(),
    g = new T.Group()
  a.ground(0xaed673, 0, -deck - 0.2, 0, 2340, 2340)
  a.ground(0xdfc9ac, -2, -deck - 0.116, 0, 101, 125)
  plates(a, wings.floor, -0.045, 0xe3d1ac, 0.32)
  const sides = [new Art(), new Art()]
  const trees = new Art()
  dining(a, sides)
  shadeRoof(a)
  garden(a, deck, trees)
  // A covered arcade with short columns along the main facade.
  for (let i = -9; i <= 9; i++) {
    const z = i * 4.2 + 0.15
    if (Math.abs(z) < 3) continue
    const aisle = sides[z > 0 ? 0 : 1]
    const bay = Math.abs(z) < 10 ? aisle : a
    bay.box(cream, 46.8, -0.62, z, 0.471, 7.35, 0.44)
    bay.box(teal, 46.8, -3.71, z, 0.521, 1.27, 0.511)
    const railStart = i < 0 ? -1 : 1
    if (Math.abs(i) < 9) {
      bay.box(0x75ad9f, 47.14, 0.384, z + railStart * 2.1, 0.255, 0.865, 4.21)
      bay.box(cream, 47.14, 0.814, z + railStart * 2.1, 0.29, 0.085, 4.21)
      bay.box(0xdb633a, 47.14, 3.31, z + railStart * 2.1, 0.37, 0.369, 4.21)
    }
  }
  for (const [i, p] of wings.apron.entries()) {
    const side = sides[i],
      direction = i ? -1 : 1
    plates(side, p, -0.045, 0xe3d1ac, 0.32)
    side.box(rail, 41.165, 0.31, direction * 2.756, 12.47, 0.709, 0.187)
    side.box(cream, 41.165, 0.724, direction * 2.756, 12.47, 0.128, 0.25)
    side.box(0x7cb3a4, 41.165, -2.2, direction * 2.756, 12.47, 3.71, 0.168)
    for (let j = 0; j < 6; j++)
      side.box(cream, 35.2 + j * 2.35, -1.88, direction * 2.744, 0.155, 4.433, 0.231)
  }
  g.add(a.mesh(false), signs())
  const left = sides[1].mesh(false),
    right = sides[0].mesh(false),
    canopy = trees.mesh(false)
  g.add(left, right, canopy)
  return Object.assign(g, { left, right, canopy })
}

// A double row of fruit crates at a time. Keep the travelator open down
// to Seng Poh Road. Use the same coordinates as the housing arcade.
export function wetMarket(a: Art) {
  for (const [i, [u, v, s]] of wings.produce.entries()) {
    const x = 50 - v,
      z = u - 55
    const c = [0x398a78, 0xb65c3d, 0x42817a, 0x31556a][i % 4]
    a.box(c, x, 0.57, z, 1.99, 1.097, 2.393)
    a.box(cream, x, 1.104, z, 2.071, 0.141, 2.44)
    for (let j = 0; j < 3; j++) {
      const q = z + (j - 1) * 0.775
      a.box(0x926343, x - 0.37 * s, 1.261, q, 1.18, 0.18, 0.74)
      a.box(
        [gold, 0x91bf39, 0xe46c28, 0xc6d955, 0xee4652, 0x6e9e30][(i + j) % 6],
        x - 0.37 * s,
        1.374,
        q,
        1.027,
        0.132,
        0.625,
      )
    }
    if (i % 5 === 0) {
      a.box(soot, x + 0.44 * s, 1.38, z, 1.07, 0.66, 0.099)
      a.box(white, x + 0.44 * s, 1.774, z, 0.523, 0.452, 0.07)
    }
  }
}

// Through the light well the first street is 50–90 m away. A single
// background batch uses the same Seng Poh coordinates as opening().
// The street survey, foliage and traffic take over on the approach.
export function sengPoh(deck: number) {
  const a = new Art()
  const y = -deck - 0.024
  a.ground(0x74797c, 57.15, y, 1, 11.43, 142)
  a.ground(0x717881, 106.2, y, -0.57, 100.2, 7.28)
  for (const z of [-6.4, -0.468, 10.12])
    for (let k = 0; k < 24; k++) a.ground(white, 55 + z, y + 0.005, 57 - k * 4.97, 0.103, 2.72)
  for (const [u, fs] of [
    [57.08, [6.6, 13.8, 27.2, 39.9, 56.4, 68, 75, 87, 95]],
    [63.72, [-7, 5, 17, 29, 41, 60, 72, 84, 96]],
  ] as const) {
    for (const f of fs) {
      const v = 50 - f
      const palm = u > 60 || f === 13.8 || f === 56.4
      const h = palm ? 5.12 : 6.15
      a.box(0x966856, u, y + h * 0.5, v, 0.254, h, 0.25)
      a.add(gem, 0x52914f, u, y + h, v, palm ? 4.01 : 6.49, palm ? 1.63 : 4.12, palm ? 3.76 : 6.68)
      a.add(
        gem,
        0x7aba43,
        u - 0.32,
        y + h + (palm ? 0.52 : 1.17),
        v,
        palm ? 3.61 : 5.13,
        palm ? 1.45 : 3.09,
        palm ? 3.125 : 5.18,
      )
    }
  }
  return a.mesh(false)
}
