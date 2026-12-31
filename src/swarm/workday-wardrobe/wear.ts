import * as T from 'three'
import { Art, cream, gold, ink, white } from '../../art'
import { workday, type Hand, type Outfit } from './outfits'

type XYZ = [number, number, number]
// Where the walker's own limbs ended up in this pose. Clothes only read it.
export type Fit = {
  style: number
  hx: number
  hip: number
  sy: number
  width: number
  trunk: number
  // Knee x, y and ankle x, y for each side.
  legs: { z: number; kx: number; ky: number; ax: number; ay: number }[]
  hand: XYZ
  riding: boolean
  // The hand already carries something.
  busy: boolean
}
type Slice = [y: number, x: number, rx: number, rz: number]

const strap = new T.CylinderGeometry(0.5, 0.5, 1, 4, 1, true)
const knot = new T.OctahedronGeometry(0.5)
const up = new T.Vector3(0, 1, 0)
function tie(a: Art, colour: number, p: XYZ, q: XYZ, d: number) {
  const v = new T.Vector3(q[0] - p[0], q[1] - p[1], q[2] - p[2])
  const h = v.length()
  const e = new T.Euler().setFromQuaternion(new T.Quaternion().setFromUnitVectors(up, v.normalize()), 'YXZ')
  a.add(strap, colour, (p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2, d, h, d, e.y, e.z, e.x)
}

// A small grid of cloth. Smooth normals, one flat colour per square.
function weave(a: Art, points: XYZ[][], colour: (row: number, col: number) => number) {
  const w = points[0].length
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(points.flat(2), 3))
  const index: number[] = []
  for (let i = 1; i < points.length; i++)
    for (let j = 1; j < w; j++) {
      const p = i * w + j
      index.push(p - w - 1, p - 1, p - w, p - w, p - 1, p)
    }
  g.setIndex(index)
  g.computeVertexNormals()
  const n = g.attributes.normal
  for (let i = 1; i < points.length; i++)
    for (let j = 1; j < w; j++) {
      const at = a.p.length / 3,
        hue = new T.Color(colour(i - 1, j - 1))
      for (const [r, c] of [[i - 1, j - 1], [i, j - 1], [i - 1, j], [i, j]]) {
        const k = r * w + c
        a.p.push(...points[r][c])
        a.n.push(n.getX(k), n.getY(k), n.getZ(k))
        a.c.push(hue.r, hue.g, hue.b)
      }
      a.i.push(at, at + 1, at + 2, at + 2, at + 1, at + 3)
    }
}
const range = (a: number, b: number, n: number) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n)

// Cross sections of the body in people.ts, from the hips up.
function torso({ style, hx, hip, sy, trunk, width }: Fit): Slice[] {
  if (style === 3)
    return [
      [hip - 0.018, 0, trunk, width],
      [hip + 0.076, hx * 0.25, trunk + 0.012, width],
      [sy - 0.063, hx * 0.75, trunk + 0.01, width],
      [sy + 0.042, hx, 0.094, width - 0.023],
    ]
  const body: Slice[] = [
    [hip - 0.021, 0, trunk, width],
    [hip + 0.025, hx * 0.12, trunk + 0.004, width + 0.004],
    [hip + 0.114, hx * 0.37, trunk - 0.003, width - 0.004],
    [sy - 0.002, hx, trunk + 0.006, width + 0.007],
    [sy + 0.047, hx, 0.063, width - 0.025],
  ]
  // A long skirt flares under the waistband.
  return style === 2
    ? [[hip - 0.225, 0, 0.16, 0.19], [hip, 0, 0.108, 0.144], [hip + 0.066, 0, 0.104, 0.141], ...body.slice(2)]
    : body
}
function slice(body: Slice[], y: number): Slice {
  let i = 1
  while (i < body.length - 1 && y > body[i][0]) i++
  const a = body[i - 1],
    b = body[i],
    t = Math.min(1, Math.max(0, (y - a[0]) / (b[0] - a[0])))
  return a.map((v, k) => v + (b[k] - v) * t) as Slice
}

