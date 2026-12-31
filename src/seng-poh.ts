import { CircleGeometry } from 'three'
import { Art, pipe, white } from './art'

// Link Hotel, 50 Tiong Bahru Road. The conversion retained the window
// louvres and balconies. One repeat spans four bays and all four floors.
export function hotelWindows(p: CanvasRenderingContext2D) {
  const rect = (color: string, x: number, y: number, w: number, h: number) => {
    p.fillStyle = color
    p.fillRect(x, y, w, h)
  }
  rect('#fffef6', 0, 0, 512, 384)
  for (let i = 0; i < 4; i++) {
    const x = i * 128
    rect('#214052', x + 6, 292, 116, 88)
    rect('#427679', x + 12, 311, 104, 64)
    rect('#f7c276', x + 12, 299, 104, 8)
    for (let j = 0; j < 3; j++) rect('#223e49', x + 35 + 27 * j, 311, 5, 64)
    for (let f = 0; f < 3; f++) {
      const y = f * 96
      rect('#d3cec1', x + 9, y + 14, 110, 58)
      rect('#30495b', x + 13, y + 19, 102, 51)
      for (const side of [0, 1]) {
        const u = x + 15 + side * 51
        rect('#75abb4', u + 22 - side * 22, y + 27, 25, 40)
        const shutter = u + side * 26
        rect('#287673', shutter, y + 21, 21, 47)
        for (let k = 0; k < 7; k++) rect('#8cc3ac', shutter, y + 23 + k * 6, 21, 2)
      }
      rect('#b4a394', x + 6, y + 72, 116, 4)
    }
  }
}

export function linkBalconies(
  a: Art, h: number, x: number, z: number, width: number, angle: number, face: number, count: number,
) {
  const c = Math.cos(angle), s = Math.sin(angle)
  const add = (color: number, u: number, y: number, q: number, w: number, dy: number, d: number) =>
    a.box(color, x + c * u + face * s * q, y, z - s * u + face * c * q, w, dy, d, angle)
  add(white, 0, h / 4, 0.55, width, 0.38, 1.36)
  add(0x256567, 0, h / 4 - 0.17, 1.23, width, 0.16, 0.12)
  if (width < 10) return
  const bay = width / count
  for (let i = 0; i < count; i++) {
    const u = (i + 0.5) * bay - width / 2
    for (const sign of [-1, 1]) add(white, u + sign * bay / 4, h / 2, 0.25, 0.45, h, 0.6)
    for (let f = 1; f <= 3; f++) {
      const y = f * h / 4
      add(white, u, y + 0.45, 0.49, bay / 2, 1, 1.1)
      add(0x50998e, u, y + 0.95, 0.98, bay / 2, 0.18, 0.24)
    }
  }
}

const port = new CircleGeometry(0.5, 12)

// NHB, Design of Tiong Bahru Flats. Keep the curved parapets inside the
// same 2.8 × 1.06 m camera envelope as the straight walk-up stair.
export function stairLanding(a: Art, x: number, z: number, angle: number, face: number, step: number) {
  const s = Math.sin(angle) * face, c = Math.cos(angle) * face
  for (let f = 1; f <= 3; f++) {
    const y = f * step
    a.add(pipe, white, x, y + 0.53, z, 2.78, 1.26, 2, angle)
    a.add(pipe, 0x45978c, x, y - 0.06, z, 2.8, 0.19, 2.08, angle)
    a.add(port, 0x264958, x + s * 1.015, y + 0.57, z + c * 1.015, 0.82, 0.82, 1, angle)
  }
}
