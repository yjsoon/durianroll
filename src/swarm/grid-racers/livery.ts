import type { Shell } from './shape'

export const tail = 0xff3a30

export type Livery = {
  name: string
  number: string
  base: number
  accent: number
  trim: number
  edge: number
  wheel: number
  spoke: number
  front: [number, number, number, number]
  blade: number
  plate: number
  main: number
  flap: number
  beam: number
  halo: number
  suit: number
  camera: number
  // Shell, crown stripe, rear band.
  helmet: [number, number, number]
  paint: (b: Shell, far: boolean) => void
}

// Blocky numerals as convex strokes in a unit cell, 0.62 wide and 1 high.
const w = 0.62,
  k = 0.17
const rect = (x: number, y: number, a: number, b: number) => [
  [x, y],
  [a, y],
  [a, b],
  [x, b],
]
const bars = {
  top: rect(0, 1 - k, w, 1),
  mid: rect(0, 0.5 - k / 2, w, 0.5 + k / 2),
  low: rect(0, 0, w, k),
  nw: rect(0, 0.5, k, 1),
  ne: rect(w - k, 0.5, w, 1),
  sw: rect(0, 0, k, 0.5),
  se: rect(w - k, 0, w, 0.5),
  leg: [
    [0.12, 0],
    [0.32, 0],
    [w, 0.83],
    [w - k - 0.02, 0.83],
  ],
}
const digits: Record<string, (keyof typeof bars)[]> = {
  0: ['top', 'low', 'nw', 'ne', 'sw', 'se'],
  2: ['top', 'mid', 'low', 'ne', 'sw'],
  3: ['top', 'mid', 'low', 'ne', 'se'],
  5: ['top', 'mid', 'low', 'nw', 'se'],
  7: ['top', 'leg'],
  8: ['top', 'mid', 'low', 'nw', 'ne', 'sw', 'se'],
  9: ['top', 'mid', 'low', 'nw', 'ne', 'se'],
}

function number(b: Shell, look: Livery, plateColor: number, ink: number) {
  const text = look.number
  const write = (
    part: string,
    axis: 'x' | 'y' | 'z',
    at: [number, number],
    size: [number, number],
    facing: number,
  ) => {
    const total = text.length * w + (text.length - 1) * 0.16
    ;[...text].forEach((d, i) => {
      for (const name of digits[d])
        b.paint(
          part,
          axis,
          bars[name].map(([x, y]) => [
            at[0] + (x + i * (w + 0.16) - total / 2) * size[0],
            at[1] + (y - 0.5) * size[1],
          ]),
          ink,
          facing,
        )
    })
  }
  // Seen from the right, forward (-z) runs to the right. Mirror that side.
  for (const s of [-1, 1]) {
    const roundel = Array.from({ length: 10 }, (_, i) => {
      const a = (i / 10) * Math.PI * 2
      return [1.72 + Math.cos(a) * 0.16, 0.832 + Math.sin(a) * 0.115]
    })
    b.paint('fin', 'x', roundel, plateColor, s)
    write('fin', 'x', [1.72, 0.832], [-s * 0.15, 0.135], s)
  }
  b.paint('nose', 'y', rect(-0.12, -1.72, 0.12, -1.42), plateColor, 1)
  write('nose', 'y', [0, -1.57], [-0.13, 0.2], 1)
  b.paint('flap', 'z', rect(-0.17, 0.7, 0.17, 1.1), plateColor, 1)
  write('flap', 'z', [0, 0.925], [0.19, 0.165], 1)
}

const cream = 0xfff3d4,
  white = 0xffffff
// The sides of the cover, pod and nose share z, y coordinates, so one
// band drawn in side view runs unbroken across all three.
const body = ['nose', 'cover', 'pod', 'fin']
const flank = (b: Shell, poly: number[][], color: number, parts = body) => {
  for (const part of parts) b.paint(part, 'x', poly, color)
}
const deck = (b: Shell, part: string, poly: number[][], color: number) => {
  for (const s of [-1, 1])
    b.paint(
      part,
      'y',
      poly.map(([x, z]) => [x * s, z]),
      color,
      1,
    )
}

