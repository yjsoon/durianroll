import type { Pt } from './geo'
export const airportAngle = (23 * Math.PI) / 180
const c = Math.cos(airportAngle),
  s = Math.sin(airportAngle)
export const changi = (u: number, v: number): Pt => [14893 + c * u - s * v, -8314 + s * u + c * v]
export const airfield = (x: number, z: number): Pt => [
  c * (x - 14893) + s * (z + 8314),
  c * (z + 8314) - s * (x - 14893),
]
// Runway 02L in view, with a clear approach to the A gates at T3.
export const planeHunt = { at: changi(-530, 1660), diameter: 175, yaw: airportAngle + 0.105 }
export const terminalName = (n: number) => 'Changi Terminal ' + n
export const doors = new Map(
  [
    [138, -103],
    [34, 516],
    [-39, 574],
    [209, 2502],
  ].map(([a, b], i) => [terminalName(i + 1), changi(a, b)] as const),
)
export function onApron(x: number, z: number) {
  if (x < 12300 || x > 18600 || z < -11900 || z > -3580) return false
  const [u, v] = airfield(x, z)
  return u >= -1650 && u <= 3090 && v <= 3570 && v > (u > 1100 ? -960 : u > 230 ? -1510 : -3320)
}
