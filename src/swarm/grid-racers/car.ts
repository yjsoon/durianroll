import * as T from 'three'
import { liveries, tail, type Livery } from './livery'
import { Shell, type V } from './shape'

const carbon = 0x2c3546,
  weave = 0x3d495f,
  rubber = 0x2b3243,
  tread = 0x465069,
  hollow = 0x10141f,
  titanium = 0x98a6bb
const front = { z: -1.5, r: 0.355, w: 0.31 },
  rear = { z: 1.96, r: 0.37, w: 0.39 }

// z, centre x, centre y, half width, half height above and below the centre.
type Section = [number, number, number, number, number, number]
// A rounded box section. `tuck` narrows the lower half into an undercut.
function ring([z, x, y, w, up, down]: Section, sides: number, tuck = 0, square = 2.8): V[] {
  return Array.from({ length: sides }, (_, i) => {
    const a = ((i + 0.5) / sides) * Math.PI * 2,
      c = Math.cos(a),
      s = Math.sin(a)
    const px = Math.sign(c) * Math.abs(c) ** (2 / square),
      py = Math.sign(s) * Math.abs(s) ** (2 / square)
    return [x + px * w * (py < 0 ? 1 + tuck * py : 1), y + py * (py > 0 ? up : down), z]
  })
}

// x, leading edge z, height, chord, nose-down pitch
type Span = [number, number, number, number, number]
function wing(b: Shell, part: string, color: number, spans: Span[], thick: number, far: boolean) {
  const foil = far
    ? [
        [0, 0],
        [0.45, 1],
        [1, 0.1],
        [0.45, -0.3],
      ]
    : [
        [0, 0],
        [0.12, 0.75],
        [0.42, 1],
        [1, 0.16],
        [1, -0.05],
        [0.4, -0.35],
      ]
  b.loft(
    part,
    color,
    spans.map(([x, z, y, chord, pitch]) =>
      foil.map(([a, h]): V => {
        const dz = a * chord,
          // Wings carry their camber underneath, so the belly faces the road.
          dy = -h * thick
        return [
          x,
          y + dz * Math.sin(pitch) + dy * Math.cos(pitch),
          z + dz * Math.cos(pitch) - dy * Math.sin(pitch),
        ]
      }),
    ),
  )
}
const both = (half: Span[]): Span[] => [
  ...half
    .filter(([x]) => x)
    .reverse()
    .map(([x, ...rest]): Span => [-x, ...rest]),
  ...half,
]

function wheel(b: Shell, look: Livery, side: number, at: typeof front, far: boolean) {
  const { z, r, w } = at,
    n = far ? 8 : 18
  const outer = 0.95 * side,
    inner = outer - w * side
  const circle = (radius: number, x: number, count = n): V[] =>
    Array.from({ length: count }, (_, i) => {
      // A corner touches the road at either count.
      const a = ((i + (far ? 0 : 0.5)) / count) * Math.PI * 2
      return [x, at.r + Math.sin(a) * radius, z + Math.cos(a) * radius]
    })
  const x = (t: number) => inner + (outer - inner) * t
  // Slightly bulged shoulders, then a dished cover inside the outer sidewall.
  const profile: [number, number][] = far
    ? [
        [r * 0.9, 0],
        [r, 0.12],
        [r, 0.88],
        [r * 0.9, 0.97],
      ]
    : [
        [r * 0.62, 0.04],
        [r * 0.9, 0],
        [r, 0.14],
        [r, 0.86],
        [r * 0.9, 1],
        [r * 0.68, 0.93],
      ]
  const from = b.tris.length
  b.loft(
    'tyre',
    rubber,
    profile.map(([radius, t]) => circle(radius, x(t))),
    0.8,
  )
  for (const t of b.tris.slice(from)) {
    const mid = (k: number) => (t.p[0][k] + t.p[1][k] + t.p[2][k]) / 3
    const across = (mid(0) - inner) / (outer - inner)
    if (across > 0.2 && across < 0.8) t.c = tread
  }
  if (far) {
    b.loft('rim', look.wheel, [circle(r * 0.66, x(0.9), 6), circle(r * 0.6, x(1), 6)])
    return
  }
  const disc = b.tris.length
  b.loft('rim', look.wheel, [
    circle(r * 0.7, x(0.95)),
    circle(r * 0.56, x(0.985)),
    circle(r * 0.2, x(0.94)),
    circle(r * 0.13, x(0.995)),
  ])
  for (const t of b.tris.slice(disc)) {
    const y = (t.p[0][1] + t.p[1][1] + t.p[2][1]) / 3 - at.r,
      dz = (t.p[0][2] + t.p[1][2] + t.p[2][2]) / 3 - z
    const far = Math.max(...t.p.map((p) => Math.hypot(p[1] - at.r, p[2] - z)))
    const near = Math.min(...t.p.map((p) => Math.hypot(p[1] - at.r, p[2] - z)))
    if (far < r * 0.21) t.c = look.accent
    else if (near < r * 0.3 && far > r * 0.5) {
      const sector = Math.floor(((Math.atan2(y, dz) / Math.PI / 2 + 1) * n) % n)
      if (sector % 3) t.c = look.spoke
    }
  }
  // Brake drum behind the wheel fills the gap seen from behind.
  b.loft('drum', carbon, [circle(r * 0.6, x(-0.06), 12), circle(r * 0.6, x(0.1), 12)])
}

