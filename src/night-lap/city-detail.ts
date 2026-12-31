import * as T from 'three'
import type { Pt } from '../geo'
import { Batch as Letters } from '../landmarks'
import { stencil } from '../stencil'
import type { Batch, V } from './city-mesh'

const gold = 0xffc377
const white = 0xffefd2
const cyan = 0x9beeff
// Mapped fronts, not adverts. Numbers refer to the simplified footprint
// edges in city-data.json and are covered by the course-clearance test.
const signs: Record<number, [number, string, number, number, number][]> = {
  74411: [[16, 'RAFFLES CITY', 16, 33, gold]],
  74413: [
    [0, 'ONE RAFFLES LINK', 11, 36, white],
    [7, 'ONE RAFFLES LINK', 10, 27, cyan],
  ],
  74437: [[10, 'ONE FULLERTON', 8, 33, gold]],
  74438: [[3, 'MAYBANK', 162, 24, gold]],
  77624: [[24, 'THE RITZ CARLTON', 10, 19, gold]],
  77625: [[2, 'MANDARIN ORIENTAL', 21, 39, white]],
  77629: [[6, 'PAN PACIFIC', 10, 25, white]],
  77634: [[4, 'SUNTEC SINGAPORE', 11, 42, cyan]],
  77637: [[21, 'MILLENIA WALK', 9, 23, gold]],
  77651: [[3, 'WATERFRONT THEATRE', 11, 41, white]],
  81959: [[14, 'SINGAPORE FLYER', 7, 28, cyan]],
}
export function frontage(letters: Letters, flat: Batch, id: number, points: Pt[]) {
  for (const [i, text, y, w, colour] of signs[id] ?? []) {
    const [x, z] = points[i],
      [u, v] = points[(i + 1) % points.length]
    const span = Math.hypot(x - u, z - v)
    const c = (u - x) / span,
      s = (v - z) / span
    const on = (k: number, h: number, a = 0.43): V => [
      (u + x) * 0.5 + c * k - s * a,
      h,
      (v + z) * 0.5 + s * k + c * a,
    ]
    const width = Math.min(w, span * 0.88)
    const height = Math.min(3.7, (width / text.length) * 1.12)
    const a = width * 0.56
    const low = y - height * 0.93,
      high = y + height * 0.93
    flat.quad(on(-a, low, 0.32), on(a, low, 0.32), on(a, high, 0.32), on(-a, high, 0.32), 0x142140, 0x273555)
    flat.quad(on(-a, low, 0.36), on(a, low, 0.36), on(a, low + 0.16, 0.36), on(-a, low + 0.16, 0.36), colour)
    stencil(letters, text, (k, h) => on(k, y + h), width, height, colour, 0.16)
  }
}

// The classical buildings contain their own window inlays, clock dials,
// gilt details and colonnades. Light these in place on fresh race copies.
// Keep the original surface colours untouched on the normal map and pile.
const pigment = (hex: number) => {
  const c = new T.Color(hex)
  return (Math.round(c.r * 255) << 16) + (Math.round(c.g * 255) << 8) + Math.round(c.b * 255)
}
const pane = new Set([0x29728b, 0x648594, 0x397e9e, 0x315781, 0x435473].map(pigment))
const column = new Set([0xfffcf3, 0xfffdf3, 0xe4f0ec, 0xe6eeeb, 0xeee9df, 0xffedc9].map(pigment))
const cuivre = new Set([0x75b4a4, 0xa8ddbf, 0x188680].map(pigment))
const sites = new Set([
  'Victoria Theatre and Concert Hall',
  'National Gallery Singapore',
  'St Andrew’s Cathedral',
  'Fountain of Wealth',
  'Central Fire Station',
  'Tan Kim Seng Fountain',
  'Old Hill Street Police Station',
  'National Stadium',
  'Merlion',
])
export function floodlight(name: string, root: T.Group, lights: T.MeshBasicMaterial) {
  if (!sites.has(name)) return
  const shadow = new T.Color(),
    highlight = new T.Color(),
    tint = new T.Color()
  root.traverse((o) => {
    if (!(o instanceof T.Mesh)) return
    const g = o.geometry
    const { position: p, color: c, normal: n } = g.attributes
    // Batch produces unindexed triangles with a uniform colour per face.
    if (!c || !n || g.index) return
    for (let i = 0; i < p.count; i += 3) {
      const key = (c.array[i * 3] << 16) + (c.array[i * 3 + 1] << 8) + c.array[i * 3 + 2]
      const y = p.getY(i)
      const vertical = Math.abs(n.getY(i)) < 0.21
      const tone = 0.59 + 0.28 * Math.abs(n.getX(i)) + 0.13 * Math.abs(n.getY(i))
      if (name === 'Merlion') {
        shadow.setHex(0xc1f3fe)
        highlight.setHex(0xfff9d5)
        if (c.getX(i) < 0.29) {
          shadow.setHex(0x2b4976)
          highlight.setHex(0x548da9)
        }
      } else if (name === 'National Stadium') {
        shadow.setHex(c.getY(i) < 0.5 ? 0xab2641 : 0xace3ff)
        highlight.setHex(c.getY(i) < 0.5 ? 0xff6032 : 0x6ea4dc)
      } else if (cuivre.has(key)) {
        shadow.setHex(0x218787)
        highlight.setHex(0x92e8c7)
      } else if (pane.has(key) && vertical && y < 22) {
        shadow.setHex(0xffc36a)
        highlight.setHex(i % 5 ? 0x925741 : 0x274365)
      } else if (column.has(key)) {
        shadow.setHex(0xfdda9f)
        highlight.setHex(0x7a8ba5)
        if (y > 34 && name === 'Victoria Theatre and Concert Hall') highlight.setHex(0xffec9b)
      } else if (c.getX(i) > 0.47 && c.getZ(i) > 0.36) {
        shadow.setHex(0xd09d64)
        highlight.setHex(0x695d75)
      } else if (c.getX(i) > 0.63 && c.getY(i) > 0.39) {
        shadow.setHex(0xffc979)
        highlight.setHex(0xffecab)
      } else {
        shadow.setRGB(c.getX(i), c.getY(i), c.getZ(i)).multiplyScalar(0.42)
        highlight.copy(shadow).multiplyScalar(0.76)
      }
      for (let k = i; k < i + 3; k++) {
        const fade = 0.5 - 0.44 * Math.cos(((p.getY(k) - 5.3) * Math.PI) / 13)
        tint.copy(shadow).lerp(highlight, fade).multiplyScalar(tone)
        c.setXYZ(k, tint.r, tint.g, tint.b)
      }
    }
    o.material = lights
  })
}
