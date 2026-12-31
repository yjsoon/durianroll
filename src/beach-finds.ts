import { Body, type P } from './coachwork'
import { cream, gem, gold, ink, red, white } from './art'
import { sandcastle, parasol } from './sandcastle'

export const shell = 147,
  spade = 148,
  pail = 149,
  ball = 150,
  ring = 151,
  castle = 152,
  umbrella = 153

export const beachItems = [
  ['Fan shell', 0.103, 'Can hear the sea!'],
  ['Beach spade', 0.236, 'Dig all the way to Pasir Ris!'],
  ['Sand pail', 0.264, 'One bucket, coming up!'],
  ['Beach ball', 0.349, 'Your serve!'],
  ['Swim ring', 0.708, 'Don’t forget your float!'],
  ['Sandcastle', 0.79, 'Seafront property, lah!'],
  ['Beach parasol', 2.13, 'Got shade already!'],
] as const
export const beachItem = (k: number) => k >= shell && k < shell + beachItems.length
export const beachFlat = [shell, spade, ring]
const { PI, sin, cos } = Math
const tangerine = 0xff631c,
  coral = 0xff4051,
  lagoon = 0x02c7bf,
  blue = 0x006dbb,
  sand = 0xffcc7a

// The ridges between scallops and the pale growing edge are visible
// against the warm sand even from a low tracking camera.
function scallop(b: Body, far: boolean) {
  const n = far ? 10 : 22,
    peach = 0xff995e,
    rose = 0xe33852,
    pink = 0xff646d
  const hinge: P = [0, 0.032, -0.39]
  function arc(i: number, r: number): P {
    const a = (i / n - 0.5) * 2.22,
      rib = i % 2
    const breadth = (1 + rib * 0.045) * r
    return [
      sin(a) * 0.6 * breadth,
      0.044 + cos(a) * (0.026 + rib * 0.066 + (1 - r) * 0.115),
      -0.315 + cos(a) * 0.77 * breadth,
    ]
  }
  for (let j = 0; j < n; j++) {
    const rim = far ? 1 : 0.84
    const a = arc(j, rim),
      c = arc(j + 1, rim),
      d = arc(j, 1),
      e = arc(j + 1, 1)
    b.face(j % 2 ? (j % 4 === 1 ? rose : pink) : peach, hinge, a, c)
    if (!far) {
      b.face(j % 2 ? 0xffca8b : cream, a, d, e, c)
      b.face(0xf89866, d, [d[0], 0.004, d[2]], [e[0], 0.004, e[2]], e)
    }
    b.face(0xffbc99, hinge, [e[0], 0.004, e[2]], [d[0], 0.004, d[2]])
  }
  b.box(pink, 0, 0.04, -0.34, 0.36, 0.08, 0.08)
  if (!far) b.box(cream, 0, 0.09, -0.351, 0.195, 0.035, 0.07)
}

function shovel(b: Body, far: boolean) {
  b.box(0x1d91ac, 0, 0.07, -0.045, 0.094, 0.083, 0.65)
  b.box(lagoon, 0, 0.097, -0.042, 0.087, 0.041, 0.62)
  for (const i of [-1, 1]) {
    b.tube([0, 0.078, -0.26], [0.129 * i, 0.082, -0.413], 0.031, lagoon, 5)
    b.face(
      red,
      [0.08 * i, 0.052, 0.141],
      [0.19 * i, 0.012, 0.42],
      [0.19 * i, 0.093, 0.42],
      [0.084 * i, 0.166, 0.141],
    )
    b.face(
      tangerine,
      [0.08 * i, 0.052, 0.141],
      [0.084 * i, 0.166, 0.141],
      [0, 0.171, 0.136],
      [0, 0.054, 0.139],
    )
    b.face(
      coral,
      [0, 0.056, 0.143],
      [0, 0.013, 0.51],
      [i * 0.13, 0.012, 0.49],
      [i * 0.19, 0.012, 0.42],
      [i * 0.08, 0.052, 0.141],
    )
    if (!far) b.tube([i * 0.084, 0.16, 0.146], [i * 0.19, 0.088, 0.416], 0.017, 0xff9851, 5)
  }
  b.tube([-0.16, 0.08, -0.424], [0.16, 0.08, -0.424], 0.047, gold, 7, true)
  if (!far) b.box(cream, 0, 0.124, -0.055, 0.094, 0.025, 0.082)
}