// How far forward cloth sits. Stiff cloth is squarer than the body. Below
// the waist the leading thigh lifts it, then it hangs straight down.
function front(fit: Fit) {
  const body = torso(fit)
  const touch = (y: number, z: number) => {
    const [, x, rx, rz] = slice(body, y)
    let out = x + rx * Math.sqrt(Math.max(0, 1 - Math.min(1, Math.abs(z) / rz) ** 4))
    // Walk down each leg as a chain of round joints. A lifted thigh is
    // nearly level, so its top edge matters as much as the front.
    if (y < fit.hip + 0.06)
      for (const l of fit.legs)
        for (let i = 0; i <= 12; i++) {
          const t = i / 6
          const x = t < 1 ? l.kx * t : l.kx + (l.ax - l.kx) * (t - 1),
            h = t < 1 ? fit.hip + (l.ky - fit.hip) * t : l.ky + (l.ay - l.ky) * (t - 1)
          const reach = 0.071 ** 2 - (y - h) ** 2
          if (reach > 0) out = Math.max(out, x + Math.sqrt(reach) - 0.45 * Math.max(0, Math.abs(z - l.z) - 0.04))
        }
    return out
  }
  return (y: number, z: number) => {
    let out = touch(y, z)
    for (let h = y + 0.03; h < fit.hip + 0.03; h += 0.03) out = Math.max(out, touch(h, z))
    return out
  }
}

function apron(a: Art, fit: Fit, { wear, cloth, check }: Outfit) {
  const [main, trim, pocket] = cloth!,
    { hip, sy, hx, width } = fit
  const at = front(fit)
  const waist = hip + 0.072,
    half = width - 0.027,
    hem = hip - (wear === 'long' ? 0.265 : wear === 'waist' ? 0.165 : 0.2)
  const sheet = (rows: number[], span: (y: number) => number, cols: number, lift: number, hue: (i: number, j: number) => number) =>
    weave(
      a,
      rows.map((y) => range(-1, 1, cols).map((f): XYZ => [at(y, f * span(y)) + lift, y, f * span(y)])),
      hue,
    )
  const skirt = [waist, hip + 0.01, hip - 0.055, hip - 0.11, hem + 0.032, hem]
  const flare = (y: number) => half + (waist - y) * 0.03
  // Wrap the sides back over the hips, inside the swing of the arms. A long
  // skirt is already wider than the apron, so there the cloth lies on top.
  const sides = fit.style !== 2
  const wrap = (y: number, s: number): XYZ => {
    const leg = fit.legs[s < 0 ? 0 : 1],
      t = Math.min(1, Math.max(0, (hip - y) / (hip - leg.ky)))
    return [0.012 + Math.max(0, leg.kx * t * 0.8), y, s * (width + 0.013)]
  }
  weave(
    a,
    skirt.map((y) => {
      const row = range(-1, 1, 8).map((f): XYZ => [at(y, f * flare(y)) + 0.013, y, f * flare(y)])
      return sides ? [wrap(y, -1), ...row, wrap(y, 1)] : row
    }),
    (i, j) => (i === 4 ? (check && j % 2 ? white : trim) : main),
  )
  if (wear !== 'waist') {
    const top = sy - 0.034
    sheet([top, top - 0.016, (top + waist) / 2, waist], (y) => 0.09 + (half - 0.09) * ((top - y) / (top - waist)) ** 2, 6, 0.013, (i) =>
      i ? main : trim)
    // Neck loop, clear of the collar and the swinging arms.
    for (const s of [-1, 1]) {
      const side: XYZ = [hx + 0.012, sy + 0.053, s * 0.05]
      tie(a, trim, [at(top, 0.078) + 0.01, top - 0.004, s * 0.078], side, 0.017)
      tie(a, trim, side, [hx - 0.041, sy + 0.063, 0], 0.017)
    }
  }
  // One wide pocket with a stitched lip.
  // Its folds share the apron's own columns, so a raised knee moves both.
  sheet([hip + 0.026, hip + 0.01, hip - 0.055], (y) => flare(y) / 2, 4, 0.02, (i, j) => (i ? (check && j % 2 ? trim : pocket) : trim))
  // The tie goes all the way round to a bow at the back.
  const band = torso(fit)
  const ring = (y: number) => {
    const [, x, rx, rz] = slice(band, y)
    return range(0, 2 * Math.PI, 10).map((t): XYZ => {
      const z = (rz + 0.009) * Math.sin(t),
        f = Math.cos(t) > 0.35 && Math.abs(z) < half
      return [f ? at(y, z) + 0.018 : x + (rx + 0.009) * Math.cos(t), y, z]
    })
  }
  weave(a, [ring(waist + 0.01), ring(waist - 0.014)], () => trim)
  const [, x, rx] = slice(band, waist)
  for (const s of [-1, 1]) {
    a.add(knot, trim, x - rx - 0.021, waist + 0.007, s * 0.034, 0.024, 0.042, 0.068, 0, 0, s * 0.35)
    tie(a, trim, [x - rx - 0.017, waist, s * 0.006], [x - rx - 0.024, waist - 0.094, s * 0.031], 0.015)
  }
}