const kueh: Livery = {
  name: 'Nine Layer',
  number: '9',
  base: 0xff5a9d,
  accent: 0xffd447,
  trim: 0xffd447,
  edge: 0xffd447,
  wheel: 0xffffff,
  spoke: 0xff5a9d,
  front: [0xff5a9d, 0xffffff, 0x3fd0a0, 0xffd447],
  blade: 0xff5a9d,
  plate: 0xff5a9d,
  main: 0xffffff,
  flap: 0xff5a9d,
  beam: 0x3fd0a0,
  halo: 0xffffff,
  suit: 0xffffff,
  camera: 0xffd447,
  helmet: [0xffd447, 0xff5a9d, 0xffffff],
  paint(b, far) {
    // Steamed layers lean back over the tail, nine from pink to pink.
    const layers = [white, 0xe9356f, 0xffd447, white, 0x3fd0a0, 0xff9c4a, white]
    const from = 0.62,
      step = 0.2
    if (far) {
      flank(
        b,
        [
          [0.9, 0],
          [1.3, 0],
          [1.7, 1.2],
          [1.3, 1.2],
        ],
        white,
        ['cover', 'pod'],
      )
      b.paint('flap', 'z', rect(-0.3, 0.7, 0.3, 1.2), white, 1)
      return
    }
    layers.forEach((color, i) => {
      const z = from + i * step
      flank(
        b,
        [
          [z, 0],
          [z + step, 0],
          [z + step + 0.36, 1.2],
          [z + 0.36, 1.2],
        ],
        color,
      )
    })
    // The same slice wraps the nose.
    ;[white, 0x3fd0a0, white, 0xffd447].forEach((color, i) =>
      b.paint('nose', 'x', rect(-2.42 + i * 0.09, 0, -2.33 + i * 0.09, 0.8), color),
    )
    layers
      .slice(0, 5)
      .forEach((color, i) => b.paint('plate', 'x', rect(2, 0.62 + i * 0.062, 2.7, 0.682 + i * 0.062), color))
    for (const s of [-1, 1]) {
      b.paint('flap', 'z', rect(0.36 * s, 0.7, 0.44 * s, 1.2), white)
      b.paint('flap', 'z', rect(0.44 * s, 0.7, 0.52 * s, 1.2), 0xffd447)
      b.paint('flap', 'z', rect(0.52 * s, 0.7, 0.62 * s, 1.2), 0x3fd0a0)
    }
    number(b, this, white, 0xd41e5f)
  },
}

