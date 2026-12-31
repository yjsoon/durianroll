// Painted lettering as flat strokes, so the sign shares the trolley's one
// draw and needs no font, canvas or texture. Each glyph is a list of
// polylines on a 100-unit square, Y up.
type Line = number[]

const latin: Record<string, Line[]> = {
  A: [
    [4, 0, 50, 100, 96, 0],
    [22, 34, 78, 34],
  ],
  E: [
    [94, 100, 10, 100, 10, 0, 94, 0],
    [10, 52, 80, 52],
  ],
  N: [[10, 0, 10, 100, 90, 0, 90, 100]],
  R: [
    [10, 0, 10, 100, 74, 100, 90, 86, 90, 64, 74, 50, 10, 50],
    [52, 50, 92, 0],
  ],
  T: [
    [2, 100, 98, 100],
    [50, 100, 50, 0],
  ],
  U: [[10, 100, 10, 14, 28, 0, 72, 0, 90, 14, 90, 100]],
  Y: [
    [4, 100, 50, 48, 96, 100],
    [50, 48, 50, 0],
  ],
}

// 归还托盘, "return trays", in simplified characters like the hall's own
// 归还碗碟. Drawn stroke by stroke for this sign.
const hanzi: Record<string, Line[]> = {
  归: [
    [12, 84, 12, 34],
    [32, 98, 32, 44, 24, 18, 8, 2],
    [48, 86, 92, 86, 92, 6],
    [52, 48, 92, 48],
    [44, 8, 92, 8],
  ],
  还: [
    [36, 92, 98, 92],
    [70, 92, 56, 66, 34, 44],
    [66, 72, 66, 18],
    [76, 66, 96, 46],
    [8, 94, 20, 80],
    [4, 58, 22, 58, 22, 20, 4, 4],
    [22, 20, 40, 6, 98, 4],
  ],
  托: [
    [2, 74, 40, 74],
    [22, 98, 22, 6, 8, 10],
    [2, 36, 40, 48],
    [88, 94, 48, 82],
    [44, 50, 98, 58],
    [66, 86, 66, 12, 74, 4, 96, 4, 98, 22],
  ],
  盘: [
    [52, 100, 42, 90],
    [26, 88, 26, 60, 12, 42],
    [26, 88, 78, 88, 78, 46, 66, 46],
    [46, 80, 54, 72],
    [4, 66, 96, 66],
    [46, 60, 54, 52],
    [16, 4, 16, 34, 84, 34, 84, 4],
    [38, 34, 38, 4],
    [62, 34, 62, 4],
    [2, 3, 98, 3],
  ],
}

export type Quad = [number, number, number, number, number, number, number, number]
const glyph = (c: string) => latin[c] ?? hanzi[c]

/** Quads for one centred line of text, anticlockwise when read. */
export function lettering(text: string, width: number, height: number, weight: number, gap = 0.3) {
  const chars = [...text]
  const advance = (c: string) => (c === ' ' ? 0.6 : 1)
  const spans = chars.reduce((n, c) => n + advance(c), 0) + gap * (chars.length - 1)
  const cell = width / spans,
    r = weight / 2
  const quads: Quad[] = []
  let left = -width / 2
  for (const c of chars) {
    if (c !== ' ') {
      const lines = glyph(c)
      if (!lines) throw new RangeError('No sign lettering for ' + c)
      for (const line of lines)
        for (let i = 2; i < line.length; i += 2) {
          // Keep the pen inside the cell so neighbours never touch.
          const x = (n: number) => left + r + (line[n] / 100) * (cell - weight)
          const y = (n: number) => r - height / 2 + (line[n + 1] / 100) * (height - weight)
          const dx = x(i) - x(i - 2),
            dy = y(i) - y(i - 2),
            l = Math.hypot(dx, dy)
          const u = (dx / l) * r,
            v = (dy / l) * r
          // Square the corners of straight strokes. A slanting stroke only
          // needs enough overlap to close the join.
          const end = Math.abs(dx * dy) < 1e-9 ? 1 : 0.35
          const a = x(i - 2) - u * end,
            b = y(i - 2) - v * end,
            p = x(i) + u * end,
            q = y(i) + v * end
          quads.push([a + v, b - u, p + v, q - u, p - v, q + u, a - v, b + u])
        }
    }
    left += cell * (advance(c) + gap)
  }
  return quads
}
