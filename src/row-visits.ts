import ways from './tea-ways.json'

export const teaPitch = -0.16
export const teaWays = ways as [street: string, x: number, z: number, yaw: number, id: number][]

// Start across the street from the painted fronts. The sheltered trails
// use a smaller durian and point along the arcade instead.
export const rowViews: { name: string; x: number; z: number; d: number; yaw: number; pitch: number }[] = [
  { name: 'Koon Seng Road', x: 5171.5, z: -2786.3, d: 2.3, yaw: 2.971, pitch: -0.185 },
  { name: 'Emerald Hill Road', x: -1872.08, z: -1943.31, d: 1.63, yaw: 2.2707, pitch: -0.209 },
  { name: 'Blair Road', x: -2209.24, z: 982.3, d: 1.63, yaw: -0.2522, pitch: -0.209 },
  { name: 'Tanjong Pagar Road', x: -1367.74, z: 761.62, d: 1.63, yaw: -0.7248, pitch: -0.209 },
]

export function rowVisit(key: string | null) {
  const match = key?.trim().toLowerCase()
  if (!match) return
  const view = rowViews.find((v) => v.name.toLowerCase() === match)
  if (view) return { ...view, hall: false }
  const way = teaWays.find(([s]) => s.toLowerCase() === match)
  if (way) {
    const [name, x, z, yaw] = way
    return { name, x, z, yaw, d: 0.6, hall: false, pitch: teaPitch }
  }
}
