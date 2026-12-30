import * as T from 'three'
import { Art, ink } from './art'
import type { Carriageway } from './expressways'
import { level } from './road-level'

const jade = '#006546',
  pale = '#fffdf2'
type Exit = Carriageway['exits'][number]
function short(text: string) {
  return text.replace(
    /\b(Road|Avenue|Drive|Street|Crescent|Boulevard|Jalan|North|South|Upper|Expressway|Highway|Parkway|Central|Tanjong|Bukit|Kampong)\b/g,
    (k) =>
      (
        ({
          Road: 'Rd',
          Avenue: 'Ave',
          Drive: 'Dr',
          Street: 'St',
          Crescent: 'Cres',
          Boulevard: 'Blvd',
          Jalan: 'Jln',
          North: 'Nth',
          South: 'Sth',
          Upper: 'Upp',
          Expressway: 'Expwy',
          Highway: 'Hwy',
          Parkway: 'Pkwy',
          Central: 'Ctrl',
          Tanjong: 'Tg',
          Bukit: 'Bt',
          Kampong: 'Kg',
        }) as Record<string, string>
      )[k],
  )
}
// The graphics are drawn locally for readability at game scale. The
// route ref, branch destination and exit number come from the map.
function panel(
  root: T.Group,
  w: number,
  h: number,
  x: number,
  y: number,
  z: number,
  yaw: number,
  paint: (p: CanvasRenderingContext2D) => void,
  small = false,
) {
  const canvas = document.createElement('canvas')
  canvas.width = small ? 256 : 1024
  canvas.height = small ? 256 : 384
  const p = canvas.getContext('2d')!
  paint(p)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map }))
  m.position.set(x, y, z)
  m.rotation.y = -yaw
  root.add(m)
}
function arrow(p: CanvasRenderingContext2D, x: number, y: number, angle: number, scale = 1) {
  p.save()
  p.translate(x, y)
  p.rotate(angle)
  p.scale(scale, scale)
  p.fillStyle = pale
  p.beginPath()
  p.moveTo(0, -73)
  p.lineTo(52, -10)
  p.lineTo(29, -10)
  p.lineTo(11, -31)
  p.lineTo(11, 61)
  p.lineTo(-11, 61)
  p.lineTo(-11, -31)
  p.lineTo(-29, -10)
  p.lineTo(-52, -10)
  p.closePath()
  p.fill()
  p.restore()
}
function words(p: CanvasRenderingContext2D, value: string, x: number, y: number, w: number, h: number) {
  p.fillStyle = pale
  p.font = '900 ' + h + 'px Nunito,sans-serif'
  p.textAlign = 'center'
  p.textBaseline = 'middle'
  p.fillText(value, x, y, w)
}
export function gantry(root: T.Group, art: Art, r: Carriageway, at: number, exit?: Exit) {
  const p = r.point(at),
    w = r.width(at) + 0.53,
    y = level(r, at)
  const inside = r.span(at).grade < 0
  const a = -p.yaw,
    c = Math.cos(a),
    s = -Math.sin(a)
  const base = inside ? 4.98 : 5.62
  const width = Math.min(w * 2 - 0.5, 11.3),
    height = inside ? 1.52 : Math.min(3.15, width * 0.3)
  if (!inside) {
    for (const side of [-1, 1]) {
      const x = p.x + side * (w + 0.15) * c,
        z = p.z + side * (w + 0.15) * s
      art.box(0x5b7274, x, y + 3.83, z, 0.34, 7.66, 0.42, a)
      art.box(0xe8e1ce, x, y + 0.63, z, 0.74, 1.26, 0.82, a)
      for (let j = 0; j < 3; j++) art.box(ink, x, y + 0.4 + j * 0.29, z, 0.756, 0.128, 0.836, a)
      art.box(0xebae22, x, y + 2.4, z, 0.36, 0.48, 0.44, a)
    }
    for (const h of [base + 0.15, base + 1.86]) art.box(0x566774, p.x, y + h, p.z, 2 * w + 0.94, 0.2, 0.47, a)
    const n = Math.ceil(w)
    for (let j = -n; j <= n; j++) {
      const t = (j * w) / n
      art.box(0x84969b, p.x + t * c, y + base + 1, p.z + t * s, 0.105, 1.94, 0.18, a, j % 2 ? 0.54 : -0.54)
    }
  } else {
    art.box(0x233646, p.x, y + 6.58, p.z, 2 * w, 0.34, 0.37, a)
  }
  const centre = y + base + height * 0.5
  art.box(0x264942, p.x - 0.34 * s, centre, p.z + 0.34 * c, width + 0.13, height + 0.12, 0.23, a)
  panel(root, width, height, p.x - 0.475 * s, centre, p.z + 0.475 * c, p.yaw, (t) => {
    t.fillStyle = jade
    t.fillRect(0, 0, 1024, 384)
    t.strokeStyle = pale
    t.lineWidth = 8
    t.beginPath()
    t.roundRect(8, 8, 1008, 368, 20)
    t.stroke()
    const onwards = exit?.at === r.length && r.next ? r.next : r
    const city = onwards.to
    if (exit) {
      const right = (exit.choice?.side ?? -1) > 0
      t.save()
      if (right) t.translate(467, 0)
      t.fillStyle = pale
      t.fillRect(right ? -10 : 549, 12, 8, 358)
      t.fillStyle = '#ffdb43'
      t.fillRect(21, 22, 259, 77)
      t.fillStyle = '#101c22'
      t.textAlign = 'center'
      t.textBaseline = 'middle'
      t.font = '900 58px Nunito,sans-serif'
      t.fillText(exit.ref ? 'EXIT ' + exit.ref : 'EXIT', 148, 64, 245)
      const towards = [
        ...new Set([exit.choice?.name, ...exit.towards, exit.name].filter((s): s is string => !!s)),
      ]
      words(t, short(towards[0] || 'Exit'), 275, 148, 488, 77)
      if (towards[1]) words(t, short(towards[1]), 275, 224, 488, 65)
      arrow(t, 132, 303, (exit.choice?.side ?? -1) * Math.PI * 0.25, 0.69)
      words(t, Math.round((exit.at - at) / 10) * 10 + ' m', 361, 313, 250, 52)
      t.restore()
      t.save()
      if (right) t.translate(-553, 0)
      words(t, onwards.code, 780, 97, 362, 113)
      words(t, '(' + city + ')', 783, 203, 415, 71)
      arrow(t, 780, 307, 0, 0.71)
      t.restore()
    } else {
      words(t, r.code + ' (' + city + ')', 512, 106, 915, 119)
      for (const x of [205, 512, 819]) arrow(t, x, 270, 0, 0.85)
    }
  })
}
export function speedBoard(root: T.Group, art: Art, r: Carriageway, at: number, speed: number) {
  if (!speed) return
  const inside = r.span(at).grade < 0
  const p = r.point(at, -r.width(at) - (inside ? -0.25 : 0.75)),
    a = -p.yaw,
    y = level(r, at)
  const h = y + (inside ? 3.5 : 2.74),
    w = inside ? 1.08 : 1.35
  if (!inside) art.box(0x51666b, p.x, y + 1.57, p.z, 0.12, 3.1, 0.12, a)
  art.box(0x293c43, p.x, h, p.z, w + 0.046, w + 0.046, 0.15, a)
  panel(
    root,
    w,
    w,
    p.x - Math.sin(p.yaw) * 0.092,
    h,
    p.z + Math.cos(p.yaw) * 0.092,
    p.yaw,
    (t) => {
      t.fillStyle = '#faf7eb'
      t.fillRect(0, 0, 256, 256)
      t.strokeStyle = '#d62c36'
      t.lineWidth = 21
      t.beginPath()
      t.arc(128, 128, 109, 0, Math.PI * 2)
      t.stroke()
      t.fillStyle = '#1c2530'
      t.font = '900 131px Nunito,sans-serif'
      t.textAlign = 'center'
      t.textBaseline = 'middle'
      t.fillText(String(speed), 128, 138, 177)
    },
    true,
  )
}
export function portal(root: T.Group, art: Art, r: Carriageway, at: number, reverse: boolean) {
  const p = r.point(at),
    yaw = p.yaw + (reverse ? Math.PI : 0),
    a = -yaw
  const w = r.width(at) + 1.16,
    y = level(r, at)
  const c = Math.cos(yaw),
    s = Math.sin(yaw)
  for (const side of [-1, 1]) {
    const x = p.x + side * w * c,
      z = p.z + side * w * s
    art.box(0x8e9d99, x, y + 3.9, z, 0.76, 7.8, 1.4, a)
    for (let j = 0; j < 9; j++) art.box(j % 2 ? 0xfbb637 : ink, x, y + 0.25 + j * 0.41, z, 0.79, 0.4, 1.47, a)
  }
  art.box(0x8b9799, p.x, y + 7.56, p.z, 2 * w + 1, 1.97, 1.45, a)
  art.box(0x364e48, p.x, y + 8.5, p.z, 2 * w + 1.2, 0.48, 1.61, a)
  art.box(0x4a8b47, p.x, y + 8.95, p.z, 2 * w + 0.82, 0.54, 1.03, a)
  for (let j = -Math.floor(w); j < Math.floor(w); j++)
    art.sphere(j % 3 ? 0x5b9c41 : 0x86b440, p.x + j * c, y + 9.17, p.z + j * s, 1.5, 0.75, 1.3)
  const label =
    r.span(Math.max(0, at + (reverse ? -1 : 1))).name || (r.arterial ? r.name : r.code + ' Tunnel')
  panel(root, Math.min(w * 1.85, 10.5), 1.5, p.x - 0.745 * s, y + 7.57, p.z + 0.745 * c, yaw, (t) => {
    t.fillStyle = '#163e40'
    t.fillRect(0, 0, 1024, 384)
    t.strokeStyle = '#fff8e2'
    t.lineWidth = 10
    t.strokeRect(7, 9, 1010, 366)
    words(t, label.toUpperCase(), 512, 205, 931, 201)
  })
}
