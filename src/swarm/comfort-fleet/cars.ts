// Four original bodies in metres. +X is the nose. All fit the same 4.5 m
// contact box as the earlier cab, so lanes, camera and pickups don't change.
export type Pt = [number, number]
export type Cab = {
  // Upper edge of the lower body, tail to nose, then the cabin over it.
  // The first and last cabin sections are the tailgate glass and windscreen.
  deck: Pt[]
  roof: Pt[]
  // The roof points that still read from 45 m away.
  far: number[]
  windows: Pt[][]
  seams: number[]
  // Rear edge, front edge and height of the roof display.
  sign: [rear: number, front: number, height: number]
  plate: string
}
export const length = 4.5,
  halfWidth = 0.9,
  radius = 0.33,
  axles = [-1.38, 1.37]
export const cabs: Cab[] = [
  {
    // Hybrid liftback. One long falling arc and a cut-off tail.
    deck: [[-2.25, 1.01], [-1.7, 1], [1.2, 0.93], [2.25, 0.77]],
    roof: [[-2.14, 1], [-1.34, 1.27], [-0.55, 1.41], [0.22, 1.42], [0.5, 1.37], [1.33, 0.9]],
    far: [0, 1, 2, 3, 5],
    windows: [
      [[0.24, 0.99], [0.98, 0.99], [0.42, 1.31], [0.24, 1.34]],
      [[-0.75, 1.01], [0.15, 0.99], [0.15, 1.34], [-0.5, 1.33]],
      [[-1.37, 1.03], [-0.85, 1.02], [-0.61, 1.31], [-0.95, 1.24]],
    ],
    seams: [-0.83, 0.2, 1.02],
    sign: [-0.36, -0.12, 0.2],
    plate: 'SHD8828K',
  },
  {
    // Three-box saloon. Upright glass over a separate boot.
    deck: [[-2.25, 0.93], [-1.5, 0.98], [1, 0.93], [2.25, 0.79]],
    roof: [[-1.66, 0.94], [-1.02, 1.36], [-0.72, 1.41], [0.1, 1.41], [0.36, 1.37], [1.13, 0.9]],
    far: [0, 2, 3, 5],
    windows: [
      [[0.14, 0.99], [0.8, 0.99], [0.29, 1.31], [0.14, 1.33]],
      [[-0.79, 1.01], [0.05, 0.99], [0.05, 1.33], [-0.79, 1.33]],
      [[-1.32, 1.02], [-0.87, 1.01], [-0.87, 1.31], [-0.98, 1.29]],
    ],
    seams: [-0.9, 0.09, 0.95],
    sign: [-0.42, -0.16, 0.21],
    plate: 'SHA3206U',
  },
  {
    // Estate. The roof runs level to a steep tailgate, with luggage rails.
    deck: [[-2.25, 0.97], [-1.8, 0.97], [1.05, 0.93], [2.25, 0.78]],
    roof: [[-2.18, 0.95], [-1.97, 1.36], [-1.8, 1.41], [0.12, 1.42], [0.4, 1.37], [1.18, 0.9]],
    far: [0, 2, 3, 5],
    windows: [
      [[0.16, 0.99], [0.85, 0.99], [0.33, 1.31], [0.16, 1.34]],
      [[-0.8, 1], [0.07, 0.99], [0.07, 1.34], [-0.8, 1.34]],
      [[-1.92, 1.03], [-0.89, 1], [-0.89, 1.34], [-1.79, 1.32]],
    ],
    seams: [-0.9, 0.11, 0.98],
    sign: [-0.42, -0.16, 0.2],
    plate: 'SHC5174L',
  },
  {
    // Electric people mover. Stub bonnet, tall doors and a flat roof.
    deck: [[-2.25, 1], [-1.8, 1], [1.4, 0.98], [2.25, 0.86]],
    roof: [[-2.19, 0.97], [-2.05, 1.44], [-1.86, 1.5], [0.36, 1.5], [0.66, 1.44], [1.6, 0.93]],
    far: [0, 2, 3, 5],
    windows: [
      [[0.27, 1.03], [1.22, 1.03], [0.6, 1.38], [0.27, 1.42]],
      [[-0.85, 1.04], [0.18, 1.03], [0.18, 1.42], [-0.85, 1.42]],
      [[-1.96, 1.07], [-0.95, 1.04], [-0.95, 1.42], [-1.86, 1.4]],
    ],
    seams: [-0.95, 0.22, 1.12],
    sign: [-0.5, -0.24, 0.14],
    plate: 'SHF6093T',
  },
]
