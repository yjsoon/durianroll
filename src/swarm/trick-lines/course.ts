// LTA streets/-1_-1, kerb 2698, (-453.3,-545.8) to (-379.1,-679).
// Local +f faces the Padang, +r runs along the kerb towards the river.
export const yaw = Math.atan2(133.2, -74.2)
export const c = Math.sin(yaw),
  s = -Math.cos(yaw)
export const origin = { x: -416.2, z: -612.4 }
export const world = (f: number, r: number) => ({
  x: origin.x + c * f - s * r,
  z: origin.z + s * f + c * r,
})
export const fork = 5.3,
  half = 1.65,
  crown = 0.16
export const toe = 3.45,
  lip = 5.2,
  rise = 0.23,
  width = 0.91
export const diagonal = Math.SQRT1_2
export const lanes = [
  { side: 1, name: 'Jade', paint: 0x099e91, reach: 1.04, radius: 0.63, prize: 500 },
  { side: -1, name: 'Coral', paint: 0xe9484c, reach: 1.73, radius: 0.44, prize: 750 },
] as const
export type Lane = (typeof lanes)[number]

export function bank(f: number, r: number) {
  return crown * Math.max(0, 1 - Math.max(Math.abs(f - fork), Math.abs(r)) / half)
}