// High visibility waistcoat. Rucksack straps and the staff pass sit on top.
function vest(a: Art, fit: Fit, [main, tape, edge]: [number, number, number]) {
  const body = torso(fit),
    { hip, sy } = fit
  const rows = [sy + 0.028, sy - 0.045, sy - 0.07, hip + 0.105, hip + 0.077, hip + 0.047, hip + 0.007, hip - 0.012]
  weave(
    a,
    rows.map((y) => {
      const [, x, rx, rz] = slice(body, y)
      return range(-Math.PI, Math.PI, 12).map((t): XYZ => [x + (rx + 0.008) * Math.cos(t), y, (rz + 0.007) * Math.sin(t)])
    }),
    (i) => [main, tape, main, tape, main, main, edge][i],
  )
}

function towel(a: Art, fit: Fit) {
  // A striped cotton towel over the shoulder on the kopi side.
  const at = front(fit),
    { hx, sy } = fit,
    z = -0.074
  const back = (y: number) => {
    const [, x, rx, rz] = slice(torso(fit), y)
    return x - rx * Math.sqrt(1 - (z / rz) ** 2) - 0.012
  }
  const path = [
    [at(sy - 0.145, z) + 0.01, sy - 0.145],
    [at(sy - 0.12, z) + 0.01, sy - 0.12],
    [at(sy - 0.05, z) + 0.01, sy - 0.05],
    [at(sy + 0.02, z) + 0.004, sy + 0.028],
    [hx + 0.02, sy + 0.056],
    [hx - 0.04, sy + 0.054],
    [back(sy) - 0.004, sy],
    [back(sy - 0.09), sy - 0.09],
    [back(sy - 0.115), sy - 0.115],
  ]
  weave(a, path.map(([x, y]) => [-0.034, 0.034].map((d): XYZ => [x, y, z + d])), (i) =>
    i === 1 || i === 6 ? 0xe5484a : white)
}

// Rings of [radius, height], swept around a centre.
function pot(a: Art, x: number, y: number, z: number, depth: number, rings: [number, number][], hues: number[], sides = 8) {
  weave(
    a,
    rings.map(([r, h]) => range(0, -2 * Math.PI, sides).map((t): XYZ => [x + r * Math.cos(t), y + h, z + r * depth * Math.sin(t)])),
    (i) => hues[i],
  )
}
function carry(a: Art, fit: Fit, kind: Hand) {
  const [x, y, z] = fit.hand
  // Hang from the fist, just outside a flared skirt.
  let top = y - 0.075,
    out = z + (fit.style === 2 ? 0.062 : 0.012),
    mid = x
  if (fit.riding) {
    // Both hands are busy waving, so the bag goes across the body.
    const at = front(fit),
      { hx, sy, hip, width } = fit
    top = hip - 0.004
    out = width + (fit.style === 2 ? 0.095 : 0.06)
    mid = -0.012
    const shoulder: XYZ = [hx, sy + 0.054, -0.062],
      chest: XYZ = [at(sy - 0.045, -0.02) + 0.014, sy - 0.045, -0.02],
      side: XYZ = [at(hip + 0.11, 0.085) + 0.014, hip + 0.11, 0.085]
    tie(a, ink, shoulder, chest, 0.016)
    tie(a, ink, chest, side, 0.016)
    tie(a, ink, side, [mid + 0.03, top, out], 0.016)
  } else if (kind !== 'tingkat')
    for (const s of [-1, 1]) tie(a, kind === 'packet' ? 0xe8413f : kind === 'paper' ? 0x9a6438 : 0x1f7f86, [x, y, z], [mid + s * 0.042, top + 0.004, out], 0.013)
  if (kind === 'canvas') {
    // Cotton tote with a packed lunch and chye sim poking out.
    a.box(0xfff1cf, mid, top - 0.079, out, 0.158, 0.158, 0.062)
    a.box(0x1f7f86, mid, top - 0.147, out, 0.161, 0.026, 0.065)
    a.box(0xffffff, mid - 0.026, top + 0.006, out, 0.084, 0.026, 0.05)
    for (const [d, c] of [[0.034, 0x3fae49], [0.056, 0x7cc93b]]) a.add(knot, c, mid + d, top + 0.013, out, 0.042, 0.082, 0.04, 0, -0.35)
    // A little durian on the outside face.
    a.add(knot, 0x6fae2e, mid, top - 0.069, out + 0.032, 0.07, 0.083, 0.012)
    a.add(knot, gold, mid, top - 0.072, out + 0.036, 0.034, 0.05, 0.012)
  } else if (kind === 'tingkat') {
    // Enamel tiffin carrier, three tiers in a steel frame.
    const mint = 0x67c9b4,
      rim = 0xfffdf1,
      coral = 0xf4795f,
      steel = 0x9fb6c0
    pot(
      a, mid, top, out, 1,
      [[0.008, -0.004], [0.058, -0.016], [0.061, -0.026], [0.06, -0.068], [0.062, -0.076], [0.06, -0.118], [0.062, -0.126], [0.056, -0.17]],
      [coral, rim, mint, rim, cream, rim, coral],
    )
    for (const s of [-1, 1]) {
      a.box(steel, mid + s * 0.066, top - 0.07, out, 0.009, 0.196, 0.016)
      if (!fit.riding) tie(a, steel, [mid + s * 0.066, top + 0.028, out], [x + s * 0.014, y - 0.012, z], 0.011)
    }
    if (fit.riding) a.box(steel, mid, top + 0.027, out, 0.14, 0.01, 0.018)
  } else if (kind === 'packet') {
    // Thin red carrier bag with two packets of rice settling at the bottom.
    pot(
      a, mid, top, out, 0.62,
      [[0.046, 0.012], [0.058, -0.03], [0.078, -0.09], [0.08, -0.136], [0.054, -0.168], [0.002, -0.172]],
      [0xff6a5c, 0xee4a45, 0xee4a45, 0xd93c3f, 0xd93c3f],
      6,
    )
    a.add(knot, 0xf2d6a2, mid - 0.012, top + 0.006, out, 0.066, 0.05, 0.046, 0.3)
  } else {
    // Folded kraft bag, a stapled order slip and an iced drink on top.
    a.box(0xd59a5b, mid, top - 0.083, out, 0.132, 0.166, 0.074)
    a.box(0xb97a40, mid, top - 0.007, out, 0.135, 0.018, 0.077)
    a.box(white, mid + 0.018, top - 0.052, out + 0.0385, 0.046, 0.06, 0.004)
    pot(a, mid - 0.026, top, out, 1, [[0.002, 0.058], [0.029, 0.056], [0.029, 0.047], [0.025, -0.002]], [white, white, 0xc77a45], 7)
    tie(a, 0xe5484a, [mid - 0.026, top + 0.05, out], [mid - 0.014, top + 0.098, out], 0.01)
  }
}