function suspension(b: Shell, side: number) {
  const s = side,
    arm = (a: V, c: V, w = 0.05, h = 0.022) => b.bar('arm', weave, a, c, w, h)
  const fx = 0.66 * s,
    rx = 0.585 * s
  arm([0.16 * s, 0.58, -1.78], [fx, 0.5, -1.53])
  arm([0.2 * s, 0.6, -1.12], [fx, 0.5, -1.47])
  arm([0.15 * s, 0.4, -1.74], [fx, 0.24, -1.53])
  arm([0.2 * s, 0.38, -1.1], [fx, 0.24, -1.47])
  arm([0.18 * s, 0.61, -1.42], [fx, 0.27, -1.5], 0.035, 0.035)
  arm([0.13 * s, 0.47, 1.55], [rx, 0.53, 1.92])
  arm([0.09 * s, 0.47, 2.18], [rx, 0.53, 2])
  arm([0.13 * s, 0.26, 1.6], [rx, 0.23, 1.92])
  arm([0.09 * s, 0.26, 2.2], [rx, 0.23, 2])
  b.bar('arm', titanium, [0.06 * s, 0.38, 1.97], [rx, 0.37, 1.97], 0.055, 0.055)
}

export function car(id: number, far: boolean) {
  const look = liveries[id],
    b = new Shell()
  const sides = far ? 6 : 14
  const pick = <V>(list: V[], keep: number[]) => (far ? keep.map((i) => list[i]) : list)
  const { base, trim } = look

  // Floor and plank, waisted ahead of the rear tyres.
  const half = pick(
    [
      [0.24, -0.86],
      [0.52, -0.74],
      [0.74, -0.42],
      [0.8, 0.05],
      [0.8, 1.12],
      [0.72, 1.34],
      [0.52, 1.5],
      [0.5, 2.2],
    ],
    [0, 2, 4, 6, 7],
  )
  b.plate('floor', carbon, 'y', [...half, ...half.map(([x, z]) => [-x, z]).reverse()], 0.095, 0.045)
  // Diffuser: a ramp that opens towards the rear, with dark tunnels.
  const ramp = (z: number, w: number, low: number, high: number): V[] => [
    [-w, low, z],
    [w, low, z],
    [w, high, z],
    [-w, high, z],
  ]
  b.loft('diffuser', carbon, [ramp(1.86, 0.5, 0.08, 0.15), ramp(2.44, 0.54, 0.26, 0.345)])
  for (const s of [-1, 1]) {
    b.plate(
      'strake',
      look.edge,
      'x',
      [
        [1.9, 0.05],
        [2.46, 0.09],
        [2.46, 0.35],
        [1.9, 0.16],
      ],
      0.545 * s,
      0.022,
    )
    if (!far)
      for (const x of [0.18, 0.36])
        b.plate(
          'strake',
          weave,
          'x',
          [
            [1.95, 0.06],
            [2.42, 0.11],
            [2.42, 0.26],
            [1.95, 0.1],
          ],
          x * s,
          0.016,
        )
  }

  // Nose and survival cell in one skin.
  const cell: Section[] = [
    [-2.6, 0, 0.235, 0.075, 0.035, 0.035],
    [-2.52, 0, 0.255, 0.105, 0.055, 0.055],
    [-2.2, 0, 0.34, 0.135, 0.085, 0.085],
    [-1.8, 0, 0.43, 0.165, 0.12, 0.115],
    [-1.4, 0, 0.485, 0.205, 0.15, 0.14],
    [-0.95, 0, 0.49, 0.26, 0.19, 0.2],
    [-0.6, 0, 0.47, 0.32, 0.235, 0.24],
    [0.1, 0, 0.44, 0.36, 0.26, 0.28],
    [0.7, 0, 0.42, 0.36, 0.26, 0.28],
  ]
  b.loft(
    'nose',
    base,
    pick(cell, [0, 1, 3, 5, 6, 8]).map((s) => ring(s, sides, 0.2)),
  )

  // Airbox and engine cover, tapering to the exhaust.
  const cover: Section[] = [
    [0.4, 0, 0.84, 0.125, 0.145, 0.12],
    [0.47, 0, 0.83, 0.15, 0.17, 0.2],
    [0.75, 0, 0.72, 0.21, 0.27, 0.3],
    [1.1, 0, 0.62, 0.24, 0.33, 0.32],
    [1.5, 0, 0.52, 0.2, 0.33, 0.28],
    [1.9, 0, 0.45, 0.135, 0.25, 0.22],
    [2.3, 0, 0.42, 0.075, 0.12, 0.12],
  ]
  b.loft(
    'cover',
    base,
    pick(cover, [0, 2, 4, 6]).map((s) => ring(s, sides, 0, 2.3)),
  )
  b.paint(
    'cover',
    'z',
    [
      [-0.11, 0.73],
      [0.11, 0.73],
      [0.11, 0.965],
      [-0.11, 0.965],
    ],
    hollow,
    -1,
  )
  b.plate(
    'fin',
    base,
    'x',
    [
      [0.8, 0.9],
      [1.02, 1.01],
      [2.08, 0.97],
      [2.2, 0.62],
      [2.1, 0.5],
      [1.3, 0.76],
    ],
    0,
    0.026,
  )

  for (const s of [-1, 1]) {
    // Sidepod: high mouth, undercut flank and a deck that ramps to the floor.
    const pod: Section[] = [
      [-0.3, 0.5 * s, 0.53, 0.235, 0.1, 0.13],
      [-0.2, 0.5 * s, 0.52, 0.255, 0.125, 0.19],
      [0.2, 0.49 * s, 0.49, 0.28, 0.16, 0.27],
      [0.7, 0.46 * s, 0.45, 0.28, 0.17, 0.29],
      [1.15, 0.39 * s, 0.38, 0.25, 0.15, 0.25],
      [1.55, 0.27 * s, 0.31, 0.19, 0.1, 0.18],
      [1.9, 0.17 * s, 0.25, 0.12, 0.05, 0.12],
    ]
    b.loft(
      'pod',
      base,
      pick(pod, [1, 3, 5, 6]).map((q) => ring(q, far ? 6 : 12, 0.34)),
    )
    if (!far) {
      b.box('mouth', hollow, 0.5 * s, 0.545, -0.302, 0.37, 0.12, 0.012)
      // Cooling gills on the shoulder.
      for (let i = 0; i < 3; i++)
        b.bar(
          'gill',
          hollow,
          [0.33 * s, 0.63 - i * 0.02, 0.62 + i * 0.12],
          [0.53 * s, 0.625 - i * 0.02, 0.68 + i * 0.12],
          0.035,
          0.022,
        )
      b.plate(
        'edge',
        look.edge,
        'y',
        [
          [0.79 * s, 0.0],
          [0.835 * s, 0.05],
          [0.835 * s, 1.1],
          [0.79 * s, 1.14],
        ],
        0.115,
        0.05,
      )
      for (let i = 0; i < 3; i++)
        b.plate(
          'strake',
          weave,
          'x',
          [
            [-0.8 + i * 0.07, 0.07],
            [-0.42 + i * 0.07, 0.07],
            [-0.36 + i * 0.07, 0.3],
            [-0.66 + i * 0.07, 0.27],
          ],
          (0.38 + i * 0.1) * s,
          0.014,
        )
      suspension(b, s)
      // Mirrors on two thin stalks.
      b.loft('mirror', trim, [
        ring([-0.45, 0.6 * s, 0.77, 0.06, 0.03, 0.03], 8),
        ring([-0.4, 0.6 * s, 0.77, 0.105, 0.047, 0.047], 8),
        ring([-0.33, 0.6 * s, 0.77, 0.11, 0.05, 0.05], 8),
      ])
      b.box('mouth', 0x9fc4e8, 0.6 * s, 0.77, -0.328, 0.175, 0.07, 0.008)
      b.bar('arm', carbon, [0.3 * s, 0.66, -0.42], [0.53 * s, 0.76, -0.39], 0.045, 0.016)
      b.bar('arm', carbon, [0.6 * s, 0.6, -0.2], [0.62 * s, 0.73, -0.37], 0.045, 0.016)
    }
    wheel(b, look, s, front, far)
    wheel(b, look, s, rear, far)

    // Front wing endplate, rolled out over the tyre.
    b.plate(
      'blade',
      look.blade,
      'x',
      [
        [-2.5, 0.055],
        [-1.93, 0.055],
        [-1.9, 0.26],
        [-2.02, 0.345],
        [-2.3, 0.27],
      ],
      0.925 * s,
      0.022,
    )
    // Rear wing endplate with a cut-away trailing edge.
    b.plate(
      'plate',
      look.plate,
      'x',
      [
        [2.06, 0.5],
        [2.52, 0.42],
        [2.6, 0.6],
        [2.67, 0.8],
        [2.67, 0.99],
        [2.6, 1.045],
        [2.2, 1.045],
        [2.1, 0.96],
      ],
      0.6 * s,
      0.026,
    )
  }

  // Front wing: four curved planes, the nose sitting on the first.
  const planes = far ? [0, 2] : [0, 1, 2, 3]
  for (const i of planes)
    wing(
      b,
      'front' + i,
      look.front[i],
      both([
        ...(i < 2
          ? [[0, -2.672 + i * 0.13, 0.145 + i * 0.045, far ? 0.24 : 0.17, 0.1 + i * 0.12] as Span]
          : []),
        [i < 2 ? 0.22 : 0.14, -2.655 + i * 0.125, 0.145 + i * 0.05, far ? 0.26 : 0.165, 0.12 + i * 0.13],
        [0.55, -2.58 + i * 0.13, 0.115 + i * 0.05, far ? 0.25 : 0.165, 0.14 + i * 0.12],
        [0.92, -2.46 + i * 0.13, 0.095 + i * 0.047, far ? 0.24 : 0.155, 0.12 + i * 0.1],
      ]),
      0.022,
      far,
    )
  // Rear wing: a dished main plane, tall flap and low beam wing.
  wing(
    b,
    'main',
    look.main,
    both([
      [0, 2.14, 0.775, 0.34, 0.1],
      [0.36, 2.15, 0.795, 0.33, 0.1],
      [0.6, 2.17, 0.835, 0.31, 0.1],
    ]),
    0.034,
    far,
  )
  wing(
    b,
    'flap',
    look.flap,
    both([
      [0, 2.475, 0.8, 0.3, 0.95],
      [0.6, 2.475, 0.825, 0.28, 0.9],
    ]),
    0.022,
    far,
  )
  wing(
    b,
    'beam',
    look.beam,
    both([
      [0, 2.27, 0.44, 0.2, 0.42],
      [0.6, 2.27, 0.5, 0.2, 0.42],
    ]),
    0.022,
    far,
  )
  if (!far) {
    // Gurney lip, the brightest line on the car from behind.
    b.box('lip', look.edge, 0, 1.045, 2.65, 1.18, 0.03, 0.018)
    for (const x of [-0.09, 0.09])
      b.tube(
        'arm',
        carbon,
        [
          [x, 0.44, 2.12],
          [x, 0.72, 2.03],
          [x, 0.9, 2.1],
          [x, 0.8, 2.24],
        ],
        0.017,
        5,
        7,
      )
  }

  // Gearbox tail, exhaust and the housing for the rain light.
  b.loft('arm', carbon, [
    ring([2.0, 0, 0.32, 0.1, 0.09, 0.12], far ? 6 : 10),
    ring([2.56, 0, 0.36, 0.066, 0.085, 0.085], far ? 6 : 10),
  ])
  if (!far) {
    b.tube(
      'pipe',
      titanium,
      [
        [0, 0.47, 2.2],
        [0, 0.505, 2.32],
        [0, 0.52, 2.46],
      ],
      0.052,
      10,
      2,
    )
    b.paint(
      'pipe',
      'z',
      Array.from({ length: 10 }, (_, i) => [
        0.036 * Math.cos(i * 0.628),
        0.519 + 0.036 * Math.sin(i * 0.628),
      ]),
      hollow,
      1,
    )
  }

  // Cockpit: a dark well inside a padded collar, then driver and halo.
  b.paint(
    'nose',
    'y',
    [
      [-0.17, -0.62],
      [0.17, -0.62],
      [0.25, -0.36],
      [0.25, 0.4],
      [-0.25, 0.4],
      [-0.25, -0.36],
    ],
    hollow,
    1,
  )
  if (!far) {
    for (const s of [-1, 1])
      b.loft('collar', weave, [
        ring([-0.42, 0.265 * s, 0.7, 0.03, 0.025, 0.04], 8),
        ring([-0.1, 0.285 * s, 0.735, 0.05, 0.045, 0.07], 8),
        ring([0.36, 0.25 * s, 0.76, 0.075, 0.055, 0.11], 8),
        ring([0.7, 0.13 * s, 0.72, 0.05, 0.03, 0.08], 8),
      ])
    b.loft('suit', look.suit, [
      ring([-0.12, 0, 0.67, 0.16, 0.04, 0.05], 10),
      ring([0.06, 0, 0.69, 0.23, 0.065, 0.06], 10),
      ring([0.3, 0, 0.69, 0.2, 0.06, 0.06], 10),
    ])
    b.box('arm', carbon, 0, 0.73, -0.39, 0.25, 0.1, 0.03)
    b.box('lens', look.camera, 0, 1.035, 0.55, 0.2, 0.04, 0.09)
    b.box('arm', carbon, 0, 1.0, 0.55, 0.05, 0.06, 0.07)
  }
  const [hy, hr] = [0.83, 0.158],
    lat = far ? 4 : 8
  b.loft(
    'helmet',
    look.helmet[0],
    Array.from({ length: lat }, (_, i) => {
      const a = (0.02 + (0.96 * i) / (lat - 1)) * Math.PI,
        r = Math.sin(a) * hr
      return Array.from({ length: far ? 6 : 12 }, (_, j): V => {
        const t = (j / (far ? 6 : 12)) * Math.PI * 2
        return [Math.sin(t) * r * 0.92, hy + Math.cos(a) * hr, 0.08 + Math.cos(t) * r * 1.1]
      })
    }),
    0.3,
  )
  if (!far) {
    b.paint(
      'helmet',
      'y',
      [
        [-0.045, -0.2],
        [0.045, -0.2],
        [0.045, 0.3],
        [-0.045, 0.3],
      ],
      look.helmet[1],
      1,
    )
    b.paint(
      'helmet',
      'z',
      [
        [-0.2, 0.775],
        [0.2, 0.775],
        [0.2, 0.83],
        [-0.2, 0.83],
      ],
      look.helmet[2],
      1,
    )
    b.paint(
      'helmet',
      'x',
      [
        [-0.12, 0.8],
        [0.05, 0.8],
        [0.03, 0.885],
        [-0.12, 0.885],
      ],
      0x182b52,
    )
  } else
    b.paint(
      'helmet',
      'y',
      [
        [-0.05, -0.2],
        [0.05, -0.2],
        [0.05, 0.3],
        [-0.05, 0.3],
      ],
      look.helmet[1],
      1,
    )
  const hoop: V[] = [
    [-0.13, 0.72, 0.68],
    [-0.27, 0.79, 0.42],
    [-0.3, 0.9, 0.2],
    [-0.24, 0.985, -0.14],
    [0, 1.0, -0.42],
    [0.24, 0.985, -0.14],
    [0.3, 0.9, 0.2],
    [0.27, 0.79, 0.42],
    [0.13, 0.72, 0.68],
  ]
  b.tube('halo', look.halo, hoop, 0.034, far ? 3 : 6, far ? 8 : 18)
  if (far) b.bar('halo', look.halo, [0, 1, -0.41], [0, 0.68, -0.72], 0.04, 0.05)
  else
    b.loft('halo', look.halo, [
      ring([-0.8, 0, 0.665, 0.028, 0.035, 0.035], 8),
      ring([-0.56, 0, 0.87, 0.02, 0.05, 0.05], 8),
      ring([-0.4, 0, 1.0, 0.026, 0.034, 0.034], 8),
    ])

  look.paint(b, far)
  // From behind the flap overhangs into shade, and it carries the number.
  b.floodlight('flap')
  if (far) {
    b.box('lamp', tail, 0, 0.37, 2.57, 0.13, 0.16, 0.03)
    for (const s of [-1, 1]) b.box('lamp', tail, 0.6 * s, 0.86, 2.665, 0.035, 0.2, 0.018)
    b.floodlight('lamp', 1.7)
  }
  return b.geometry()
}

