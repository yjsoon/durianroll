import * as T from 'three'
import { mat } from '../../art'
import { mulberry } from '../../geo'
import { block, designs, dyes, farFlag, feather, flag, glows, lightStick, taken } from './fans'
import { banks, floor, pitch, portal, rows, seat, seats, tread } from './plan'
import { halo, lights, structure } from './stand'

// x, y, z at rest, then beat in radians and size.
type Spot = [number, number, number, number, number]
type Kind = 'crowd' | 'flag' | 'feather' | 'stick'
const variants = 4
const crowd: Spot[][] = Array.from({ length: variants }, () => [])
const flags: Spot[][] = Array.from({ length: designs }, () => [])
const feathers: Spot[] = [],
  sticks: Spot[] = []
const empties = new Set<string>()
{
  const rand = mulberry(1909)
  for (let row = 0; row < rows; row += 2)
    for (let b = 0; b < banks; b++)
      for (let side = 0; side < 2; side++) {
        if (portal(b, side, row)) continue
        for (const parity of [0, 1]) {
          const variant = parity + 2 * Math.floor(rand() * 2)
          crowd[variant].push([row * tread + 0.6, floor(row), seat(b, side * 5 + 2), rand() * Math.PI * 2, 1])
          for (let r = 0; r < 2; r++)
            for (let c = 0; c < 5; c++)
              if ((c + r + variant) % 2 === 0 && !taken(variant, c, r)) empties.add(`${b},${side * 5 + c},${row + r}`)
        }
      }
  // Spread the flags evenly. A few large ones break up the rows.
  for (let i = 0; i < 48; i++) {
    const row = [0, 5, 9, 2, 7, 11, 4, 1, 10, 6, 3, 8][i % 12],
      z = -26.6 + (i * 53.2) / 47,
      big = i % 8 === 3
    flags[i % designs].push([
      row * tread + 0.52, floor(row) + 1.4, z, rand() * Math.PI * 2, big ? 1.75 : 0.85 + rand() * 0.3,
    ])
  }
  for (let i = 0; i < 12; i++) feathers.push([12.45, floor(rows - 1) + 0.4, -27.6 + i * 5, i * 0.9, 1])
  for (let i = 0; i < 64; i++) {
    const b = i % banks,
      row = (i * 7) % rows,
      c = Math.floor(rand() * seats)
    if (portal(b, c < 5 ? 0 : 1, row - (row % 2))) continue
    sticks.push([row * tread + 0.38, floor(row) + 1.62, seat(b, c) + pitch * 0.42, rand() * Math.PI * 2, 1])
  }
}

const glow = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide })
const haze = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide, transparent: true, depthWrite: false })

// One immutable set of buffers per detail level serves every stand in the race.
function build(far: boolean) {
  const flagged = far ? [farFlag()] : flags.map((_, i) => flag(i))
  return {
    still: [
      { name: 'stand', geometry: structure(far, (b, c, r) => empties.has(`${b},${c},${r}`)), material: mat },
      { name: 'lights', geometry: lights(far), material: glow },
      ...(far ? [] : [{ name: 'halo', geometry: halo(), material: haze }]),
    ],
    live: [
      ...crowd.map((spots, i) => ({ kind: 'crowd' as Kind, spots, geometry: block(i, far), material: mat, tints: undefined as T.Color[] | undefined })),
      ...(far ? [flags.flat()] : flags).map((spots, i) => ({
        kind: 'flag' as Kind, spots, geometry: flagged[i], material: mat, tints: far ? dyes : undefined,
      })),
      { kind: 'feather' as Kind, spots: feathers, geometry: feather(far), material: mat, tints: undefined },
      ...(far ? [] : [{ kind: 'stick' as Kind, spots: sticks, geometry: lightStick(), material: glow, tints: glows }]),
    ],
  }
}
const kits: ReturnType<typeof build>[] = []
const poses = new WeakMap<T.BufferGeometry, { kind: Kind; spots: Spot[] }>()

/** 60 m along Z, 14 m along +X, facing the road on −X. Origin at the middle of the front edge. */
export function grandstand(far = false): T.Group {
  const root = new T.Group()
  root.name = far ? 'grandstand-far' : 'grandstand'
  const kit = (kits[+far] ??= build(far))
  for (const { name, geometry, material } of kit.still) {
    const mesh = new T.Mesh(geometry, material)
    mesh.name = name
    mesh.receiveShadow = material === mat
    root.add(mesh)
  }
  for (const { kind, spots, geometry, material, tints } of kit.live) {
    poses.set(geometry, { kind, spots })
    const mesh = new T.InstancedMesh(geometry, material, spots.length)
    mesh.name = kind
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    // Covers every hop and swing, so culling never needs a fresh bound.
    mesh.boundingSphere = new T.Sphere(new T.Vector3(7, 6, 0), 32)
    if (tints) spots.forEach((_, i) => mesh.setColorAt(i, tints[i % tints.length]))
    root.add(mesh)
  }
  cheer(root, 0, true)
  return root
}

function pose(kind: Kind, [x, y, z, beat, size]: Spot, out: T.TypedArray, k: number, time: number, steady: boolean) {
  // Once every eleven seconds a stand-up wave runs along the seats.
  const t = steady ? 0 : time
  const swell = steady ? 0 : Math.exp(-((((((t * 9 - z) % 99) + 99) % 99) - 49.5) ** 2) / 22)
  let depth = size,
    lean = 0,
    angle = 0,
    lift = 0
  if (kind === 'crowd') {
    if (!steady) lift = 0.13 * Math.abs(Math.sin(t * 3.1 + beat)) + 0.3 * swell
  } else if (kind === 'feather') {
    angle = steady ? 0 : 0.035 * Math.sin(t * 1.3 + beat)
    lean = steady ? 0.1 : 0.16 * Math.sin(t * 2.1 + beat)
  } else {
    const swing = kind === 'stick' ? 0.42 : 0.3
    angle = steady ? 0.3 * Math.sin(beat) : swing * Math.sin(t * (kind === 'stick' ? 3.1 : 2.3) + beat)
    if (!steady) lift = 0.2 * swell
    if (kind === 'flag') {
      const ripple = steady ? beat : t * 5.2 + beat * 2
      depth = size * (0.75 + 0.5 * Math.cos(ripple))
      lean = 0.17 * Math.sin(ripple)
    }
  }
  const c = Math.cos(angle) * size,
    s = Math.sin(angle) * size
  out[k] = depth
  out[k + 1] = out[k + 2] = out[k + 3] = out[k + 4] = out[k + 7] = out[k + 11] = 0
  out[k + 5] = c
  out[k + 6] = s
  out[k + 8] = lean * size
  out[k + 9] = -s
  out[k + 10] = c
  out[k + 12] = x
  out[k + 13] = y + lift
  out[k + 14] = z
  out[k + 15] = 1
}

/** Pose every stand under `root` at `time` seconds. `steady` holds one still pose. */
export function cheer(root: T.Object3D, time: number, steady: boolean): void {
  root.traverse((o) => {
    if (!(o instanceof T.InstancedMesh)) return
    const plan = poses.get(o.geometry)
    if (!plan || (steady && o.userData.still)) return
    o.userData.still = steady
    const { array } = o.instanceMatrix
    plan.spots.forEach((spot, i) => pose(plan.kind, spot, array, i * 16, time, steady))
    o.instanceMatrix.needsUpdate = true
  })
}