// Past 21 m a walker is about 40 pixels tall. Keep the colour blocks.
function distant(a: Art, bob: number, style: number, { wear, cloth, hand }: Outfit) {
  if (wear === 'vest') {
    a.box(cloth![0], 0, 0.565 + bob, 0, 0.206, 0.3, 0.27)
    a.box(cloth![1], 0, 0.535 + bob, 0, 0.212, 0.05, 0.276)
  } else if (wear) {
    const top = wear === 'waist' ? 0.5 : 0.66,
      hem = wear === 'long' ? 0.18 : 0.25,
      x = style === 2 ? 0.137 : 0.128
    a.box(cloth![0], x, (top + hem) / 2 + bob, 0, 0.034, top - hem, 0.215)
    a.box(cloth![1], x + 0.002, hem + 0.02 + bob, 0, 0.036, 0.045, 0.219)
  }
  if (hand) {
    const hue = { canvas: 0xfff1cf, tingkat: 0x67c9b4, packet: 0xee4a45, paper: 0xd59a5b }[hand]
    a.box(hue, 0.02, 0.29, style === 2 ? 0.235 : 0.2, 0.14, 0.17, 0.07)
  }
}

export function garments(source: Fit | { far: number; style: number }, outfit: Outfit) {
  const a = new Art()
  if ('far' in source) distant(a, source.far, source.style, outfit)
  else {
    if (outfit.wear === 'vest') vest(a, source, outfit.cloth!)
    else if (outfit.wear) apron(a, source, outfit)
    if (outfit.towel) towel(a, source)
    if (outfit.hand && !source.busy) carry(a, source, outfit.hand)
  }
  return a
}

// Add the clothes after the walker's own vertices. The body, its winding and
// every joint keep their exact values, so rider contact uses what is drawn.
export function dressForWork(recoloured: T.BufferGeometry, base: T.BufferGeometry, style: number, choice: number) {
  const outfit = workday(style, choice),
    fit = base.userData.fit
  if (!outfit || !fit) return recoloured
  const a = garments(fit, outfit)
  if (!a.p.length) return recoloured
  const n = base.attributes.position.count
  for (const [name, extra] of [['position', a.p], ['normal', a.n], ['color', a.c]] as const) {
    const old = recoloured.attributes[name].array,
      all = new Float32Array(old.length + extra.length)
    all.set(old)
    all.set(extra, old.length)
    recoloured.setAttribute(name, new T.BufferAttribute(all, 3))
  }
  const index = base.index!.array,
    all = new Uint16Array(index.length + a.i.length)
  all.set(index)
  for (let i = 0; i < a.i.length; i++) all[index.length + i] = n + a.i[i]
  recoloured.setIndex(new T.BufferAttribute(all, 1))
  recoloured.computeBoundingBox()
  recoloured.computeBoundingSphere()
  return recoloured
}