function bucket(b: Body, far: boolean) {
  const n = far ? 8 : 16,
    base = 0xeb343c
  const p = (i: number, y: number): P => [
    cos((i * 2 * PI) / n) * (0.288 + y * 0.14),
    y,
    sin((i * 2 * PI) / n) * (0.288 + y * 0.14),
  ]
  for (let i = 0; i < n; i++) {
    const band = (h: number, k: number, c: number) => b.face(c, p(i, h), p(i, k), p(i + 1, k), p(i + 1, h))
    b.face(base, [0, 0, 0], p(i, 0), p(i + 1, 0))
    if (far) band(0, 0.594, coral)
    else {
      band(0, 0.13, base)
      band(0.13, 0.18, cream)
      band(0.18, 0.43, coral)
      band(0.43, 0.484, cream)
      band(0.484, 0.594, coral)
    }
    b.face(sand, [0.02, 0.728, -0.08], p(i + 1, 0.594), p(i, 0.594))
  }
  b.cyl(gold, 0, 0.573, 0, 0.817, 0.067)
  for (const side of [-1, 1]) {
    b.tube([side * 0.36, 0.52, 0], [side * 0.433, 0.52, 0], 0.062, blue, 6, true)
  }
  const hoop = (i: number): P => [
    0.398 * cos((2 * PI * i) / n),
    0.514 + 0.41 * sin((2 * PI * i) / n),
    0.083 * sin((2 * PI * i) / n),
  ]
  for (let i = 0; i < n / 2; i++) b.tube(hoop(i), hoop(i + 1), 0.029, lagoon, 5)
  if (!far) {
    b.tube([-0.143, 0.914, 0.083], [0.143, 0.914, 0.083], 0.05, blue, 6, true)
    b.add(gem, cream, 0.186, 0.668, -0.054, 0.186, 0.083, 0.121)
    b.add(gem, 0xff9850, -0.153, 0.636, 0.18, 0.107, 0.117, 0.09)
  }
}

function inflatable(b: Body, far: boolean) {
  const panels = [coral, white, blue, white, gold, white, lagoon, white],
    step = far ? 1 : 3
  const n = panels.length * step,
    m = far ? 4 : 10
  const at = (i: number, j: number): P => {
    const a = (i * 2 * PI) / n,
      v = PI * (j / m - 0.5)
    return [0.5 * cos(v) * cos(a), 0.5 * sin(v), 0.5 * cos(v) * sin(a)]
  }
  for (let i = 0; i < n; i++) {
    const panel = panels[Math.floor(i / step)]
    for (let j = 1; j < m - 1; j++) b.face(panel, at(i, j), at(i, j + 1), at(i + 1, j + 1), at(i + 1, j))
    b.face(far ? panel : gold, [0, -0.5, 0], at(i, 1), at(i + 1, 1))
    b.face(far ? panel : gold, [0, 0.5, 0], at(i + 1, m - 1), at(i, m - 1))
  }
  if (!far) {
    b.cyl(ink, 0, 0.503, 0, 0.063, 0.015)
    b.cyl(cream, 0, 0.516, 0, 0.039, 0.014)
  }
}

function lifering(b: Body, far: boolean) {
  const n = far ? 16 : 32,
    m = far ? 4 : 8
  const p = (i: number, j: number): P => {
    const a = (i * 2 * PI) / n,
      h = (j * 2 * PI) / m,
      r = 0.381 + 0.119 * cos(h)
    return [r * cos(a), 0.117 * sin(h), r * sin(a)]
  }
  for (let i = 0; i < n; i++)
    for (let j = 0; j < m; j++) {
      const sector = Math.floor((32 * i) / n) % 8
      const color = sector < 2 ? white : sector === 2 || sector === 7 ? coral : tangerine
      b.face(color, p(i, j), p(i, j + 1), p(i + 1, j + 1), p(i + 1, j))
    }
  if (!far)
    for (let i = 0; i < 4; i++) {
      const a = ((i + 0.37) * PI) / 2,
        r = 0.363
      const at = (h: number, y: number): P => [r * cos(h), y, r * sin(h)]
      b.tube(at(a - 0.185, 0.109), at(a - 0.185, 0.164), 0.022, ink, 5)
      b.tube(at(a + 0.185, 0.109), at(a + 0.185, 0.164), 0.022, ink, 5)
      b.tube(at(a - 0.211, 0.163), at(a + 0.211, 0.163), 0.023, blue, 5, true)
    }
}

export function beachModel(k: number, far = false) {
  if (k === castle) return sandcastle(far)
  if (k === umbrella) return parasol(far)
  const b = new Body()
  if (k === shell) scallop(b, far)
  else if (k === spade) shovel(b, far)
  else if (k === pail) bucket(b, far)
  else if (k === ball) inflatable(b, far)
  else if (k === ring) lifering(b, far)
  else throw Error('Unknown beach model ' + k)
  const g = b.geo()
  g.computeBoundingBox()
  const { min, max } = g.boundingBox!
  const f = 1 / Math.max(max.x - min.x, max.y - min.y, max.z - min.z)
  return g.translate(-(min.x + max.x) * 0.5, -min.y, -(min.z + max.z) * 0.5).scale(f, f, f)
}
