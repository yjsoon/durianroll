// Original pixel art for the LED board. Each picture becomes merged coloured
// rectangles, so the board needs neither a canvas texture nor text meshes.
export const columns = 120,
  rows = 28
export type Rect = [color: number, x: number, y: number, w: number, h: number]

// Five by seven letters, top row first.
const letters: Record<string, string> = {
  A: '.###. #...# #...# ##### #...# #...# #...#',
  E: '##### #.... #.... ####. #.... #.... #####',
  F: '##### #.... #.... ####. #.... #.... #....',
  G: '.###. #...# #.... #.### #...# #...# .###.',
  H: '#...# #...# #...# ##### #...# #...# #...#',
  I: '##### ..#.. ..#.. ..#.. ..#.. ..#.. #####',
  N: '#...# ##..# ##..# #.#.# #..## #..## #...#',
  O: '.###. #...# #...# #...# #...# #...# .###.',
  P: '####. #...# #...# ####. #.... #.... #....',
  R: '####. #...# #...# ####. #.#.. #..#. #...#',
  S: '.#### #.... #.... .###. ....# ....# ####.',
}

class Picture {
  private cells = new Int32Array(columns * rows).fill(-1)
  dot(color: number, x: number, y: number) {
    if (x >= 0 && y >= 0 && x < columns && y < rows) this.cells[y * columns + x] = color
  }
  rect(color: number, x: number, y: number, w: number, h: number) {
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) this.dot(color, i, j)
  }
  // Doubling with corner fill smooths the diagonals of the small letters.
  text(text: string, x: number, y: number, scale: 2 | 3, shades: number[]) {
    for (const [index, letter] of [...text].entries()) {
      const glyph = letters[letter].split(' ')
      const on = (i: number, j: number) => glyph[j]?.[i] === '#'
      for (let j = 0; j < 7 * scale; j++)
        for (let i = 0; i < 5 * scale; i++) {
          const a = Math.floor(i / scale),
            b = Math.floor(j / scale)
          const dx = i % scale === 0 ? -1 : i % scale === scale - 1 ? 1 : 0,
            dy = j % scale === 0 ? -1 : j % scale === scale - 1 ? 1 : 0
          const corner = !!dx && !!dy
          const side = on(a + dx, b),
            cap = on(a, b + dy)
          const lit = on(a, b)
            ? !(corner && !side && !cap && !on(a + dx, b + dy) && (on(a - dx, b) || on(a, b - dy)))
            : corner && side && cap && !on(a - dx, b) && !on(a, b - dy)
          if (lit)
            this.dot(
              shades[Math.floor((j * shades.length) / (7 * scale))],
              x + index * 6 * scale + i,
              y + j,
            )
        }
    }
  }
  rects() {
    const out: Rect[] = [],
      { cells } = this
    for (let y = 0; y < rows; y++)
      for (let x = 0; x < columns; x++) {
        const color = cells[y * columns + x]
        if (color < 0) continue
        let w = 1,
          h = 1
        while (x + w < columns && cells[y * columns + x + w] === color) w++
        grow: while (y + h < rows) {
          for (let i = 0; i < w; i++) if (cells[(y + h) * columns + x + i] !== color) break grow
          h++
        }
        for (let j = y; j < y + h; j++) cells.fill(-1, j * columns + x, j * columns + x + w)
        out.push([color, x, y, w, h])
      }
    return out
  }
}

const sunset = [0xfffbe8, 0xffe9a8, 0xffc857, 0xff9d4d]

export function singapore() {
  const p = new Picture()
  p.text('SINGAPORE', 7, 2, 2, sunset)
  // A made-up shoreline: slab blocks, shophouses, garden canopies, a wheel,
  // stepped offices and rain trees above two rows of water.
  const block = (x: number, y: number, w: number, wall: number, light: number) => {
    p.rect(wall, x, y, w, 26 - y)
    for (let j = y + 1; j < 25; j += 2)
      for (let i = x + 1; i < x + w - 1; i += 2) if ((i * 5 + j * 3) % 7 > 1) p.dot(light, i, j)
  }
  block(4, 20, 13, 0x2f6fa3, 0xffd97a)
  block(18, 18, 8, 0x3f86b8, 0xfff0b8)
  for (const [k, wall] of [0xff7d6b, 0xffc857, 0x5fd6b4, 0xff9ec0].entries()) {
    p.rect(wall, 28 + k * 5, 22, 4, 4)
    p.rect(0xb8433e, 28 + k * 5, 21, 4, 1)
    p.rect(0x3a2f58, 29 + k * 5, 24, 2, 2)
  }
  for (const [x, y] of [[52, 20], [58, 18], [64, 20]]) {
    p.rect(0xb06fe0, x, y + 1, 1, 25 - y)
    p.rect(0xff8bd0, x - 1, y + 1, 3, 1)
    p.rect(0xff8bd0, x - 2, y, 5, 1)
  }
  for (let j = -4; j <= 4; j++)
    for (let i = -4; i <= 4; i++) {
      const r = Math.hypot(i, j)
      if (r > 3.4 && r < 4.5) p.dot(0x7fe9ff, 73 + i, 21 + j)
      else if (r < 3 && (i === 0 || j === 0)) p.dot(0x3b8fb5, 73 + i, 21 + j)
    }
  block(81, 21, 5, 0x3f86b8, 0xfff0b8)
  block(87, 18, 7, 0x2f6fa3, 0xffd97a)
  block(95, 20, 5, 0x4f78c4, 0xfff0b8)
  for (const x of [105, 113]) {
    p.rect(0x8a6a4a, x, 23, 1, 3)
    p.rect(0x4fc46a, x - 3, 21, 7, 2)
    p.rect(0x7fe08a, x - 2, 20, 5, 1)
  }
  for (let x = 2; x < columns - 2; x++) p.dot(x % 6 < 3 ? 0x29b6c9 : 0x1c6f9c, x, 26 + (x % 12 < 6 ? 0 : 1))
  return p.rects()
}

export function go() {
  const p = new Picture()
  p.text('GO', 43, 4, 3, [0xf2ffe9, 0xc4ffd0, 0x7dffb0, 0x39e6a0])
  // Pairs of arrowheads pointing up the road.
  for (const x of [16, 104])
    for (const [k, color] of [0x8dffc0, 0x39e6a0, 0x1c9a80].entries())
      for (let i = -9; i <= 9; i++) p.rect(color, x + i - 1, 3 + k * 7 + (Math.abs(i) >> 1), 1, 4)
  return p.rects()
}

export function finish() {
  const p = new Picture()
  for (let j = 0; j < 7; j++)
    for (let i = 0; i < 5; i++)
      for (const x of [0, 100]) if ((i + j + (x ? 1 : 0)) % 2 === 0) p.rect(0xffffff, x + i * 4, j * 4, 4, 4)
  p.text('FINISH', 25, 7, 2, sunset)
  p.rect(0xffc857, 25, 3, 70, 1)
  p.rect(0xffc857, 25, 24, 70, 1)
  return p.rects()
}
