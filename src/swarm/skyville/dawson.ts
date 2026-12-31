import * as T from 'three'
import { Art, cream, gold, ink, white } from '../../art'
import { Body } from '../../coachwork'
import { beds, height, side, stops, type Level } from './trip'

export type Survey = { blocks: number[][]; towers: number[][]; trees: number[][]; roads: number[][] }
const jade = 0x08756b,
  terracotta = 0xcd6042,
  wood = 0x965237,
  glass = 0x46758a
const petals = [0xff6776, 0xffb421, 0xff3880, white]
const leaf = new T.IcosahedronGeometry(0.5)
const both = [-1, 1]
const bud = new T.OctahedronGeometry(0.5)

// Small signs stay below the resolution of the island-wide billboard
// lettering. Reuse repeated designs on each pair of rail ends.
function signs(root: T.Group) {
  const cache = new Map<string, T.MeshBasicMaterial>()
  return (
    text: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    bg: string,
    color: string,
    angle: number,
  ) => {
    const key = [text, w, h, bg, color].join('/')
    let material = cache.get(key)
    if (!material) {
      const c = document.createElement('canvas')
      c.width = Math.ceil((96 * w) / h)
      c.height = 96
      const pen = c.getContext('2d')!
      pen.fillStyle = bg
      pen.fillRect(0, 0, c.width, c.height)
      pen.fillStyle = color
      pen.textAlign = 'center'
      pen.textBaseline = 'middle'
      pen.font = '900 71px Nunito,sans-serif'
      pen.fillText(text, c.width / 2, 51, c.width * 0.93)
      const map = new T.CanvasTexture(c)
      map.colorSpace = T.SRGBColorSpace
      map.anisotropy = 2
      material = new T.MeshBasicMaterial({ map })
      cache.set(key, material)
    }
    const face = new T.Mesh(new T.PlaneGeometry(w, h), material)
    face.position.set(x, y, z)
    face.rotation.y = angle
    root.add(face)
  }
}

function planter(a: Art, x: number, z: number, depth: number, level: Level) {
  a.box(level === 1 ? 0x4c7779 : level === 36 ? 0xb27150 : 0x318078, x, 0.31, z, 3.4, 0.54, depth)
  // Slatted benches are built into the beds and keep the same footprint.
  if (depth === 2)
    for (let j = -1; j <= 1; j++)
      a.box(0xbe753c, x, 0.71, z + Math.sign(z) * (j * 0.17 - 0.68), 3.38, 0.12, 0.148)
  else for (const s of both) a.box(wood, x + s * 1.42, 0.31, z, 0.12, 0.55, depth + 0.028)
  a.box(cream, x, 0.6, z, 3.44, 0.14, depth + 0.04)
  a.box(0x238455, x, 0.7, z, 3.28, 0.18, depth === 2 ? 0.8 : depth - 0.15)
  for (let i = 0; i < 19; i++) {
    const angle = i * 2.4,
      u = x + Math.sin(angle) * 1.33,
      v = z + Math.cos(angle) * (depth === 2 ? 0.31 : depth / 2 - 0.3)
    a.add(bud, [0x83c637, 0x39975b, 0x47af52][i % 3], u, 0.83, v, 0.68, 0.93, 0.48, angle, angle)
    if (i % 2) {
      const y = 1.16 + Math.sin(3 * angle) * 0.13
      for (let j = 0; j < 4; j++)
        a.add(
          bud,
          petals[level === 47 ? 3 : level === 36 ? i % 3 : 1],
          u + 0.096 * Math.sin(j * 1.57),
          y,
          v + 0.096 * Math.cos(j * 1.57),
          0.2,
          0.12,
          0.21,
        )
      a.add(bud, gold, u, y + 0.037, v, 0.156, 0.102, 0.149)
    }
  }
  if (depth === 2) return
  a.cyl(wood, x, 1.94, z, 0.29, 3.1)
  for (let j = 0; j < 7; j++) {
    const angle = j * 2.4,
      u = x + Math.sin(angle),
      v = z + Math.cos(angle)
    a.add(leaf, [0x288661, 0x76c442, 0x479d4a][j % 3], u, 3.7 + Math.sin(j * 4) * 0.53, v, 2.7, 1.73, 2.7)
    a.add(bud, level === 47 ? 0xf9859c : 0xb3dc53, u, 4.22 + Math.sin(j * 4) * 0.53, v, 1.8, 1, 2)
  }
}

