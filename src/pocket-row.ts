import { Batch } from './landmarks'
import type { Sky } from './game'
import type { RowHouse } from './rows'
import { finish } from './row-palette'

// A quick, independent keepsake. Preserve the scale and the dominant
// colours of a terrace after the detailed street mesh unloads.
export function pocketRow(block: Sky, home: RowHouse, size: number) {
  const [, , , , height, w, d] = block
  const short = Math.min(w, d)
  const long = Math.max(w, d)
  const { frame, wall, roof, tile, shade, style, louvre } = finish(home)
  const cream = 0xfff6de
  const b = new Batch()
  const eaves = home.roof && style < 4
  const h = height * (eaves ? 0.9 : 0.967)
  const base = h * 0.417
  const deep = long * 0.5
  const half = short * 0.5
  const trim = Math.min(short * 0.05, height * 0.034)
  b.box(0, 0, 0, short, h, long, wall)
  b.box(0, base, 0, short * 1.034, trim, long + trim * 2, cream)
  b.box(0, h - trim, 0, short * 1.06, trim, long + trim * 2, cream)
  // Quad panels do the work here. Even both end elevations and the
  // folded roof cost fewer triangles than a set of loose shutters.
  for (const side of [-1, 1]) {
    const face = (x: number, y: number, width: number, tall: number, tint: number, layer = 1) => {
      const z = side * (deep + layer * trim * 0.12)
      const a = side * x
      const c = side * (x + width)
      b.quad([a, y, z], [c, y, z], [c, y + tall, z], [a, y + tall, z], tint)
    }
    face(-half, 0, short, base * 0.36, tile)
    face(-0.38 * short, 0, 0.76 * short, base * 0.844, shade, 2)
    face(-0.436 * short, base * 0.75, 0.872 * short, base * 0.15, frame, 3)
    face(-0.36 * short, base * 0.71, 0.65 * short, base * 0.088, cream, 4)
    for (let j = 0; j < 3; j++) {
      const start = (j - 1.41) * short * 0.301
      face(start, h * 0.516, 0.24 * short, h * 0.345, cream)
      face(start + short * 0.019, h * 0.545, 0.201 * short, h * 0.298, frame, 2)
      face(start + short * 0.022, h * 0.549, 0.07 * short, h * 0.186, louvre, 3)
    }
    if (eaves) {
      const a = side * half * 1.05
      b.quad(
        [-a, h, side * (deep + trim)],
        [a, h, side * (deep + trim)],
        [a, height, 0],
        [-a, height, 0],
        roof,
      )
      b.tri([a, h, deep + trim], [a, h, -deep - trim], [a, height, 0], wall)
    }
  }
  if (eaves) b.box(0, height - trim * 0.42, 0, short * 1.107, trim, trim * 1.914, 0xf3935f)
  else b.box(0, h, 0, short * 1.014, height - h, long * 1.018, frame)
  const result = b.build('terrace')
  result.scale.setScalar(1 / size)
  if (w > d) result.rotation.y = Math.PI * 0.5
  return result
}
