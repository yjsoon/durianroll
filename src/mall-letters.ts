import * as T from 'three'
import { Art, mat, ramp } from './art'
import { malls } from './malls'
import type { Edge } from './passage-art'

// Every street plate, and a small white sample for plain vertex colours,
// in one texture. The colour of the frame comes from the physical sign.
const names = [...new Set([...malls.values()].map((m) => m.sign)), 'LIDO', 'TAKASHIMAYA', 'THE ATRIUM']
const narrow = new Set(['WISMA ATRIA', 'LUCKY PLAZA', 'PARAGON', 'RAFFLES CITY', 'SHAW HOUSE', 'JEM'])
const classic = new Set(['TANGS', 'NGEE ANN CITY', 'TAKASHIMAYA', 'WISMA GEYLANG SERAI', 'ODEON KATONG'])
const cream = new Set(['LUCKY PLAZA', 'TANGS', 'NGEE ANN CITY', 'TAKASHIMAYA', 'GREAT WORLD'])
const mixed: Record<string, string> = {
  'BUGIS+': 'Bugis',
  'BUGIS JUNCTION': 'Bugis Junction',
  'PLAZA SINGAPURA': 'Plaza Singapura',
  ORCHARDGATEWAY: 'orchardgateway',
  NEX: 'nex',
  JEM: 'Jem',
  'COMPASS ONE': 'Compass One',
  '313': '313',
  'JURONG POINT': 'Jurong Point',
  'MARINA SQUARE': 'Marina Square',
}
const length = 2048,
  height = 1024,
  tile = 512,
  row = 100
function slot(i: number) {
  return [(i % 4) * tile, Math.floor(i / 4) * row]
}
let shared: T.MeshToonMaterial | undefined
function material() {
  if (shared) return shared
  if (typeof document === 'undefined') return mat
  const c = document.createElement('canvas')
  c.width = length
  c.height = height
  const p = c.getContext('2d')!
  p.fillStyle = '#ffffff'
  p.fillRect(0, 0, length, height)
  const dark = new Map([...malls.values()].map((t) => [t.sign, t.glass]))
  for (const [i, key] of names.entries()) {
    const [x, y] = slot(i)
    const text = mixed[key] || key,
      serif = classic.has(key)
    const color =
      (
        {
          'BUGIS+': 0x221f2d,
          'BUGIS STREET': 0xc41a21,
          TANGS: 0x761d28,
          'WISMA ATRIA': 0x142874,
          'NGEE ANN CITY': 0x753321,
          TAKASHIMAYA: 0xd42d2d,
          LIDO: 0xb6222a,
          '313': 0xdf2d2d,
          PARAGON: 0x22252c,
          'THE ATRIUM': 0x204960,
        } as Record<string, number>
      )[key] ??
      dark.get(key) ??
      0x1c4454
    p.save()
    p.translate(x, y)
    p.fillStyle = '#' + color.toString(16).padStart(6, '0')
    p.fillRect(0, 0, tile, row)
    const plus = key === 'BUGIS+'
    p.font = serif
      ? 'bold 78px Georgia, serif'
      : narrow.has(key)
        ? '600 79px Nunito, sans-serif'
        : '900 76px Fredoka, Nunito, sans-serif'
    p.textBaseline = 'middle'
    p.textAlign = 'center'
    const width = plus ? 334 : tile - 56
    p.translate(plus ? 198 : tile / 2, 52)
    p.scale(width / Math.max(1, p.measureText(text).width), 1)
    p.fillStyle = 'rgba(0,0,0,.35)'
    p.fillText(text, 0, 3)
    p.fillStyle = cream.has(key) ? '#ffe39a' : '#fffcef'
    p.fillText(text, 0, 0)
    p.restore()
    if (plus) {
      p.fillStyle = '#ff7926'
      p.fillRect(x + 390, y + 40, 88, 17)
      p.fillRect(x + 421, y + 14, 25, 69)
    }
    if (serif) {
      p.fillStyle = '#e3bd71'
      for (const v of [10, 89]) p.fillRect(x + 17, y + v, tile - 34, 2)
    }
  }
  const map = new T.CanvasTexture(c)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  shared = new T.MeshToonMaterial({ vertexColors: true, side: T.DoubleSide, map, gradientMap: ramp })
  return shared
}
const plane = new T.PlaneGeometry()
export class MallArt extends Art {
  private plates: { first: number; slot: number }[] = []
  plate(e: Edge, title: string, at: number, y: number, w: number, h: number, out: number) {
    const slot = names.indexOf(title)
    if (slot < 0 || slot >= 39) throw new Error('Missing sign for ' + title)
    this.plates.push({ first: this.p.length / 3, slot })
    this.add(plane, 0xffffff, e.x + at * e.c + out * e.s, y, e.z - at * e.s + out * e.c, w, h, 1, e.yaw)
  }
  mesh(shadow = true) {
    const o = super.mesh(shadow)
    if (!this.plates.length) return o
    const uv = new Float32Array((this.p.length / 3) * 2)
    // The bottom right tile stays empty even when new signs are added.
    for (let i = 0; i < uv.length; i += 2) {
      uv[i] = 0.875
      uv[i + 1] = 0.05
    }
    for (const { first, slot: i } of this.plates) {
      const [x, y] = slot(i)
      const left = (x + 7) / length,
        right = (x + tile - 7) / length
      const top = 1 - (y + 6) / height,
        bottom = 1 - (y + row - 6) / height
      uv.set([left, top, right, top, left, bottom, right, bottom], first * 2)
    }
    o.geometry.setAttribute('uv', new T.BufferAttribute(uv, 2))
    o.material = material()
    return o
  }
}