const kopitiam: Livery = {
  name: 'Corner Kopitiam',
  number: '50',
  base: cream,
  accent: 0xe5412f,
  trim: 0xe5412f,
  edge: 0xe5412f,
  wheel: 0xe5412f,
  spoke: cream,
  front: [cream, 0x7a4632, cream, 0xe5412f],
  blade: 0xe5412f,
  plate: cream,
  main: 0x7a4632,
  flap: cream,
  beam: 0xe5412f,
  halo: 0xe5412f,
  suit: cream,
  camera: 0xe5412f,
  helmet: [cream, 0xe5412f, 0x6b3b2b],
  paint(b, far) {
    const coffee = 0x7a4632,
      foam = 0xd39a5b
    // Coffee fills the lower body and rises to the airbox at the back.
    const swell = [
      [-1.3, 0.38],
      [-0.7, 0.43],
      [-0.1, 0.4],
      [0.5, 0.45],
      [1, 0.58],
      [1.5, 0.62],
      [2.4, 0.56],
    ]
    for (let i = 0; i + 1 < swell.length; i++) {
      const [z, y] = swell[i],
        [z2, y2] = swell[i + 1]
      if (far && i % 2) continue
      const [z3, y3] = far && swell[i + 2] ? swell[i + 2] : [z2, y2]
      flank(
        b,
        [
          [z, 0],
          [z3, 0],
          [z3, y3],
          [z, y],
        ],
        coffee,
        ['nose', 'cover', 'pod'],
      )
      if (!far)
        flank(
          b,
          [
            [z, y],
            [z2, y2],
            [z2, y2 + 0.045],
            [z, y + 0.045],
          ],
          foam,
          ['nose', 'cover', 'pod'],
        )
    }
    if (far) {
      b.paint('flap', 'z', rect(-0.3, 0.7, 0.3, 1.2), 0xe5412f, 1)
      return
    }
    // Old coffee shop floor tiles.
    const tiles = (part: string, z: number, y: number, size: number, cols: number, rows: number) => {
      for (let i = 0; i < cols; i++)
        for (let j = 0; j < rows; j++)
          if ((i + j) % 2)
            b.paint(
              part,
              'x',
              rect(z + i * size, y + j * size, z + (i + 1) * size, y + (j + 1) * size),
              coffee,
            )
    }
    tiles('plate', 2.02, 0.56, 0.11, 6, 4)
    for (let i = 0; i < 6; i++)
      for (let j = 0; j < 2; j++)
        if ((i + j) % 2)
          for (const s of [-1, 1])
            b.paint(
              'flap',
              'z',
              rect(s * (0.2 + i * 0.07), 0.86 + j * 0.09, s * (0.27 + i * 0.07), 0.95 + j * 0.09),
              coffee,
              1,
            )
    // Red spine and nose stripes, like the ring on an enamel cup.
    b.paint('cover', 'y', rect(-0.06, 0.45, 0.06, 2.4), 0xe5412f, 1)
    b.paint('nose', 'x', rect(-2.7, 0, -2.36, 1), 0xe5412f)
    b.paint('nose', 'x', rect(-2.3, 0, -2.26, 1), 0xe5412f)
    number(b, this, 0xe5412f, white)
  },
}

const kingfisher: Livery = {
  name: 'River Kingfisher',
  number: '72',
  base: 0x2f6bff,
  accent: 0x4fe3ff,
  trim: 0x4fe3ff,
  edge: 0x4fe3ff,
  wheel: 0x2f6bff,
  spoke: 0x4fe3ff,
  front: [0x2f6bff, 0x4fe3ff, 0xff8a1f, 0xff8a1f],
  blade: 0x2f6bff,
  plate: 0x2f6bff,
  main: 0xff8a1f,
  flap: 0x2f6bff,
  beam: 0x4fe3ff,
  halo: 0xff8a1f,
  suit: 0xff8a1f,
  camera: white,
  helmet: [0x2f6bff, 0x4fe3ff, 0xff8a1f],
  paint(b, far) {
    const orange = 0xff8a1f,
      sky = 0x4fe3ff
    // Orange breast below, electric stripe down the back.
    flank(
      b,
      [
        [-2.1, 0.1],
        [2.4, 0.1],
        [2.4, 0.34],
        [1.2, 0.4],
        [-0.2, 0.5],
        [-1.2, 0.44],
      ],
      orange,
      ['nose', 'cover', 'pod'],
    )
    b.paint(
      'cover',
      'y',
      [
        [-0.03, 0.4],
        [0.03, 0.4],
        [0.13, 1.2],
        [0.05, 2.4],
        [-0.05, 2.4],
        [-0.13, 1.2],
      ],
      sky,
      1,
    )
    if (far) {
      b.paint('flap', 'z', rect(-0.3, 0.7, 0.3, 1.2), orange, 1)
      return
    }
    b.paint(
      'nose',
      'y',
      [
        [-0.02, -2.6],
        [0.02, -2.6],
        [0.07, -0.7],
        [-0.07, -0.7],
      ],
      sky,
      1,
    )
    // White throat patch behind the mouth of the pod.
    flank(
      b,
      [
        [-0.35, 0.5],
        [0.12, 0.47],
        [0.42, 0.6],
        [-0.35, 0.72],
      ],
      white,
      ['pod'],
    )
    // Wing coverts: three rows of feather tips along the shoulder.
    for (let i = 0; i < 6; i++) {
      const z = 0.55 + i * 0.17
      flank(
        b,
        [
          [z, 0.62],
          [z + 0.07, 0.62],
          [z + 0.2, 0.46],
          [z + 0.13, 0.46],
        ],
        sky,
        ['pod', 'cover'],
      )
      flank(
        b,
        [
          [z + 0.13, 0.46],
          [z + 0.2, 0.46],
          [z + 0.07, 0.3],
          [z, 0.3],
        ],
        white,
        ['pod'],
      )
    }
    // Tail feathers fan over the wing.
    for (const s of [-1, 1])
      for (let i = 0; i < 3; i++) {
        const x = 0.22 + i * 0.13
        b.paint(
          'flap',
          'z',
          [
            [s * x, 0.7],
            [s * (x + 0.07), 0.7],
            [s * (x + 0.13), 1.2],
            [s * (x + 0.06), 1.2],
          ],
          i % 2 ? white : sky,
          1,
        )
      }
    flank(
      b,
      [
        [2, 0.4],
        [2.7, 0.4],
        [2.7, 0.62],
        [2, 0.78],
      ],
      orange,
      ['plate'],
    )
    flank(
      b,
      [
        [2, 0.78],
        [2.7, 0.62],
        [2.7, 0.67],
        [2, 0.83],
      ],
      white,
      ['plate'],
    )
    flank(
      b,
      [
        [0.7, 0.8],
        [1.25, 0.7],
        [1.5, 1.1],
        [0.9, 1.1],
      ],
      sky,
      ['fin'],
    )
    number(b, this, white, 0x173a9e)
  },
}