export function terrace(level: Level) {
  const root = new T.Group(),
    s = side(level),
    floor = new Body()
  let a = new Body()
  const tone = level === 36 ? terracotta : level === 47 ? jade : 0x296b87
  const sign = signs(root)
  root.position.y = height(level)
  floor.box(0xd3b99b, 0, -0.28, s * 12.5, 48, 0.64, 19)
  const tile = level === 1 ? [0xe6d5be, 0xf4e1c9] : level === 36 ? [0xffe1b8, 0xf6d7ad] : [0xe4e2cf, 0xd4d9c5]
  for (let i = -12; i < 12; i++)
    for (let j = 0; j < 10; j++)
      floor.ground(tile[Math.abs(i + j) % 2], i * 2 + 1, 0.041, (4 + j * 1.9) * s, 1.963, 1.858)
  floor.ground(level === 1 ? 0xe6a46c : level === 36 ? 0x86c07c : 0x58b9ac, 0, 0.048, 12 * s, 48, 2.9)
  for (const j of both) {
    floor.ground(white, 0, 0.05, (12 + j * 1.3) * s, 48, 0.065)
    for (let i = -11; i <= 11; i++) {
      const x = i * 2
      if (i % 2 === 0) floor.ground(tone, x, 0.052, (12 + j * 1.04) * s, 0.28, 0.11)
    }
    // Crossing the roof reveals a second path to the kites. Both upper
    // paths have a narrow inset stripe at the edge, away from the cargo.
    if (level !== 1) {
      floor.ground(level === 36 ? 0xcd8357 : 0xb07b62, 0, 0.048, 19 * s, 47.4, 2.88)
      floor.ground(cream, 0, 0.053, (19 + j * 1.26) * s, 47.4, 0.063)
      floor.ground(level === 36 ? 0xcd8357 : 0xb07b62, 16 * j, 0.049, 15.48 * s, 2.31, 6.9)
      floor.ground(cream, 16 * j, 0.052, 14.86 * s, 0.065, 4.46)
    }
    a.box(ink, j * 24, 1.24, s * 12.5, 0.11, 0.09, 19)
    a.box(white, j * 24, 0.24, s * 12.5, 0.18, 0.44, 19)
    for (let i = 3; i < 23; i++) a.box(glass, j * 24, 0.8, s * i, 0.06, 0.86, 0.06)
  }
  a.box(ink, 0, 1.24, s * 22, 48, 0.09, 0.11)
  a.box(white, 0, 0.24, s * 22, 48, 0.44, 0.18)
  for (let j = -24; j <= 24; j++) a.box(glass, j, 0.8, s * 22, 0.06, 0.86, 0.06)
  // Bold floor numbers mark both ends of the rail above the estate.
  for (const j of both) {
    a.box(tone, 13 * j, 0.81, 22 * s, 4.37, 0.93, 0.14)
    sign(
      level === 1 ? 'Dawson Road' : level === 36 ? '36   Sky Garden' : '47   Roof Park',
      13 * j,
      0.81,
      21.908 * s,
      4.14,
      0.77,
      '#164852',
      '#ffedb5',
      s === 1 ? Math.PI : 0,
    )
  }
  for (const x of beds)
    for (const u of [8, 16]) {
      // Small bevel shadow on the planter side, and a canopy shadow.
      floor.ground(0xb99773, x + 0.18, u === 8 ? 0.045 : 0.044, u * s - 0.14, 3.67, u === 8 ? 3.31 : 2.25)
      if (u === 8)
        for (let j = 0; j < 6; j++) {
          const angle = j * 2.4
          const u = x + 1.1 + 1.16 * Math.sin(angle),
            v = 8 * s - 0.72 + 1.18 * Math.cos(angle)
          floor.face(
            level === 36 ? 0xe7b989 : 0xb8ba97,
            ...Array.from({ length: 7 }, (_, k): [number, number, number] => [
              u + Math.cos(k * 0.897) * 1.2,
              0.044,
              v - Math.sin(k * 0.897) * 0.95,
            ]),
          )
        }
    }
  const plants = beds.flatMap((x) =>
    [8, 16].map((u) => {
      const green = new Art()
      planter(green, x, u * s, u === 8 ? 3 : 2, level)
      return { mesh: green.mesh(false), x, z: u * s }
    }),
  )
  const yaw = s === 1 ? 0 : Math.PI
  if (level !== 1) {
    for (const j of both) a.box(wood, 2.9 * j, 0.84, 16 * s, 0.2, 1.68, 1.4)
    for (let i = 0; i <= 16; i++) {
      a.box(wood, -2.9 + i * 0.36, 1.74, 16 * s, 0.16, 0.16, 1.4)
      a.add(leaf, i % 3 ? 0x439b59 : 0xf15d84, -2.9 + i * 0.36, 1.94, 16 * s, 0.64, 0.45, 1.5)
    }
    sign('1.6 m  •  Garden walk', 0, 1.98, 15.21 * s, 3, 0.51, '#135749', '#fff6c9', yaw + Math.PI)
  }
  const walls = new T.Group()
  walls.add(a.mesh(false), ...root.children.slice(), ...plants.map((p) => p.mesh))
  a = new Body()
  // The roof gets PV awnings; lower levels sit under the next residential wing.
  for (const j of both) {
    a.box(white, j * 14, 6.3, 6 * s, 19, 0.53, 13)
    // Visible structural spines rise through the tall garden beds.
    for (const u of [8, 20]) {
      a.box(cream, j * u, 3.62, 7.38 * s, 0.58, 5.47, 0.58)
      for (const k of both)
        a.tube([j * u, 4.56, 7.38 * s], [j * u + k * 1.81, 6.07, 7.38 * s], 0.148, white, 4)
      a.box(0xffedaf, j * u, 5.98, 8.33 * s, 4.12, 0.12, 0.51)
    }
    for (let u = 5; u < 24; u += 2.25) a.box(0xd3b495, j * u, 5.94, 6 * s, 0.17, 0.26, 12.7)
    for (let i = 0; i < 8; i++) {
      if (level === 47) a.box(glass, j * 14, 6.62, (0.8 + i * 1.5) * s, 18.8, 0.12, 1.39)
      else {
        a.box(0xeed1ad, j * 14, 8 + i * 3, 2 * s, 18.8, 3, 6)
        a.box(glass, j * 14, 8 + i * 3, 5.01 * s, 18.5, 1.7, 0.08)
        a.box(white, j * 14, 7 + i * 3, 5.21 * s, 19, 0.32, 0.53)
      }
    }
  }
  if (level !== 47)
    for (const j of both)
      for (let k = 0; k < 7; k++) {
        a.box(white, j * (5.2 + 2.86 * k), 17.95, 5.33 * s, 0.29, 23.14, 0.52)
      }
  const canopy = a.mesh(false)
  a = new Body()
  let edge = -24
  for (const { x, to } of stops[level]) {
    const end = x - 2.5
    a.box(0xf1d7b8, (edge + end) / 2, 3, 0, end - edge, 6, 6)
    edge = x + 2.5
    for (const j of both) {
      a.box(tone, x + j * 2.77, 2.93, 3 * s, 0.54, 5.86, 0.26)
      a.box(ink, x + j * 2.76, 1.39, 3.16 * s, 0.25, 0.68, 0.05)
      a.box(gold, x + j * 2.76, 1.41, 3.2 * s, 0.13, 0.13, 0.03)
      floor.ground(tone, x + j * 0.69, 0.054, 7.71 * s, 0.09, 9.36)
    }
    a.box(tone, x, 5.29, 0, 5, 1.38, 6)
    const title = to === 1 ? '01   Dawson Rd' : to === 36 ? '36   Sky Garden' : '47   Roof Park'
    sign(title, x, 5.19, 3.06 * s, 4.96, 0.94, '#163649', '#ffdb5e', yaw)
    for (let j = 0; j < 3; j++)
      for (const k of both)
        floor.ground(gold, x + k * 0.24, 0.058, (4.5 + j * 2.5) * s, 0.66, 0.17, -s * k * 0.64)
  }
  a.box(0xf1d7b8, (edge + 24) / 2, 3, 0, 24 - edge, 6, 6)
  const cx = level === 1 ? -8 : level === 36 ? 8 : 0
  for (let j = -5; j <= 5; j++) a.box(j % 2 ? wood : 0xbd8254, cx + j * 0.75, 2.9, 3.04 * s, 0.64, 5.8, 0.17)
  sign(
    level === 1 ? '87   SkyVille @ Dawson' : level === 36 ? '36   Village 4' : '47   Roof Park',
    cx,
    2.6,
    3.16 * s,
    7.4,
    1.16,
    '#0e685e',
    '#fffbea',
    yaw,
  )
  // Only paint the walls between existing lift openings. The ground
  // floor gets postal boxes, glazed community notices and estate signage.
  const fixtures = level === 1 ? [7.74, 16.73] : level === 36 ? [-8.4, -17.04] : [-8.12, 8.12]
  for (const [i, x] of fixtures.entries()) {
    a.box(cream, x, 2.42, 3.035 * s, 6.79, 3.88, 0.07)
    a.box(tone, x, 0.38, 3.036 * s, 6.8, 0.49, 0.078)
    a.box(ink, x, 2.19, 3.09 * s, 5.93, 2.38, 0.09)
    const post = level === 1 && i === 0
    const title = post
      ? '87   Letter boxes'
      : level === 1
        ? 'Dawson • Notice board'
        : level === 36
          ? i
            ? 'Community garden'
            : 'Ixora walk'
          : i
            ? 'Kite trail'
            : 'Sunset deck'
    sign(title, x, 3.8, 3.132 * s, 5.94, 0.78, '#18465a', '#fff4cb', yaw)
    if (post) {
      for (let j = -4; j <= 4; j++)
        for (let k = 0; k < 5; k++) {
          const u = x + j * 0.636,
            y = 1.31 + k * 0.452
          const wall = (u: number, y: number): [number, number, number] => [u, y, 3.164 * s]
          a.rect(wall, k % 2 ? 0xa7c6c0 : 0xc7d6c0, u, y, 0.604, 0.42)
          a.rect((q, v) => [q, v, 3.185 * s], ink, u, y + 0.044, 0.39, 0.062)
        }
    } else {
      for (let j = -2; j <= 2; j++) {
        const wall = (u: number, y: number): [number, number, number] => [u, y, 3.17 * s]
        const u = x + j * 1.12,
          y = 2.18 + Math.sin(j) * 0.22
        a.rect(wall, j % 2 ? cream : 0x8ed3bd, u, y, 0.97, 1.48)
        for (let k = -2; k <= 2; k++)
          a.rect(
            (q, v) => [q, v, 3.191 * s],
            k === 2 ? terracotta : jade,
            u,
            y + k * 0.22,
            k === 2 ? 0.72 : 0.54 + 0.12 * Math.sin(k),
            k === 2 ? 0.163 : 0.046,
          )
      }
    }
  }
  for (const j of both) {
    a.box(tone, j * 23.11, 2.87, 3.086 * s, 0.88, 5.76, 0.14)
    a.box(cream, j * 23.11, 0.62, 3.131 * s, 0.94, 1.24, 0.11)
    a.box(ink, j * 23.11, 4.74, 3.18 * s, 1, 1.31, 0.15)
    sign(String(level).padStart(2, '0'), j * 23.11, 4.74, 3.272 * s, 0.92, 1.16, '#16374c', '#ffe7a9', yaw)
  }
  const lobby = new T.Group()
  lobby.add(a.mesh(false), ...root.children.slice())
  walls.add(lobby, canopy)
  root.add(floor.mesh(false), walls)
  // Keep the arrival platform visible through the glass while in transit.
  const distant = new Body()
  distant.box(cream, 0, -0.28, 12.5 * s, 48, 0.64, 19)
  distant.ground(level === 1 ? 0xe6a46c : jade, 0, 0.05, 12 * s, 48, 2.85)
  distant.box(ink, 0, 1.12, 22 * s, 48, 0.12, 0.13)
  for (const x of beds)
    for (const u of [8, 16]) {
      distant.box(terracotta, x, 0.35, u * s, 3.4, 0.71, 2.31)
      distant.add(leaf, 0x57a84b, x, u === 8 ? 2.62 : 0.81, u * s, 4.21, u === 8 ? 4.22 : 0.91, 3.48)
    }
  const silhouette = distant.mesh(false)
  silhouette.position.y = height(level)
  return { root, walls, canopy, lobby, plants, silhouette }
}