// One transparent, unlit draw per car: solid lamps and their fading haloes.
export function lamps() {
  const p: number[] = [],
    c: number[] = [],
    index: number[] = []
  const core = new T.Color(0xff3a30),
    hot = new T.Color(0xffd2bd),
    haze = new T.Color(0xff1c26)
  const quad = (x: number, y: number, z: number, w: number, h: number, color: T.Color) => {
    const i = p.length / 3
    for (const [a, b] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ]) {
      p.push(x + (a * w) / 2, y + (b * h) / 2, z)
      c.push(color.r, color.g, color.b, 1)
    }
    index.push(i, i + 1, i + 2, i, i + 2, i + 3)
  }
  // Rounded rings. The inner vertex leads each triangle because
  // LiteRenderer takes a whole triangle's opacity from its first vertex.
  const glow = (x: number, y: number, z: number, w: number, h: number, spread: number, power: number) => {
    const n = 16,
      fade = [1, 0.5, 0.18, 0],
      start = p.length / 3
    fade.forEach((f, k) => {
      const grow = (spread * k) / (fade.length - 1)
      for (let i = 0; i < n; i++) {
        const a = ((i + 0.5) / n) * Math.PI * 2,
          u = Math.cos(a),
          v = Math.sin(a)
        p.push(x + (Math.sign(u) * w) / 2 + u * grow, y + (Math.sign(v) * h) / 2 + v * grow, z)
        c.push(haze.r, haze.g, haze.b, f * power)
      }
    })
    for (let k = 0; k + 1 < fade.length; k++)
      for (let i = 0; i < n; i++) {
        const a = start + k * n + i,
          b = start + k * n + ((i + 1) % n)
        index.push(a, a + n, b + n, a, b + n, b)
      }
  }
  glow(0, 0.37, 2.598, 0.1, 0.13, 0.3, 0.5)
  for (const s of [-1, 1]) glow(0.6 * s, 0.86, 2.672, 0.02, 0.16, 0.115, 0.55)
  // Louvred rain light with a hot centre, then a strip down each endplate.
  for (let i = 0; i < 4; i++) {
    quad(0, 0.313 + i * 0.038, 2.6, 0.125, 0.029, core)
    quad(0, 0.313 + i * 0.038, 2.603, 0.08, 0.014, hot)
  }
  for (const s of [-1, 1]) {
    quad(0.6 * s, 0.875, 2.6735, 0.03, 0.2, core)
    quad(0.6 * s, 0.875, 2.6745, 0.012, 0.17, hot)
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(c, 4))
  g.setIndex(index)
  g.computeBoundingSphere()
  return g
}