const husk: Livery = {
  name: 'Midnight Husk',
  number: '38',
  base: 0x5fc22f,
  accent: 0xffe45c,
  trim: 0xffe45c,
  edge: 0xffe45c,
  wheel: 0x14643f,
  spoke: 0xb8f04a,
  front: [0x14643f, 0x5fc22f, 0xb8f04a, 0xffe45c],
  blade: 0x5fc22f,
  plate: 0x14643f,
  main: 0xffe45c,
  flap: 0x5fc22f,
  beam: 0xb8f04a,
  halo: 0x14643f,
  suit: 0xffe45c,
  camera: 0xffe45c,
  helmet: [0x5fc22f, 0xffe45c, 0x14643f],
  paint(b, far) {
    const dark = 0x14643f,
      flesh = 0xffe45c,
      lime = 0xb8f04a
    // Yellow flesh shows where the husk splits along the flank.
    const count = far ? 3 : 7,
      run = 2.5 / count
    flank(b, rect(-0.4, 0, 2.4, 0.33), dark, ['pod', 'cover', 'nose'])
    flank(b, rect(-0.4, 0.33, 2.4, 0.4), flesh, ['pod', 'cover', 'nose'])
    if (far) {
      b.paint(
        'flap',
        'z',
        [
          [-0.3, 0.7],
          [0.3, 0.7],
          [0, 1.15],
        ],
        flesh,
        1,
      )
      return
    }
    for (let i = 0; i < count; i++) {
      const z = -0.4 + i * run
      flank(
        b,
        [
          [z, 0.4],
          [z + run, 0.4],
          [z + run * 0.8, 0.5],
        ],
        flesh,
        ['pod', 'cover'],
      )
      flank(
        b,
        [
          [z, 0.33],
          [z + run, 0.33],
          [z + run * 0.8, 0.24],
        ],
        flesh,
        ['pod'],
      )
    }
    // Thorns: pale and dark facets set in staggered rows.
    for (let row = 0; row < 3; row++)
      for (let i = 0; i < 5; i++) {
        const z = 0.56 + i * 0.29 + (row % 2) * 0.145,
          y = 0.6 + row * 0.12
        flank(
          b,
          [
            [z, y],
            [z + 0.12, y - 0.045],
            [z + 0.24, y + 0.07],
          ],
          dark,
          ['cover'],
        )
        flank(
          b,
          [
            [z, y],
            [z + 0.24, y + 0.07],
            [z + 0.09, y + 0.055],
          ],
          lime,
          ['cover'],
        )
      }
    for (let i = 0; i < 5; i++) {
      const z = -2.3 + i * 0.3
      deck(
        b,
        'nose',
        [
          [0.05, z],
          [0.2, z + 0.05],
          [0.1, z + 0.22],
        ],
        i % 2 ? lime : dark,
      )
      if (i > 1)
        deck(
          b,
          'pod',
          [
            [0.4, z + 1.75],
            [0.62, z + 1.8],
            [0.5, z + 2.02],
          ],
          i % 2 ? dark : lime,
        )
    }
    b.paint('nose', 'x', rect(-2.7, 0, -2.42, 1), flesh)
    for (const s of [-1, 1])
      for (let i = 0; i < 3; i++) {
        const x = 0.18 + i * 0.14
        b.paint(
          'flap',
          'z',
          [
            [s * x, 0.7],
            [s * (x + 0.14), 0.7],
            [s * (x + 0.07), 1.03],
          ],
          dark,
          1,
        )
      }
    for (let i = 0; i < 4; i++)
      flank(
        b,
        [
          [2.03 + i * 0.16, 0.6],
          [2.19 + i * 0.16, 0.6],
          [2.13 + i * 0.16, 0.86],
        ],
        i % 2 ? flesh : lime,
        ['plate'],
      )
    number(b, this, flesh, dark)
  },
}

