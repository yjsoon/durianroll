import { clamp, lerp, smooth } from '../geo'
import { at, turns, length, finish } from './course'

// The slots painted on the grid are staggered eight metres apart. A race
// starts from the sixth box and ends at the actual chequered timing line.
// The length of the full circuit and this standing-start time trial differ.
export const start = -47.4
export const splits = [turns[6] - 74, turns[12] + 76, finish]
export const unwrap = (da: number) => Math.atan2(Math.sin(da), Math.cos(da))
const mod = (s: number) => ((s % length) + length) % length
export const turnAngle = turns.map((s) => unwrap(at(s + 30).yaw - at(s - 30).yaw))
const bend = new Float32Array(Math.ceil(length))
const pace = new Float32Array(bend.length)
const n = bend.length
for (let i = 0; i < n; i++) {
  const s = (i * length) / n
  // Positive means a right-hander. Average over a little more than the
  // wheelbase to avoid steering at every survey point on the spline.
  const k = unwrap(at(s + 6).yaw - at(s - 6).yaw) / 12
  bend[i] = k
  pace[i] = clamp(Math.sqrt(23.8 / Math.max(0.0008, Math.abs(k))), 14, 56)
}
// Work backwards from the exits: v² = u² + 2as. A speed limit is a smooth
// preview of a whole braking zone, not a trigger when crossing a marker.
for (let i = 2 * n - 1; i >= 0; i--) {
  const j = i % n
  pace[j] = Math.min(pace[j], Math.sqrt(pace[(j + 1) % n] ** 2 + 2 * 16))
}
function read(arr: Float32Array, s: number) {
  const p = (mod(s) * n) / length
  const i = Math.floor(p)
  return lerp(arr[i], arr[(i + 1) % n], p - i)
}
export const curvature = (s: number) => read(bend, s)
export const safeSpeed = (s: number) => read(pace, s)
export function line(s: number, lane = 0) {
  const { x, z, yaw } = at(s)
  return { x: x + lane * Math.cos(yaw), z: z + lane * Math.sin(yaw), yaw }
}
export function turnAt(s: number) {
  const i = turns.findIndex((t) => t + 8 > s)
  return i < 0 ? turns.length : i
}
export function stretch(s: number) {
  if (s >= turns[18] + 18) return 'Pit straight'
  if (s >= 4410) return 'Singapore Flyer'
  if (s >= turns[15] - 32) return 'Raffles Avenue'
  if (s >= turns[14] - 26) return 'Esplanade'
  if (s >= turns[13] - 60) return 'Raffles Avenue'
  if (s >= 2945) return 'Esplanade Bridge'
  if (s >= 2844) return 'Fullerton hairpin'
  if (s >= 2770) return 'Anderson Bridge'
  if (s >= 2650) return 'Queen Elizabeth Walk'
  if (s >= turns[9] - 28) return 'Connaught Drive'
  if (s >= 2210) return 'National Gallery'
  if (s >= turns[8] - 35) return 'Padang'
  if (s >= turns[7] - 26) return 'Stamford Road'
  if (s >= turns[6] - 28) return 'Nicoll Highway'
  if (s >= turns[5] + 105) return 'Suntec City'
  if (s >= turns[4] + 24) return 'Raffles Boulevard'
  if (s >= 486) return 'Republic Boulevard'
  if (s >= turns[0] - 108) return 'Sheares turns'
  return 'Pit straight'
}
// Smoothly pull the line from the outer approach through the apex and
// back into the adjacent straight. The puffs/kueh/gems show this path.
export function ideal(s: number) {
  let u = 0
  for (let j = 0; j < turns.length; j++) {
    const d = s - turns[j]
    if (d < -136 || d > 103) continue
    const a = turnAngle[j]
    const apex = smooth(-96, 0, d) * smooth(90, 3, d)
    const entry = smooth(-136, -84, d) * smooth(-22, -79, d)
    const exit = smooth(26, 75, d) * smooth(102, 71, d)
    u += Math.sign(a) * clamp(Math.abs(a) * 0.92, 0.25, 1) * (apex * 3.3 - entry * 2.05 - exit * 1.18)
  }
  return clamp(
    u + 1.58 * Math.sin((s - 82) * 0.021) * (0.82 - 0.62 * clamp(Math.abs(u) * 0.33, 0, 1)),
    -3.64,
    3.64,
  )
}
export type Kind = 0 | 1 | 2
export type Snack = ReturnType<typeof line> & { s: number; lane: number; kind: Kind; id: number }
export const snackNames = ['Curry puff', 'Rainbow kueh', 'Iced gem']
export const snacks: Snack[] = []
// Each cluster is a three-piece set. Leave gaps for overtakes. The opening
// group draws a clear line out of the starting box and into the first draft.
for (let i = 0; i < 34; i++) {
  const first = i === 0 ? 5 : 52 + i * 138
  for (let j = 0; j < 3; j++) {
    const s = first + j * (i === 0 ? 25 : 19)
    const lane = i === 0 ? [-2.48, -1.7, -0.8][j] : ideal(s)
    snacks.push({ ...line(s, lane), s, lane, id: snacks.length, kind: j as Kind })
  }
}
