import { cream, ink, pipe, white, type Art } from '../../art'
import type { Flat } from '../../housing'
import { edge, type Edge } from '../../passage-art'
import type { VoidDeck } from '../../void-deck'

// Original paint schemes, not HDB colour records. The two pairs on St 61
// face opposite directions. Directions below are from outside, facing in.
const jade = { base: 0xfff9e7, accent: 0x227669, trim: 0x85bc9c, roof: 0xafd2bb }
const sun = { base: 0xfff5d7, accent: 0xc45534, trim: 0xffac38, roof: 0xe2ac79 }
const fern = { base: 0xf4ffed, accent: 0x007364, trim: 0x99d447, roof: 0x87bb81 }
const bloom = { base: 0xfffaf1, accent: 0xa73157, trim: 0xff8560, roof: 0xe39c94 }

export function precinct(home?: Flat) {
  switch (home?.[3]) {
    case '162078':
    case '160079':
    case '160080':
      return jade
    case '460090':
    case '460091':
      return sun
    case '521619':
    case '521620':
      return fern
    case '522619':
    case '522620':
      return bloom
  }
}

export function neighbourPlate(p: CanvasRenderingContext2D, home: Flat) {
  const here = precinct(home)
  if (here !== fern && here !== bloom) return
  const other = here === fern ? bloom : fern
  const facingSouth = Math.cos(home[10]) < 0
  const left = here === fern ? facingSouth : !facingSouth
  const mid = left ? 339 : 173,
    side = left ? 90 : 422
  const fill = (col: number) => (p.fillStyle = '#' + col.toString(16).padStart(6, '0'))
  fill(white)
  p.fillRect(0, 0, 512, 192)
  fill(here.accent)
  p.fillRect(mid - 165, 7, 330, 178)
  fill(other.accent)
  p.fillRect(side - 83, 7, 166, 178)
  p.textAlign = 'center'
  p.textBaseline = 'middle'
  fill(white)
  p.font = '900 106px Nunito, sans-serif'
  p.fillText(home[1], mid, 70, 305)
  p.font = '900 30px Nunito, sans-serif'
  p.fillText('TAMPINES ST 61', mid, 131, 311)
  p.font = '800 26px Nunito, sans-serif'
  p.fillText(home[3].split('').join(' '), mid, 163)
  p.font = '900 52px Nunito, sans-serif'
  p.fillText(home[1].slice(0, -1) + (other === fern ? 'A' : 'B'), side, 132, 150)
  p.beginPath()
  for (const [x, y] of [
    [-56, -11],
    [7, -11],
    [7, -36],
    [58, 0],
    [7, 36],
    [7, 11],
    [-56, 11],
  ])
    p.lineTo(side + (left ? -x : x), 60 + y)
  p.fill()
}

// One flowering box with fan-shaped leaves. Use the block's existing solid
// texel, including on the walk-ups, so no cutout material or extra draw.
function planter(e: Edge, u: number, y: number, depth: number, flower: number) {
  const { bar, strip } = e
  bar(0xb65739, u - 1, y, 2, 0.31, 0.42, depth)
  bar(0xffae70, u - 1.04, y + 0.26, 2.08, 0.1, 0.47, depth)
  for (let i = 0; i < 5; i++) {
    const x = u - 0.85 + i * 0.39
    const h = i % 2 ? 0.44 : 0.64
    for (const s of [-1, 1])
      bar(s < 0 ? 0x337445 : 0x84b935, x + s * 0.076, y + 0.29, 0.16, h, 0.14, depth + s * 0.055, -s * 0.53)
    if (i % 2) continue
    strip(flower, x - 0.12, y + 0.76, 0.36, 0.12, depth + 0.17)
    strip(flower, x, y + 0.64, 0.12, 0.36, depth + 0.18)
    strip(0xffdf64, x, y + 0.76, 0.12, 0.12, depth + 0.19)
  }
}

// The vents on the 1937 stairs already have deep louvres. Finish each
// long elevation with a stepped crown, racing stripes and a window box.
export function chayYan(b: Art, e: Edge, block: number, h: number, base: number, step: number) {
  const u = e.w / 2
  for (let i = 0; i < 3; i++) {
    const w = 8 - i * 2.2
    e.bar(i === 1 ? jade.accent : cream, u - w / 2, h + 0.52 + i * 0.37, w, 0.39, 0.94, 0.12)
    e.strip(jade.accent, u - 3.8, base + 0.11 * i, 7.6, 0.049, 0.766)
  }
  // Round stair lights sit within the upper window course. Each rim shares
  // the existing mesh; the cylinder axis faces along the wall normal.
  const y = h - step * 0.49
  e.bar(cream, u - 3.35, y - 0.87, 6.7, 1.74, 0.42, 0.22)
  for (const offset of [-2, 0, 2]) {
    const x = e.x + (u + offset) * e.c,
      z = e.z - (u + offset) * e.s
    for (const [size, depth, color] of [
      [1.44, 0.46, jade.accent],
      [1.13, 0.54, ink],
    ])
      b.add(pipe, color, x + depth * e.s, y, z + depth * e.c, size, 0.1, size, e.yaw, 0, Math.PI / 2)
    e.strip(jade.trim, u + offset - 0.55, y - 0.06, 1.1, 0.12, 0.6)
  }
  for (const s of [-1, 1])
    planter(e, u + s * 3, base + (s < 0 ? 0 : 2) * step + 0.61, 0.69, block === 79 ? 0xff645a : 0xffae23)
}