// Vermilion and gold, with two arcs borrowed from a rain tree seed pod.
// The number reads the same on the rear flap and both sides of the engine fin.
const red = 0xed2337,
  gold = 0xffb730,
  plum = 0x771435
const ember: Livery = {
  name: 'Ember Express',
  number: '25',
  base: red,
  accent: gold,
  trim: plum,
  edge: red,
  wheel: gold,
  spoke: red,
  front: [plum, red, gold, red],
  blade: red,
  plate: red,
  main: plum,
  flap: red,
  beam: gold,
  halo: gold,
  suit: plum,
  camera: gold,
  helmet: [gold, red, white],
  paint(b, far) {
    if (far) {
      flank(
        b,
        [
          [0.2, 0.36],
          [0.2, 0.22],
          [2, 0.88],
          [2, 1.05],
        ],
        gold,
        ['cover', 'pod'],
      )
      b.paint('flap', 'z', rect(-0.28, 0.68, 0.28, 1.11), gold, 1)
      return
    }
    const arch = [
      [-2.4, 0.14],
      [-0.85, 0.28],
      [0.1, 0.4],
      [0.6, 0.58],
      [1.4, 0.85],
      [2.1, 1.08],
      [2.1, 0.64],
      [1.6, 0.5],
      [0.9, 0.31],
      [0.2, 0.25],
      [-1, 0.18],
    ]
    flank(b, arch, plum)
    flank(
      b,
      arch.slice(0, 6).concat([
        [2.1, 1.01],
        [1.4, 0.78],
        [0.6, 0.51],
        [0.1, 0.34],
        [-0.85, 0.22],
      ]),
      gold,
    )
    deck(
      b,
      'nose',
      [
        [0.015, -2.33],
        [0.05, -2.33],
        [0.181, -0.62],
        [0.075, -0.48],
      ],
      gold,
    )
    for (const j of [-1, 1])
      b.paint(
        'flap',
        'z',
        [
          [0.32 * j, 0.68],
          [0.46 * j, 0.68],
          [0.67 * j, 1.12],
          [0.53 * j, 1.12],
        ],
        gold,
        1,
      )
    number(b, this, plum, white)
  },
}

export const liveries = [kueh, kopitiam, kingfisher, husk, ember]