export function cabin() {
  const root = new T.Group(),
    a = new Body()
  a.box(ink, 0, -0.1, 0, 5, 0.3, 6)
  a.ground(0x5ec6b4, 0, 0.052, 0, 4.79, 5.83)
  a.cyl(gold, 0, 0.054, 0, 2.6, 0.006)
  a.cyl(jade, 0, 0.059, 0, 2.29, 0.005)
  for (const j of both) {
    a.box(glass, 2.49 * j, 0.55, 0, 0.09, 1, 6)
    a.box(cream, 2.43 * j, 1.09, 0, 0.11, 0.12, 6)
    for (const k of both) a.box(ink, 2.48 * j, 2.31, 2.91 * k, 0.14, 4.62, 0.14)
  }
  // Brushed steel kickplates, safety stripes, a call bank recessed into
  // each jamb and a handrail on both sides of the observation lift.
  for (const j of both) {
    a.box(0x8caeac, j * 2.433, 0.23, 0, 0.082, 0.29, 5.74)
    a.box(gold, j * 2.395, 1.02, 0, 0.077, 0.081, 5.61)
    a.box(cream, j * 2.45, 4.41, 0, 0.135, 0.22, 5.92)
    a.box(ink, j * 2.449, 1.72, -1.93, 0.123, 1.04, 0.56)
    for (let i = 0; i < 3; i++)
      a.box(i === 1 ? gold : white, j * 2.378, 1.49 + i * 0.24, -1.93, 0.041, 0.12, 0.25)
    for (let i = -9; i <= 9; i++) a.ground(i % 2 ? ink : gold, i * 0.25, 0.059, j * 2.818, 0.25, 0.156)
    a.box(0xffe2a2, j * 2.41, 2.91, 0, 0.075, 2.74, 0.093)
  }
  const glassSkin = new Body()
  for (const j of both) {
    const x = j * 2.47
    glassSkin.face(0xa1dfee, [x, 1.08, 2.88], [x, 1.08, -2.88], [x, 4.39, -2.88], [x, 4.39, 2.88])
    for (const k of both) {
      const z = k * 1.77
      a.face(0xb1f3f5, [x, 3.34, z], [x, 3.34, z + 0.16], [x, 3.86, z - 0.28], [x, 3.86, z - 0.44])
    }
  }
  const glassMat = new T.MeshBasicMaterial({
    transparent: true,
    opacity: 0.13,
    depthWrite: false,
    side: T.DoubleSide,
    forceSinglePass: true,
    vertexColors: true,
  })
  root.add(a.mesh(false), new T.Mesh(glassSkin.geo(), glassMat))
  const roof = new Art().box(0xf6d69c, 0, 4.64, 0, 5.03, 0.19, 6.08)
  roof.box(cream, 0, 4.516, 0, 4.67, 0.12, 5.71)
  for (const j of both) roof.box(white, 0, 4.44, j * 1.61, 3.74, 0.09, 0.49)
  const ceiling = roof.mesh(false)
  root.add(ceiling)
  const door = new Art()
    .box(jade, 0, 0.39, 0, 2.5, 0.67, 0.09)
    .box(gold, 0, 0.77, 0, 2.5, 0.08, 0.1)
    .box(ink, 1.2, 2.25, 0, 0.1, 4.5, 0.12)
    .box(ink, 0, 4.3, 0, 2.5, 0.42, 0.12)
    .mesh(false)
  // Each leaf translates at constant width. The fixed-width frame never
  // scales down to a line as the doors retract into the side pockets.
  const glazing = new Body()
  glazing.rect((x, y) => [x, y, 0], 0x55bacb, 0, 2.45, 2.43, 3.31)
  const sheen = new Art()
  for (const n of [-1, 1]) {
    sheen.box(cream, n * 0.87, 0.91, 0, 0.41, 0.054, 0.04)
    sheen.box(0xc9f1fa, n * 0.62, 3.51, 0, 0.19, 0.71, 0.02, 0, -0.54)
  }
  door.add(new T.Mesh(glazing.geo(), glassMat), sheen.mesh(false))
  const panels = [door, door.clone(), door.clone(), door.clone()]
  root.add(...panels)
  return { root, panels, ceiling }
}
