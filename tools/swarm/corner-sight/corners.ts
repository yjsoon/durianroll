// Back lanes found by scanning building outlines for two arms under 3.5 m
// wide that meet at 60° to 120°. Game metres east and south of
// 103.856° E, 1.285° N; bearings from +x towards +z. Names come from the
// game's own place labels at that point (see evidence.ts).
import type { Corner } from './drive'

export const corners: Corner[] = [
  { name: 'eng-watt', x: -2615.85, z: 199.56, a: 0.524, b: 2.618, d: 0.6 },
  { name: 'chinatown', x: -1446.61, z: 188.88, a: 0.524, b: 5.367, d: 0.6 },
  { name: 'ann-siang', x: -1229.11, z: 233.38, a: 0.393, b: 5.236, d: 0.6 },
  { name: 'little-india', x: -281.42, z: -2527.41, a: 1.44, b: 3.142, d: 0.6 },
  { name: 'little-india-2', x: -483.42, z: -2278.41, a: 0.524, b: 1.963, d: 0.6 },
  { name: 'kampong-glam', x: 392.37, z: -1707.38, a: 4.189, b: 5.629, d: 0.6 },
  { name: 'kampong-glam-2', x: 436.87, z: -1740.38, a: 2.356, b: 3.927, d: 0.6 },
  { name: 'kampong-glam-3', x: 262.37, z: -1820.38, a: 0.524, b: 5.629, d: 0.6 },
  { name: 'kampong-glam-4', x: 266.87, z: -1933.88, a: 1.702, b: 3.665, d: 0.6 },
  { name: 'emerald-hill', x: -1946.07, z: -1913.27, a: 1.44, b: 3.272, d: 0.6 },
]

/** The same lanes with a bigger fruit and with a thumb drag in place of the keys. */
export const variants: Corner[] = [
  { ...corners[3], name: 'little-india-drag', flick: 7 },
  { ...corners[1], name: 'chinatown-drag', flick: 7 },
  { ...corners[5], name: 'kampong-glam-drag', flick: 7 },
  { ...corners[3], name: 'little-india-90cm', d: 0.9 },
  { ...corners[1], name: 'chinatown-90cm', d: 0.9 },
  { ...corners[0], name: 'eng-watt-90cm', d: 0.9 },
]