// Inset the framing against the mapped lintel; nothing is added below it.
// The second number faces the courtyard rather than a narrow side return.
export function landing(b: Art, plan: VoidDeck, x: number, z: number, h: number, base: number, step: number) {
  const { home, point, distance } = plan
  const paint = precinct(home)
  if (!paint) return
  const { accent, trim } = paint
  const a = home[10],
    c = Math.cos(a),
    s = Math.sin(a)
  const [rx, rz] = point(0, distance + 2.1)
  b.box(accent, rx - x + s * 1.1, 4.33, rz - z + c * 1.1, 4.7, 1.99, 2.1, a)
  b.box(trim, rx - x + s * 0.85, 5.38, rz - z + c * 0.85, 4.98, 0.15, 2.68, a)
  const [px, pz] = point(0, 0)
  const face = (
    color: number,
    u: number,
    y: number,
    out: number,
    w: number,
    height: number,
    d: number,
    roll = 0,
  ) => b.box(color, px - x + c * u + s * out, y, pz - z - s * u + c * out, w, height, d, a, roll)
  face(accent, 0, 4.25, 0.53, 5.05, 1.95, 1.08)
  face(trim, 0, 5.31, 0.66, 5.48, 0.2, 1.54)
  face(0xffed92, 0, 3.24, 0.78, 3.95, 0.09, 0.52)
  // A narrow illuminated stair ribbon above the lift. Tall twin fins at
  // Tampines, a concrete sunscreen and repeating ochre bands at Bedok.
  const slab = paint === sun
  const lift = plan.piers[0]
  const u = (lift.x - px) * c - (lift.z - pz) * s
  const e = edge(b, px - x - 6 * c, pz - z + 6 * s, px - x + 6 * c, pz - z - 6 * s)
  face(accent, u, (h + base) / 2, 0.47, 2.38, h - base, 0.95)
  for (const sign of [-1, 1]) {
    const foot = Math.abs(u + sign * 1.1) < 2.5 ? 5.4 : base
    face(slab ? cream : trim, u + sign * 1.1, (h + foot) / 2 + 0.39, 1.04, 0.24, h - foot + 0.78, 0.52)
  }
  planter(e, 6 - Math.sign(u) * 3.6, base + 0.52, 0.79, slab ? 0xf54631 : 0xff799f)
  if (slab) {
    // Paired checked towels tucked around bamboo poles at the kitchen sill.
    const y = base + step + 1.13
    for (const side of [-1, 1]) {
      const at = -Math.sign(u) * 4.9 + side * 0.53
      face(0xf9bd62, at, y, 1.04, 0.065, 0.065, 2.1)
      face(side < 0 ? 0x16858a : 0xe84539, at, y - 0.59, 1.43, 0.035, 1.18, 0.93)
      for (const dy of [0.82, 0.93, 1.07]) face(cream, at, y - dy, 1.43, 0.05, 0.043, 0.94)
    }
  }
  face(trim, u, h + 0.81, 0.39, 2.97, 0.37, 2.12)
  for (let j = 1; j < home[4] - 1; j++) {
    const y = base + step * (j + 0.5)
    e.strip(j === 3 ? 0xffdc79 : ink, 6 + u - 0.84, y - step * 0.32, 1.68, step * 0.64, 1.016)
    e.strip(cream, 6 + u - 0.045, y - step * 0.32, 0.09, step * 0.64, 1.072)
    if (slab) {
      for (const dy of [-0.59, -0.16, 0.27]) e.strip(cream, 6 + u - 0.89, y + dy, 1.78, 0.15, 1.215)
    } else if (j % 3 === 0) {
      for (const sign of [-1, 1]) face(trim, u + sign * 0.36, y - 0.29, 1.15, 0.87, 0.34, 0.093, sign * 0.58)
    }
  }
  return { x: rx - x, y: 4.33, z: rz - z, yaw: a + Math.PI, width: 4.53, accent }
}
