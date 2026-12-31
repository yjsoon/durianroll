import type { BufferGeometry } from 'three'
import { type Art, white } from '../../art'

// Fan four overlapping primaries out of a shared shoulder. Paint the
// white bar on the feather bases so the tips still read against the sky.
export function flightFeathers(a: Art, feather: BufferGeometry, side: number, y: number, spread: number) {
  const dark = 0x292735
  a.add(feather, 0x393745, -0.012, y, side * 0.208, 0.33, 0.123, 0.308)
  for (let j = 0; j < 4; ++j) {
    const yaw = -0.13 - 0.18 * j
    const length = (0.38 + 0.12 * spread) * (1 - 0.038 * j)
    const x = 0.055 - 0.048 * j
    const dx = Math.sin(yaw), dz = side * Math.cos(yaw)
    const base = side * 0.23
    a.add(feather, dark, x + dx * length / 2, y, base + dz * length / 2, 0.138, 0.064, length, side * yaw)
    a.add(feather, white, x + dx * 0.144, y, base + dz * 0.144, 0.124, 0.079, 0.142, side * yaw)
  }
}
